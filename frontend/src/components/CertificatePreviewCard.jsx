import { Icon } from "./ui/Icon.jsx";

function getStatusOverlay(result) {
  switch (result) {
    case "VALID":
      return {
        label: "VERIFIED",
        icon: "verified",
        badgeClass:
          "border-[#34D399]/40 bg-[#34D399]/10 text-[#34D399]",
        borderClass: "border-[#27272A]",
        accentLine: "from-[#60A5FA]/60 via-[#34D399]/50 to-[#60A5FA]/60",
        statusLine:
          "Active and authentic — stored credential record and AWS KMS ECDSA P-256 signature verified.",
        watermark: null,
      };
    case "REVOKED":
      return {
        label: "REVOKED",
        icon: "cancel",
        badgeClass:
          "border-[#FBBF24]/40 bg-[#FBBF24]/10 text-[#FBBF24]",
        borderClass: "border-[#FBBF24]/30",
        accentLine: "from-[#FBBF24]/60 via-[#FBBF24]/20 to-[#FBBF24]/60",
        statusLine:
          "Revoked by the issuing organization — this credential is no longer valid for reliance.",
        watermark: { text: "REVOKED", color: "text-[#FBBF24]/10 border-[#FBBF24]/20" },
      };
    case "DOCUMENT_ALTERED":
      return {
        label: "FILE MISMATCH",
        icon: "warning",
        badgeClass:
          "border-[#F87171]/40 bg-[#F87171]/10 text-[#F87171]",
        borderClass: "border-[#F87171]/35",
        accentLine: "from-[#F87171]/60 via-[#F87171]/25 to-[#F87171]/60",
        statusLine:
          "The official record exists, but the checked PDF file's SHA-256 fingerprint does not match.",
        watermark: { text: "ALTERED PDF", color: "text-[#F87171]/10 border-[#F87171]/20" },
      };
    default:
      return {
        label: "TAMPERED",
        icon: "gpp_maybe",
        badgeClass:
          "border-[#F87171]/40 bg-[#F87171]/10 text-[#F87171]",
        borderClass: "border-[#F87171]/40",
        accentLine: "from-[#F87171]/70 via-[#F87171]/30 to-[#F87171]/70",
        statusLine:
          "Signature verification failed — this database record has been altered and must not be trusted.",
        watermark: { text: "DO NOT TRUST", color: "text-[#F87171]/10 border-[#F87171]/20" },
      };
  }
}

export function CertificatePreviewCard({ cert, result, revokedReason, onCopyLink }) {
  if (!cert) return null;

  const ui = getStatusOverlay(result);

  return (
    <section
      aria-label="Certificate preview"
      className={`relative overflow-hidden rounded-xl border ${ui.borderClass} bg-[#111113] p-1.5 shadow-lg`}
    >
      {/* Inner framed credential sheet */}
      <div className="relative overflow-hidden rounded-lg border border-[#27272A] bg-gradient-to-b from-[#18181B] to-[#111113] p-5 sm:p-7">
        {/* Top subtle hairline accent */}
        <div
          className={`pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r ${ui.accentLine}`}
          aria-hidden="true"
        />

        {/* Diagonal watermark for revoked / tampered / altered */}
        {ui.watermark && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden"
          >
            <span
              className={`-rotate-12 select-none rounded-lg border-4 px-5 py-1 font-mono text-2xl font-bold tracking-[0.25em] sm:text-4xl ${ui.watermark.color}`}
            >
              {ui.watermark.text}
            </span>
          </div>
        )}

        {/* Header: Issuer + Seal */}
        <div className="relative flex flex-wrap items-start justify-between gap-3 border-b border-[#27272A] pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#27272A] bg-[#09090B] text-[#60A5FA]">
              <Icon name="verified_user" className="h-5 w-5" />
            </div>
            <div>
              <p className="font-mono text-[11px] uppercase tracking-wider text-[#A1A1AA]">
                Official Credential
              </p>
              <p className="text-sm font-semibold text-[#FAFAFA]">
                {cert.issuer}
              </p>
            </div>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-xs font-medium ${ui.badgeClass}`}
          >
            <Icon name={ui.icon} className="h-3.5 w-3.5" />
            <span>{ui.label}</span>
          </span>
        </div>

        {/* Center Certificate Statement */}
        <div className="relative py-5 sm:py-6">
          <p className="text-xs uppercase tracking-widest text-[#A1A1AA]">
            This certifies that
          </p>
          <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
            <h2 className="text-2xl font-bold tracking-tight text-[#FAFAFA] sm:text-3xl">
              {cert.holder}
            </h2>
            <span className="font-mono text-[11px] text-[#A1A1AA]">
              (last name masked for privacy)
            </span>
          </div>

          <p className="mt-4 text-sm text-[#A1A1AA]">
            has been awarded the credential
          </p>
          <p className="mt-1 text-lg font-semibold text-[#FAFAFA] sm:text-xl">
            {cert.title}
          </p>
          <p className="mt-1 text-sm font-medium text-[#60A5FA]">
            {cert.eventName}
          </p>

          {/* Coursera-style 5-6 line credential explanation */}
          <div className="mt-5 space-y-2 rounded-lg border border-[#27272A] bg-[#09090B]/70 p-4 text-xs leading-relaxed text-[#A1A1AA] sm:text-sm">
            <p>
              <span className="font-medium text-[#FAFAFA]">What it is for:</span>{" "}
              Confirms verified achievement and official recognition under{" "}
              <span className="text-[#FAFAFA]">{cert.eventName}</span>.
            </p>
            <p>
              <span className="font-medium text-[#FAFAFA]">Issuing authority:</span>{" "}
              Issued by <span className="text-[#FAFAFA]">{cert.issuer}</span> on{" "}
              <span className="tabular-nums text-[#FAFAFA]">{cert.issueDate}</span>.
            </p>
            <p>
              <span className="font-medium text-[#FAFAFA]">Cryptographic proof:</span>{" "}
              Signed with a non-exportable ECDSA P-256 key inside AWS KMS and pinned to the original PDF&apos;s SHA-256 fingerprint.
            </p>
            <p>
              <span className="font-medium text-[#FAFAFA]">Credential status:</span>{" "}
              {ui.statusLine}
              {result === "REVOKED" && revokedReason ? ` Reason: ${revokedReason}.` : ""}
            </p>
            <p>
              <span className="font-medium text-[#FAFAFA]">Privacy notice:</span>{" "}
              Full PDF files remain private with the issuing organization; anyone holding the PDF can verify its exact byte fingerprint below.
            </p>
          </div>
        </div>

        {/* Footer metadata & share button */}
        <div className="relative flex flex-wrap items-center justify-between gap-3 border-t border-[#27272A] pt-4 text-xs">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[#A1A1AA]">
            <span>
              Credential ID:{" "}
              <code className="font-mono text-[#FAFAFA]">{cert.certId}</code>
            </span>
            <span>
              Issued:{" "}
              <span className="tabular-nums text-[#FAFAFA]">{cert.issueDate}</span>
            </span>
          </div>

          {onCopyLink && (
            <button
              type="button"
              onClick={onCopyLink}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#27272A] bg-[#09090B] px-3 py-1.5 font-medium text-[#FAFAFA] transition-colors hover:bg-[#27272A]"
            >
              <Icon name="content_copy" className="h-3.5 w-3.5 text-[#60A5FA]" />
              <span>Copy verification link</span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
