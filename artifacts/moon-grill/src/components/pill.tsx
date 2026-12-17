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
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <circle cx="16" cy="16" r="15" fill="none" stroke="currentColor" strokeWidth="1.2" opacity=".5" />
      <path d="M20.5 6.5a10 10 0 1 0 5 13.6A8 8 0 0 1 20.5 6.5Z" fill="currentColor" />
    </svg>
  );
}
