import { Link } from "@tanstack/react-router";
import { ArrowLeftRight, BookMarked, BookOpen, Dumbbell, GraduationCap, Home, Library, MonitorSmartphone, ScanText, ScrollText, Settings2, Users } from "lucide-react";
import { useT } from "@/lib/i18n";
import { LangSwitch } from "./LangSwitch";
import { ThemeToggle } from "./ThemeToggle";

const primaryLinks = [
  { to: "/", label: "მთავარი", icon: Home },
  { to: "/read", label: "კითხვა", icon: BookOpen },
  { to: "/vocabulary", label: "ლექსიკონი", icon: Library },
  { to: "/practice", label: "პრაქტიკა", icon: Dumbbell },
  { to: "/library", label: "ბიბლიოთეკა", icon: ScrollText },
  { to: "/teacher", label: "მასწავლებელი", icon: GraduationCap },
  { to: "/family", label: "ოჯახი", icon: Users },
] as const;

const secondaryLinks = [
  { to: "/circles", label: "კლუბები", icon: BookMarked },
  { to: "/exchange", label: "გაცვლა", icon: ArrowLeftRight },
  { to: "/scan", label: "სკანირება", icon: ScanText },
  { to: "/screen", label: "ეკრანი", icon: MonitorSmartphone },
  { to: "/settings", label: "პარამეტრები", icon: Settings2 },
] as const;

const allLinks = [...primaryLinks, ...secondaryLinks];

// On phones the bottom bar carries the main links; the top bar keeps the rest.
const MOBILE = new Set<string>(["/scan", "/teacher", "/family", "/settings"]);

export function SiteHeader() {
  const t = useT();
  return (
    <>
      {/* Desktop luxury sidebar navigation (lg and up) */}
      <aside
        aria-label={t("მთავარი ნავიგაცია")}
        className="fixed inset-y-0 start-0 z-40 hidden w-60 flex-col border-e border-border bg-sidebar/95 backdrop-blur-xl lg:flex"
      >
        <div className="flex h-16 items-center gap-3 border-b border-border px-5">
          <Link to="/" className="flex min-w-0 items-center gap-2.5">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-gold font-display text-base font-extrabold text-primary-foreground shadow-glow">
              {t("ლ")}
            </span>
            <span className="truncate font-display text-lg font-semibold tracking-tight text-foreground">
              LinguaVision
            </span>
          </Link>
        </div>

        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
          <div className="space-y-1">
            {primaryLinks.map(({ to, label, icon: Icon }) => (
              <Link
                key={to}
                to={to}
                activeOptions={{ exact: to === "/" }}
                className="group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors duration-150 hover:bg-secondary/70 hover:text-foreground data-[status=active]:bg-secondary data-[status=active]:text-foreground data-[status=active]:shadow-[inset_0_0_0_1px_var(--border)]"
              >
                <Icon className="h-4 w-4 shrink-0 text-subtle transition-colors group-hover:text-foreground group-data-[status=active]:text-primary" />
                <span className="truncate">{t(label)}</span>
              </Link>
            ))}
          </div>

          <div className="border-t border-border pt-4 space-y-1">
            {secondaryLinks.map(({ to, label, icon: Icon }) => (
              <Link
                key={to}
                to={to}
                activeOptions={{ exact: false }}
                className="group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors duration-150 hover:bg-secondary/70 hover:text-foreground data-[status=active]:bg-secondary data-[status=active]:text-foreground data-[status=active]:shadow-[inset_0_0_0_1px_var(--border)]"
              >
                <Icon className="h-4 w-4 shrink-0 text-subtle transition-colors group-hover:text-foreground group-data-[status=active]:text-primary" />
                <span className="truncate">{t(label)}</span>
              </Link>
            ))}
          </div>
        </nav>

        <div className="flex items-center justify-between gap-2 border-t border-border px-4 py-3">
          <LangSwitch />
          <ThemeToggle />
        </div>
      </aside>

      {/* Mobile & Tablet compact sticky top header (hidden on lg desktop) */}
      <header className="sticky top-0 z-40 border-b border-border bg-sidebar/90 backdrop-blur-xl lg:hidden">
        <div className="mx-auto flex h-12 max-w-6xl items-center justify-between gap-2 px-3 sm:gap-3 sm:px-4">
          <Link to="/" className="flex shrink-0 items-center gap-2">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-gold font-display text-base font-extrabold text-primary-foreground shadow-glow">
              {t("ლ")}
            </span>
            <span className="whitespace-nowrap font-display text-base font-semibold tracking-tight sm:text-lg">
              LinguaVision
            </span>
          </Link>
          <nav className="flex min-w-0 items-center gap-0.5 sm:gap-1">
            {allLinks.map(({ to, label, icon: Icon }) => (
              <Link
                key={to}
                to={to}
                aria-label={t(label)}
                activeOptions={{ exact: to === "/" }}
                title={t(label)}
                className={`${MOBILE.has(to) ? "flex" : "hidden md:flex"} items-center gap-1.5 rounded-xl px-2 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-secondary/70 hover:text-foreground data-[status=active]:bg-secondary data-[status=active]:text-primary`}
              >
                <Icon className="h-4 w-4 shrink-0" />
              </Link>
            ))}
            <LangSwitch />
            <ThemeToggle />
          </nav>
        </div>
      </header>
    </>
  );
}
