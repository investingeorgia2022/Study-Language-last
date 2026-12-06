// Personal vocabulary with SM-2 spaced repetition, saved in this browser.
import { useSyncExternalStore } from "react";
import type { Lang } from "./text";
import { bump, getActiveProfile } from "./profiles";

export type VocabEntry = {
  id: string; // `${src}>${target}|${normalized}` — prevents duplicates
  word: string; lemma?: string; meaning: string; ctx?: string; pos?: string; note?: string;
  src: Lang; target: Lang; source: "dictionary" | "ai"; example?: string;
  status: "new" | "learning" | "known";
  profileId?: string;
  ef: number; interval: number; reps: number; due: number; created: number;
};
const KEY = "lv.vocab";
let items: VocabEntry[] = [];
let loaded = false;
const subs = new Set<() => void>();
const EMPTY: VocabEntry[] = [];

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try { items = JSON.parse(localStorage.getItem(KEY) ?? "[]") as VocabEntry[]; } catch { items = []; }
}
function commit(next: VocabEntry[]) { items = next; localStorage.setItem(KEY, JSON.stringify(items)); subs.forEach((f) => f()); }
export function getVocab() { load(); return items; }
export function subscribeVocab(f: () => void) { subs.add(f); return () => subs.delete(f); }
/** Replace everything (used by cloud sync). */
export function replaceVocab(next: VocabEntry[]) { load(); commit(next); }
/** Union of two word lists; for the same word of the same profile the more practised copy wins. */
export function mergeVocab(a: VocabEntry[], b: VocabEntry[]): VocabEntry[] {
  const out = new Map<string, VocabEntry>();
  for (const v of [...a, ...b]) {
    const k = `${v.profileId ?? "parent"}|${v.id}`;
    const cur = out.get(k);
    if (!cur || v.reps > cur.reps || (v.reps === cur.reps && v.due > cur.due)) out.set(k, v);
  }
  return [...out.values()].sort((x, y) => y.created - x.created);
}
export function useVocab() {
  return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, getVocab, () => EMPTY);
}
const mine = (v: VocabEntry, pid: string) => (v.profileId ?? "parent") === pid;
export function hasWord(id: string) { const pid = getActiveProfile().id; return getVocab().some((v) => v.id === id && mine(v, pid)); }
/** Vocabulary of the active profile. */
export function useMyVocab(pid: string) { return useVocab().filter((v) => mine(v, pid)); }
export function addWord(e: Omit<VocabEntry, "status" | "ef" | "interval" | "reps" | "due" | "created">): boolean {
  if (hasWord(e.id)) return false;
  bump("words");
  commit([{ ...e, profileId: getActiveProfile().id, status: "new", ef: 2.5, interval: 0, reps: 0, due: Date.now(), created: Date.now() }, ...getVocab()]);
  return true;
}
export function updateWord(id: string, patch: Partial<VocabEntry>) { commit(getVocab().map((v) => (v.id === id && mine(v, getActiveProfile().id) ? { ...v, ...patch } : v))); }
export function removeWord(id: string) { commit(getVocab().filter((v) => !(v.id === id && mine(v, getActiveProfile().id)))); }

const DAY = 86_400_000;
/** SM-2: quality 0–5. Returns the updated scheduling fields. */
export function sm2(e: Pick<VocabEntry, "ef" | "interval" | "reps">, q: number, now = Date.now()) {
  let { ef, interval, reps } = e;
  if (q < 3) { reps = 0; interval = 1; }
  else {
    reps += 1;
    interval = reps === 1 ? 1 : reps === 2 ? 6 : Math.round(interval * ef);
  }
  ef = Math.max(1.3, ef + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)));
  return { ef, interval, reps, due: now + interval * DAY };
}
export function grade(id: string, q: number) {
  const e = getVocab().find((v) => v.id === id && mine(v, getActiveProfile().id));
  if (!e) return;
  const s = sm2(e, q);
  bump("reviews");
  updateWord(id, { ...s, status: s.reps >= 3 ? "known" : "learning" });
}
