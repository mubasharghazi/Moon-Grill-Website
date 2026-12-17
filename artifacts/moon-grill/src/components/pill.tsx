import { STATUS_TONE, label } from "@/lib/format";
import { cn } from "@/lib/utils";

export function Pill({ value, className }: { value: string; className?: string }) {
  return (
    <span className={cn("inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap", STATUS_TONE[value] ?? "bg-muted text-foreground border-border", className)}>
      {label(value)}
    </span>
  );
}

export function Moon({ className }: { className?: string }) {
  return (
    <img
      src="/images/moon-grill-logo.png"
      alt="Moon Grill Family Restaurant Logo"
      className={cn("object-contain select-none", className)}
    />
  );
}
