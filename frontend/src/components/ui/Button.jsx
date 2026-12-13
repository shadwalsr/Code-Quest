import { Spinner } from "./Spinner.jsx";

const VARIANTS = {
  primary:
    "bg-[#60A5FA] text-[#09090B] hover:bg-[#93C5FD] focus-visible:ring-[#60A5FA]",
  secondary:
    "bg-[#18181B] text-[#FAFAFA] border border-[#27272A] hover:bg-[#27272A] focus-visible:ring-[#60A5FA]",
  danger:
    "bg-[#F87171]/15 text-[#F87171] border border-[#F87171]/40 hover:bg-[#F87171]/25 focus-visible:ring-[#F87171]",
};

export function Button({
  children,
  variant = "primary",
  loading = false,
  disabled = false,
  type = "button",
  className = "",
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-[#09090B] disabled:cursor-not-allowed disabled:opacity-50 ${VARIANTS[variant] || VARIANTS.primary} ${className}`}
      {...props}
    >
      {loading && <Spinner size="sm" />}
      {children}
    </button>
  );
}
