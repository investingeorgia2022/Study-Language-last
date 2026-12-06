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
    <main className="mx-auto max-w-4xl px-4 py-10">
      <div className="mb-6 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-4xl font-bold tracking-tight md:text-5xl">{lang === "ka" ? <>{t("ჩემი")} <span className="text-gold">{t("ლექსიკონი")}</span></> : t("ჩემი ლექსიკონი")}</h1>
          <p className="mt-2 text-muted-foreground">{t(profile.name)} · {vocab.length} {t("სიტყვა ·")} {due.length} {t("გასამეორებელი")}</p>
        </div>
      </div>
      <Tabs defaultValue="review">
        <TabsList className="h-auto w-full flex-wrap justify-start gap-1">
          <TabsTrigger value="review"><Brain className="h-4 w-4" /> {t("გამეორება")}</TabsTrigger>
          <TabsTrigger value="list">{t("ყველა სიტყვა")}</TabsTrigger>
          <TabsTrigger value="story"><Sparkles className="h-4 w-4" /> {t("AI მოთხრობა")}</TabsTrigger>
        </TabsList>
        <TabsContent value="review" className="mt-6"><Review due={due} empty={vocab.length === 0} /></TabsContent>
        <TabsContent value="list" className="mt-6"><WordList vocab={vocab} /></TabsContent>
        <TabsContent value="story" className="mt-6"><StoryGenerator vocab={vocab} /></TabsContent>
      </Tabs>
      {profile.kind === "parent" && <div className="mt-8"><ClientOnly><VoiceRecorder /></ClientOnly></div>}
    </main>
  );
}

function Empty() {
  const t = useT();
  return (
    <div className="rounded-3xl glass p-10 text-center">
      <p className="text-muted-foreground">{t("ლექსიკონი ჯერ ცარიელია. კითხვისას დააჭირე „შენახვა ლექსიკონში“.")}</p>
      <Button asChild className="mt-4 rounded-full bg-gold"><Link to="/read">{t("კითხვაზე გადასვლა")}</Link></Button>
    </div>
  );
}

function Review({ due, empty }: { due: VocabEntry[]; empty: boolean }) {
  const t = useT();
  const [revealed, setRevealed] = useState(false);
  const [done, setDone] = useState(0);
  if (empty) return <Empty />;
  const card = due[0];
  if (!card) return <div className="rounded-3xl glass p-10 text-center"><p className="font-display text-2xl">{t("ყველაფერი გამეორებულია ✨")}</p><p className="mt-2 text-muted-foreground">{t("დღეს")} {done} {t("სიტყვა გაიმეორე. შემდეგი გამეორება — როცა დრო მოვა.")}</p></div>;
  const rate = (q: number) => { grade(card.id, q); setRevealed(false); setDone((d) => d + 1); };
  return (
    <div className="mx-auto max-w-lg">
      <p className="mb-3 text-center text-xs text-muted-foreground">{t("დარჩა")} {due.length}</p>
      <div className="relative min-h-72 rounded-3xl glass p-8 text-center shadow-glow [perspective:1000px]">
        <p dir="auto" className="font-read text-5xl">{card.word}</p>
        <Button size="icon" variant="ghost" className="mt-2" aria-label={t("გამოთქმის მოსმენა")} onClick={() => void sayWord(card.word, VOICE[card.src])}><Volume2 /></Button>
        {card.example && <ContextLine card={card} />}
        {revealed ? (
          <div className="mt-6 animate-bubble">
            <p dir="auto" className="font-display text-3xl text-primary">{card.meaning}</p>
            {card.ctx && <p className="mt-1 text-sm">{card.ctx}</p>}
          </div>
        ) : (
          <Button className="mt-8 rounded-full" variant="secondary" onClick={() => setRevealed(true)}>{t("პასუხის ნახვა")}</Button>
        )}
      </div>
      {revealed && (
        <div className="mt-4 grid grid-cols-4 gap-2">
          {[{ q: 1, l: t("არ ვიცი") }, { q: 3, l: t("რთული") }, { q: 4, l: t("კარგი") }, { q: 5, l: t("მარტივი") }].map((b) => (
            <Button key={b.q} variant={b.q >= 4 ? "default" : "outline"} onClick={() => rate(b.q)}>{b.l}</Button>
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
    <div className="mt-5 rounded-2xl bg-secondary/60 p-3 text-start">
      <p className="mb-1 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 text-xs text-muted-foreground">
        <span className="truncate">{t("სადაც ეს სიტყვა შეგხვდა")}</span>
        {canSpeak() && <button type="button" aria-label={t("წინადადების მოსმენა")} className="rounded-full p-1 hover:text-foreground" onClick={() => speak(text, VOICE[card.src])}><Volume2 className="h-4 w-4" /></button>}
      </p>
      <p dir="auto" data-testid="word-context" className="line-clamp-3 font-read text-lg leading-relaxed">
        {i < 0 ? text : <>{text.slice(0, i)}<mark className="rounded bg-primary/25 px-0.5 text-foreground">{card.word}</mark>{text.slice(i + card.word.length)}</>}
      </p>
    </div>
  );
}

function WordList({ vocab }: { vocab: VocabEntry[] }) {
  const t = useT();
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [value, setValue] = useState("");
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? vocab.filter((v) => v.word.toLowerCase().includes(s) || v.meaning.toLowerCase().includes(s)) : vocab;
  }, [vocab, q]);
  if (!vocab.length) return <Empty />;
  return (
    <div>
      <div className="relative mb-4">
        <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("ძებნა…")} className="pl-9" />
      </div>
      <ul className="space-y-2">
        {list.map((v) => (
          <li key={v.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl glass p-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline gap-x-3">
                <span dir="auto" className="font-read text-2xl">{v.word}</span>
                {editing === v.id ? (
                  <span className="flex items-center gap-1">
                    <Input value={value} onChange={(e) => setValue(e.target.value)} className="h-8 w-48" autoFocus />
                    <Button size="icon" variant="ghost" aria-label={t("შენახვა")} onClick={() => { if (value.trim()) updateWord(v.id, { meaning: value.trim() }); setEditing(null); }}><Check /></Button>
                    <Button size="icon" variant="ghost" aria-label={t("გაუქმება")} onClick={() => setEditing(null)}><X /></Button>
                  </span>
                ) : (
                  <button dir="auto" className="truncate text-primary hover:underline" onClick={() => { setEditing(v.id); setValue(v.meaning); }}>{v.meaning}</button>
                )}
              </div>
              <div className="mt-1 flex flex-wrap gap-2 text-xs text-muted-foreground">
                {v.source === "dictionary" ? <span className="inline-flex items-center gap-1 text-verified"><ShieldCheck className="h-3 w-3" />{t("ლექსიკონი")}</span> : <span className="inline-flex items-center gap-1 text-ai"><Sparkles className="h-3 w-3" />AI</span>}
                {v.pos && <span>{v.pos}</span>}
                <button
                  onClick={() => updateWord(v.id, v.status === "known" ? { status: "learning", due: Date.now() } : { status: "known" })}
                  className={cn("rounded-full px-2", v.status === "known" ? "bg-verified/15 text-verified" : "bg-secondary")}
                >
                  {t(STATUS[v.status])}
                </button>
              </div>
            </div>
            <Button size="icon" variant="ghost" aria-label={t("წაშლა")} onClick={() => removeWord(v.id)}><Trash2 /></Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
