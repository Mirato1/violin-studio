import Link from "next/link";
import { BookOpen, GraduationCap, House, Layers, Library, Piano, Timer, TrendingUp } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Wordmark } from "@/components/brand/Logo";
import { NavLink } from "./NavLink";
import { LanguageToggle } from "./LanguageToggle";
import { NotationToggle } from "./NotationToggle";
import { QuickTools } from "./QuickTools";
import { ThemeToggle } from "./ThemeToggle";
import { VolumeControl } from "./VolumeControl";

const iconProps = { className: "size-[18px]", strokeWidth: 1.6, "aria-hidden": true } as const;

export async function SiteHeader() {
  const t = await getTranslations("Header");

  return (
    <header className="flex flex-wrap items-center gap-x-6 gap-y-1 border-b px-4 py-2.5 sm:px-8">
      <Link href="/" aria-label={t("home")} className="text-foreground">
        <Wordmark />
      </Link>
      {/* `npm run dev:sandbox`: say so, so the sandbox is never mistaken for the real data. */}
      {process.env.NEXT_PUBLIC_SANDBOX === "1" && (
        <span title={t("sandboxHint")} className="-ml-3 rounded-full border border-warn px-2.5 py-0.5 font-mono text-[11px] tracking-wide text-warn uppercase">
          {t("sandbox")}
        </span>
      )}

      <nav aria-label={t("nav")} className="flex flex-wrap items-center">
        <NavLink href="/">
          <House {...iconProps} />
          {t("start")}
        </NavLink>
        <NavLink href="/library">
          <Library {...iconProps} />
          {t("library")}
        </NavLink>
        <NavLink href="/flashcards">
          <Layers {...iconProps} />
          {t("reading")}
        </NavLink>
        <NavLink href="/theory">
          <GraduationCap {...iconProps} />
          {t("theory")}
        </NavLink>
        <NavLink href="/reference">
          <BookOpen {...iconProps} />
          {t("reference")}
        </NavLink>
        <NavLink href="/piano">
          <Piano {...iconProps} />
          {t("piano")}
        </NavLink>
        <NavLink href="/tools">
          <Timer {...iconProps} />
          {t("tools")}
        </NavLink>
        <NavLink href="/progress">
          <TrendingUp {...iconProps} />
          {t("progress")}
        </NavLink>
      </nav>

      <div className="ml-auto flex items-center gap-1">
        <NotationToggle
          label={t("notation")}
          abc={t("notationAbc")}
          solfege={t("notationSolfege")}
        />
        <QuickTools />
        <VolumeControl />
        <LanguageToggle label={t("language")} />
        <ThemeToggle label={t("toggleTheme")} />
      </div>
    </header>
  );
}
