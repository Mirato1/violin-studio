import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Each area of the app has its own hue, used sparingly: the mark beside a page title, a figure, a chip. */
export type Section = "home" | "library" | "reading" | "theory" | "reference" | "piano" | "tools" | "progress";

/**
 * The frame every page shares: full width up to a wide desktop, tight vertical rhythm.
 * Inside it `text-section`, `bg-section`, `border-section` and `bg-section-soft` follow the page's hue.
 */
export function PageShell({ section, className, children }: { section: Section; className?: string; children: ReactNode }) {
  return (
    <div data-section={section} className={cn("mx-auto flex w-full max-w-[1760px] flex-col gap-5 px-4 py-6 sm:px-8", className)}>
      {children}
    </div>
  );
}

/**
 * One compact header row: the title with its section mark, a one-line description beside it on wide
 * screens, and the page's own controls (tabs, an import button) at the right end.
 */
export function PageHeader({ title, description, children }: { title: string; description?: ReactNode; children?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end gap-x-8 gap-y-3 border-b pb-4">
      <h1 className="flex items-center gap-3 font-serif text-4xl leading-none tracking-tight sm:text-5xl">
        <span aria-hidden="true" className="h-8 w-1.5 rounded-full bg-section sm:h-10" />
        {title}
      </h1>
      {description && <p className="max-w-2xl min-w-0 flex-1 basis-80 text-sm leading-relaxed text-muted-foreground">{description}</p>}
      {children && <div className="ml-auto flex flex-wrap items-center gap-3">{children}</div>}
    </header>
  );
}

/** A bordered surface for one block of a multi-column page. */
export function Panel({
  title,
  aside,
  className,
  children,
  ...rest
}: {
  title?: ReactNode;
  /** Small content at the right end of the title row: a count, a toggle. */
  aside?: ReactNode;
  className?: string;
  children: ReactNode;
} & Omit<React.ComponentProps<"section">, "title">) {
  return (
    <section {...rest} className={cn("flex min-w-0 flex-col gap-3 rounded-lg border bg-sheet p-4 sm:p-5", className)}>
      {(title || aside) && (
        <div className="flex items-center gap-3">
          {title && <h2 className="font-serif text-2xl leading-tight">{title}</h2>}
          {aside && <div className="ml-auto flex items-center gap-2">{aside}</div>}
        </div>
      )}
      {children}
    </section>
  );
}
