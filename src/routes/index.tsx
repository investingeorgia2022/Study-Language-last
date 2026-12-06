import { useT, translate } from "@/lib/i18n";
import { createFileRoute, Link, ClientOnly } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { ArrowRight, AudioLines, BookOpenText, Brain, Eye, ShieldCheck, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";

const Hero3D = lazy(() => import("@/components/lv/Hero3D"));

export const Route = createFileRoute("/")({
  head: ({ match }) => ({
    meta: [
      { title: translate(match.context.uiLang, "LinguaVision — თარგმანი ყოველი სიტყვის ზემოთ") },
      { name: "description", content: "Read Hebrew and English with the Georgian meaning of each word shown right above it." },
      { property: "og:title", content: translate(match.context.uiLang, "LinguaVision — თარგმანი ყოველი სიტყვის ზემოთ") },
      { property: "og:description", content: "Read Hebrew and English with the Georgian meaning of each word shown right above it." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const features = [
  { icon: Eye, title: "სიტყვა-სიტყვით", text: "აქტიური სიტყვის ქართული თარგმანი ჩნდება პირდაპირ მის ზემოთ და მიჰყვება კითხვას." },
  { icon: AudioLines, title: "აუდიო და ვიზუალური კითხვა", text: "ხმამაღალი კითხვა ან ავტომატური წინსვლა 0.5x–2x სიჩქარით, ხმის გარეშეც." },
  { icon: Brain, title: "სპეისდ რეპეტიცია", text: "შეინახე სიტყვები და გაიმეორე SM-2 მეთოდით, სწორ დროს." },
  { icon: WifiOff, title: "ოფლაინ ლექსიკონი", text: "ჩაშენებული ლექსიკონი და ქეში მუშაობს ინტერნეტის გარეშეც." },
  { icon: ShieldCheck, title: "გამჭვირვალე წყარო", text: "ყოველთვის ჩანს: ლექსიკონი თუ AI. თარგმანს არასოდეს ვიგონებთ." },
  { icon: BookOpenText, title: "עברית · ქართული · English", text: "RTL და LTR, ნიქუდი, შერეული ტექსტები — სწორად." },
];

function Index() {
  const t = useT();
  return (
    <main className="relative overflow-hidden">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,color-mix(in_oklab,var(--accent)_25%,transparent),transparent_60%)]" />
      <section className="relative mx-auto grid max-w-6xl items-center gap-6 px-4 pt-10 pb-16 md:grid-cols-2 md:pt-16">
        <div className="relative z-10 min-w-0 text-center">
          <p className="mx-auto mb-4 inline-flex max-w-full items-center justify-center gap-2 rounded-full glass px-3 py-1 text-xs text-muted-foreground">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-verified" /> <span>{t("עברית → ქართული · English → ქართული")}</span>
          </p>
          <h1 className="font-display text-4xl font-extrabold leading-[1.15] tracking-normal sm:text-5xl md:text-6xl lg:text-7xl">
            {t("კითხულობ —")} <span className="text-gold">{t("გესმის.")}</span>
          </h1>
          <p className="mx-auto mt-5 max-w-md text-lg text-muted-foreground">
            {t("ჩასვი ებრაული, ინგლისური ან ქართული ტექსტი. LinguaVision თითოეული სიტყვის თარგმანს აჩვენებს მის ზემოთ, სანამ კითხულობ.")}
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row sm:flex-wrap">
            <Button asChild size="lg" className="w-full max-w-60 rounded-full bg-gold shadow-glow sm:w-auto">
              <Link to="/read">{t("დაიწყე კითხვა")} <ArrowRight className="rtl:-scale-x-100" /></Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="w-full max-w-60 rounded-full sm:w-auto">
              <Link to="/vocabulary">{t("ჩემი ლექსიკონი")}</Link>
            </Button>
          </div>
        </div>
        <div className="relative h-[380px] md:h-[560px]">
          <ClientOnly fallback={<div className="h-full w-full" />}>
            <Suspense fallback={<div className="h-full w-full" />}>
              <Hero3D />
            </Suspense>
          </ClientOnly>
        </div>
      </section>

      <section className="relative mx-auto max-w-6xl px-4 pb-24">
        <div className="mb-10 rounded-3xl glass p-6 md:p-10">
          <p className="mb-6 text-sm text-muted-foreground">{t("ასე გამოიყურება:")}</p>
          <p dir="rtl" className="text-center font-read text-3xl leading-[2.6] md:text-4xl">
            בְּרֵאשִׁית{" "}
            <span className="relative inline-block rounded-md bg-primary/20 px-1 ring-1 ring-primary">
              בָּרָא
              <span dir="ltr" className="absolute bottom-full left-1/2 mb-2 -translate-x-1/2 whitespace-nowrap rounded-lg bg-primary px-2 py-0.5 font-sans text-sm font-semibold text-primary-foreground shadow-glow">{t("შექმნა")}</span>
            </span>{" "}
            אֱלֹהִים
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map(({ icon: Icon, title, text }) => (
            <div key={title} className="group rounded-2xl glass p-6 transition-transform hover:-translate-y-1">
              <Icon className="mb-4 h-6 w-6 text-primary" />
              <h3 className="font-display text-xl font-semibold">{t(title)}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{t(text)}</p>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
