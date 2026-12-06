import { useUiLang, useT, translate } from "@/lib/i18n";
import { ClientOnly, createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Brain, Check, Search, ShieldCheck, Sparkles, Trash2, Volume2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { grade, removeWord, updateWord, useMyVocab, type VocabEntry } from "@/lib/vocab";
import { useActiveProfile } from "@/lib/profiles";
import { canSpeak, speak } from "@/lib/speech";
import { cn } from "@/lib/utils";
import { VoiceRecorder } from "@/components/lv/VoiceRecorder";
import { StoryGenerator } from "@/components/lv/StoryGenerator";
import { sayWord } from "@/lib/voice";

export const Route = createFileRoute("/vocabulary")({
  head: ({ match }) => ({
    meta: [
      { title: translate(match.context.uiLang, "ლექსიკონი — LinguaVision") },
      { name: "description", content: "Your saved words with spaced-repetition review." },
      { property: "og:title", content: translate(match.context.uiLang, "ლექსიკონი — LinguaVision") },
      { property: "og:description", content: "Your saved words with spaced-repetition review." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: VocabPage,
});

const STATUS = { new: "ახალი", learning: "ვსწავლობ", known: "ვიცი" } as const;

function VocabPage() {
  const t = useT();
  const { lang } = useUiLang();
  const profile = useActiveProfile();
  const vocab = useMyVocab(profile.id);
  const due = vocab.filter((v) => v.due <= Date.now() && v.status !== "known");
  return (
    <main className="mx-auto max-w-5xl px-4 py-8 lg:px-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-4xl font-bold tracking-tight md:text-5xl">
            {lang === "ka" ? (
              <>
                {t("ჩემი")} <span className="text-gold">{t("ლექსიკონი")}</span>
              </>
            ) : (
              t("ჩემი ლექსიკონი")
            )}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {t(profile.name)} · <span className="tabular-nums text-foreground">{vocab.length}</span> {t("სიტყვა ·")}{" "}
            <span className="tabular-nums text-primary">{due.length}</span> {t("გასამეორებელი")}
          </p>
        </div>
      </div>
      <Tabs defaultValue="review">
        <TabsList className="h-auto w-full flex-wrap justify-start gap-1.5 rounded-2xl p-1.5">
          <TabsTrigger value="review" className="gap-1.5 rounded-xl px-4 py-2">
            <Brain className="h-4 w-4" /> {t("გამეორება")}
          </TabsTrigger>
          <TabsTrigger value="list" className="rounded-xl px-4 py-2">
            {t("ყველა სიტყვა")}
          </TabsTrigger>
          <TabsTrigger value="story" className="gap-1.5 rounded-xl px-4 py-2">
            <Sparkles className="h-4 w-4" /> {t("AI მოთხრობა")}
          </TabsTrigger>
        </TabsList>
        <TabsContent value="review" className="mt-6">
          <Review due={due} empty={vocab.length === 0} />
        </TabsContent>
        <TabsContent value="list" className="mt-6">
          <WordList vocab={vocab} />
        </TabsContent>
        <TabsContent value="story" className="mt-6">
          <StoryGenerator vocab={vocab} />
        </TabsContent>
      </Tabs>
      {profile.kind === "parent" && (
        <div className="mt-8">
          <ClientOnly>
            <VoiceRecorder />
          </ClientOnly>
        </div>
      )}
    </main>
  );
}

function Empty() {
  const t = useT();
  return (
    <div className="rounded-3xl luxury-card p-10 text-center">
      <p className="text-muted-foreground">{t("ლექსიკონი ჯერ ცარიელია. კითხვისას დააჭირე „შენახვა ლექსიკონში“.")}</p>
      <Button asChild className="mt-5 rounded-full bg-gold px-6 shadow-glow">
        <Link to="/read">{t("კითხვაზე გადასვლა")}</Link>
      </Button>
    </div>
  );
}

function Review({ due, empty }: { due: VocabEntry[]; empty: boolean }) {
  const t = useT();
  const [revealed, setRevealed] = useState(false);
  const [done, setDone] = useState(0);
  if (empty) return <Empty />;
  const card = due[0];
  if (!card) {
    return (
      <div className="rounded-3xl luxury-card p-10 text-center">
        <p className="font-display text-2xl text-foreground">{t("ყველაფერი გამეორებულია ✨")}</p>
        <p className="mt-2 text-muted-foreground">
          {t("დღეს")} <span className="font-semibold tabular-nums text-primary">{done}</span>{" "}
          {t("სიტყვა გაიმეორე. შემდეგი გამეორება — როცა დრო მოვა.")}
        </p>
      </div>
    );
  }
  const rate = (q: number) => {
    grade(card.id, q);
    setRevealed(false);
    setDone((d) => d + 1);
  };
  return (
    <div className="mx-auto max-w-xl">
      <div className="mb-3 flex items-center justify-center gap-2 text-xs text-muted-foreground">
        <span className="rounded-full border border-border bg-secondary/70 px-3 py-1 tabular-nums">
          {t("დარჩა")} {due.length}
        </span>
      </div>
      <div className="relative min-h-72 rounded-3xl luxury-card p-8 text-center shadow-glow [perspective:1000px]">
        <p dir="auto" className="font-read text-5xl tracking-wide text-foreground">
          {card.word}
        </p>
        <Button
          size="icon"
          variant="outline"
          className="mt-3 rounded-full border-border/80 bg-secondary/70 hover:border-primary/40 hover:text-primary"
          aria-label={t("გამოთქმის მოსმენა")}
          onClick={() => void sayWord(card.word, VOICE[card.src])}
        >
          <Volume2 className="h-4 w-4" />
        </Button>
        {card.example && <ContextLine card={card} />}
        {revealed ? (
          <div className="mt-6 animate-bubble border-t border-border/60 pt-5">
            <p dir="auto" className="font-display text-3xl text-primary">
              {card.meaning}
            </p>
            {card.ctx && <p className="mt-1.5 text-sm text-muted-foreground">{card.ctx}</p>}
          </div>
        ) : (
          <Button className="mt-8 rounded-full px-6" variant="secondary" onClick={() => setRevealed(true)}>
            {t("პასუხის ნახვა")}
          </Button>
        )}
      </div>
      {revealed && (
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {[
            { q: 1, l: t("არ ვიცი") },
            { q: 3, l: t("რთული") },
            { q: 4, l: t("კარგი") },
            { q: 5, l: t("მარტივი") },
          ].map((b) => (
            <Button
              key={b.q}
              variant={b.q >= 4 ? "default" : "outline"}
              className={cn("h-11 rounded-xl font-medium", b.q >= 4 && "bg-gold shadow-glow")}
              onClick={() => rate(b.q)}
            >
              {b.l}
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}

const VOICE = { he: "he-IL", en: "en-US", ka: "ka-GE" } as const;
/** The sentence the word was saved from, with the word marked, and a button to hear it. */
function ContextLine({ card }: { card: VocabEntry }) {
  const t = useT();
  const text = card.example ?? "";
  const i = text.indexOf(card.word);
  return (
    <div className="mt-5 rounded-2xl border border-border/60 bg-background-alt/75 p-4 text-start">
      <p className="mb-1.5 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 text-xs text-muted-foreground">
        <span className="truncate">{t("სადაც ეს სიტყვა შეგხვდა")}</span>
        {canSpeak() && (
          <button
            type="button"
            aria-label={t("წინადადების მოსმენა")}
            className="rounded-full p-1 transition-colors hover:text-primary"
            onClick={() => speak(text, VOICE[card.src])}
          >
            <Volume2 className="h-4 w-4" />
          </button>
        )}
      </p>
      <p dir="auto" data-testid="word-context" className="line-clamp-3 font-read text-lg leading-relaxed">
        {i < 0 ? (
          text
        ) : (
          <>
            {text.slice(0, i)}
            <mark className="rounded bg-primary/25 px-1 text-foreground">{card.word}</mark>
            {text.slice(i + card.word.length)}
          </>
        )}
      </p>
    </div>
  );
}

function WordList({ vocab }: { vocab: VocabEntry[] }) {
  const t = useT();
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | VocabEntry["status"]>("all");
  const [editing, setEditing] = useState<string | null>(null);
  const [value, setValue] = useState("");
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return vocab.filter((v) => {
      if (statusFilter !== "all" && v.status !== statusFilter) return false;
      if (!s) return true;
      return v.word.toLowerCase().includes(s) || v.meaning.toLowerCase().includes(s);
    });
  }, [vocab, q, statusFilter]);
  if (!vocab.length) return <Empty />;
  return (
    <div>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 start-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("ძებნა…")} className="ps-10" />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(["all", "new", "learning", "known"] as const).map((key) => {
            const active = statusFilter === key;
            const label = key === "all" ? t("ყველა") : t(STATUS[key]);
            return (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(key)}
                className={cn(
                  "rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors",
                  active
                    ? "border-primary/40 bg-primary/15 text-primary"
                    : "border-border/70 bg-card/70 text-muted-foreground hover:text-foreground",
                )}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>
      <ul className="space-y-2.5">
        {list.map((v) => (
          <li key={v.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl luxury-card p-4 transition-colors hover:border-primary/25">
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span dir="auto" className="font-read text-2xl text-foreground">
                  {v.word}
                </span>
                {editing === v.id ? (
                  <span className="flex items-center gap-1">
                    <Input value={value} onChange={(e) => setValue(e.target.value)} className="h-8 w-48" autoFocus />
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label={t("შენახვა")}
                      onClick={() => {
                        if (value.trim()) updateWord(v.id, { meaning: value.trim() });
                        setEditing(null);
                      }}
                    >
                      <Check />
                    </Button>
                    <Button size="icon" variant="ghost" aria-label={t("გაუქმება")} onClick={() => setEditing(null)}>
                      <X />
                    </Button>
                  </span>
                ) : (
                  <button
                    dir="auto"
                    className="truncate text-base font-medium text-primary hover:underline"
                    onClick={() => {
                      setEditing(v.id);
                      setValue(v.meaning);
                    }}
                  >
                    {v.meaning}
                  </button>
                )}
              </div>
              {v.example && (
                <p dir="auto" className="mt-1 line-clamp-1 text-xs text-muted-foreground">
                  {v.example}
                </p>
              )}
              <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                {v.source === "dictionary" ? (
                  <span className="inline-flex items-center gap-1 text-verified">
                    <ShieldCheck className="h-3 w-3" />
                    {t("ლექსიკონი")}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-ai">
                    <Sparkles className="h-3 w-3" />
                    AI
                  </span>
                )}
                {v.pos && <span className="rounded-md bg-secondary/80 px-2 py-0.5 text-[11px]">{v.pos}</span>}
                <button
                  onClick={() =>
                    updateWord(v.id, v.status === "known" ? { status: "learning", due: Date.now() } : { status: "known" })
                  }
                  className={cn(
                    "rounded-full px-2.5 py-0.5 font-medium transition-colors",
                    v.status === "known" ? "bg-verified/15 text-verified" : "bg-secondary text-muted-foreground hover:text-foreground",
                  )}
                >
                  {t(STATUS[v.status])}
                </button>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <Button
                size="icon"
                variant="ghost"
                className="rounded-full text-muted-foreground hover:text-primary"
                aria-label={t("გამოთქმის მოსმენა")}
                onClick={() => void sayWord(v.word, VOICE[v.src])}
              >
                <Volume2 className="h-4 w-4" />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                className="rounded-full text-muted-foreground hover:text-destructive"
                aria-label={t("წაშლა")}
                onClick={() => removeWord(v.id)}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
