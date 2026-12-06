import { Link } from "@tanstack/react-router";
import { ArrowLeftRight, BookMarked, BookOpen, Dumbbell, GraduationCap, Home, Library, MonitorSmartphone, ScanText, ScrollText, Settings2, Users } from "lucide-react";
import { useT } from "@/lib/i18n";
import { LangSwitch } from "./LangSwitch";
import { ThemeToggle } from "./ThemeToggle";

const links = [
  { to: "/", label: "მთავარი", icon: Home },
  { to: "/read", label: "კითხვა", icon: BookOpen },
  { to: "/library", label: "ბიბლიოთეკა", icon: ScrollText },
  { to: "/circles", label: "კლუბები", icon: BookMarked },
  { to: "/scan", label: "სკანირება", icon: ScanText },
  { to: "/screen", label: "ეკრანი", icon: MonitorSmartphone },
  { to: "/vocabulary", label: "ლექსიკონი", icon: Library },
  { to: "/practice", label: "პრაქტიკა", icon: Dumbbell },
  { to: "/exchange", label: "გაცვლა", icon: ArrowLeftRight },
  { to: "/teacher", label: "მასწავლებელი", icon: GraduationCap },
  { to: "/family", label: "ოჯახი", icon: Users },
  { to: "/settings", label: "პარამეტრები", icon: Settings2 },
] as const;
// On phones the bottom bar carries the main links; the header keeps the rest.
const MOBILE = new Set<string>(["/scan", "/teacher", "/family", "/settings"]);

export function SiteHeader() {
  const t = useT();
  return (
    <header className="sticky top-0 z-40 glass border-x-0 border-t-0">
      <div className="mx-auto flex h-11 max-w-6xl items-center 2xl:max-w-[1500px] justify-between gap-2 px-3 sm:gap-3 sm:px-4">
        <Link to="/" className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-gold font-display text-base font-extrabold text-primary-foreground">{t("ლ")}</span>
          <span className="whitespace-nowrap font-display text-base font-semibold sm:text-lg tracking-tight">LinguaVision</span>
        </Link>
        <nav className="flex min-w-0 items-center gap-0 sm:gap-1">
          {links.map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              aria-label={t(label)}
              activeOptions={{ exact: to === "/" }}
              title={t(label)}
              className={`${MOBILE.has(to) ? "flex" : "hidden md:flex"} items-center gap-1.5 rounded-full px-1.5 py-1.5 sm:px-2.5 text-sm text-muted-foreground transition-colors hover:text-foreground data-[status=active]:bg-secondary data-[status=active]:text-foreground`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="hidden 2xl:inline">{t(label)}</span>
            </Link>
          ))}
          <LangSwitch />
          <ThemeToggle />
        </nav>
      </div>
    </header>
  );
}
