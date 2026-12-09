import { cn } from "@/lib/utils";

interface StatusBadgeProps {
  label: string;
  color?: string | null;
  className?: string;
}

function isValidHex(color: string | null | undefined): color is string {
  return Boolean(color && /^#[0-9A-Fa-f]{6}$/.test(color));
}

export function StatusBadge({ label, color, className }: StatusBadgeProps) {
  const hex = isValidHex(color) ? color : "#64748B";

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium",
        className
      )}
      style={{
        backgroundColor: `${hex}26`,
        color: "#0f172a",
        border: `1px solid ${hex}40`,
      }}
    >
      <span
        className="h-2 w-2 shrink-0 rounded-full"
        style={{ backgroundColor: hex }}
        aria-hidden="true"
      />
      <span>{label}</span>
    </span>
  );
}
