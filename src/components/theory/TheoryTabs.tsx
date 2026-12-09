"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

/** Switch between the reading drills under /theory. */
export function TheoryTabs({ label, names, fingers, rhythm }: { label: string; names: string; fingers: string; rhythm: string }) {
  const pathname = usePathname();
  const tabs = [
    { href: "/theory", text: names },
    { href: "/theory/fingers", text: fingers },
    { href: "/theory/rhythm", text: rhythm },
  ];
  return (
    <nav aria-label={label} className="flex self-start rounded-full border p-0.5">
      {tabs.map((tab) => {
        const active = pathname === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex h-9 items-center rounded-full px-4 text-[13px] whitespace-nowrap transition-colors",
              active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
            )}
          >
            {tab.text}
          </Link>
        );
      })}
    </nav>
  );
}
