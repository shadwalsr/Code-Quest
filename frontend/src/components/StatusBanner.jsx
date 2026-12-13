import { Icon } from "./ui/Icon.jsx";

const BANNER_CONFIG = {
  VALID: {
    border: "border-[#34D399]/40",
    bg: "bg-[#34D399]/10",
    iconWrap: "bg-[#34D399] text-[#09090B]",
    accent: "text-[#34D399]",
    title: "Certificate Verified",
    description:
      "This certificate was issued by a trusted issuer and has not been changed.",
    icon: "verified",
  },
  REVOKED: {
    border: "border-[#FBBF24]/40",
    bg: "bg-[#FBBF24]/10",
    iconWrap: "bg-[#FBBF24]/20 border border-[#FBBF24]/50 text-[#FBBF24]",
    accent: "text-[#FBBF24]",
    title: "Certificate Revoked",
    description: "The issuer has withdrawn this certificate.",
    icon: "cancel",
  },
  DOCUMENT_ALTERED: {
    border: "border-[#F87171]/40",
    bg: "bg-[#F87171]/10",
    iconWrap: "bg-[#F87171]/20 border border-[#F87171]/50 text-[#F87171]",
    accent: "text-[#F87171]",
    title: "Document Integrity Check Failed",
    description:
      "The file you checked is different from the one the issuer issued.",
    icon: "warning",
  },
  RECORD_TAMPERED: {
    border: "border-[#F87171]/40",
    bg: "bg-[#F87171]/10",
    iconWrap: "bg-[#F87171]/20 border border-[#F87171]/50 text-[#F87171]",
    accent: "text-[#F87171]",
    title: "Certificate Record Integrity Failed",
    description:
      "The stored record failed its signature check. Do not trust this certificate.",
    icon: "gpp_maybe",
  },
  NOT_FOUND: {
    border: "border-[#27272A]",
    bg: "bg-[#18181B]",
    iconWrap: "bg-[#111113] border border-[#27272A] text-[#A1A1AA]",
    accent: "text-[#FAFAFA]",
    title: "Certificate Not Found",
    description:
      "No certificate with this ID was issued through Real Paper.",
    icon: "search_off",
  },
};

export function StatusBanner({ result = "NOT_FOUND" }) {
  const cfg = BANNER_CONFIG[result] || BANNER_CONFIG.NOT_FOUND;

  return (
    <section
      role="status"
      className={`flex items-start gap-4 rounded-xl border p-5 md:p-6 ${cfg.border} ${cfg.bg}`}
    >
      <span
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${cfg.iconWrap}`}
      >
        <Icon name={cfg.icon} className="h-5 w-5" />
      </span>
      <div className="flex flex-col gap-1">
        <h2 className={`text-lg font-semibold ${cfg.accent}`}>{cfg.title}</h2>
        <p className="text-sm text-[#A1A1AA]">{cfg.description}</p>
      </div>
    </section>
  );
}
