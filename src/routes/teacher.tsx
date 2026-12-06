import { Dropdown } from "@/components/lv/Dropdown";
import { useT, useUiLang, translate } from "@/lib/i18n";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState } from "react";
import { Camera, Coffee, GraduationCap, Lightbulb, Loader2, MapPinned, Send, ShoppingBasket, Sparkles, SpellCheck, Stethoscope, Volume2 } from "lucide-react";
import { FeatureGate } from "@/components/lv/FeatureGate";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { teacherReply, type TeacherAnswer } from "@/lib/ai.functions";
import { takeScene } from "@/lib/handoff";
import { canSpeak, speak } from "@/lib/speech";
import { detectLang } from "@/lib/text";
import { useSettings } from "@/lib/settings";
import { useActiveProfile } from "@/lib/profiles";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/teacher")({
  head: ({ match }) => ({
    meta: [
      { title: translate(match.context.uiLang, "AI მასწავლებელი — LinguaVision") },
      { name: "description", content: "Practise Hebrew, English or Georgian with an AI teacher: grammar, exercises, corrections and role-play scenes such as the café, the market, directions and the doctor." },
      { property: "og:title", content: translate(match.context.uiLang, "AI მასწავლებელი — LinguaVision") },
      { property: "og:description", content: "Practise Hebrew, English or Georgian with an AI teacher." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: GatedTeacher,
});

function GatedTeacher() {
  const t = useT();
  return <FeatureGate perm="aiTeacher" title={t("AI მასწავლებელი")}><TeacherPage /></FeatureGate>;
}

type Msg = { role: "user" | "assistant"; content: string; correction?: string; tip?: string };
const SCENARIOS = [
  { id: "cafe", title: "კაფეში შეკვეთა", place: "თელ-ავივი", icon: Coffee },
  { id: "market", title: "ბაზარში ვაჭრობა", place: "მახანე იეჰუდა (შუკი)", icon: ShoppingBasket },
  { id: "directions", title: "გზის კითხვა და ტრანსპორტი", place: "ავტობუსი, ტრამვაი, მატარებელი", icon: MapPinned },
  { id: "doctor", title: "ექიმთან ვიზიტი", place: "კლინიკა", icon: Stethoscope },
] as const;
type ScenarioId = (typeof SCENARIOS)[number]["id"];
const VOICE = { he: "he-IL", en: "en-US", ka: "ka-GE" } as const;
const MODES = [
  { id: "chat", label: "საუბარი" },
  { id: "grammar", label: "გრამატიკა" },
  { id: "exercise", label: "სავარჯიშო" },
  { id: "roleplay", label: "როლური თამაში" },
  { id: "correct", label: "შეცდომების შესწორება" },
] as const;
const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;
const STARTERS: Record<(typeof MODES)[number]["id"], string> = {
  chat: "გამარჯობა! დავიწყოთ მარტივი საუბარი.",
  grammar: "ამიხსენი ზმნის აწმყო დრო მაგალითებით.",
  exercise: "მომეცი პირველი სავარჯიშო ჩემი დონისთვის.",
  roleplay: "წარმოვიდგინოთ, რომ მაღაზიაში ვარ და პურს ვყიდულობ.",
  correct: "შეასწორე ჩემი წინადადება: ",
};

function TeacherPage() {
  const t = useT();
  const { lang: uiLang } = useUiLang();
  const settings = useSettings();
  const profile = useActiveProfile();
  const ask = useServerFn(teacherReply);
  const [learning, setLearning] = useState<"he" | "en" | "ka">("he");
  const [level, setLevel] = useState<(typeof LEVELS)[number]>("A1");
  const [mode, setMode] = useState<(typeof MODES)[number]["id"]>("chat");
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [msgs, busy]);

  const [scenario, setScenario] = useState<ScenarioId | null>(null);
  const [hints, setHints] = useState(true);
  const [photo, setPhoto] = useState<string | null>(null);

  /** Sends the conversation so far; an empty list asks the teacher to open the chosen scene. */
  const run = async (next: Msg[], scene: ScenarioId | null, own: { text: string; learning: typeof learning } | null = photo ? { text: photo, learning } : null) => {
    setMsgs(next); setInput(""); setBusy(true); setError(null);
    const messages = next.map(({ role, content }) => ({ role, content }));
    const lang = own?.learning ?? learning;
    const native = lang === uiLang ? (lang === "ka" ? "en" : "ka") : uiLang;
    const r = await ask({ data: { messages, learning: lang, native, level, mode: own ? "roleplay" : mode, hints, childSafe: profile.kind === "child", ...(own ? { scene: own.text } : mode === "roleplay" && scene ? { scenario: scene } : {}) } })
      .catch((): TeacherAnswer => ({ text: "", correction: "", tip: "", error: "unavailable" }));
    setBusy(false);
    if (r.error || !r.text) setError(r.error === "credits" ? t("AI კრედიტი ამოიწურა.") : r.error === "rate_limited" ? t("ძალიან ბევრი მოთხოვნა — სცადე ცოტა ხანში.") : t("მასწავლებელი დროებით მიუწვდომელია. სცადე ხელახლა."));
    else setMsgs([...next, { role: "assistant", content: r.text, ...(r.correction ? { correction: r.correction } : {}), ...(r.tip ? { tip: r.tip } : {}) }]);
  };
  const send = async (text: string) => {
    if (!text.trim() || busy) return;
    await run([...msgs, { role: "user" as const, content: text.trim() }].slice(-20), scenario);
  };
  const startScene = (id: ScenarioId) => { if (busy) return; setPhoto(null); setScenario(id); void run([], id, null); };
  const pickMode = (id: (typeof MODES)[number]["id"]) => { setMode(id); if (id !== "roleplay" && (scenario || photo)) { setScenario(null); setPhoto(null); setMsgs([]); } };
  // A text photographed on the scan page arrives here and becomes its own role-play scene.
  useEffect(() => {
    const text = takeScene();
    if (!text || !settings.aiConsent) return;
    const lang = detectLang(text) ?? "he";
    setPhoto(text); setLearning(lang); setMode("roleplay"); setScenario(null);
    void run([], null, { text, learning: lang });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once, with the text handed over
  }, []);

  if (!settings.aiConsent) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-10">
        <h1 className="font-display text-4xl font-bold">{t("AI მასწავლებელი")}</h1>
        <p className="mt-4 text-muted-foreground">{t("მასწავლებელს AI დამუშავება სჭირდება, რომელიც გამორთულია.")}</p>
        <Button asChild variant="outline" className="mt-3 rounded-full"><Link to="/settings">{t("ჩართვა")}</Link></Button>
      </main>
    );
  }

  return (
    <main className="mx-auto flex max-w-4xl flex-col px-4 py-8 lg:px-8">
      <h1 className="font-display text-4xl font-bold tracking-tight md:text-5xl">
        AI <span className="text-gold">{t("მასწავლებელი")}</span>
      </h1>
      <div className="mt-5 flex flex-wrap gap-2">
        <Dropdown label={t("სასწავლო ენა")} value={learning} onChange={(v) => { setLearning(v); setMsgs([]); }} options={[{ value: "he" as typeof learning, label: t("ვსწავლობ: עברית") }, { value: "en" as typeof learning, label: t("ვსწავლობ: English") }, { value: "ka" as typeof learning, label: t("Learning: ქართული") }]} />
        <Dropdown label={t("დონე")} value={level} onChange={setLevel} options={LEVELS.map((l) => ({ value: l, label: l }))} />
      </div>
      <div className="mt-3.5 flex gap-1.5 overflow-x-auto pb-1">
        {MODES.map((m) => (
          <button
            key={m.id}
            onClick={() => pickMode(m.id)}
            className={cn(
              "shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-all",
              mode === m.id
                ? "border-primary bg-gold text-primary-foreground shadow-glow"
                : "border-border/70 bg-card/80 text-muted-foreground hover:border-primary/35 hover:text-foreground",
            )}
          >
            {t(m.label)}
          </button>
        ))}
      </div>

      {mode === "roleplay" && (
        <section aria-label={t("სიტუაციები")} className="mt-4">
          <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
            {SCENARIOS.map(({ id, title, place, icon: Icon }) => (
              <button
                key={id}
                type="button"
                disabled={busy}
                aria-pressed={scenario === id}
                onClick={() => startScene(id)}
                className={cn(
                  "press rounded-2xl p-3.5 text-start transition-all disabled:opacity-60",
                  scenario === id ? "bg-gold text-primary-foreground shadow-glow" : "luxury-surface hover:border-primary/40",
                )}
              >
                <Icon className="h-5 w-5" />
                <span className="mt-2.5 block text-sm font-semibold leading-tight">{t(title)}</span>
                <span className={cn("mt-0.5 block text-xs", scenario === id ? "opacity-85" : "text-muted-foreground")}>{t(place)}</span>
              </button>
            ))}
          </div>
          <label className="mt-3 flex w-fit cursor-pointer items-center gap-2 text-sm text-muted-foreground">
            <Switch checked={hints} onCheckedChange={setHints} /> {t("მინიშნებები ჩემს ენაზე")}
          </label>
        </section>
      )}

      {photo && (
        <p data-testid="photo-scene" className="mt-4 grid grid-cols-[auto_minmax(0,1fr)] items-start gap-2.5 rounded-2xl border border-primary/30 bg-primary/10 p-3.5 text-sm">
          <Camera className="mt-0.5 h-4 w-4 text-primary" />
          <span className="min-w-0">
            <b className="block">{t("სცენა შენი ფოტოდან")}</b>
            <span dir="auto" className="line-clamp-2 text-muted-foreground">{photo}</span>
          </span>
        </p>
      )}

      <div className="mt-5 min-h-[45vh] space-y-3.5 rounded-3xl luxury-card p-4 sm:p-6">
        {msgs.length === 0 && (
          <div className="grid place-items-center py-12 text-center">
            <span className="grid h-14 w-14 place-items-center rounded-2xl border border-primary/25 bg-primary/10 text-primary">
              <GraduationCap className="h-7 w-7" />
            </span>
            <p className="mt-4 max-w-md text-muted-foreground">
              {mode === "roleplay"
                ? t("აირჩიე სიტუაცია ზემოთ — მასწავლებელი სცენას თავად დაიწყებს — ან დაიწყე თავისუფალი როლური თამაში.")
                : t("აირჩიე რეჟიმი და დაიწყე.")}
            </p>
            <Button
              variant="secondary"
              className="mt-5 h-auto max-w-full rounded-3xl border border-border/70 px-5 py-2.5 text-center whitespace-normal break-words hover:border-primary/40"
              onClick={() => (mode === "correct" ? setInput(t(STARTERS[mode])) : void send(t(STARTERS[mode])))}
            >
              {t(STARTERS[mode])}
            </Button>
          </div>
        )}
        {msgs.map((m, i) => (
          <div
            key={i}
            className={cn(
              "animate-rise max-w-[85%] rounded-2xl px-4 py-3",
              m.role === "user"
                ? "ms-auto bg-gold text-primary-foreground shadow-glow"
                : "border border-border/70 bg-background-alt/85 text-foreground",
            )}
          >
            {m.role === "assistant" && (
              <p className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-ai">
                <Sparkles className="h-3.5 w-3.5" /> {t("AI ახსნა")}
                {canSpeak() && (
                  <button
                    type="button"
                    aria-label={t("მოსმენა")}
                    className="ms-auto rounded-full p-1 text-muted-foreground transition-colors hover:text-primary"
                    onClick={() => speak(m.content, VOICE[learning], 0.9)}
                  >
                    <Volume2 className="h-4 w-4" />
                  </button>
                )}
              </p>
            )}
            {m.correction && (
              <p data-testid="correction" className="mb-2 grid grid-cols-[auto_minmax(0,1fr)] gap-2 rounded-xl border border-destructive/25 bg-destructive/10 px-3 py-2 text-sm">
                <SpellCheck className="mt-0.5 h-4 w-4 text-destructive" />
                <span dir="auto" className="whitespace-pre-wrap break-words">
                  <b className="block text-xs text-muted-foreground">{t("შესწორება")}</b>
                  {m.correction}
                </span>
              </p>
            )}
            <p dir="auto" className="whitespace-pre-wrap break-words leading-relaxed">{m.content.replace(/\*\*/g, "")}</p>
            {m.tip && (
              <p data-testid="tip" className="mt-2.5 grid grid-cols-[auto_minmax(0,1fr)] gap-2 rounded-xl border border-verified/25 bg-verified/10 px-3 py-2 text-sm">
                <Lightbulb className="mt-0.5 h-4 w-4 text-verified" />
                <span dir="auto" className="whitespace-pre-wrap break-words">
                  <b className="block text-xs text-muted-foreground">{t("რჩევა")}</b>
                  {m.tip}
                </span>
              </p>
            )}
          </div>
        ))}
        {busy && (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin text-primary" /> {t("ფიქრობს…")}
          </p>
        )}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <div ref={end} />
      </div>
      <form className="sticky bottom-3 mt-3 flex gap-2 rounded-2xl luxury-card p-2 shadow-glow" onSubmit={(e) => { e.preventDefault(); void send(input); }}>
        <Textarea
          dir="auto"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void send(input);
            }
          }}
          placeholder={t("დაწერე პასუხი ან კითხვა…")}
          className="min-h-11 resize-none border-0 bg-transparent focus-visible:ring-0"
          rows={1}
        />
        <Button type="submit" size="icon" className="h-11 w-11 shrink-0 rounded-full bg-gold shadow-glow" disabled={busy || !input.trim()} aria-label={t("გაგზავნა")}>
          <Send className="h-4 w-4" />
        </Button>
      </form>
      <p className="mt-2.5 text-center text-xs text-muted-foreground">{t("AI-ის ახსნები შეიძლება შეიცავდეს შეცდომებს და არ არის ავტორიტეტული ლექსიკონი.")}</p>
    </main>
  );
}
