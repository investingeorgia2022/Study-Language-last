import { useT } from "@/lib/i18n";
// Interactive walk-through of how the planned Android app would translate other apps:
// Accessibility permission → "display over other apps" → floating bubble → translation overlay.
// Everything here is a simulation with fixed sample messages; nothing is captured.
import { useRef, useState } from "react";
import { Accessibility, Check, Languages, Layers, MousePointerClick, Pause, RotateCcw, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

const CHAT = [
  { he: "שלום! מה שלומך?", ka: "გამარჯობა! როგორ ხარ?", me: false },
  { he: "טוב, תודה. ואתה?", ka: "კარგად, გმადლობ. შენ?", me: true },
  { he: "נפגשים היום בערב?", ka: "ვხვდებით დღეს საღამოს?", me: false },
  { he: "כן, בשמחה!", ka: "დიახ, სიამოვნებით!", me: true },
];

export function AndroidSimulator() {
  const t = useT();
  const [a11y, setA11y] = useState(false);
  const [overlay, setOverlay] = useState(false);
  const [on, setOn] = useState(false);
  const [paused, setPaused] = useState(false);
  const [pos, setPos] = useState({ x: 78, y: 62 });
  const frame = useRef<HTMLDivElement>(null);
  const drag = useRef<{ moved: boolean } | null>(null);
  const ready = a11y && overlay;
  const step = !a11y ? 1 : !overlay ? 2 : !on ? 3 : 4;
  const reset = () => { setA11y(false); setOverlay(false); setOn(false); setPaused(false); setPos({ x: 78, y: 62 }); };

  const steps = [
    { n: 1, icon: Accessibility, title: t("Accessibility სერვისის ჩართვა"), text: t("Android-ის პარამეტრებში მომხმარებელი თვითონ რთავს LinguaVision-ის სერვისს. ის კითხულობს მხოლოდ ეკრანზე ხილულ ტექსტს."), control: <Switch aria-label={t("Accessibility სერვისი")} checked={a11y} onCheckedChange={(v) => { setA11y(v); if (!v) setOn(false); }} /> },
    { n: 2, icon: Layers, title: t("„სხვა აპების თავზე ჩვენება“"), text: t("ეს ნებართვა საჭიროა, რომ მცურავი ღილაკი და თარგმანი სხვა აპლიკაციის თავზე გამოჩნდეს."), control: <Switch aria-label={t("სხვა აპების თავზე ჩვენება")} checked={overlay} onCheckedChange={(v) => { setOverlay(v); if (!v) setOn(false); }} /> },
    { n: 3, icon: MousePointerClick, title: t("დააჭირე მცურავ ღილაკს"), text: t("ღილაკი ჩნდება ნებისმიერი აპის თავზე. შეგიძლია გადაათრიო; დაჭერისას ეკრანის ტექსტი ითარგმნება."), control: null },
    { n: 4, icon: Languages, title: t("თარგმანი ტექსტის თავზე"), text: t("ქართული თარგმანი ჩნდება თითოეული შეტყობინების ზემოთ. შეტყობინებების ზოლიდან ყოველთვის შეგიძლია პაუზა ან გაჩერება."), control: null },
  ];

  return (
    <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_280px]">
      <ol className="space-y-3">
        {steps.map(({ n, icon: Icon, title, text, control }) => (
          <li key={n} className={cn("grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3 rounded-2xl border p-4 transition-colors", step === n ? "border-primary bg-primary/10" : "bg-background/40")}>
            <span className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-semibold", step > n ? "bg-verified/20 text-verified" : "bg-secondary")}>{step > n ? <Check className="h-4 w-4" /> : n}</span>
            <div className="min-w-0">
              <p className="flex items-center gap-2 font-semibold"><Icon className="h-4 w-4 shrink-0 text-primary" /> {title}</p>
              <p className="mt-1 text-sm text-muted-foreground">{text}</p>
            </div>
            {control}
          </li>
        ))}
        <Button variant="ghost" size="sm" className="rounded-full" onClick={reset}><RotateCcw /> {t("თავიდან")}</Button>
      </ol>

      <div className="mx-auto w-full max-w-[280px]">
        <div ref={frame} className="relative aspect-[9/18] select-none overflow-hidden rounded-[2.2rem] border-4 border-foreground/20 bg-card shadow-glow" aria-label={t("Android ტელეფონის სიმულაცია")}>
          <div className="flex items-center justify-between bg-secondary px-4 py-1 text-[10px] text-muted-foreground"><span>12:30</span><span>{t("სიმულაცია")}</span></div>
          {on && (
            <div className="flex items-center justify-between gap-2 bg-primary/15 px-3 py-1.5 text-[11px]">
              <span className="truncate">LinguaVision {paused ? t("შეჩერებულია") : t("თარგმნის")}</span>
              <span className="flex shrink-0 gap-1">
                <button type="button" aria-label={paused ? t("გაგრძელება") : t("პაუზა")} className="rounded-md bg-background/60 p-1" onClick={() => setPaused(!paused)}><Pause className="h-3 w-3" /></button>
                <button type="button" aria-label={t("გაჩერება")} className="rounded-md bg-background/60 p-1" onClick={() => { setOn(false); setPaused(false); }}><Square className="h-3 w-3" /></button>
              </span>
            </div>
          )}
          <div className="border-b px-4 py-2 text-sm font-semibold" dir="rtl">דנה</div>
          <div className="space-y-4 p-3 pt-5" dir="rtl">
            {CHAT.map((m) => (
              <div key={m.he} className={cn("relative w-fit max-w-[85%] rounded-2xl px-3 py-1.5 text-sm", m.me ? "mr-auto bg-primary/25" : "bg-secondary")}>
                {on && !paused && <span dir="ltr" className="animate-bubble absolute bottom-[calc(100%-4px)] left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-md bg-primary px-1.5 py-0.5 text-[10px] font-semibold text-primary-foreground">{m.ka}</span>}
                {m.he}
              </div>
            ))}
          </div>
          {ready ? (
            <button
              type="button"
              aria-label={t("მცურავი თარგმნის ღილაკი")}
              aria-pressed={on}
              className={cn("absolute z-20 grid h-12 w-12 -translate-x-1/2 -translate-y-1/2 touch-none place-items-center rounded-full bg-gold font-display text-xl font-extrabold text-primary-foreground shadow-glow", !on && "animate-pulse")}
              style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
              onPointerDown={(e) => { drag.current = { moved: false }; e.currentTarget.setPointerCapture(e.pointerId); }}
              onPointerMove={(e) => {
                if (!drag.current || !frame.current) return;
                if (Math.abs(e.movementX) + Math.abs(e.movementY) > 1) drag.current.moved = true;
                const r = frame.current.getBoundingClientRect();
                setPos({ x: Math.min(90, Math.max(10, ((e.clientX - r.left) / r.width) * 100)), y: Math.min(92, Math.max(12, ((e.clientY - r.top) / r.height) * 100)) });
              }}
              onPointerUp={() => { const moved = drag.current?.moved; drag.current = null; if (!moved) { setOn(!on); setPaused(false); } }}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setOn(!on); setPaused(false); } }}
            >{t("ლ")}</button>
          ) : (
            <p className="absolute inset-x-3 bottom-3 rounded-xl bg-background/80 p-2 text-center text-[11px] text-muted-foreground">{t("ჩართე ორივე ნებართვა, რომ მცურავი ღილაკი გამოჩნდეს")}</p>
          )}
        </div>
      </div>
    </div>
  );
}
