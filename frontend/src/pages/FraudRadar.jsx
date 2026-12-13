import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { IssuerLayout } from "../components/Layout.jsx";
import { Badge } from "../components/ui/Badge.jsx";
import { Button } from "../components/ui/Button.jsx";
import { Icon } from "../components/ui/Icon.jsx";
import { Modal } from "../components/ui/Modal.jsx";
import { Spinner } from "../components/ui/Spinner.jsx";
import { useToast } from "../components/ui/Toast.jsx";
import { api } from "../lib/api.js";
import { config } from "../lib/config.js";

const RULE_LABELS = {
  MULTI_CITY: "Scanned from many cities",
  IMPOSSIBLE_TRAVEL: "Impossible travel",
  BURST: "Burst of scans",
};

function formatTimeAgo(iso) {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return "";
  const mins = Math.max(0, Math.floor((Date.now() - ms) / 60_000));
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export default function FraudRadar() {
  const { showToast } = useToast();
  const isLiveApi =
    Boolean(config.apiUrl) && !config.apiUrl.includes("your-api-id");

  const [tab, setTab] = useState("OPEN"); // OPEN | DISMISSED
  const [alerts, setAlerts] = useState([]);
  const [openCount, setOpenCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedId, setSelectedId] = useState("");

  const [scans, setScans] = useState([]);
  const [scansLoading, setScansLoading] = useState(false);

  const [dismissingId, setDismissingId] = useState("");
  const [revokeTarget, setRevokeTarget] = useState(null);
  const [revokeReason, setRevokeReason] = useState("");
  const [revoking, setRevoking] = useState(false);

  const [activeCerts, setActiveCerts] = useState([]);
  const [simCertId, setSimCertId] = useState("");
  const [simulating, setSimulating] = useState(false);

  const loadAlerts = useCallback(
    async ({ silent = false } = {}) => {
      if (!isLiveApi) {
        setLoading(false);
        return;
      }
      if (!silent) setLoading(true);
      setError("");
      try {
        const [tabRes, openRes] = await Promise.all([
          api(`/issuer/alerts?status=${tab}`, { auth: true }),
          tab === "OPEN"
            ? Promise.resolve(null)
            : api("/issuer/alerts?status=OPEN", { auth: true }),
        ]);
        const items = tabRes.items || [];
        setAlerts(items);
        setOpenCount(tab === "OPEN" ? items.length : (openRes?.items || []).length);
        setSelectedId((prev) =>
          items.some((a) => a.alertId === prev) ? prev : items[0]?.alertId || ""
        );
      } catch (err) {
        if (!silent) {
          setError(err.message || "Could not load alerts.");
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [isLiveApi, tab]
  );

  useEffect(() => {
    loadAlerts();
    const timer = window.setInterval(() => loadAlerts({ silent: true }), 30_000);
    return () => window.clearInterval(timer);
  }, [loadAlerts]);

  useEffect(() => {
    if (!isLiveApi || !config.enableDemoTools) return;
    api("/issuer/certificates", { auth: true })
      .then((res) => {
        const active = (res.items || []).filter(
          (c) => String(c.status || "").toUpperCase() === "ACTIVE"
        );
        setActiveCerts(active);
        setSimCertId((prev) =>
          active.some((c) => c.certId === prev) ? prev : active[0]?.certId || ""
        );
      })
      .catch(() => {});
  }, [isLiveApi]);

  const selectedAlert =
    alerts.find((a) => a.alertId === selectedId) || alerts[0] || null;

  useEffect(() => {
    if (!isLiveApi || !selectedAlert?.certId) {
      setScans([]);
      return;
    }
    let active = true;
    setScansLoading(true);
    api(`/issuer/certificates/${encodeURIComponent(selectedAlert.certId)}/scans`, {
      auth: true,
    })
      .then((res) => {
        if (active) setScans(res.items || []);
      })
      .catch(() => {
        if (active) setScans([]);
      })
      .finally(() => {
        if (active) setScansLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isLiveApi, selectedAlert?.certId]);

  async function handleDismiss(alert) {
    if (!alert) return;
    setDismissingId(alert.alertId);
    try {
      await api(`/issuer/alerts/${encodeURIComponent(alert.alertId)}/dismiss`, {
        method: "POST",
        auth: true,
      });
      showToast(`Alert for ${alert.certId} dismissed.`);
      await loadAlerts({ silent: true });
    } catch (err) {
      showToast(err.message || "Could not dismiss alert.", "error");
    } finally {
      setDismissingId("");
    }
  }

  async function handleConfirmRevoke() {
    if (!revokeTarget) return;
    const reason = revokeReason.trim();
    if (reason.length < 3 || reason.length > 200) {
      showToast("Revocation reason must be 3 to 200 characters.", "error");
      return;
    }

    setRevoking(true);
    try {
      await api(
        `/issuer/certificates/${encodeURIComponent(revokeTarget.certId)}/revoke`,
        { method: "POST", auth: true, body: { reason } }
      );
      if (revokeTarget.status === "OPEN") {
        await api(
          `/issuer/alerts/${encodeURIComponent(revokeTarget.alertId)}/dismiss`,
          { method: "POST", auth: true }
        ).catch(() => {});
      }
      showToast(`${revokeTarget.certId} revoked.`);
      setRevokeTarget(null);
      setRevokeReason("");
      await loadAlerts({ silent: true });
    } catch (err) {
      showToast(err.message || "Revocation failed.", "error");
    } finally {
      setRevoking(false);
    }
  }

  async function handleSimulate() {
    if (!simCertId) return;
    setSimulating(true);
    const beforeCount = openCount;
    try {
      await api("/issuer/demo/simulate-scans", {
        method: "POST",
        auth: true,
        body: { certId: simCertId },
      });
      showToast("4 simulated scans sent. An alert should appear in 10–20 seconds.");
      setTab("OPEN");

      // Poll every 5 seconds for up to 60 seconds until a new alert appears
      for (let attempt = 0; attempt < 12; attempt += 1) {
        await new Promise((r) => window.setTimeout(r, 5000));
        const res = await api("/issuer/alerts?status=OPEN", { auth: true });
        const items = res.items || [];
        if (
          items.length > beforeCount ||
          items.some((a) => a.certId === simCertId)
        ) {
          setAlerts(items);
          setOpenCount(items.length);
          if (items[0]) setSelectedId(items[0].alertId);
          break;
        }
      }
    } catch (err) {
      showToast(err.message || "Simulation failed.", "error");
    } finally {
      setSimulating(false);
    }
  }

  return (
    <IssuerLayout
      title="Fraud Radar"
      alertCount={openCount}
      topRight={
        <span className="inline-flex items-center gap-1.5 rounded border border-[#27272A] bg-[#18181B] px-2.5 py-1 text-xs font-medium text-[#FAFAFA]">
          <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#60A5FA]" />
          <span>Monitoring Active</span>
        </span>
      }
    >
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-[#FAFAFA]">
            Fraud Radar
          </h2>
          <p className="mt-1 text-sm text-[#A1A1AA]">
            We watch how your certificates are being checked and flag unusual
            scan patterns for review.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Alert status filter"
          className="inline-flex rounded-lg border border-[#27272A] bg-[#111113] p-0.5"
        >
          {["OPEN", "DISMISSED"].map((status) => (
            <button
              key={status}
              type="button"
              role="tab"
              aria-selected={tab === status}
              onClick={() => setTab(status)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                tab === status
                  ? "bg-[#18181B] text-[#FAFAFA]"
                  : "text-[#A1A1AA] hover:text-[#FAFAFA]"
              }`}
            >
              {status === "OPEN" ? `Open (${openCount})` : "Dismissed"}
            </button>
          ))}
        </div>
      </div>

      {loading && (
        <div className="flex items-center justify-center gap-2 rounded-xl border border-[#27272A] bg-[#18181B] p-12 text-sm text-[#A1A1AA]">
          <Spinner className="h-5 w-5 text-[#60A5FA]" />
          <span>Loading scan alerts...</span>
        </div>
      )}

      {!loading && error && (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-[#F87171]/40 bg-[#18181B] p-8 text-center">
          <p className="text-sm text-[#F87171]">{error}</p>
          <Button variant="secondary" onClick={() => loadAlerts()}>
            Retry
          </Button>
        </div>
      )}

      {!loading && !error && (
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
          <section className="flex flex-col gap-3 lg:col-span-7">
            <div className="flex items-center justify-between pb-1">
              <h3 className="text-base font-semibold text-[#FAFAFA]">
                {tab === "OPEN" ? "Open Alerts" : "Dismissed Alerts"}
              </h3>
              <Button
                variant="secondary"
                onClick={() => loadAlerts()}
                className="px-2.5 py-1 text-xs"
              >
                Refresh
              </Button>
            </div>

            {alerts.length > 0 ? (
              <div className="flex flex-col gap-3">
                {alerts.map((alert) => {
                  const selected = selectedAlert?.alertId === alert.alertId;
                  return (
                    <article
                      key={alert.alertId}
                      onClick={() => setSelectedId(alert.alertId)}
                      className={`flex cursor-pointer flex-col gap-3 rounded-xl border bg-[#18181B] p-4 transition-colors ${
                        selected
                          ? "border-[#60A5FA]"
                          : "border-[#27272A] hover:border-[#3F3F46]"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex flex-col gap-1.5">
                          <Badge tone="pending">
                            <Icon name="warning" className="h-3.5 w-3.5" />
                            <span>Unusual scan pattern — review</span>
                          </Badge>
                          <p className="font-mono text-sm text-[#FAFAFA]">
                            {alert.certId} · {RULE_LABELS[alert.rule] || alert.rule}
                          </p>
                        </div>
                        <span
                          title={alert.createdAt}
                          className="text-xs text-[#A1A1AA] tabular-nums"
                        >
                          {formatTimeAgo(alert.createdAt)}
                        </span>
                      </div>

                      <p className="text-sm text-[#A1A1AA]">{alert.summary}</p>

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#27272A] pt-3">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigator.clipboard?.writeText(alert.certId);
                            showToast("Certificate ID copied.");
                          }}
                          className="inline-flex items-center gap-1 text-xs text-[#A1A1AA] hover:text-[#FAFAFA]"
                        >
                          <Icon name="content_copy" className="h-3.5 w-3.5" />
                          <span>Copy ID</span>
                        </button>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="secondary"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedId(alert.alertId);
                            }}
                            className="px-3 py-1.5 text-xs"
                          >
                            View scans
                          </Button>
                          {alert.status === "OPEN" && (
                            <Button
                              variant="secondary"
                              loading={dismissingId === alert.alertId}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDismiss(alert);
                              }}
                              className="px-3 py-1.5 text-xs"
                            >
                              Dismiss
                            </Button>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2 rounded-xl border border-[#27272A] bg-[#18181B] p-8 text-center">
                <Icon
                  name="verified_user"
                  className="h-7 w-7 text-[#A1A1AA]"
                />
                <p className="text-base font-semibold text-[#FAFAFA]">
                  All quiet. We&apos;re watching.
                </p>
                <p className="max-w-md text-sm text-[#A1A1AA]">
                  Verification activity is within normal patterns. Dismissed
                  alerts stay available in the Dismissed tab.
                </p>
              </div>
            )}
          </section>

          <aside
            aria-label="Alert detail panel"
            className="flex flex-col gap-4 rounded-xl border border-[#27272A] bg-[#18181B] p-6 lg:col-span-5"
          >
            {selectedAlert ? (
              <>
                <div className="border-b border-[#27272A] pb-4">
                  <span className="text-xs font-medium text-[#A1A1AA]">
                    Selected Alert
                  </span>
                  <h3 className="mt-1 font-mono text-base text-[#FAFAFA]">
                    {selectedAlert.certId}
                  </h3>
                  <p className="mt-1 text-xs font-medium text-[#FBBF24]">
                    {RULE_LABELS[selectedAlert.rule] || selectedAlert.rule}
                  </p>
                </div>

                <p className="text-sm text-[#FAFAFA]">{selectedAlert.summary}</p>

                <div>
                  <h4 className="mb-2 text-xs font-medium text-[#A1A1AA]">
                    Recent Scan Timeline (City &amp; Country only)
                  </h4>
                  {scansLoading ? (
                    <div className="flex items-center gap-2 py-4 text-xs text-[#A1A1AA]">
                      <Spinner className="h-4 w-4" />
                      <span>Loading scan timeline...</span>
                    </div>
                  ) : scans.length === 0 ? (
                    <p className="text-xs text-[#A1A1AA]">No scans yet.</p>
                  ) : (
                    <ul className="max-h-72 divide-y divide-[#27272A] overflow-y-auto rounded-lg border border-[#27272A] bg-[#111113]">
                      {scans.map((scan, idx) => (
                        <li
                          key={`${scan.ts}-${idx}`}
                          className="flex items-center justify-between gap-2 px-3.5 py-2.5"
                        >
                          <div>
                            <p className="text-sm text-[#FAFAFA]">
                              {scan.city}, {scan.country}
                              {scan.synthetic && (
                                <span className="ml-2 rounded border border-[#3F3F46] bg-[#18181B] px-1.5 py-0.5 text-[10px] text-[#A1A1AA]">
                                  Simulated
                                </span>
                              )}
                            </p>
                            <p
                              title={scan.ts}
                              className="text-xs text-[#A1A1AA] tabular-nums"
                            >
                              {formatTimeAgo(scan.ts)} · {scan.ts}
                            </p>
                          </div>
                          <Badge
                            tone={scan.result === "VALID" ? "verified" : "pending"}
                          >
                            {scan.result}
                          </Badge>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2 border-t border-[#27272A] pt-4">
                  <Link
                    to={`/v/${encodeURIComponent(selectedAlert.certId)}`}
                    className="inline-flex items-center justify-center rounded-lg border border-[#27272A] bg-[#111113] px-3 py-2 text-xs font-medium text-[#FAFAFA] hover:bg-[#27272A]"
                  >
                    View Certificate
                  </Link>
                  {selectedAlert.status === "OPEN" && (
                    <Button
                      variant="secondary"
                      loading={dismissingId === selectedAlert.alertId}
                      onClick={() => handleDismiss(selectedAlert)}
                      className="py-2 text-xs"
                    >
                      Dismiss Alert
                    </Button>
                  )}
                  <Button
                    variant="danger"
                    onClick={() => {
                      setRevokeTarget(selectedAlert);
                      setRevokeReason("");
                    }}
                    className="col-span-2 py-2 text-xs"
                  >
                    Revoke Certificate
                  </Button>
                </div>
              </>
            ) : (
              <p className="text-sm text-[#A1A1AA]">
                Select an alert to view its scan timeline and actions.
              </p>
            )}
          </aside>
        </div>
      )}

      {config.enableDemoTools && (
        <section className="flex flex-col justify-between gap-4 rounded-xl border border-dashed border-[#3F3F46] bg-[#18181B] p-6 sm:flex-row sm:items-center">
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-2">
              <span className="rounded border border-[#27272A] bg-[#111113] px-2 py-0.5 text-xs font-medium text-[#FBBF24]">
                Demo tool
              </span>
              <h3 className="text-base font-semibold text-[#FAFAFA]">
                Simulate suspicious scans
              </h3>
            </div>
            <p className="text-sm text-[#A1A1AA]">
              Inserts 4 synthetic scans across Delhi, Mumbai, London, and Dubai
              for an active certificate to trigger the DynamoDB Stream pipeline.
            </p>
            {activeCerts.length > 0 && (
              <select
                value={simCertId}
                onChange={(e) => setSimCertId(e.target.value)}
                aria-label="Select certificate for scan simulation"
                className="mt-1 max-w-md rounded-lg border border-[#27272A] bg-[#111113] px-3 py-1.5 font-mono text-xs text-[#FAFAFA] focus:border-[#60A5FA] focus:outline-none"
              >
                {activeCerts.map((c) => (
                  <option key={c.certId} value={c.certId}>
                    {c.certId} — {c.recipientName}
                  </option>
                ))}
              </select>
            )}
          </div>
          <Button
            variant="secondary"
            loading={simulating}
            disabled={!simCertId}
            onClick={handleSimulate}
            className="shrink-0"
          >
            {simulating ? "Waiting for alert..." : "Simulate suspicious scans"}
          </Button>
        </section>
      )}

      <Modal
        open={Boolean(revokeTarget)}
        onClose={() => !revoking && setRevokeTarget(null)}
        title="Revoke Certificate"
      >
        <p>
          Certificate{" "}
          <span className="font-mono text-[#FAFAFA]">
            {revokeTarget?.certId}
          </span>{" "}
          will immediately show as revoked on public verification. This cannot
          be undone.
        </p>
        <label className="mt-4 flex flex-col gap-1.5">
          <span className="text-xs font-medium text-[#FAFAFA]">
            Reason for revocation (3–200 chars)
          </span>
          <textarea
            rows={3}
            value={revokeReason}
            onChange={(e) => setRevokeReason(e.target.value)}
            placeholder="e.g., Unusual scan pattern confirmed unauthorized"
            className="w-full rounded-lg border border-[#27272A] bg-[#111113] px-3 py-2 text-sm text-[#FAFAFA] placeholder-[#71717A] focus:border-[#60A5FA] focus:outline-none"
          />
        </label>
        <div className="mt-5 flex justify-end gap-2">
          <Button
            variant="secondary"
            disabled={revoking}
            onClick={() => setRevokeTarget(null)}
          >
            Cancel
          </Button>
          <Button
            variant="danger"
            loading={revoking}
            onClick={handleConfirmRevoke}
          >
            Revoke Certificate
          </Button>
        </div>
      </Modal>
    </IssuerLayout>
  );
}
