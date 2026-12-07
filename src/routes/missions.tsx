import { translate } from "@/lib/i18n";
import { ClientOnly, createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useRef, useState } from "react";
import { Camera, CheckCircle2, FileImage, Loader2, MapPin } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { OCR_ERRORS } from "@/components/lv/OcrReview";
import { ocrImages } from "@/lib/ai.functions";
import { useUiLang, useT } from "@/lib/i18n";
import { imageFileToDataUrl } from "@/lib/images";
import { MISSIONS, MISSION_XP } from "@/lib/missions";
import { recordLearningEvent } from "@/lib/intelligence";
import { useActiveProfile } from "@/lib/profiles";
import { completeMission, earn, missionDone, useProgress } from "@/lib/progress";
import { hebrewWords, lookup, saveWords } from "@/lib/save-words";
import { useSettings } from "@/lib/settings";
import { useTranslationVersion } from "@/lib/translation-service";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/missions")({
  head: ({ match }) => ({
    meta: [
      { title: translate(match.context.uiLang, "მისიები — LinguaVision") },
      { name: "description", content: "Real-life Hebrew missions: find Hebrew writing around you, scan it and collect the words." },
      { property: "og:title", content: translate(match.context.uiLang, "მისიები — LinguaVision") },
      { property: "og:description", content: "Find Hebrew writing in real life, scan it and collect the words." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: MissionsPage,
});

function MissionsPage() {
  const t = useT();
  const { lang } = useUiLang();
  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="font-display text-4xl font-bold tracking-tight md:text-5xl">{lang === "ka" ? <>{t("ნამდვილი ცხოვრების")} <span className="text-gold">{t("მისიები")}</span></> : t("ნამდვილი ცხოვრების მისიები")}</h1>
      <p className="mt-2 text-muted-foreground">{t("იპოვე ებრაული წარწერა შენ გარშემო, გადაუღე ფოტო და ნაპოვნი სიტყვები ლექსიკონში გადავა. მისიები ყოველ კვირას თავიდან იწყება.")}</p>
      <ClientOnly fallback={<div aria-busy="true" className="mt-6 h-72 rounded-3xl glass" />}><Missions /></ClientOnly>
    </main>
  );
}

type Found = { mission: string; words: string[]; added: number; unavailable: string[] };

function Missions() {
  const t = useT();
  useTranslationVersion();
  const settings = useSettings();
  const profile = useActiveProfile();
  const progress = useProgress(profile.id);
  const ocr = useServerFn(ocrImages);
  const camRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [active, setActive] = useState<string>(MISSIONS[0].id);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [found, setFound] = useState<Found | null>(null);
  const done = MISSIONS.filter((m) => missionDone(progress, m.id)).length;

  const run = async (f: File) => {
    setBusy(true); setError(null); setFound(null);
    try {
      if (!f.type.startsWith("image/")) { setError(t("აირჩიე ფოტო.")); return; }
      const url = await imageFileToDataUrl(f, { grayscale: false, contrast: 1.2 });
      const r = await ocr({ data: { images: [url] } });
      if (r.error) { setError(t(OCR_ERRORS[r.error] ?? OCR_ERRORS["unavailable"] ?? "ფაილის დამუშავება ვერ მოხერხდა.")); return; }
      const text = r.paragraphs.map((p) => p.text).join("\n");
      const words = hebrewWords(text, 12);
      if (words.length === 0) { setError(t("ფოტოზე ებრაული სიტყვა ვერ ვიპოვე. სცადე უფრო ახლოს და მკაფიოდ.")); return; }
      const first = !missionDone(progress, active);
      const saved = await saveWords(words, text);
      if (first) {
        completeMission(profile.id, active);
        earn(profile.id, "mission", MISSION_XP);
        recordLearningEvent({
          profileId: profile.id,
          targetLang: "he",
          skill: "vocabulary",
          eventKind: "completion",
          source: "missions",
          score: null,
          passed: null,
          itemId: `mission:${active}`,
          conditions: { aiAssisted: true },
          summary: active,
        });
        toast.success(t("მისია შესრულდა! +{n} XP", { n: MISSION_XP }));
      }
      setFound({ mission: active, words, added: saved.added, unavailable: saved.unavailable });
    } catch {
      setError(t("ფაილის დამუშავება ვერ მოხერხდა."));
    } finally { setBusy(false); }
  };

  if (!settings.aiConsent) {
    return (
      <div className="mt-6 rounded-3xl glass p-6">
        <p>{t("მისიისთვის ფოტო იგზავნება AI სერვისზე, AI დამუშავება კი გამორთულია.")}</p>
        <Button asChild variant="outline" className="mt-3 rounded-full"><Link to="/settings">{t("პარამეტრებში ჩართვა")}</Link></Button>
      </div>
    );
  }
  return (
    <>
      <p className="mt-5 text-sm">{t("ამ კვირაში შესრულებულია")}: <b data-testid="missions-done">{done} / {MISSIONS.length}</b></p>
      <ul className="mt-3 grid gap-3 sm:grid-cols-2">
        {MISSIONS.map((m) => {
          const ok = missionDone(progress, m.id);
          return (
            <li key={m.id}>
              <button type="button" aria-pressed={active === m.id} data-done={ok} onClick={() => setActive(m.id)} className={cn("press grid h-full w-full grid-cols-[auto_minmax(0,1fr)] gap-3 rounded-3xl p-4 text-start", active === m.id ? "glass border-primary shadow-glow" : "glass")}>
                <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-2xl", ok ? "bg-verified/15 text-verified" : "bg-gold text-primary-foreground")}>{ok ? <CheckCircle2 className="h-5 w-5" /> : <MapPin className="h-5 w-5" />}</span>
                <span className="min-w-0"><span className="block font-semibold">{t(m.title)}</span><span className="block text-sm text-muted-foreground">{t(m.text)}</span></span>
              </button>
            </li>
          );
        })}
      </ul>
      <section className="mt-5 rounded-3xl glass p-5">
        <h2 className="font-display text-xl font-semibold">{t(MISSIONS.find((m) => m.id === active)?.title ?? "")}</h2>
        <div className="mt-3 flex flex-wrap gap-3">
          <input ref={camRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void run(f); e.target.value = ""; }} />
          <input ref={fileRef} type="file" accept="image/*" data-testid="mission-file" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void run(f); e.target.value = ""; }} />
          <Button className="rounded-full bg-gold" disabled={busy} onClick={() => camRef.current?.click()}><Camera /> {t("ფოტოს გადაღება")}</Button>
          <Button variant="outline" className="rounded-full" disabled={busy} onClick={() => fileRef.current?.click()}><FileImage /> {t("ფოტოს ატვირთვა")}</Button>
        </div>
        {busy && <p className="mt-4 flex items-center gap-2 text-muted-foreground"><Loader2 className="animate-spin" /> {t("ებრაულ სიტყვებს ვეძებ…")}</p>}
        {error && <p role="alert" className="mt-4 text-destructive">{t(error)}</p>}
        {found && found.mission === active && (
          <div className="animate-rise mt-4">
            <p className="text-sm">{t("ნაპოვნია {n} სიტყვა", { n: found.words.length })} · {t("ლექსიკონში დაემატა {n} სიტყვა", { n: found.added })}</p>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
              {found.words.map((w) => {
                const r = lookup(w);
                return (
                  <li key={w} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-2xl bg-secondary px-4 py-2.5">
                    <span dir="rtl" lang="he" className="font-read text-2xl">{w}</span>
                    <span className="truncate text-sm">{r?.status === "ok" ? r.t : <span className="text-muted-foreground">{t("თარგმანი მიუწვდომელია")}</span>}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </section>
    </>
  );
}
