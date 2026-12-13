// Emerald (#34D399) is strictly reserved for verified certificates only.
const BADGE_STYLES = {
  verified: "border-[#34D399]/35 bg-[#34D399]/10 text-[#34D399]",
  invalid: "border-[#F87171]/35 bg-[#F87171]/10 text-[#F87171]",
  pending: "border-[#FBBF24]/35 bg-[#FBBF24]/10 text-[#FBBF24]",
  neutral: "border-[#27272A] bg-[#18181B] text-[#A1A1AA]",
};

export function Badge({ children, tone = "neutral", className = "" }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${BADGE_STYLES[tone] || BADGE_STYLES.neutral} ${className}`}
    >
      {children}
    </span>
  );
}
