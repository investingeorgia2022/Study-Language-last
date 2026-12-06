import { translate } from "@/lib/i18n";
import { ClientOnly, createFileRoute, Link } from "@tanstack/react-router";
import { fallback, zodValidator } from "@tanstack/zod-adapter";
import { useMemo, useState } from "react";
import { CalendarDays, Footprints, Languages, ListChecks, MapPin, Mic, PenLine, Shuffle, Sprout, TextCursorInput, TreeDeciduous, Volume2 } from "lucide-react";
import { z } from "zod";
import { Cloze, Pronounce, Quiz, Scramble } from "@/components/lv/practice/Exercises";
import { Alphabet, Roots } from "@/components/lv/practice/Guides";
import { BadgeGrid, Celebration, Hud } from "@/components/lv/practice/Hud";
import { PRACTICE_DECK, type DeckCard } from "@/lib/hebrew";
import { useT } from "@/lib/i18n";
import { useActiveProfile } from "@/lib/profiles";
import { earn, type Activity } from "@/lib/progress";
import { normalizeWord } from "@/lib/text";
import { useMyVocab } from "@/lib/vocab";
import { cn } from "@/lib/utils";

const TABS = [
  { id: "quiz", label: "ვიქტორინა", text: "4 სავარაუდო პასუხი", icon: ListChecks },
  { id: "scramble", label: "ასოების აწყობა", text: "შეადგინე სიტყვა", icon: Shuffle },
  { id: "cloze", label: "გამოტოვებული სიტყვა", text: "შეავსე წინადადება", icon: TextCursorInput },
  { id: "pronounce", label: "გამოთქმა", text: "ილაპარაკე მიკროფონში", icon: Mic },
  { id: "alphabet", label: "ანბანი და ნიკუდი", text: "ასოები და ხმოვნები", icon: Languages },
  { id: "roots", label: "ფესვები", text: "სიტყვათა ოჯახები", icon: Sprout },
] as const;
type TabId = (typeof TABS)[number]["id"];
const MORE = [
  { to: "/weekly", label: "კვირის თავი", text: "გეგმა შაბათამდე", icon: CalendarDays },
  { to: "/walk", label: "აუდიო გასეირნება", text: "ივარჯიშე ეკრანის გარეშე", icon: Footprints },
  { to: "/coach", label: "ხმამაღლა კითხვა", text: "მწვრთნელი გისმენს", icon: Volume2 },
  { to: "/write", label: "ასოების წერა", text: "გამოიყვანე თითით", icon: PenLine },
  { to: "/missions", label: "მისიები", text: "იპოვე ებრაული ირგვლივ", icon: MapPin },
  { to: "/tree", label: "ფესვების ხე", text: "იზრდება შენთან ერთად", icon: TreeDeciduous },
] as const;

export const Route = createFileRoute("/practice")({
  validateSearch: zodValidator(z.object({ tab: fallback(z.string(), "quiz").default("quiz") })),
  head: ({ match }) => ({
    meta: [
      { title: translate(match.context.uiLang, "პრაქტიკა — LinguaVision") },
      { name: "description", content: "Interactive Hebrew practice: word quiz, letter scramble, missing words, pronunciation trainer, alphabet and niqqud guide, and a root analyzer." },
      { property: "og:title", content: translate(match.context.uiLang, "პრაქტიკა — LinguaVision") },
      { property: "og:description", content: "Hebrew quizzes, pronunciation training, the alphabet with niqqud and word roots — with XP, streaks and badges." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PracticePage,
});

function PracticePage() {
  const t = useT();
  const { tab } = Route.useSearch();
  const active = TABS.find((x) => x.id === tab) ?? TABS[0];
  return (
    <main className="mx-auto max-w-5xl px-4 py-8 lg:px-8">
      <h1 className="font-display text-4xl font-bold tracking-tight md:text-5xl">
        {t("პრაქტიკის")} <span className="text-gold">{t("ცენტრი")}</span>
      </h1>
      <p className="mt-2 text-muted-foreground">{t("ივარჯიშე ებრაულში ყოველდღე: დააგროვე XP, შეინარჩუნე სერია და გახსენი ბეიჯები.")}</p>
      <ClientOnly fallback={<div aria-busy="true" className="mt-6 h-44 rounded-3xl luxury-card" />}>
        <Hub tab={active.id} />
      </ClientOnly>
    </main>
  );
}

function Hub({ tab }: { tab: TabId }) {
  const t = useT();
  const profile = useActiveProfile();
  const mine = useMyVocab(profile.id);
  const [gain, setGain] = useState<{ id: number; xp: number } | null>(null);
  const [won, setWon] = useState<string[]>([]);
  const own = mine.filter((v) => v.src === "he" && v.target === "ka" && v.meaning);
  const ownKey = own.map((v) => v.id).join("|");
  // Built-in words plus the learner's own saved Hebrew words.
  const deck = useMemo(() => {
    const seen = new Set(PRACTICE_DECK.map((c) => c.word));
    const extra: DeckCard[] = [];
    for (const v of own) {
      const word = normalizeWord(v.word);
      if (!word || seen.has(word)) continue;
      seen.add(word);
      extra.push({ word, pointed: v.word, meaning: v.meaning, ...(v.example ? { example: v.example } : {}) });
    }
    return [...PRACTICE_DECK, ...extra];
    // eslint-disable-next-line react-hooks/exhaustive-deps -- ownKey stands for the list contents
  }, [ownKey]);
  const onEarn = (act: Activity, xp: number) => {
    const unlocked = earn(profile.id, act, xp);
    if (xp > 0) setGain({ id: Date.now(), xp });
    if (unlocked.length) setWon(unlocked);
  };
  const current = TABS.find((x) => x.id === tab) ?? TABS[0];
  return (
    <>
      <div className="mt-6">
        <Hud pid={profile.id} gain={gain} />
      </div>
      <nav aria-label={t("სავარჯიშოები")} className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
        {TABS.map(({ id, label, text, icon: Icon }) => (
          <Link
            key={id}
            to="/practice"
            search={{ tab: id }}
            resetScroll={false}
            aria-current={id === tab ? "page" : undefined}
            className={cn(
              "press rounded-2xl p-3.5 text-start transition-all",
              id === tab
                ? "bg-gold text-primary-foreground shadow-glow"
                : "luxury-surface hover:border-primary/35",
            )}
          >
            <Icon className="h-5 w-5" />
            <span className="mt-2.5 block text-sm font-semibold leading-tight">{t(label)}</span>
            <span className={cn("mt-0.5 block text-xs", id === tab ? "opacity-85" : "text-muted-foreground")}>{t(text)}</span>
          </Link>
        ))}
      </nav>
      <section aria-label={t(current.label)} className="mt-5 rounded-3xl luxury-card p-5 md:p-7">
        <h2 className="mb-4 font-display text-2xl font-semibold">{t(current.label)}</h2>
        {tab === "quiz" && <Quiz deck={deck} onEarn={onEarn} />}
        {tab === "scramble" && <Scramble deck={deck} onEarn={onEarn} />}
        {tab === "cloze" && <Cloze deck={deck} onEarn={onEarn} />}
        {tab === "pronounce" && <Pronounce deck={deck} onEarn={onEarn} />}
        {tab === "alphabet" && <Alphabet onEarn={onEarn} />}
        {tab === "roots" && <Roots onEarn={onEarn} />}
      </section>
      {(tab === "quiz" || tab === "scramble" || tab === "pronounce") && (
        <p className="mt-2.5 text-xs text-muted-foreground">
          {t("სავარჯიშოებში")} {deck.length} {t("სიტყვაა: ჩაშენებული სია და შენს ლექსიკონში შენახული ებრაული სიტყვები.")}
        </p>
      )}
      <section className="mt-8">
        <h2 className="font-display text-2xl font-semibold">{t("მეტი თავგადასავალი")}</h2>
        <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {MORE.map(({ to, label, text, icon: Icon }) => (
            <li key={to}>
              <Link to={to} className="press block h-full rounded-2xl luxury-card p-4 transition-colors hover:border-primary/35">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-gold text-primary-foreground shadow-glow">
                  <Icon className="h-5 w-5" />
                </span>
                <span className="mt-3 block text-sm font-semibold leading-tight">{t(label)}</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">{t(text)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <BadgeGrid pid={profile.id} />
      {won.length > 0 && <Celebration badges={won} onClose={() => setWon([])} />}
    </>
  );
}
