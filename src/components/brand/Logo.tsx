import { cn } from "@/lib/utils";

/**
 * Violin Studio mark: a violin f-hole drawn as a single stroke.
 * The upper terminal carries the annotation accent.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 32"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      aria-hidden="true"
      className={cn("h-8 w-6", className)}
    >
      <path d="M15.5 7.5C10 9.5 9.5 13.5 11.5 16S13.5 22.5 8.5 24.5" />
      <path d="M9.8 15.4H7.2M13.4 17h2.6" />
      <circle cx="16.5" cy="5.6" r="2.4" className="fill-annotation" stroke="none" />
      <circle cx="7.5" cy="26.4" r="2.4" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <LogoMark />
      <span className="font-serif text-[26px] leading-none">Violin Studio</span>
    </span>
  );
}
