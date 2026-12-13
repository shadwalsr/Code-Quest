import crypto from "node:crypto";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  PutCommand,
  QueryCommand,
  UpdateCommand,
} from "@aws-sdk/lib-dynamodb";
import { EventBridgeClient, PutEventsCommand } from "@aws-sdk/client-eventbridge";
import { unmarshall } from "@aws-sdk/util-dynamodb";

import { evaluateScans, WINDOW_MULTI_CITY_MIN } from "./rules.js";

const ALERT_DEDUPE_HOURS = 6;

function emitSuspiciousScanMetric(rule, nowMs) {
  // CloudWatch Embedded Metric Format (EMF) single-line JSON log
  console.log(
    JSON.stringify({
      _aws: {
        Timestamp: nowMs,
        CloudWatchMetrics: [
          {
            Namespace: "RealPaper",
            Dimensions: [["Rule"]],
            Metrics: [{ Name: "SuspiciousScans", Unit: "Count" }],
          },
        ],
      },
      Rule: rule,
      SuspiciousScans: 1,
    }),
  );
}

/**
 * Create the fraud-radar DynamoDB Streams handler with injected dependencies.
 */
export function createHandler({ db, events, now = () => new Date() }) {
  return async (event) => {
    const records = Array.isArray(event?.Records) ? event.Records : [];
    const certIssuers = new Map();

    for (const record of records) {
      if (record?.eventName !== "INSERT" || !record?.dynamodb?.NewImage) {
        continue;
      }
      const item = unmarshall(record.dynamodb.NewImage);
      if (item?.certId && item?.issuerId && !certIssuers.has(item.certId)) {
        certIssuers.set(item.certId, item.issuerId);
      }
    }

    const nowDate = new Date(now());
    const nowMs = nowDate.getTime();
    const nowIso = nowDate.toISOString();
    const sinceIso = new Date(nowMs - WINDOW_MULTI_CITY_MIN * 60_000).toISOString();
    const cutoffIso = new Date(nowMs - ALERT_DEDUPE_HOURS * 3600 * 1000).toISOString();

    let processed = 0;
    let alerts = 0;

    for (const [certId, issuerId] of certIssuers.entries()) {
      try {
        processed += 1;
        const scans = await db.queryScans(certId, sinceIso);
        const verdict = evaluateScans({ scans, now: nowDate });
        if (!verdict) {
          continue;
        }

        const marked = await db.tryMarkAlerted(certId, nowIso, cutoffIso);
        if (!marked) {
          continue;
        }

        const alertId = `${String(nowMs).padStart(13, "0")}-${crypto.randomBytes(2).toString("hex")}`;
        const alertItem = {
          issuerId,
          alertId,
          certId,
          rule: verdict.rule,
          summary: verdict.summary,
          details: verdict.details,
          status: "OPEN",
          createdAt: nowIso,
        };

        await db.putAlert(alertItem);
        await events.putSuspiciousScan({
          certId,
          issuerId,
          rule: verdict.rule,
          summary: verdict.summary,
        });
        emitSuspiciousScanMetric(verdict.rule, nowMs);
        alerts += 1;
      } catch (err) {
        console.error(`fraud-radar error processing ${certId}:`, err);
      }
    }

    return { processed, alerts };
  };
}

let cachedRealHandler = null;

function getRealHandler() {
  if (cachedRealHandler) {
    return cachedRealHandler;
  }

  const TABLE_LOGS = process.env.TABLE_LOGS;
  const TABLE_CERTS = process.env.TABLE_CERTS;
  const TABLE_ALERTS = process.env.TABLE_ALERTS;
  const EVENT_BUS = process.env.EVENT_BUS || "default";

  const ddbClient = new DynamoDBClient({});
  const docClient = DynamoDBDocumentClient.from(ddbClient);
  const ebClient = new EventBridgeClient({});

  const db = {
    async queryScans(certId, sinceIso) {
      const res = await docClient.send(
        new QueryCommand({
          TableName: TABLE_LOGS,
          KeyConditionExpression: "certId = :certId AND ts >= :since",
          ExpressionAttributeValues: {
            ":certId": certId,
            ":since": sinceIso,
          },
          Limit: 200,
        }),
      );
      return res.Items || [];
    },

    async tryMarkAlerted(certId, nowIso, cutoffIso) {
      try {
        await docClient.send(
          new UpdateCommand({
            TableName: TABLE_CERTS,
            Key: { certId },
            UpdateExpression: "SET lastAlertAt = :now",
            ConditionExpression:
              "attribute_not_exists(lastAlertAt) OR lastAlertAt < :cutoff",
            ExpressionAttributeValues: {
              ":now": nowIso,
              ":cutoff": cutoffIso,
            },
          }),
        );
        return true;
      } catch (err) {
        if (err?.name === "ConditionalCheckFailedException") {
          return false;
        }
        throw err;
      }
    },

    async putAlert(alertItem) {
      await docClient.send(
        new PutCommand({
          TableName: TABLE_ALERTS,
          Item: alertItem,
        }),
      );
    },
  };

  const events = {
    async putSuspiciousScan(detail) {
      await ebClient.send(
        new PutEventsCommand({
          Entries: [
            {
              EventBusName: EVENT_BUS,
              Source: "realpaper.fraud",
              DetailType: "SuspiciousScan",
              Detail: JSON.stringify(detail),
            },
          ],
        }),
      );
    },
  };

  cachedRealHandler = createHandler({ db, events });
  return cachedRealHandler;
}

export const handler = async (event, context) =>
  getRealHandler()(event, context);
