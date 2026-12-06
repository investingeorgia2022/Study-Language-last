// Looks words up (cache → dictionary → AI) and saves the ones with a translation to the active profile's vocabulary.
import { getSettings } from "./settings";
import { detectLang, normalizeWord, sentenceAround, type Lang } from "./text";
import { getResult, keyOf, whenReady } from "./translation-service";
import { addWord } from "./vocab";

const targetOf = (src: Lang): Lang => { const p = getSettings().target; return src !== p ? p : src === "ka" ? "en" : "ka"; };

/** Unique Hebrew words of a text, most frequent first, without one-letter tokens. */
export function hebrewWords(text: string, max = 15): string[] {
  const count = new Map<string, { word: string; n: number }>();
  for (const raw of text.split(/[\s\u05BE]+/)) {
    const norm = normalizeWord(raw.replace(/[^\u0590-\u05FF]/g, ""));
    if (norm.length < 2 || detectLang(norm) !== "he") continue;
    const cur = count.get(norm);
    if (cur) cur.n++; else count.set(norm, { word: norm, n: 1 });
  }
  return [...count.values()].sort((a, b) => b.n - a.n).slice(0, max).map((c) => c.word);
}
export function lookup(word: string) { return getResult(word, "he", targetOf("he")); }
export function requestWords(words: string[], context: string): Promise<void> {
  return whenReady(words.map((text) => ({ text, src: "he" as const })), targetOf, context.slice(0, 400), getSettings().aiConsent, 25_000);
}
/** Saves every word that has a translation; words without one are returned, never guessed. */
export async function saveWords(words: string[], context: string): Promise<{ added: number; existing: number; unavailable: string[] }> {
  await requestWords(words, context);
  const target = targetOf("he");
  let added = 0, existing = 0;
  const unavailable: string[] = [];
  for (const word of words) {
    const r = getResult(word, "he", target);
    if (r?.status !== "ok") { unavailable.push(word); continue; }
    const ok = addWord({ id: keyOf(word, "he", target), word, meaning: r.t, src: "he", target, source: r.source, example: sentenceAround(context, word), ...(r.pos ? { pos: r.pos } : {}) });
    if (ok) added++; else existing++;
  }
  return { added, existing, unavailable };
}
