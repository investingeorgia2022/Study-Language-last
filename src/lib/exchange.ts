// Language exchange: data access (Lovable Cloud), session timer and unread tracking.
import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export type XLang = "ka" | "en" | "he";
export type XProfile = Tables<"exchange_profiles">;
export type XMatch = Tables<"exchange_matches">;
export type XMessage = Tables<"exchange_messages">;
export type Correction = { original: string; corrected: string; explanation: string; by: string };

export const LANGS: { id: XLang; label: string; flag: string }[] = [
  { id: "ka", label: "ქართული", flag: "🇬🇪" },
  { id: "en", label: "ინგლისური", flag: "🇬🇧" },
  { id: "he", label: "ებრაული", flag: "🇮🇱" },
];
export const langOf = (id: string) => LANGS.find((l) => l.id === id) ?? LANGS[0]!;
export const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;
export const INTERESTS: { id: string; label: string }[] = [
  { id: "travel", label: "მოგზაურობა" }, { id: "tech", label: "ტექნოლოგიები" }, { id: "books", label: "ლიტერატურა" },
  { id: "cooking", label: "კულინარია" }, { id: "music", label: "მუსიკა" }, { id: "sport", label: "სპორტი" },
  { id: "movies", label: "კინო" }, { id: "history", label: "ისტორია" }, { id: "nature", label: "ბუნება" },
  { id: "games", label: "თამაშები" }, { id: "art", label: "ხელოვნება" }, { id: "faith", label: "ტრადიციები" },
];
export const interestLabel = (id: string) => INTERESTS.find((i) => i.id === id)?.label ?? id;

/** Partners match when their languages mirror each other (KA→EN with EN→KA). */
export const mirrored = (a: Pick<XProfile, "native_language" | "target_language">, b: Pick<XProfile, "native_language" | "target_language">) =>
  a.native_language === b.target_language && a.target_language === b.native_language;

export const SESSION_MS = 20 * 60_000;
/** 50/50 timer: first half is user 1's native language, second half user 2's. */
export function sessionPhase(startedAt: string | null, now = Date.now(), total = SESSION_MS) {
  if (!startedAt) return { state: "idle" as const, half: 0 as 0 | 1, pct: 0, leftMs: total };
  const el = Math.max(0, now - new Date(startedAt).getTime());
  if (el >= total) return { state: "done" as const, half: 1 as 0 | 1, pct: 100, leftMs: 0 };
  return { state: "running" as const, half: (el < total / 2 ? 0 : 1) as 0 | 1, pct: (el / total) * 100, leftMs: total - el };
}
export const partnerId = (m: XMatch, me: string) => (m.user_1_id === me ? m.user_2_id : m.user_1_id);
export const asCorrection = (c: unknown): Correction | null =>
  c && typeof c === "object" && "corrected" in c ? (c as Correction) : null;

// Unread: the newest message time each chat was opened at, in this browser.
const SEEN = "lv.exchange.seen";
export function seenAt(matchId: string): string { try { return (JSON.parse(localStorage.getItem(SEEN) ?? "{}") as Record<string, string>)[matchId] ?? ""; } catch { return ""; } }
export function markSeen(matchId: string, at: string) {
  try { const all = JSON.parse(localStorage.getItem(SEEN) ?? "{}") as Record<string, string>; if ((all[matchId] ?? "") < at) { all[matchId] = at; localStorage.setItem(SEEN, JSON.stringify(all)); } } catch { /* storage blocked */ }
}

export const qk = {
  me: (uid: string) => ["exchange", "me", uid] as const,
  directory: (uid: string) => ["exchange", "directory", uid] as const,
  matches: (uid: string) => ["exchange", "matches", uid] as const,
  match: (id: string) => ["exchange", "match", id] as const,
  messages: (id: string) => ["exchange", "messages", id] as const,
};

export async function fetchMe(uid: string) {
  const { data, error } = await supabase.from("exchange_profiles").select("*").eq("user_id", uid).maybeSingle();
  if (error) throw error;
  return data;
}
export async function fetchDirectory(uid: string) {
  const { data, error } = await supabase.from("exchange_profiles").select("*").neq("user_id", uid).order("is_online", { ascending: false }).order("last_active_at", { ascending: false }).limit(100);
  if (error) throw error;
  return data;
}
export type ChatRow = { match: XMatch; partner: XProfile | null; last: XMessage | null; unread: number };
export async function fetchChats(uid: string): Promise<ChatRow[]> {
  const { data: ms, error } = await supabase.from("exchange_matches").select("*").neq("status", "declined").order("last_interaction_at", { ascending: false }).limit(50);
  if (error) throw error;
  if (!ms.length) return [];
  const ids = ms.map((m) => partnerId(m, uid));
  const [{ data: ps }, { data: msgs }] = await Promise.all([
    supabase.from("exchange_profiles").select("*").in("user_id", ids),
    supabase.from("exchange_messages").select("*").in("match_id", ms.map((m) => m.id)).order("created_at", { ascending: false }).limit(500),
  ]);
  return ms
    .map((m) => {
      const partner = ps?.find((p) => p.user_id === partnerId(m, uid)) ?? null;
      const mine = (msgs ?? []).filter((x) => x.match_id === m.id);
      const seen = seenAt(m.id);
      return { match: m, partner, last: mine[0] ?? null, unread: mine.filter((x) => x.sender_id !== uid && x.created_at > seen).length };
    })
    .filter((r) => r.partner); // hidden partner = blocked or out of the age group
}

/** How often an open chat re-reads its messages, so it stays in sync even when the live connection is down. */
export const MESSAGES_POLL_MS = 3000;
/** Wait before reconnecting a dropped live channel: 1s, 2s, 4s … capped at 30s. */
export const reconnectDelay = (attempt: number) => Math.min(30_000, 1000 * 2 ** Math.max(0, attempt));

type RtChannel = ReturnType<typeof supabase.channel>;
/**
 * Refetch exchange queries when rows change; RLS limits events to the user's own chats.
 * Messages and matches use separate channels, so a failure on one never silences the other,
 * and each channel reconnects by itself after CHANNEL_ERROR / TIMED_OUT / CLOSED.
 */
export function useExchangeRealtime(keys: readonly (readonly unknown[])[], matchId?: string) {
  const qc = useQueryClient();
  const sig = JSON.stringify(keys);
  useEffect(() => {
    let disposed = false;
    let timer: number | undefined;
    const bump = () => { window.clearTimeout(timer); timer = window.setTimeout(() => { for (const k of JSON.parse(sig) as unknown[][]) void qc.invalidateQueries({ queryKey: k }); }, 150); };
    const scope = matchId ?? "hub";
    const msgFilter = matchId ? { filter: `match_id=eq.${matchId}` } : {};
    const matchFilter = matchId ? { filter: `id=eq.${matchId}` } : {};
    const builders: Record<string, (ch: RtChannel) => RtChannel> = {
      msg: (ch) => ch
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "exchange_messages", ...msgFilter }, bump)
        .on("postgres_changes", { event: "UPDATE", schema: "public", table: "exchange_messages", ...msgFilter }, bump),
      match: (ch) => ch.on("postgres_changes", { event: "*", schema: "public", table: "exchange_matches", ...matchFilter }, bump),
    };
    const live = new Map<string, RtChannel>();
    const retry = new Map<string, number>();
    const open = (kind: string, attempt: number, joinedBefore: boolean) => {
      if (disposed) return;
      const build = builders[kind];
      if (!build) return;
      let dead = false;
      let joined = joinedBefore;
      const ch = build(supabase.channel(`xchg-${kind}-${scope}-${Math.random().toString(36).slice(2)}`));
      live.set(kind, ch);
      ch.subscribe((status) => {
        if (disposed || dead) return;
        if (status === "SUBSCRIBED") {
          attempt = 0;
          if (joined) bump(); // reconnected: events missed while offline are not replayed
          joined = true;
          return;
        }
        // CHANNEL_ERROR, TIMED_OUT or CLOSED: drop this channel and open a fresh one after a pause.
        dead = true;
        live.delete(kind);
        void supabase.removeChannel(ch);
        retry.set(kind, window.setTimeout(() => open(kind, attempt + 1, joined), reconnectDelay(attempt)));
      });
    };
    for (const kind of Object.keys(builders)) open(kind, 0, false);
    // Coming back to the tab or online: refresh right away instead of waiting for the next event.
    const wake = () => { if (document.visibilityState === "visible") bump(); };
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("online", wake);
    return () => {
      disposed = true;
      window.clearTimeout(timer);
      for (const id of retry.values()) window.clearTimeout(id);
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("online", wake);
      for (const ch of live.values()) void supabase.removeChannel(ch);
    };
  }, [qc, sig, matchId]);
}

export type DiffPart = { text: string; kind: "same" | "del" | "add" };
/** Word-level diff (LCS) between an original message and its correction. */
export function wordDiff(a: string, b: string): DiffPart[] {
  const x = a.split(/(\s+)/).filter(Boolean), y = b.split(/(\s+)/).filter(Boolean);
  const L = Array.from({ length: x.length + 1 }, () => new Array<number>(y.length + 1).fill(0));
  for (let i = x.length - 1; i >= 0; i--) for (let j = y.length - 1; j >= 0; j--) L[i]![j] = x[i] === y[j] ? L[i + 1]![j + 1]! + 1 : Math.max(L[i + 1]![j]!, L[i]![j + 1]!);
  const out: DiffPart[] = [];
  const push = (text: string, kind: DiffPart["kind"]) => { const last = out[out.length - 1]; if (last?.kind === kind) last.text += text; else out.push({ text, kind }); };
  let i = 0, j = 0;
  while (i < x.length && j < y.length) {
    if (x[i] === y[j]) { push(x[i]!, "same"); i++; j++; }
    else if (L[i + 1]![j]! >= L[i]![j + 1]!) push(x[i++]!, "del");
    else push(y[j++]!, "add");
  }
  while (i < x.length) push(x[i++]!, "del");
  while (j < y.length) push(y[j++]!, "add");
  return out;
}
/** Language spoken in the current half: user 1's native first, then user 2's. */
export const activeLang = (half: 0 | 1, p1: XLang, p2: XLang) => (half === 0 ? p1 : p2);

export async function fetchRatings(ids: string[]) {
  if (!ids.length) return new Map<string, { avg: number; n: number }>();
  const { data } = await supabase.rpc("exchange_ratings", { _ids: ids });
  return new Map((data ?? []).map((r) => [r.user_id, { avg: Number(r.avg_rating), n: Number(r.reviews) }]));
}
