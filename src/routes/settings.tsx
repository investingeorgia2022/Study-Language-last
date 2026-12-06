import { useT, translate } from "@/lib/i18n";
import { usePinGuard } from "@/components/lv/PinGuard";
import { createFileRoute } from "@tanstack/react-router";
import { Download, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { setSettings, useSettings, type Settings } from "@/lib/settings";
import { clearUnavailable } from "@/lib/translation-service";
import { getVocab } from "@/lib/vocab";
import { PalettePicker } from "@/components/lv/PalettePicker";

export const Route = createFileRoute("/settings")({
  head: ({ match }) => ({
    meta: [
      { title: translate(match.context.uiLang, "პარამეტრები — LinguaVision") },
      { name: "description", content: "Privacy, consent and reading preferences." },
      { property: "og:title", content: translate(match.context.uiLang, "პარამეტრები — LinguaVision") },
      { property: "og:description", content: "Privacy, consent and reading preferences." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SettingsPage,
});

const TOGGLES: { key: keyof Pick<Settings, "aiConsent" | "historyConsent" | "showTranslation">; title: string; text: string }[] = [
  { key: "aiConsent", title: "AI დამუშავება", text: "უცნობი სიტყვები იგზავნება AI თარგმნის სერვისზე. გამორთვისას მუშაობს მხოლოდ ჩაშენებული ლექსიკონი." },
  { key: "historyConsent", title: "კითხვის ისტორიის შენახვა", text: "ამ ბრაუზერში დაიმახსოვრებს ბოლო ტექსტს და პოზიციას. გამორთვისას ისტორია იშლება." },
  { key: "showTranslation", title: "თარგმანი სიტყვის ზემოთ", text: "აქტიური სიტყვის თარგმანი ჩანს პირდაპირ მის ზემოთ." },
];

function SettingsPage() {
  const t = useT();
  const s = useSettings();
  const { guard, dialog } = usePinGuard();
  const exportData = () => {
    const blob = new Blob([JSON.stringify({ settings: s, vocabulary: getVocab() }, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "linguavision-data.json";
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const deleteAll = () => {
    if (!confirm(t("წაიშალოს ყველა მონაცემი ამ ბრაუზერიდან?"))) return;
    ["lv.vocab", "lv.history", "lv.settings"].forEach((k) => localStorage.removeItem(k));
    toast.success(t("მონაცემები წაიშალა"));
    window.location.reload();
  };
  return (
    <main className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="font-display text-4xl font-bold tracking-tight">{t("პარამეტრები")}</h1>
      <p className="mt-2 text-muted-foreground">{t("ყველა მონაცემი ამჟამად ინახება მხოლოდ ამ მოწყობილობაზე.")}</p>
      <div className="mt-6 space-y-3">
        {TOGGLES.map((o) => (
          <label key={o.key} className="grid cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-4 rounded-2xl glass p-5">
            <span className="min-w-0">
              <span className="block font-semibold">{t(o.title)}</span>
              <span className="mt-1 block text-sm text-muted-foreground">{t(o.text)}</span>
            </span>
            <Switch checked={s[o.key]} onCheckedChange={(v) => { const apply = () => { setSettings({ [o.key]: v }); if (o.key === "aiConsent") clearUnavailable(); }; if (o.key === "showTranslation") apply(); else guard(apply); }} />
          </label>
        ))}
      </div>
      <section className="mt-8">
        <h2 className="font-display text-2xl font-semibold">{t("ფერები")}</h2>
        <p className="mt-1 mb-4 text-sm text-muted-foreground">{t("აირჩიე აპის ფერთა პალიტრა. მუქი და ნათელი რეჟიმი ორივე მუშაობს.")}</p>
        <PalettePicker />
      </section>
      <div className="mt-8 flex flex-wrap gap-3">
        <Button variant="outline" onClick={exportData}><Download /> {t("მონაცემების ექსპორტი")}</Button>
        <Button variant="destructive" onClick={() => guard(deleteAll)}><Trash2 /> {t("ყველაფრის წაშლა")}</Button>
      </div>
      {dialog}
    </main>
  );
}
