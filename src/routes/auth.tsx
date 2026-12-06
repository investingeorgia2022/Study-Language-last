import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { zodValidator } from "@tanstack/zod-adapter";
import { z } from "zod";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { safePath, useAuth } from "@/lib/auth";
import { useT } from "@/lib/i18n";

export const Route = createFileRoute("/auth")({
  validateSearch: zodValidator(z.object({ redirect: z.string().optional() })),
  head: () => ({ meta: [{ title: "Sign in — LinguaVision" }, { name: "description", content: "Sign in to LinguaVision for Hebrew language exchange and learning." }, { property: "og:title", content: "Sign in — LinguaVision" }, { property: "og:description", content: "Access your LinguaVision language exchange account." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }),
  component: AuthPage,
});

export function GoogleButton({ label }: { label: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        const r = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin + "/auth" });
        if (r.error) { toast.error(r.error.message); setBusy(false); }
      }}
      className="flex h-11 w-full items-center justify-center gap-[10px] rounded-full border border-[#747775] bg-white px-3 text-[14px] font-medium leading-5 text-[#1F1F1F] disabled:opacity-60 dark:border-[#8E918F] dark:bg-[#131314] dark:text-[#E3E3E3]"
    >
      <svg aria-hidden="true" width="18" height="18" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>
      {label}
    </button>
  );
}

function AuthPage() {
  const t = useT();
  const { redirect } = Route.useSearch();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [resetSent, setResetSent] = useState(false);

  useEffect(() => {
    if (redirect) sessionStorage.setItem("lv.authNext", redirect);
    if (user) { const next = safePath(sessionStorage.getItem("lv.authNext") ?? redirect); sessionStorage.removeItem("lv.authNext"); void navigate({ to: next, replace: true }); }
  }, [user, redirect, navigate]);

  const submit = async () => {
    setBusy(true);
    const r = mode === "in"
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin + "/auth" } });
    setBusy(false);
    if (r.error) { toast.error(t("ვერ მოხერხდა: {m}", { m: r.error.message })); return; }
    if (mode === "up" && !r.data.session) setSent(true);
  };

  // Also the first-login path for accounts moved from the old app: the emailed link proves the address, then /reset-password sets a password.
  const forgot = async () => {
    if (!email.trim()) { toast.error(t("ჯერ შეიყვანე ელფოსტა.")); return; }
    setBusy(true);
    const r = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin + "/reset-password" });
    setBusy(false);
    if (r.error) { toast.error(t("ვერ მოხერხდა: {m}", { m: r.error.message })); return; }
    setResetSent(true);
  };

  return (
    <main className="mx-auto grid min-h-[75vh] max-w-md place-items-center px-4 py-10">
      <div className="w-full rounded-3xl luxury-card p-7 shadow-glow">
        <h1 className="font-display text-3xl font-bold">{mode === "in" ? t("შესვლა") : t("რეგისტრაცია")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t("ანგარიში საჭიროა ენობრივი გაცვლისთვის.")}</p>
        {sent ? (
          <p role="status" className="mt-6 rounded-2xl bg-secondary p-4 text-sm">{t("შეამოწმე ელფოსტა და დაადასტურე ანგარიში, შემდეგ შედი.")}</p>
        ) : (
          <>
            <div className="mt-6"><GoogleButton label={mode === "in" ? t("შესვლა Google-ით") : t("რეგისტრაცია Google-ით")} /></div>
            <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border" />{t("ან")}<span className="h-px flex-1 bg-border" /></div>
            <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
              <div className="space-y-1.5"><Label htmlFor="em">{t("ელფოსტა")}</Label><Input id="em" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
              <div className="space-y-1.5"><Label htmlFor="pw">{t("პაროლი")}</Label><Input id="pw" type="password" autoComplete={mode === "in" ? "current-password" : "new-password"} minLength={6} required value={password} onChange={(e) => setPassword(e.target.value)} /></div>
              <Button type="submit" disabled={busy} className="w-full rounded-full bg-gold text-primary-foreground">{mode === "in" ? t("შესვლა") : t("ანგარიშის შექმნა")}</Button>
            </form>
            {mode === "in" && (resetSent
              ? <p role="status" className="mt-4 rounded-2xl bg-secondary p-4 text-sm">{t("თუ ეს ელფოსტა რეგისტრირებულია, პაროლის დასაყენებელი ბმული გამოგზავნილია.")}</p>
              : <button type="button" disabled={busy} className="mt-3 w-full text-center text-sm text-muted-foreground underline-offset-4 hover:underline" onClick={() => void forgot()}>{t("დაგავიწყდა პაროლი?")}</button>)}
          </>
        )}
        <button type="button" className="mt-4 w-full text-center text-sm text-muted-foreground underline-offset-4 hover:underline" onClick={() => { setMode(mode === "in" ? "up" : "in"); setSent(false); setResetSent(false); }}>
          {mode === "in" ? t("არ გაქვს ანგარიში? დარეგისტრირდი") : t("უკვე გაქვს ანგარიში? შედი")}
        </button>
      </div>
    </main>
  );
}
