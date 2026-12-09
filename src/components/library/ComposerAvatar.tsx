import Image from "next/image";
import { COMPOSER_PORTRAITS } from "@/data/composerPortraits";
import { cn } from "@/lib/utils";

/** A composer's portrait in a circle, or a monogram when there is none (folk tunes, uploads, lesser-known names). */
export function ComposerAvatar({ groupKey, name, size, className }: { groupKey: string; name: string; size: number; className?: string }) {
  const portrait = COMPOSER_PORTRAITS[groupKey];
  const words = name.split(/\s+/).filter(Boolean);
  const initial = (words[words.length - 1] ?? "?").charAt(0).toUpperCase();

  return (
    <span
      aria-hidden="true"
      style={{ width: size, height: size, fontSize: size * 0.42 }}
      className={cn("flex shrink-0 items-center justify-center overflow-hidden rounded-full border bg-tray font-serif text-muted-foreground", className)}
    >
      {portrait ? (
        // Portraits are tall: keep the face, which sits in the upper part.
        <Image src={`/composers/${portrait.file}`} alt="" width={size * 2} height={size * 2} className="size-full object-cover object-[50%_22%]" />
      ) : (
        initial
      )}
    </span>
  );
}
