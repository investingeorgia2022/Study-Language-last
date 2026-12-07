import { translate } from "@/lib/i18n";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import { THEME_SCRIPT } from "../lib/theme";
import { LANG_SCRIPT, LangProvider, readLangCookie, useT } from "../lib/i18n";
import { getUiLang } from "../lib/i18n.functions";
import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { SiteHeader } from "../components/lv/SiteHeader";
import { BottomNav } from "../components/lv/BottomNav";
import { startAuth } from "../lib/auth";
import { Toaster } from "../components/ui/sonner";

function NotFoundComponent() {
  const t = useT();
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">{t("გვერდი ვერ მოიძებნა")}</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          {t("გვერდი, რომელსაც ეძებ, არ არსებობს ან გადატანილია.")}
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            {t("მთავარზე დაბრუნება")}
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  const t = useT();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          {t("გვერდი ვერ ჩაიტვირთა")}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {t("რაღაც შეცდომა მოხდა. სცადე თავიდან ან დაბრუნდი მთავარ გვერდზე.")}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            {t("თავიდან ცდა")}
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            {t("მთავარზე დაბრუნება")}
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  // The interface language comes from a cookie, so the server already renders in it.
  beforeLoad: async () => ({ uiLang: typeof window === "undefined" ? await getUiLang() : readLangCookie(document.cookie) }),
  head: ({ match }) => ({
    // Replace these placeholders with the app's name and description when first building the app.
    // Each content route, / included, must still set its own head(). Never add og:image or
    // twitter:image here: every page without its own would inherit the root's preview image.
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: translate(match.context.uiLang, "LinguaVision — წაიკითხე და ისწავლე") },
      { name: "description", content: "Word-by-word Georgian translation while you read Hebrew and English." },
      { name: "author", content: "Lovable" },
      { property: "og:title", content: "LinguaVision" },
      { property: "og:description", content: "Word-by-word Georgian translation while you read Hebrew and English." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:site", content: "@Lovable" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,600;9..144,800&family=Frank+Ruhl+Libre:wght@400;600&family=Inter:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700&family=Noto+Sans+Georgian:wght@400;600&family=Noto+Serif+Georgian:wght@400;600&family=Noto+Sans+Hebrew:wght@400;600&family=Gveret+Levin&display=swap",
      },
      { rel: "icon", href: "/favicon.png", type: "image/png" },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
    ],
    scripts: [{ children: THEME_SCRIPT }, { children: LANG_SCRIPT }],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="ka" className="dark" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient, uiLang } = Route.useRouteContext();
  const router = useRouter();
  useEffect(() => startAuth((event) => {
    void router.invalidate();
    if (event !== "SIGNED_OUT") void queryClient.invalidateQueries();
  }), [router, queryClient]);

  return (
    <QueryClientProvider client={queryClient}>
      <LangProvider initial={uiLang}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <SiteHeader />
      <div className="min-h-screen pb-[calc(5.25rem+env(safe-area-inset-bottom))] md:pb-0 lg:ps-60">
        <Outlet />
      </div>
      <BottomNav />
      <Toaster position="top-center" />
      </LangProvider>
    </QueryClientProvider>
  );
}
