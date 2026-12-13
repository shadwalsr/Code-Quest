import { useId } from "react";

export function Input({
  label,
  error,
  id,
  className = "",
  ...props
}) {
  const generatedId = useId();
  const inputId = id || generatedId;

  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label
          htmlFor={inputId}
          className="text-sm font-medium text-[#FAFAFA]"
        >
          {label}
        </label>
      )}
      <input
        id={inputId}
        className={`w-full rounded-lg border bg-[#111113] px-3.5 py-2.5 text-sm text-[#FAFAFA] placeholder-[#71717A] transition-colors focus:outline-none focus:ring-2 focus:ring-[#60A5FA] ${
          error ? "border-[#F87171]" : "border-[#27272A] hover:border-[#3F3F46]"
        } ${className}`}
        {...props}
      />
      {error && (
        <p role="alert" className="text-xs text-[#F87171]">
          {error}
        </p>
      )}
    </div>
  );
}
