export function EmptyState({ title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#27272A] bg-[#18181B]/60 px-6 py-12 text-center">
      <h3 className="text-base font-medium text-[#FAFAFA]">{title}</h3>
      {description && (
        <p className="mt-1.5 max-w-sm text-sm text-[#A1A1AA]">{description}</p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
