export function Card({ children, className = "", ...props }) {
  return (
    <div
      className={`rounded-xl border border-[#27272A] bg-[#18181B] p-6 text-[#A1A1AA] ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
