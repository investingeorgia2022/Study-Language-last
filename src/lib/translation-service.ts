// Client translation pipeline: cache → local dictionary → AI (batched, bounded concurrency).
import { useSyncExternalStore } from "react";
import { lookupLocal } from "./dictionary";
import { normalizeWord, type Lang } from "./text";
import { translateWords } from "./translate.functions";

export type Source = "dictionary" | "ai";
export type Result =
  | { status: "loading" }
  | { status: "ok"; t: string; source: Source; ctx?: string; pos?: string; lemma?: string; root?: string; note?: string }
  | { status: "unavailable"; reason: "no-ai" | "not-found" | "error" | "rate_limited" | "credits" };

const cache = new Map<string, Result>();
const subs = new Set<() => void>();
let version = 0;
const emit = () => { version++; subs.forEach((f) => f()); };

export const keyOf = (word: string, src: Lang, target: Lang) => `${src}>${target}|${normalizeWord(word)}`;
export function getResult(word: string, src: Lang, target: Lang): Result | undefined {
  return cache.get(keyOf(word, src, target));
}
export function useTranslationVersion() {
  return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => version, () => 0);
}

type Job = { words: string[]; src: Lang; target: Lang; context: string };
const queue: Job[] = [];
let running = 0;
const MAX_CONCURRENT = 2;

function pump() {
  while (running < MAX_CONCURRENT && queue.length) {
    const job = queue.shift();
    if (!job) return;
    running++;
    void run(job).finally(() => { running--; pump(); });
  }
}

async function run(job: Job) {
  const res = await translateWords({ data: { words: job.words, context: job.context, target: job.target } }).catch(() => ({ items: [], error: "error" as string | null }));
  const byNorm = new Map(res.items.map((i) => [normalizeWord(i.w), i]));
  for (const w of job.words) {
    const k = keyOf(w, job.src, job.target);
    const it = byNorm.get(normalizeWord(w));
    if (it && it.t) {
      cache.set(k, {
        status: "ok", t: it.t, source: "ai",
        ...(it.ctx ? { ctx: it.ctx } : {}), ...(it.pos ? { pos: it.pos } : {}),
        ...(it.lemma ? { lemma: it.lemma } : {}), ...(it.root ? { root: it.root } : {}), ...(it.note ? { note: it.note } : {}),
      });
    } else {
      const reason = res.error === "rate_limited" || res.error === "credits" ? res.error : res.error ? "error" : "not-found";
      cache.set(k, { status: "unavailable", reason });
    }
  }
  emit();
}

/** Ensure translations for these words exist or are being fetched. */
export function request(words: { text: string; src: Lang }[], targetFor: (src: Lang) => Lang, context: string, aiAllowed: boolean) {
  const groups = new Map<string, { src: Lang; target: Lang; words: string[] }>();
  let changed = false;
  for (const { text, src } of words) {
    const target = targetFor(src);
    if (src === target) continue;
    const k = keyOf(text, src, target);
    if (cache.has(k)) continue;
    const local = lookupLocal(normalizeWord(text), src, target);
    if (local) { cache.set(k, { status: "ok", t: local.t, source: "dictionary", ...(local.pos ? { pos: local.pos } : {}) }); changed = true; continue; }
    if (!aiAllowed) { cache.set(k, { status: "unavailable", reason: "no-ai" }); changed = true; continue; }
    cache.set(k, { status: "loading" });
    changed = true;
    const gk = `${src}>${target}`;
    const g = groups.get(gk) ?? { src, target, words: [] };
    if (!g.words.includes(text)) g.words.push(text);
    groups.set(gk, g);
  }
  for (const g of groups.values()) {
    for (let i = 0; i < g.words.length; i += 25) queue.push({ words: g.words.slice(i, i + 25), src: g.src, target: g.target, context });
  }
  if (changed) emit();
  pump();
}

export function retry(word: string, src: Lang, target: Lang, context: string, aiAllowed: boolean) {
  cache.delete(keyOf(word, src, target));
  request([{ text: word, src }], () => target, context, aiAllowed);
}

/** Drop failed entries when consent changes so they can be fetched again. */
export function clearUnavailable() {
  for (const [k, v] of cache) if (v.status === "unavailable") cache.delete(k);
  emit();
}

/** Request these words and resolve once none of them is still loading (or after timeoutMs). */
export function whenReady(words: { text: string; src: Lang }[], targetFor: (src: Lang) => Lang, context: string, aiAllowed: boolean, timeoutMs?: number): Promise<void> {
  request(words, targetFor, context, aiAllowed);
  const pending = () => words.some(({ text, src }) => {
    const t = targetFor(src);
    return src !== t && cache.get(keyOf(text, src, t))?.status === "loading";
  });
  if (!pending()) return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => { subs.delete(check); if (timer !== undefined) window.clearTimeout(timer); resolve(); };
    const check = () => { if (!pending()) done(); };
    const timer = timeoutMs === undefined ? undefined : window.setTimeout(done, timeoutMs);
    subs.add(check);
  });
}
