import { useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { PublicLayout } from "../components/Layout.jsx";
import { StatusBanner } from "../components/StatusBanner.jsx";
import { CertificatePreviewCard } from "../components/CertificatePreviewCard.jsx";
import { Badge } from "../components/ui/Badge.jsx";
import { Button } from "../components/ui/Button.jsx";
import { Icon } from "../components/ui/Icon.jsx";
import { useToast } from "../components/ui/Toast.jsx";
import { api } from "../lib/api.js";
import { config } from "../lib/config.js";
import { normalizeCertId, sha256File } from "../lib/crypto.js";

const PREVIEW_RECORDS = {
  "RP-2026-849201": {
    certId: "RP-2026-849201",
    holder: "E***a R*****a",
    title: "Certificate of Completion — Applied Cryptography & Systems",
    eventName: "Fall Engineering Symposium 2026",
    issuer: "Pacific Institute of Technology",
    issueDate: "Nov 18, 2026",
    attendanceVerified: true,
    status: "VALID",
  },
  "RP-2026-849195": {
    certId: "RP-2026-849195",
    holder: "P***a N**r",
    title: "Distributed Security Workshop",
    eventName: "Fall Engineering Symposium 2026",
    issuer: "Pacific Institute of Technology",
    issueDate: "Nov 04, 2026",
    attendanceVerified: false,
    status: "REVOKED",
    revokedReason: "Issued with incorrect credential title",
    revokedAt: "Nov 04, 2026",
  },
};

export default function Result() {
  const { certId: rawCertId } = useParams();
  const normalizedCertId = normalizeCertId(rawCertId);
  const certId = /^RP-[0-9A-HJKMNP-TV-Z]{12}$/.test(normalizedCertId)
    ? normalizedCertId
    : String(rawCertId || "").trim();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const sha256 = searchParams.get("sha256") || "";
  const previewStatus = searchParams.get("status");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [data, setData] = useState(null);
  const [hashingPdf, setHashingPdf] = useState(false);

  const isLiveApi =
    Boolean(config.apiUrl) && !config.apiUrl.includes("your-api-id");

  const loadVerification = async () => {
    setLoading(true);
    setError("");

    if (isLiveApi) {
      try {
        const query = sha256 ? `?sha256=${encodeURIComponent(sha256)}` : "";
        const res = await api(`/verify/${encodeURIComponent(certId)}${query}`, {
          baseUrl: config.verifyUrl,
        });
        setData(res);
      } catch (err) {
        setError(err.message || "Could not verify certificate right now.");
      } finally {
        setLoading(false);
      }
      return;
    }

    const demoRecord = PREVIEW_RECORDS[certId];
    const resolvedResult = previewStatus
      ? previewStatus.toUpperCase()
      : demoRecord
      ? demoRecord.status
      : "NOT_FOUND";

    setData({
      result: resolvedResult,
      fileMatch: sha256
        ? resolvedResult === "DOCUMENT_ALTERED"
          ? false
          : true
        : null,
      certificate:
        resolvedResult === "NOT_FOUND"
          ? undefined
          : demoRecord || {
              certId,
              holder: "A****a S.",
              title: "Certificate of Participation",
              eventName: "AWS CodeQuest 2026",
              issuer: "Pacific Institute of Technology",
              issueDate: "2026-12-13",
              attendanceVerified: true,
            },
      revokedAt: demoRecord?.revokedAt,
      revokedReason: demoRecord?.revokedReason,
      checkedAt: new Date().toISOString().slice(0, 16).replace("T", " ") + " UTC",
      isPreview: true,
    });
    setLoading(false);
  };

  useEffect(() => {
    loadVerification();
    document.title = `${certId} — Verification — REAL PAPER`;
  }, [certId, sha256, previewStatus]);

  async function handleCheckPdf(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setHashingPdf(true);
    try {
      const digest = await sha256File(file);
      navigate(`/v/${encodeURIComponent(certId)}?sha256=${digest}`);
    } catch {
      showToast("Failed to hash PDF file in browser.", "error");
    } finally {
      setHashingPdf(false);
    }
  }

  function handleCopyId() {
    navigator.clipboard?.writeText(certId);
    showToast("Certificate ID copied.");
  }

  function handleCopyLink() {
    navigator.clipboard?.writeText(window.location.href);
    showToast("Verification link copied.");
  }

  const result = data?.result || "NOT_FOUND";
  const cert = data?.certificate;
  const pdfChecked = data?.fileMatch !== null && data?.fileMatch !== undefined;

  return (
    <PublicLayout maxWidth="max-w-3xl" backTo="/">
      <div className="mx-auto flex max-w-2xl flex-col gap-6">
        <div className="flex flex-col justify-between gap-3 border-b border-[#27272A] pb-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold text-[#FAFAFA]">
              Certificate Verification
            </h1>
            <div className="mt-1 flex items-center gap-2 text-sm text-[#A1A1AA]">
              <span>Verification record for</span>
              <span className="font-mono text-[#FAFAFA]">{certId}</span>
              <button
                type="button"
                onClick={handleCopyId}
                aria-label="Copy certificate ID"
                className="rounded p-1 text-[#A1A1AA] hover:bg-[#18181B] hover:text-[#FAFAFA]"
              >
                <Icon name="content_copy" className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {!loading && result === "VALID" && cert?.attendanceVerified && (
            <Badge tone="verified">
              <Icon name="event_available" className="h-3.5 w-3.5" />
              <span>Attendance Verified</span>
            </Badge>
          )}
        </div>

        {loading && (
          <div className="space-y-4">
            <div className="h-24 animate-pulse rounded-xl border border-[#27272A] bg-[#18181B]" />
            <div className="h-64 animate-pulse rounded-xl border border-[#27272A] bg-[#18181B]" />
          </div>
        )}

        {!loading && error && (
          <div className="rounded-xl border border-[#F87171]/40 bg-[#18181B] p-6">
            <p className="text-sm text-[#F87171]">{error}</p>
            <Button onClick={loadVerification} className="mt-4">
              Retry check
            </Button>
          </div>
        )}

        {!loading && !error && data && (
          <>
            <StatusBanner result={result} />

            {cert && (
              <CertificatePreviewCard
                cert={cert}
                result={result}
                revokedReason={data.revokedReason}
                onCopyLink={handleCopyLink}
              />
            )}

            {data.isPreview && (
              <p className="rounded-lg border border-[#27272A] bg-[#111113] px-3.5 py-2 text-xs text-[#A1A1AA]">
                Preview mode: configure{" "}
                <code className="text-[#FAFAFA]">VITE_API_URL</code> in{" "}
                <code className="text-[#FAFAFA]">frontend/.env</code> to verify
                live AWS KMS certificates.
              </p>
            )}

            {cert && (
              <article className="overflow-hidden rounded-xl border border-[#27272A] bg-[#18181B]">
                <header className="flex items-center justify-between border-b border-[#27272A] bg-[#111113] px-5 py-3">
                  <h2 className="text-sm font-semibold text-[#FAFAFA]">
                    Official Verification Record
                  </h2>
                  <span className="font-mono text-xs text-[#A1A1AA]">
                    PUBLIC METADATA
                  </span>
                </header>

                <dl className="divide-y divide-[#27272A]">
                  <div className="grid grid-cols-1 gap-1 px-5 py-3 sm:grid-cols-3 sm:gap-4">
                    <dt className="text-xs font-medium text-[#A1A1AA]">
                      Certificate ID
                    </dt>
                    <dd className="font-mono text-sm text-[#FAFAFA] sm:col-span-2">
                      {cert.certId}
                    </dd>
                  </div>
                  <div className="grid grid-cols-1 gap-1 px-5 py-3 sm:grid-cols-3 sm:gap-4">
                    <dt className="text-xs font-medium text-[#A1A1AA]">
                      Recipient (Masked)
                    </dt>
                    <dd className="text-sm font-medium text-[#FAFAFA] sm:col-span-2">
                      {cert.holder}
                    </dd>
                  </div>
                  <div className="grid grid-cols-1 gap-1 px-5 py-3 sm:grid-cols-3 sm:gap-4">
                    <dt className="text-xs font-medium text-[#A1A1AA]">
                      Certificate Title
                    </dt>
                    <dd className="text-sm font-medium text-[#FAFAFA] sm:col-span-2">
                      {cert.title}
                    </dd>
                  </div>
                  <div className="grid grid-cols-1 gap-1 px-5 py-3 sm:grid-cols-3 sm:gap-4">
                    <dt className="text-xs font-medium text-[#A1A1AA]">
                      Event Name
                    </dt>
                    <dd className="text-sm text-[#A1A1AA] sm:col-span-2">
                      {cert.eventName}
                    </dd>
                  </div>
                  <div className="grid grid-cols-1 gap-1 px-5 py-3 sm:grid-cols-3 sm:gap-4">
                    <dt className="text-xs font-medium text-[#A1A1AA]">
                      Issuer
                    </dt>
                    <dd className="text-sm text-[#A1A1AA] sm:col-span-2">
                      {cert.issuer}
                    </dd>
                  </div>
                  <div className="grid grid-cols-1 gap-1 px-5 py-3 sm:grid-cols-3 sm:gap-4">
                    <dt className="text-xs font-medium text-[#A1A1AA]">
                      Issue Date
                    </dt>
                    <dd className="text-sm tabular-nums text-[#A1A1AA] sm:col-span-2">
                      {cert.issueDate}
                    </dd>
                  </div>
                  {result === "REVOKED" && data.revokedReason && (
                    <div className="grid grid-cols-1 gap-1 px-5 py-3 sm:grid-cols-3 sm:gap-4">
                      <dt className="text-xs font-medium text-[#FBBF24]">
                        Revocation Reason
                      </dt>
                      <dd className="text-sm text-[#FBBF24] sm:col-span-2">
                        {data.revokedReason}
                      </dd>
                    </div>
                  )}
                  <div className="grid grid-cols-1 gap-1 px-5 py-3 sm:grid-cols-3 sm:gap-4">
                    <dt className="text-xs font-medium text-[#A1A1AA]">
                      Checked At
                    </dt>
                    <dd className="font-mono text-xs tabular-nums text-[#A1A1AA] sm:col-span-2">
                      {data.checkedAt}
                    </dd>
                  </div>
                </dl>
              </article>
            )}

            <article className="overflow-hidden rounded-xl border border-[#27272A] bg-[#18181B]">
              <header className="border-b border-[#27272A] bg-[#111113] px-5 py-3">
                <h2 className="text-sm font-semibold text-[#FAFAFA]">
                  Verification Checks
                </h2>
              </header>
              <ul className="divide-y divide-[#27272A]">
                <li className="flex items-center justify-between gap-4 px-5 py-3">
                  <div className="flex items-center gap-2.5">
                    <Icon
                      name={result === "NOT_FOUND" ? "cancel" : "check_circle"}
                      className={`h-4 w-4 ${
                        result === "NOT_FOUND"
                          ? "text-[#F87171]"
                          : "text-[#34D399]"
                      }`}
                    />
                    <span className="text-sm text-[#FAFAFA]">
                      Certificate record found
                    </span>
                  </div>
                  <span className="rounded border border-[#27272A] bg-[#111113] px-2 py-0.5 font-mono text-xs text-[#FAFAFA]">
                    {result === "NOT_FOUND" ? "MISSING" : "PASSED"}
                  </span>
                </li>

                <li className="flex items-center justify-between gap-4 px-5 py-3">
                  <div className="flex items-center gap-2.5">
                    <Icon
                      name={
                        result === "RECORD_TAMPERED" || result === "NOT_FOUND"
                          ? "cancel"
                          : "check_circle"
                      }
                      className={`h-4 w-4 ${
                        result === "RECORD_TAMPERED" || result === "NOT_FOUND"
                          ? "text-[#F87171]"
                          : "text-[#34D399]"
                      }`}
                    />
                    <span className="text-sm text-[#FAFAFA]">
                      Certificate signature verified
                    </span>
                  </div>
                  <span className="rounded border border-[#27272A] bg-[#111113] px-2 py-0.5 font-mono text-xs text-[#FAFAFA]">
                    {result === "RECORD_TAMPERED"
                      ? "FAILED"
                      : result === "NOT_FOUND"
                      ? "N/A"
                      : "KMS VERIFIED"}
                  </span>
                </li>

                <li className="flex items-center justify-between gap-4 px-5 py-3">
                  <div className="flex items-center gap-2.5">
                    <Icon
                      name={result === "REVOKED" ? "cancel" : "check_circle"}
                      className={`h-4 w-4 ${
                        result === "REVOKED"
                          ? "text-[#FBBF24]"
                          : result === "NOT_FOUND"
                          ? "text-[#A1A1AA]"
                          : "text-[#34D399]"
                      }`}
                    />
                    <span className="text-sm text-[#FAFAFA]">
                      Revocation status checked
                    </span>
                  </div>
                  <span className="rounded border border-[#27272A] bg-[#111113] px-2 py-0.5 font-mono text-xs text-[#FAFAFA]">
                    {result === "REVOKED"
                      ? "REVOKED"
                      : result === "NOT_FOUND"
                      ? "N/A"
                      : "NOT REVOKED"}
                  </span>
                </li>

                <li className="flex items-center justify-between gap-4 px-5 py-3">
                  <div className="flex items-center gap-2.5">
                    <Icon
                      name={
                        !pdfChecked
                          ? "remove_circle_outline"
                          : data.fileMatch
                          ? "check_circle"
                          : "cancel"
                      }
                      className={`h-4 w-4 ${
                        !pdfChecked
                          ? "text-[#A1A1AA]"
                          : data.fileMatch
                          ? "text-[#34D399]"
                          : "text-[#F87171]"
                      }`}
                    />
                    <span className="text-sm text-[#FAFAFA]">
                      PDF fingerprint matched
                    </span>
                  </div>
                  <span className="rounded border border-[#27272A] bg-[#111113] px-2 py-0.5 font-mono text-xs text-[#A1A1AA]">
                    {!pdfChecked
                      ? "NO PDF UPLOADED"
                      : data.fileMatch
                      ? "MATCHED"
                      : "MISMATCH"}
                  </span>
                </li>
              </ul>
              {pdfChecked && data.fileMatch && (
                <p className="border-t border-[#27272A] bg-[#111113] px-5 py-2.5 text-xs font-medium text-[#34D399]">
                  This file is identical to the one issued.
                </p>
              )}
            </article>

            <div className="flex flex-col justify-between gap-4 rounded-xl border border-[#27272A] bg-[#18181B] p-5 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-sm font-semibold text-[#FAFAFA]">
                  Want to check a PDF?
                </h2>
                <p className="mt-1 text-xs text-[#A1A1AA]">
                  Compare your certificate PDF&apos;s SHA-256 fingerprint locally
                  against this record.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <label className="inline-flex cursor-pointer items-center justify-center rounded-lg border border-[#27272A] bg-[#111113] px-3.5 py-2 text-sm font-medium text-[#FAFAFA] transition-colors hover:bg-[#27272A]">
                  <span>{hashingPdf ? "Hashing..." : "Check PDF"}</span>
                  <input
                    type="file"
                    accept=".pdf,application/pdf"
                    className="sr-only"
                    onChange={handleCheckPdf}
                    disabled={hashingPdf}
                  />
                </label>
                <Link to="/#verify-card">
                  <Button>Verify Another Certificate</Button>
                </Link>
              </div>
            </div>

            {isLiveApi && (
              <details className="rounded-xl border border-[#27272A] bg-[#18181B] px-5 py-3 text-xs text-[#A1A1AA]">
                <summary className="cursor-pointer font-medium text-[#FAFAFA]">
                  Technical details
                </summary>
                <div className="mt-2.5 flex flex-col gap-1.5 border-t border-[#27272A] pt-2.5">
                  <p>
                    Signed with ECDSA P-256 using an unexportable key in AWS
                    KMS.
                  </p>
                  <a
                    href={`${config.apiUrl}/public-key`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[#60A5FA] hover:underline"
                  >
                    <span>View PEM public key</span>
                    <Icon name="open_in_new" className="h-3.5 w-3.5" />
                  </a>
                </div>
              </details>
            )}

            <p className="text-center text-xs text-[#A1A1AA]">
              We log the time and approximate city of each check to protect
              certificate holders from misuse. No IP addresses or device
              identifiers are stored.
            </p>
          </>
        )}
      </div>
    </PublicLayout>
  );
}
