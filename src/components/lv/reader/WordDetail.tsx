import { useT } from "@/lib/i18n";
import { BookmarkCheck, BookmarkPlus, RotateCw, ShieldCheck, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { getResult, keyOf, retry, useTranslationVersion } from "@/lib/translation-service";
import { hebrewPrefixes, sentenceAround, type Lang } from "@/lib/text";
import { addWord, useMyVocab } from "@/lib/vocab";
import { useActiveProfile } from "@/lib/profiles";
import { targetFor } from "./targets";

const LANG_NAME: Record<Lang, string> = { he: "עברית", ka: "ქართული", en: "English" };
const REASON: Record<string, string> = {
  "no-ai": "ლექსიკონში არ არის, AI დამუშავება კი გამორთულია.",
  "not-found": "სანდო თარგმანი ვერ მოიძებნა.",
  error: "თარგმნის სერვისი დროებით მიუწვდომელია.",
  rate_limited: "ძალიან ბევრი მოთხოვნა — სცადე ცოტა ხანში.",
  credits: "AI კრედიტი ამოიწურა.",
};

export function WordDetail({ word, lang, preferred, context, aiAllowed }: { word: string; lang: Lang; preferred: Lang; context: string; aiAllowed: boolean }) {
  const t = useT();
  useTranslationVersion();
  const vocab = useMyVocab(useActiveProfile().id);
  const target = targetFor(lang, preferred);
  const r = getResult(word, lang, target);
  const id = keyOf(word, lang, target);
  const saved = vocab.some((v) => v.id === id);
  const prefixes = lang === "he" ? hebrewPrefixes(word) : [];

  const save = () => {
    if (r?.status !== "ok") return;
    const ok = addWord({
      id, word, meaning: r.t, src: lang, target, source: r.source, example: sentenceAround(context, word),
      ...(r.lemma ? { lemma: r.lemma } : {}), ...(r.ctx ? { ctx: r.ctx } : {}), ...(r.pos ? { pos: r.pos } : {}), ...(r.note ? { note: r.note } : {}),
    });
    toast[ok ? "success" : "info"](ok ? t("სიტყვა შენახულია ლექსიკონში") : t("ეს სიტყვა უკვე ლექსიკონშია"));
  };

  return (
    <div className="rounded-2xl glass p-5">
      <div className="mb-3 flex items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>{LANG_NAME[lang]} → {LANG_NAME[target]}</span>
        {r?.status === "ok" && (
          r.source === "dictionary" ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-verified/15 px-2 py-0.5 text-verified"><ShieldCheck className="h-3 w-3" /> {t("ლექსიკონი")}</span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-ai/15 px-2 py-0.5 text-ai"><Sparkles className="h-3 w-3" /> {t("AI თარგმანი")}</span>
          )
        )}
      </div>
      <p dir="auto" className="font-read text-4xl">{word}</p>
      {!r || r.status === "loading" ? (
        <p className="mt-3 animate-pulse text-muted-foreground">{t("ვთარგმნი…")}</p>
      ) : r.status === "ok" ? (
        <div className="mt-3 space-y-2">
          <p dir="auto" className="font-display text-2xl text-primary">{r.t}</p>
          {r.ctx && <p className="text-sm"><span className="text-muted-foreground">{t("კონტექსტში:")} </span>{r.ctx}</p>}
          <div className="flex flex-wrap gap-2 text-xs">
            {r.pos && <span className="rounded-full bg-secondary px-2 py-0.5">{r.pos}</span>}
            {r.lemma && <span dir="auto" className="rounded-full bg-secondary px-2 py-0.5">{t("ფუძე:")} {r.lemma}</span>}
            {r.root && <span dir="auto" className="rounded-full bg-secondary px-2 py-0.5">{t("ძირი:")} {r.root}</span>}
          </div>
          {r.note && <p dir="auto" className="text-sm text-muted-foreground">{r.note}</p>}
        </div>
      ) : (
        <div className="mt-3 space-y-2">
          <p className="text-muted-foreground">{t("თარგმანი მიუწვდომელია.")} {t(REASON[r.reason] ?? "")}</p>
          <Button size="sm" variant="outline" onClick={() => retry(word, lang, target, context, aiAllowed)}><RotateCw /> {t("ხელახლა")}</Button>
        </div>
      )}
      {prefixes.length > 0 && (
        <div className="mt-4 border-t pt-3 text-sm">
          <p className="mb-1 text-xs text-muted-foreground">{t("შესაძლო პრეფიქსები (ავტომატური ანალიზი, გადაუმოწმებელი)")}</p>
          {prefixes.map((p) => <p key={p.prefix}><span className="font-read text-lg">{p.prefix}</span> — {t(p.meaning)}</p>)}
        </div>
      )}
      <Button className="mt-4 w-full" variant={saved ? "secondary" : "default"} disabled={saved || r?.status !== "ok"} onClick={save}>
        {saved ? <><BookmarkCheck /> {t("შენახულია")}</> : <><BookmarkPlus /> {t("შენახვა ლექსიკონში")}</>}
      </Button>
    </div>
  );
}
