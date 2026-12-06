import { Moon, Sun } from "lucide-react";
import { applyTheme, currentTheme } from "@/lib/theme";
import { useT } from "@/lib/i18n";

/** Switches between the dark and light look; both icons render and CSS shows the right one, so there is no hydration state. */
export function ThemeToggle() {
  const t = useT();
  return (
    <button
      type="button"
      aria-label={t("მუქი / ნათელი თემა")}
      title={t("მუქი / ნათელი თემა")}
      onClick={() => applyTheme(currentTheme() === "dark" ? "light" : "dark")}
      className="press grid h-8 w-8 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
    >
      <Sun className="hidden h-4 w-4 dark:block" />
      <Moon className="h-4 w-4 dark:hidden" />
    </button>
  );
}
