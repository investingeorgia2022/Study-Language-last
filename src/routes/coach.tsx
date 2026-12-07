import { translate, useT, useUiLang } from "@/lib/i18n";
import { ClientOnly, createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useRef, useState } from "react";
import { BookmarkPlus, ChevronLeft, ChevronRight, Ear, Gauge, Loader2, Mic, Sparkles, Square, Volume2 } from "lucide-react";
import { toast } from "sonner";
import { Dropdown } from "@/components/lv/Dropdown";
import { PhoneticHints } from "@/components/lv/PhoneticHints";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { takePendingText, takeShadow } from "@/lib/handoff";
import { PRACTICE_DECK } from "@/lib/hebrew";
import { assessRecording } from "@/lib/learning.functions";
import { recordLearningEvent } from "@/lib/intelligence";
import { alignReading } from "@/lib/practice";
import { useActiveProfile } from "@/lib/profiles";
import { earn } from "@/lib/progress";
import { saveWords } from "@/lib/save-words";
import { useSettings } from "@/lib/settings";
import { canListen, canSpeak, listVoices, listenOnce, speak, speakAsync, stopSpeaking } from "@/lib/speech";
import { normalizeWord } from "@/lib/text";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/coach")({
  head: ({ match }) => ({
    meta: [
      { title: translate(match.context.uiLang, "ხმამაღლა კითხვა — LinguaVision") },
      { name: "description", content: "Read Hebrew aloud: the coach shows which words you stumbled on and sends them to your practice list." },
      { property: "og:title", content: translate(match.context.uiLang, "ხმამაღლა კითხვა — LinguaVision") },
      { property: "og:description", content: "Read Hebrew aloud and see which words to practise." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CoachPage,
});

const SAMPLE = PRACTICE_DECK.slice(0, 5).map((c) => c.example).filter(Boolean).join("\n");
const MIC: Record<string, string> = {
  "not-allowed": "მიკროფონზე წვდომა არ არის ნებადართული. ჩართე ბრაუზერის პარამეტრებში.",
  "service-not-allowed": "მიკროფონზე წვდომა არ არის ნებადართული. ჩართე ბრაუზერის პარამეტრებში.",
  "no-speech": "ხმა ვერ გავიგე — სცადე ხელახლა, უფრო ახლოს მიკროფონთან.",
  "audio-capture": "მიკროფონი ვერ მოიძებნა.",
  network: "ხმის ამოცნობას ინტერნეტი სჭირდება.",
};
const MIME_OPTIONS = [
  "audio/webm;codecs=opus",
  "audio/webm",
  "audio/ogg;codecs=opus",
  "audio/ogg",
  "audio/mp4",
] as const;
type SupportedMime = (typeof MIME_OPTIONS)[number];

/** A sentence counts as read well from this share of heard words. */
const GOOD = 0.8;
/** Throat letters that Georgian and English speakers most often swallow. */
const GUTTURAL = /[\u05D7\u05E2\u05D4\u05D0]/;
const hasHebrew = (s: string) => /[\u05D0-\u05EA]/.test(s);
const sentencesOf = (text: string) => text.split(/(?<=[.!?׃])\s+|\n+/).map((s) => s.trim()).filter(hasHebrew);
const wordsOf = (s: string) => s.split(/[\s\u05BE]+/).filter(hasHebrew);

function pickMime(): SupportedMime {
  if (typeof MediaRecorder === "undefined" || typeof MediaRecorder.isTypeSupported !== "function") return "audio/webm";
  return MIME_OPTIONS.find((m) => MediaRecorder.isTypeSupported(m)) ?? "audio/webm";
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const res = typeof reader.result === "string" ? reader.result : "";
      resolve(res.split(",")[1] ?? "");
    };
    reader.onerror = () => reject(new Error("read_failed"));
    reader.readAsDataURL(blob);
  });
}

function CoachPage() {
  const t = useT();
  return (
    <main className="mx-auto max-w-4xl px-4 py-8 lg:px-8">
      <h1 className="font-display text-4xl font-bold tracking-tight md:text-5xl">
        {t("ხმამაღლა")} <span className="text-gold">{t("კითხვის მწვრთნელი")}</span>
      </h1>
      <p className="mt-2 text-muted-foreground">
        {t("წაიკითხე წინადადება ხმამაღლა. მწვრთნელი გაჩვენებს, რომელი სიტყვა ვერ გაიგონა, და იმ სიტყვებს ლექსიკონში შეგანახვინებს.")}
      </p>
      <ClientOnly fallback={<div aria-busy="true" className="mt-6 h-72 rounded-3xl luxury-card" />}>
        <Coach />
      </ClientOnly>
    </main>
  );
}

function Coach() {
  const t = useT();
  const { lang: uiLang } = useUiLang();
  const settings = useSettings();
  const profile = useActiveProfile();
  const runAssess = useServerFn(assessRecording);

  const [text, setText] = useState(SAMPLE);
  const [draft, setDraft] = useState(SAMPLE);
  const [i, setI] = useState(0);
  const [marks, setMarks] = useState<Record<number, boolean[]>>({});
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hard, setHard] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const stop = useRef<() => void>(() => {});
  const rewarded = useRef(new Set<number>());

  // Audio playback controls: rate (0.75x–1.25x) & voice selector
  const [rate, setRate] = useState(0.85);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [voiceURI, setVoiceURI] = useState<string>("");

  // AI audio recording check via assessRecording
  const [recording, setRecording] = useState(false);
  const [assessing, setAssessing] = useState(false);
  const [assessment, setAssessment] = useState<{ transcript: string; tip: string } | null>(null);
  const mediaRef = useRef<{ recorder: MediaRecorder; stream: MediaStream; chunks: BlobPart[]; mime: SupportedMime } | null>(null);

  // Shadowing: the sentence is played first, then the learner repeats it straight away.
  const [shadow, setShadow] = useState(false);
  const turn = useRef(0);

  useEffect(() => {
    const p = takePendingText();
    if (p && hasHebrew(p)) { setText(p); setDraft(p); }
    if (takeShadow()) setShadow(true);

    const syncVoices = () => {
      const list = listVoices("he-IL");
      setVoices(list);
      setVoiceURI((cur) => (cur && list.some((v) => v.voiceURI === cur) ? cur : (list[0]?.voiceURI ?? "")));
    };
    syncVoices();
    if (canSpeak()) window.speechSynthesis.addEventListener?.("voiceschanged", syncVoices);

    return () => {
      turn.current++;
      stop.current();
      stopSpeaking();
      mediaRef.current?.stream.getTracks().forEach((tr) => tr.stop());
      if (canSpeak()) window.speechSynthesis.removeEventListener?.("voiceschanged", syncVoices);
    };
  }, []);

  const sentences = useMemo(() => sentencesOf(text), [text]);
  const sentence = sentences[i] ?? "";
  const words = useMemo(() => wordsOf(sentence), [sentence]);
  const mark = marks[i];

  const load = (next: string) => {
    stop.current();
    setText(next);
    setI(0);
    setMarks({});
    setHard([]);
    setError(null);
    setAssessment(null);
    rewarded.current.clear();
  };

  const applyHeard = (heardList: string[], aiUsed = false) => {
    const best = heardList.map((h) => alignReading(words, h)).sort((a, b) => b.filter(Boolean).length - a.filter(Boolean).length)[0] ?? [];
    setMarks((m) => ({ ...m, [i]: best }));
    const missed = words.filter((_, k) => !best[k]).map(normalizeWord).filter(Boolean);
    setHard((h) => [...new Set([...h, ...missed])]);
    const ratio = best.filter(Boolean).length / Math.max(1, words.length);
    const pct = Math.round(ratio * 100);
    recordLearningEvent({
      profileId: profile.id,
      targetLang: "he",
      skill: "speaking",
      eventKind: "attempt",
      source: "coach",
      score: pct,
      passed: ratio >= GOOD,
      itemId: `coach:${i}:${words.slice(0, 3).join("_")}`,
      conditions: { mode: "reading", transcriptOnly: true, aiAssisted: aiUsed, hintUsed: shadow },
      summary: sentence.slice(0, 60),
    });
    if (ratio >= GOOD && !rewarded.current.has(i)) {
      rewarded.current.add(i);
      earn(profile.id, "coach", 10);
      toast.success(t("კარგად წაიკითხე! +10 XP"));
    }
  };

  const listen = () => {
    if (listening) { turn.current++; stop.current(); stopSpeaking(); setListening(false); return; }
    setError(null); setListening(true);
    const mine = ++turn.current;
    if (shadow && canSpeak()) {
      void speakAsync(sentence, "he-IL", rate, voiceURI || undefined).then(() => { if (turn.current === mine) hear(); });
      return;
    }
    hear();
  };

  const hear = () => {
    stop.current = listenOnce("he-IL", (r) => {
      setListening(false);
      if ("error" in r) { setError(t(MIC[r.error] ?? "ხმის ამოცნობა ახლა მიუწვდომელია.")); return; }
      applyHeard(r.heard);
    });
  };

  const toggleAiRecord = async () => {
    if (recording && mediaRef.current) {
      mediaRef.current.recorder.stop();
      setRecording(false);
      return;
    }
    if (!settings.aiConsent) {
      setError(t("AI გამოთქმის შემოწმებას AI დამუშავება სჭირდება."));
      return;
    }
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError(t("აუდიო ჩაწერა ამ ბრაუზერში მიუწვდომელია."));
      return;
    }
    setError(null);
    setAssessment(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = pickMime();
      const recorder = new MediaRecorder(stream, MediaRecorder.isTypeSupported?.(mime) ? { mimeType: mime } : undefined);
      const chunks: BlobPart[] = [];
      mediaRef.current = { recorder, stream, chunks, mime };
      recorder.ondataavailable = (ev) => { if (ev.data.size > 0) chunks.push(ev.data); };
      recorder.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const blob = new Blob(chunks, { type: mime });
        mediaRef.current = null;
        if (!blob.size) return;
        setAssessing(true);
        void (async () => {
          try {
            const audio = await blobToBase64(blob);
            const res = await runAssess({
              data: {
                audio,
                mime,
                language: "he",
                target: uiLang,
                expected: sentence,
              },
            });
            if (res.error && !res.transcript) {
              setError(res.error);
            } else {
              setAssessment({ transcript: res.transcript, tip: res.tip });
              if (res.transcript) applyHeard([res.transcript], true);
            }
          } catch {
            setError(t("ჩანაწერის შემოწმება ვერ მოხერხდა."));
          } finally {
            setAssessing(false);
          }
        })();
      };
      recorder.start();
      setRecording(true);
    } catch {
      setError(t(MIC["not-allowed"]!));
    }
  };

  const save = async () => {
    setSaving(true);
    const r = await saveWords(hard, text);
    setSaving(false);
    setHard(r.unavailable);
    toast.success(t("ლექსიკონში დაემატა {n} სიტყვა", { n: r.added }) + (r.unavailable.length ? ` · ${t("თარგმანის გარეშე დარჩა {n}", { n: r.unavailable.length })}` : ""));
  };

  const manual = !canListen();
  const heard = mark ? mark.filter(Boolean).length : 0;
  const canRecordAudio = typeof navigator !== "undefined" && typeof MediaRecorder !== "undefined" && !!navigator.mediaDevices?.getUserMedia;

  return (
    <>
      {manual && <p role="status" className="mt-4 rounded-2xl border border-border/70 bg-background-alt/75 p-4 text-sm text-muted-foreground">{t("ხმის ამოცნობა მიუწვდომელია — მოუსმინე, გაიმეორე და თავად მონიშნე რთული სიტყვები. ავტომატური შეფასება გამორთულია.")}</p>}
      <section aria-label={t("წინადადება")} className="mt-6 rounded-3xl luxury-card p-5 md:p-7">
        {sentences.length === 0 ? <p className="text-muted-foreground">{t("ტექსტში ებრაული წინადადება ვერ მოიძებნა.")}</p> : (
          <>
            <div className="mb-3.5 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 text-xs text-muted-foreground">
              <span className="tabular-nums">{t("წინადადება")} {i + 1} / {sentences.length}</span>
              {canSpeak() && (
                <Button size="icon" variant="outline" className="rounded-full" aria-label={t("წინადადების მოსმენა")} onClick={() => speak(sentence, "he-IL", rate, voiceURI || undefined)}>
                  <Volume2 />
                </Button>
              )}
            </div>

            {canSpeak() && (
              <div className="mb-5 flex flex-wrap items-center gap-3 rounded-2xl border border-border/70 bg-background-alt/75 px-3.5 py-2.5 text-xs">
                <div className="flex min-w-[170px] flex-1 items-center gap-2">
                  <Gauge className="h-3.5 w-3.5 shrink-0 text-primary" />
                  <span className="shrink-0 text-muted-foreground">{t("სიჩქარე")}:</span>
                  <Slider
                    aria-label={t("ხმის სიჩქარე")}
                    min={0.75}
                    max={1.25}
                    step={0.05}
                    value={[rate]}
                    onValueChange={(v) => setRate(v[0] ?? 0.85)}
                    className="min-w-20 flex-1"
                  />
                  <span className="w-10 shrink-0 text-end font-mono tabular-nums text-foreground">{rate.toFixed(2)}x</span>
                </div>
                {voices.length > 0 && (
                  <Dropdown
                    label={t("ხმის არჩევა")}
                    value={voiceURI || voices[0]!.voiceURI}
                    onChange={setVoiceURI}
                    className="h-7 max-w-full border-border/70 px-2.5 text-xs"
                    options={voices.map((v) => ({ value: v.voiceURI, label: v.name }))}
                  />
                )}
              </div>
            )}

            <p dir="rtl" lang="he" data-testid="coach-sentence" className="flex flex-wrap gap-x-2 gap-y-1 font-read text-3xl leading-relaxed md:text-4xl">
              {words.map((w, k) => <span key={k} data-heard={mark ? String(mark[k] === true) : undefined} className={cn("rounded-lg px-1.5 transition-colors", mark && (mark[k] ? "text-verified" : "bg-destructive/15 text-destructive underline decoration-wavy underline-offset-8"))}>{manual ? <Button variant="ghost" className="h-auto whitespace-normal p-1 font-read text-3xl" aria-pressed={hard.includes(normalizeWord(w))} onClick={() => setHard((h) => h.includes(normalizeWord(w)) ? h.filter((x) => x !== normalizeWord(w)) : [...h, normalizeWord(w)])}>{w}</Button> : w}</span>)}
            </p>
            {mark && <p role="status" className="mt-4 text-sm">{t("გაგონილი სიტყვები")}: <b className="tabular-nums" data-testid="coach-score">{heard} / {words.length}</b>{heard < words.length && <> — {t("მონიშნული სიტყვები კიდევ ერთხელ სცადე.")}</>}</p>}
            {mark && words.some((w, k) => !mark[k] && GUTTURAL.test(w)) && <p className="mt-2 text-sm text-muted-foreground">{t("მინიშნება: მონიშნულ სიტყვებში ხორხისმიერი ბგერებია (ח, ע, ה, א) — მოუსმინე კიდევ ერთხელ და მკაფიოდ წარმოთქვი.")}</p>}
            {error && <p role="alert" className="mt-4 text-sm text-destructive">{t(error)}</p>}

            <div className="mt-5 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
              <Button size="icon" variant="outline" className="rounded-full" aria-label={t("წინა წინადადება")} disabled={i === 0} onClick={() => { stop.current(); setListening(false); setAssessment(null); setI(i - 1); }}><ChevronRight className="rtl:rotate-180 ltr:rotate-180" /></Button>
              <Button disabled={manual && !canSpeak()} className={cn("h-12 min-w-0 whitespace-normal rounded-full bg-gold shadow-glow", listening && "animate-pulse-ring")} onClick={manual ? () => speak(sentence, "he-IL", rate, voiceURI || undefined) : listen}>{manual ? <><Ear /> {t("მოუსმინე და გაიმეორე")}</> : listening ? <><Square /> {t("შეჩერება")}</> : shadow ? <><Ear /> {t("მოუსმინე და გაიმეორე")}</> : <><Mic /> {mark ? t("კიდევ ერთხელ") : t("დაიწყე კითხვა")}</>}</Button>
              <Button size="icon" variant="outline" className="rounded-full" aria-label={t("შემდეგი წინადადება")} disabled={i >= sentences.length - 1} onClick={() => { stop.current(); setListening(false); setAssessment(null); setI(i + 1); }}><ChevronLeft className="rtl:rotate-180 ltr:rotate-180" /></Button>
            </div>

            {canRecordAudio && (
              <div className="mt-3.5 flex flex-wrap items-center gap-2.5">
                <Button
                  size="sm"
                  variant={recording ? "destructive" : "outline"}
                  className="rounded-full"
                  disabled={assessing || !settings.aiConsent}
                  onClick={() => void toggleAiRecord()}
                >
                  {assessing ? <Loader2 className="h-4 w-4 animate-spin" /> : recording ? <Square className="h-4 w-4" /> : <Sparkles className="h-4 w-4 text-ai" />}
                  {assessing ? t("ვამოწმებ ჩანაწერს…") : recording ? t("ჩაწერის დასრულება") : t("AI გამოთქმის შემოწმება")}
                </Button>
                {!settings.aiConsent && (
                  <Link to="/settings" className="text-xs text-muted-foreground underline hover:text-primary">
                    {t("AI გამოთქმის შემოწმებისთვის ჩართე AI დამუშავება")}
                  </Link>
                )}
              </div>
            )}

            {assessment && (
              <div data-testid="ai-pronunciation-feedback" className="mt-4 space-y-2 rounded-2xl border border-primary/30 bg-primary/10 p-4 text-sm">
                {assessment.transcript && (
                  <p>
                    <span className="text-xs font-medium text-muted-foreground">{t("გავიგონე:")} </span>
                    <span dir="rtl" lang="he" className="font-read text-lg">{assessment.transcript}</span>
                  </p>
                )}
                {assessment.tip && (
                  <p dir="auto" className="leading-relaxed text-foreground/95">
                    <span className="me-1.5 inline-flex items-center gap-1 text-xs font-medium text-ai"><Sparkles className="h-3 w-3" /> {t("AI რჩევა:")}</span>
                    {assessment.tip}
                  </p>
                )}
              </div>
            )}

            <PhoneticHints text={sentence} />
            {canSpeak() && (
              <label className="mt-4 flex w-fit cursor-pointer items-center gap-2 text-sm text-muted-foreground">
                <Switch checked={shadow} onCheckedChange={setShadow} /> {t("ჩრდილის რეჟიმი: ჯერ მოუსმინე, მერე მაშინვე გაიმეორე")}
              </label>
            )}
          </>
        )}
      </section>

      {hard.length > 0 && (
        <section aria-label={t("სავარჯიშო სიტყვები")} className="animate-rise mt-4 rounded-3xl luxury-card p-5 sm:p-6">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
            <h2 className="truncate font-display text-xl font-semibold">{t("სავარჯიშო სიტყვები")} ({hard.length})</h2>
            <Button size="sm" className="rounded-full bg-gold shadow-glow" disabled={saving} onClick={() => void save()}><BookmarkPlus /> {t("ლექსიკონში")}</Button>
          </div>
          <ul dir="rtl" className="mt-3 flex flex-wrap gap-2">{hard.map((w) => <li key={w} lang="he" className="rounded-full border border-destructive/25 bg-destructive/15 px-3 py-1 font-read text-xl text-destructive">{w}</li>)}</ul>
          <p className="mt-3 text-xs text-muted-foreground">{t("შენახული სიტყვები პრაქტიკის ვიქტორინასა და გამოთქმის სავარჯიშოში გამოჩნდება.")}</p>
        </section>
      )}

      <section className="mt-6 rounded-3xl luxury-card p-5 sm:p-6">
        <h2 className="font-display text-xl font-semibold">{t("შენი ტექსტი")}</h2>
        <Textarea dir="rtl" lang="he" aria-label={t("ებრაული ტექსტი")} value={draft} onChange={(e) => setDraft(e.target.value)} rows={4} className="mt-3 font-read text-xl" />
        <div className="mt-3 flex flex-wrap gap-2">
          <Button variant="outline" className="rounded-full" disabled={!hasHebrew(draft) || draft === text} onClick={() => load(draft)}>{t("ამ ტექსტის კითხვა")}</Button>
          <Button variant="ghost" className="rounded-full" disabled={text === SAMPLE} onClick={() => { setDraft(SAMPLE); load(SAMPLE); }}>{t("სანიმუშო ტექსტი")}</Button>
        </div>
      </section>
    </>
  );
}
