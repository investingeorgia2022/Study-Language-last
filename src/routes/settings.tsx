import { useT, translate } from "@/lib/i18n";
import { usePinGuard } from "@/components/lv/PinGuard";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Download, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/lib/auth";
import { clearAllIntelligence, getIntelligencePrefs, getLearningEvents } from "@/lib/intelligence";
import { deleteCloudIntelligence } from "@/lib/intelligence.functions";
import { useActiveProfile } from "@/lib/profiles";
import { setSettings, useSettings, type Settings } from "@/lib/settings";
import { clearUnavailable } from "@/lib/translation-service";
import { clearAllTutorData, getTutorMemories, getTutorPrefs, getTutorSessions } from "@/lib/tutor";
import { deleteCloudTutorData } from "@/lib/tutor.functions";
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
  const auth = useAuth();
  const profile = useActiveProfile();
  const runDeleteCloud = useServerFn(deleteCloudIntelligence);
  const runDeleteCloudTutor = useServerFn(deleteCloudTutorData);
  const { guard, dialog } = usePinGuard();
  const exportData = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      settings: s,
      vocabulary: getVocab(),
      intelligence: {
        preferences: getIntelligencePrefs(profile.id),
        events: getLearningEvents(profile.id),
      },
      tutor: {
        preferences: getTutorPrefs(profile.id),
        memories: getTutorMemories(profile.id),
        sessions: getTutorSessions(profile.id),
      },
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "linguavision-data.json";
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const deleteAll = () => {
    if (!confirm(t("წაიშალოს ყველა მონაცემი ამ ბრაუზერიდან?"))) return;
    [
      "lv.vocab",
      "lv.history",
      "lv.settings",
      "lv.intelligence.events.v1",
      "lv.intelligence.prefs.v1",
      "lv.tutor.memories.v1",
      "lv.tutor.sessions.v1",
      "lv.tutor.prefs.v1",
    ].forEach((k) => localStorage.removeItem(k));
    clearAllIntelligence();
    clearAllTutorData();
    if (auth.user) {
      void runDeleteCloud({ data: {} }).catch(() => {});
      void runDeleteCloudTutor({ data: {} }).catch(() => {});
    }
    toast.success(t("მონაცემები წაიშალა"));
    window.location.reload();
  };
  return (
    <main className="mx-auto max-w-3xl px-4 py-8 lg:px-8">
      <h1 className="font-display text-4xl font-bold tracking-tight">{t("პარამეტრები")}</h1>
      <p className="mt-2 text-muted-foreground">{t("ყველა მონაცემი ამჟამად ინახება მხოლოდ ამ მოწყობილობაზე.")}</p>

      <section className="mt-7">
        <h2 className="mb-3 font-display text-xl font-semibold text-foreground">{t("კონფიდენციალურობა და AI")}</h2>
        <div className="space-y-3">
          {TOGGLES.map((o) => (
            <label key={o.key} className="grid cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-4 rounded-2xl luxury-card p-5 transition-colors hover:border-primary/25">
              <span className="min-w-0">
                <span className="block font-semibold text-foreground">{t(o.title)}</span>
                <span className="mt-1 block text-sm leading-relaxed text-muted-foreground">{t(o.text)}</span>
              </span>
              <Switch
                checked={s[o.key]}
                onCheckedChange={(v) => {
                  const apply = () => {
                    setSettings({ [o.key]: v });
                    if (o.key === "aiConsent") clearUnavailable();
                  };
                  if (o.key === "showTranslation") apply();
                  else guard(apply);
                }}
              />
            </label>
          ))}
        </div>
      </section>

      <section className="mt-8 rounded-3xl luxury-card p-5 sm:p-6">
        <h2 className="font-display text-xl font-semibold text-foreground">{t("გარეგნობა")}</h2>
        <p className="mt-1 text-xs font-medium uppercase tracking-wider text-primary">{t("ფერები")}</p>
        <p className="mt-1 mb-4 text-sm text-muted-foreground">{t("აირჩიე აპის ფერთა პალიტრა. მუქი და ნათელი რეჟიმი ორივე მუშაობს.")}</p>
        <PalettePicker />
      </section>

      <section className="mt-8 rounded-3xl luxury-card p-5 sm:p-6">
        <h2 className="font-display text-xl font-semibold text-foreground">{t("მონაცემების მართვა")}</h2>
        <div className="mt-4 flex flex-wrap gap-3">
          <Button variant="outline" className="rounded-xl" onClick={exportData}>
            <Download /> {t("მონაცემების ექსპორტი")}
          </Button>
          <Button variant="destructive" className="rounded-xl" onClick={() => guard(deleteAll)}>
            <Trash2 /> {t("ყველაფრის წაშლა")}
          </Button>
        </div>
      </section>
      {dialog}
    </main>
  );
}
