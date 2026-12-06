// Signed-in user for the whole app. One auth listener, started from __root.
import { useSyncExternalStore } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

type S = { ready: boolean; user: User | null };
const SERVER: S = { ready: false, user: null };
let state: S = SERVER;
let started = false;
const subs = new Set<() => void>();
const set = (n: S) => { state = n; subs.forEach((f) => f()); };

export function startAuth(onChange: (event: string) => void): () => void {
  if (started) return () => {};
  started = true;
  void supabase.auth.getUser().then(({ data }) => set({ ready: true, user: data.user ?? null }));
  const { data } = supabase.auth.onAuthStateChange((event, session) => {
    if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
    set({ ready: true, user: session?.user ?? null });
    onChange(event);
  });
  return () => { data.subscription.unsubscribe(); started = false; };
}
export function useAuth(): S {
  return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => state, () => SERVER);
}
/** Same-origin path only; anything else falls back to /exchange. */
export function safePath(p: string | undefined) { return p && p.startsWith("/") && !p.startsWith("//") ? p : "/exchange"; }
