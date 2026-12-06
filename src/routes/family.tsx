import { Dropdown } from "@/components/lv/Dropdown";
import { useT, translate } from "@/lib/i18n";
import { ClientOnly, createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Award, Bell, Flame, HeartHandshake, Lock, Plus, ShieldCheck, Trash2, Trophy, UserRound, Users, Zap, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { addChild, lastDays, removeProfile, setActive, setPin, updateProfile, useActiveProfile, useFamily, type Permissions, type Profile } from "@/lib/profiles";
import { ACTIVITY_LABEL, BADGES, familyMission, level, streak, useAllProgress, useProgress, weekSummary, type Activity } from "@/lib/progress";
import { VoiceRecorder } from "@/components/lv/VoiceRecorder";
import { usePinGuard } from "@/components/lv/PinGuard";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/family")({
  head: ({ match }) => ({
    meta: [
      { title: translate(match.context.uiLang, "ოჯახი — LinguaVision") },
      { name: "description", content: "Parent and child profiles with learning reports and permissions." },
      { property: "og:title", content: translate(match.context.uiLang, "ოჯახი — LinguaVision") },
      { property: "og:description", content: "Parent and child profiles with learning reports and permissions." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: FamilyPage,
});

const AGES: Profile["ageGroup"][] = ["4-7", "8-12", "13-17"];
const PERMS: { key: keyof Permissions; label: string }[] = [
  { key: "aiTeacher", label: "AI მასწავლებელი" },
  { key: "library", label: "რელიგიური ბიბლიოთეკა" },
  { key: "screen", label: "ეკრანის თარგმნა" },
];

function FamilyPage() {
  const t = useT();
  const fam = useFamily();
  const active = useActiveProfile();
  const [name, setName] = useState("");
  const [age, setAge] = useState<Profile["ageGroup"]>("8-12");
  const { guard, dialog } = usePinGuard();
  const [pinInput, setPinInput] = useState("");
  const isParent = active.kind === "parent";

  // Entering the parent profile, and every change a parent makes here, needs the PIN once it is set.
  const switchTo = (id: string) => { if (id === "parent") guard(() => setActive(id)); else setActive(id); };

  return (
    <main className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="font-display text-4xl font-bold tracking-tight md:text-5xl">{t("ოჯახის")} <span className="text-gold">{t("პროფილები")}</span></h1>
      <p className="mt-2 text-muted-foreground">{t("აქტიური პროფილი:")} <b className="text-foreground">{t(active.name)}</b>{t(". ყველა მონაცემი ამ მოწყობილობაზე ინახება; მდებარეობას არ ვაკონტროლებთ.")}</p>

      <div className="mt-6 flex flex-wrap gap-2">
        {fam.profiles.map((p) => (
          <button key={p.id} onClick={() => switchTo(p.id)} className={cn("flex items-center gap-2 rounded-full px-4 py-2 text-sm transition-colors", p.id === active.id ? "bg-gold text-primary-foreground shadow-glow" : "glass")}>
            {p.kind === "parent" ? <Users className="h-4 w-4" /> : <UserRound className="h-4 w-4" />} {t(p.name)}
          </button>
        ))}
      </div>

      <ClientOnly><FamilyMission ids={fam.profiles.map((p) => p.id)} /></ClientOnly>

      {!isParent ? (
        <div className="mt-8 space-y-4"><Report p={active} /><ClientOnly><PracticeReport p={active} /></ClientOnly></div>
      ) : (
        <div className="mt-8 space-y-6">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-3xl glass p-5">
              <h2 className="font-display text-xl font-semibold">{t("ბავშვის დამატება")}</h2>
              <div className="mt-3 flex flex-wrap gap-2">
                <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={t("სახელი")} className="min-w-0 flex-1" />
                <Dropdown label={t("ასაკი")} value={age} onChange={setAge} className="rounded-md" options={AGES.map((a) => ({ value: a, label: `${a} ${t("წ.")}` }))} />
                <Button disabled={!name.trim()} onClick={() => { addChild(name.trim(), age); setName(""); toast.success(t("პროფილი დაემატა")); }}><Plus /> {t("დამატება")}</Button>
              </div>
            </div>
            <div className="rounded-3xl glass p-5">
              <h2 className="flex items-center gap-2 font-display text-xl font-semibold"><Lock className="h-5 w-5" /> {t("მშობლის PIN")}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{t("ბავშვი მშობლის პროფილზე PIN-ის გარეშე ვერ გადავა.")}</p>
              <div className="mt-3 flex gap-2">
                <Input inputMode="numeric" maxLength={6} value={pinInput} onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ""))} placeholder={fam.pin ? "••••" : t("4–6 ციფრი")} />
                <Button disabled={pinInput.length < 4} onClick={() => guard(() => { setPin(pinInput); setPinInput(""); toast.success(t("PIN შენახულია")); })}>{t("შენახვა")}</Button>
                {fam.pin && <Button variant="ghost" onClick={() => guard(() => setPin(null))}>{t("მოხსნა")}</Button>}
              </div>
            </div>
          </div>
          <ClientOnly><VoiceRecorder /></ClientOnly>
          {fam.profiles.filter((p) => p.kind === "child").length === 0 && <p className="text-muted-foreground">{t("ბავშვის პროფილი ჯერ არ არის.")}</p>}
          {fam.profiles.filter((p) => p.kind === "child").map((p) => (
            <div key={p.id} className="space-y-4 rounded-3xl glass p-5">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
                <h2 className="truncate font-display text-2xl font-semibold">{t(p.name)} <span className="text-sm text-muted-foreground">({p.ageGroup} {t("წ.)")}</span></h2>
                <Button size="icon" variant="ghost" aria-label={t("წაშლა")} onClick={() => guard(() => { if (confirm(t("წაიშალოს {name}?", { name: p.name }))) removeProfile(p.id); })}><Trash2 /></Button>
              </div>
              <Report p={p} />
              <ClientOnly><PracticeReport p={p} /></ClientOnly>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {PERMS.map((perm) => (
                  <label key={perm.key} className="flex items-center justify-between gap-2 rounded-xl bg-secondary px-3 py-2 text-sm">
                    {t(perm.label)}
                    <Switch checked={p.permissions[perm.key]} onCheckedChange={(v) => guard(() => updateProfile(p.id, { permissions: { ...p.permissions, [perm.key]: v } }))} />
                  </label>
                ))}
                <label className="flex items-center justify-between gap-2 rounded-xl bg-secondary px-3 py-2 text-sm">
                  {t("დღიური მიზანი")}
                  <Dropdown label={t("დღიური მიზანი")} value={String(p.dailyGoalMin)} onChange={(v) => { const m = Number(v); guard(() => updateProfile(p.id, { dailyGoalMin: m })); }} className="h-8" options={["5", "10", "15", "20", "30"].map((m) => ({ value: m, label: `${m} ${t("წთ")}` }))} />
                </label>
              </div>
            </div>
          ))}
          <p className="flex items-center gap-2 text-xs text-muted-foreground"><ShieldCheck className="h-4 w-4" /> {t("ბავშვის პროფილზე AI მასწავლებელი ავტომატურად ასაკისთვის შესაფერის რეჟიმში მუშაობს.")}</p>
        </div>
      )}
      {dialog}
    </main>
  );
}

function Report({ p }: { p: Profile }) {
  const t = useT();
  const days = lastDays(p, 7);
  const max = Math.max(1, ...days.map((d) => d.stat.seconds));
  const today = days[days.length - 1]!.stat;
  const week = days.reduce((a, d) => ({ seconds: a.seconds + d.stat.seconds, words: a.words + d.stat.words, reviews: a.reviews + d.stat.reviews }), { seconds: 0, words: 0, reviews: 0 });
  const goalPct = Math.min(100, Math.round((today.seconds / 60 / p.dailyGoalMin) * 100));
  const inactiveDays = p.lastActive ? Math.floor((Date.now() - p.lastActive) / 86_400_000) : null;
  const strong = week.reviews >= week.words ? t("გამეორება") : t("ახალი სიტყვები");
  const weak = week.reviews >= week.words ? t("ახალი სიტყვების დამატება") : t("გამეორება");
  return (
    <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_240px]">
      <div>
        <p className="mb-2 text-xs text-muted-foreground">{t("ბოლო 7 დღე — კითხვის წუთები")}</p>
        <div className="flex h-28 items-end gap-2">
          {days.map((d) => (
            <div key={d.date} className="flex flex-1 flex-col items-center gap-1">
              <div className="w-full rounded-t-md bg-gold" style={{ height: `${(d.stat.seconds / max) * 100}%`, minHeight: 2 }} title={`${Math.round(d.stat.seconds / 60)} ${t("წთ")}`} />
              <span className="text-[10px] text-muted-foreground">{d.date.slice(8)}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="space-y-1 text-sm">
        <p>{t("დღეს:")} <b>{Math.round(today.seconds / 60)}</b> / {p.dailyGoalMin} {t("წთ (")}{goalPct}%)</p>
        <p>{t("კვირაში:")} <b>{Math.round(week.seconds / 60)}</b> {t("წთ ·")} <b>{week.words}</b> {t("ახალი სიტყვა ·")} <b>{week.reviews}</b> {t("გამეორება")}</p>
        <p className="text-muted-foreground">{t("ძლიერი მხარე:")} {strong} {t("· გასაუმჯობესებელი:")} {weak}</p>
        {inactiveDays !== null && inactiveDays >= 2 && <p className="flex items-center gap-1 text-primary"><Bell className="h-4 w-4" /> {inactiveDays} {t("დღეა არ უვარჯიშია.")}</p>}
        {inactiveDays === null && <p className="text-muted-foreground">{t("აქტივობა ჯერ არ არის.")}</p>}
      </div>
    </div>
  );
}

/** Practice hub results for one profile: XP, level, streak, the week's exercises and earned badges. */
function PracticeReport({ p }: { p: Profile }) {
  const t = useT();
  const s = useProgress(p.id);
  const week = weekSummary(s);
  const max = Math.max(1, ...week.days.map((d) => d.xp));
  const run = streak(s.days);
  const acts = (Object.keys(ACTIVITY_LABEL) as Activity[]).filter((a) => (week.acts[a] ?? 0) > 0);
  const earned = BADGES.filter((b) => s.badges.includes(b.id));
  return (
    <section aria-label={`${p.name} — ${t("პრაქტიკა")}`} className="rounded-2xl border bg-background/40 p-4">
      <h3 className="font-display text-lg font-semibold">{t("პრაქტიკა")}</h3>
      {s.xp === 0 ? (
        <p className="mt-1 text-sm text-muted-foreground">{t("სავარჯიშოები ჯერ არ გაუკეთებია.")}</p>
      ) : (
        <>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Tile icon={Zap} label={t("სულ XP")} value={s.xp} testId="family-xp" />
            <Tile icon={Trophy} label={t("დონე")} value={level(s.xp)} testId="family-level" />
            <Tile icon={Flame} label={t("დღე ზედიზედ")} value={run} testId="family-streak" hot={run > 0} />
            <Tile icon={Zap} label={t("XP ამ კვირაში")} value={week.xp} testId="family-week-xp" />
          </div>
          <div className="mt-4 grid gap-4 md:grid-cols-[minmax(0,1fr)_240px]">
            <div>
              <p className="mb-2 text-xs text-muted-foreground">{t("ბოლო 7 დღე — პრაქტიკის XP · აქტიური")} {week.activeDays} {t("დღე")}</p>
              <div className="flex h-20 items-end gap-2">
                {week.days.map((d) => (
                  <div key={d.date} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                    <div className="w-full rounded-t-md bg-gold" style={{ height: `${(d.xp / max) * 100}%`, minHeight: 2 }} title={`${d.xp} XP`} />
                    <span className="text-[10px] text-muted-foreground">{d.date.slice(8)}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="min-w-0 text-sm">
              <p className="mb-2 text-xs text-muted-foreground">{t("ამ კვირის სავარჯიშოები")}</p>
              {acts.length === 0 ? <p className="text-muted-foreground">{t("ამ კვირაში არ უვარჯიშია.")}</p> : (
                <ul className="flex flex-wrap gap-1.5">
                  {acts.map((a) => <li key={a} className="rounded-full bg-secondary px-2.5 py-1 text-xs">{t(ACTIVITY_LABEL[a])} · <b>{week.acts[a]}</b></li>)}
                </ul>
              )}
            </div>
          </div>
          <p className="mb-2 mt-4 text-xs text-muted-foreground">{t("ბეიჯები —")} {earned.length} / {BADGES.length}</p>
          {earned.length === 0 ? <p className="text-sm text-muted-foreground">{t("ბეიჯი ჯერ არ აქვს.")}</p> : (
            <ul className="flex flex-wrap gap-1.5">
              {earned.map((b) => <li key={b.id} title={t(b.hint)} className="flex items-center gap-1.5 rounded-full bg-verified/15 px-2.5 py-1 text-xs font-semibold text-verified"><Award className="h-3.5 w-3.5 shrink-0" /> {t(b.label)}</li>)}
            </ul>
          )}
        </>
      )}
    </section>
  );
}

function Tile({ icon: Icon, label, value, hot, testId }: { icon: LucideIcon; label: string; value: number; hot?: boolean; testId: string }) {
  return (
    <div className="min-w-0 rounded-2xl bg-secondary/70 px-3 py-2 text-center">
      <p className="flex items-center justify-center gap-1.5 font-display text-xl font-bold tabular-nums">
        <Icon className={cn("h-4 w-4 shrink-0", hot ? "text-primary" : "text-muted-foreground")} />
        <span data-testid={testId}>{value}</span>
      </p>
      <p className="truncate text-[11px] text-muted-foreground">{label}</p>
    </div>
  );
}

/** Shared weekly goal for the whole family and the "together 7 days" badge. */
function FamilyMission({ ids }: { ids: string[] }) {
  const t = useT();
  const m = familyMission(useAllProgress(ids));
  return (
    <section aria-label={t("ოჯახური მისია")} className="mt-6 rounded-3xl glass p-5 shadow-glow">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <h2 className="flex min-w-0 items-center gap-2 font-display text-xl font-semibold"><HeartHandshake className="h-5 w-5 shrink-0 text-primary" /> <span className="truncate">{t("ოჯახური მისია")}</span></h2>
        <span data-testid="family-badge" data-earned={m.badge} className={cn("flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold", m.badge ? "bg-gold text-primary-foreground shadow-glow" : "bg-secondary text-muted-foreground")}>{m.badge ? <Award className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />} {t("ერთად 7 დღე")}</span>
      </div>
      {ids.length < 2 ? <p className="mt-2 text-sm text-muted-foreground">{t("დაამატე ბავშვის პროფილი — მისია ერთად სრულდება.")}</p> : (
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div>
            <p className="mb-1 flex justify-between gap-2 text-xs text-muted-foreground"><span className="truncate">{t("კვირის საერთო მიზანი")}</span><span className="shrink-0 tabular-nums" data-testid="family-week">{m.weekXp} / {m.target} XP</span></p>
            <div role="progressbar" aria-label={t("კვირის საერთო მიზანი")} aria-valuenow={m.pct} aria-valuemin={0} aria-valuemax={100} className="h-2.5 overflow-hidden rounded-full bg-secondary"><div className="h-full rounded-full bg-gold transition-[width] duration-500" style={{ width: `${m.pct}%` }} /></div>
          </div>
          <div>
            <p className="mb-1 flex justify-between gap-2 text-xs text-muted-foreground"><span className="truncate">{t("დღეები, როცა ერთად ივარჯიშეთ")}</span><span className="shrink-0 tabular-nums" data-testid="family-together">{Math.min(7, m.together)} / 7</span></p>
            <ol aria-hidden className="grid grid-cols-7 gap-1.5">{Array.from({ length: 7 }, (_, i) => <li key={i} className={cn("h-2.5 rounded-full", i < m.together ? "bg-gold" : "bg-secondary")} />)}</ol>
          </div>
        </div>
      )}
      {ids.length >= 2 && <p className="mt-3 text-xs text-muted-foreground">{t("დღე ითვლება, როცა ოჯახის ორი წევრი მაინც გააკეთებს სავარჯიშოს. 7 დღე ზედიზედ — და ბეიჯი თქვენია.")}</p>}
    </section>
  );
}
