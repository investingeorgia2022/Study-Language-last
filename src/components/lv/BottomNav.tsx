import { Link } from "@tanstack/react-router";
import { useT } from "@/lib/i18n";
import { ArrowLeftRight, BookMarked, BookOpen, Dumbbell, Home, Library, MonitorSmartphone, ScrollText } from "lucide-react";

const items = [
  { to: "/", label: "მთავარი", icon: Home },
  { to: "/read", label: "კითხვა", icon: BookOpen },
  { to: "/practice", label: "პრაქტიკა", icon: Dumbbell },
  { to: "/library", label: "ბიბლიოთეკა", icon: ScrollText },
  { to: "/circles", label: "კლუბები", icon: BookMarked },
  { to: "/exchange", label: "გაცვლა", icon: ArrowLeftRight },
  { to: "/screen", label: "ეკრანი", icon: MonitorSmartphone },
  { to: "/vocabulary", label: "ლექსიკონი", icon: Library },
] as const;

/** Mobile bottom navigation; hidden from md up, where the header shows all links. */
export function BottomNav() {
  const t = useT();
  return (
    <nav aria-label={t("მთავარი ნავიგაცია")} className="fixed inset-x-0 bottom-0 z-40 px-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] md:hidden">
      <ul className="mx-auto grid max-w-md grid-cols-8 rounded-3xl glass p-1 shadow-glow">
        {items.map(({ to, label, icon: Icon }) => (
          <li key={to} className="min-w-0">
            <Link
              to={to}
              activeOptions={{ exact: to === "/" }}
              className="group flex flex-col items-center gap-0.5 rounded-2xl py-1 text-muted-foreground transition-colors data-[status=active]:text-foreground"
            >
              <span className="grid h-7 w-9 sm:h-8 sm:w-11 place-items-center rounded-full transition-all group-data-[status=active]:bg-gold group-data-[status=active]:text-primary-foreground group-data-[status=active]:shadow-glow">
                <Icon className="h-[17px] w-[17px]" />
              </span>
              <span className="max-w-full truncate text-[9px] sm:text-[10px] font-medium leading-tight">{t(label)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
