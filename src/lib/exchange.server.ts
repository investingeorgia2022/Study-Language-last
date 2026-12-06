import { parseJson, runGemini, runStructured } from "./ai.server";

const NAMES = { ka: "Georgian", en: "English", he: "Hebrew" } as const;
type L = keyof typeof NAMES;
export async function exchangeTopicAi(a: L, b: L, interests: string[]) {
  const r = await runGemini([
    { role: "system", content: `You suggest one friendly conversation starter for two language-exchange partners (they may be children, keep it safe and age-appropriate). Base it on their shared interests: ${interests.join(", ") || "everyday life"}. Write one short open question. Respond ONLY with JSON {"a":"<the question in ${NAMES[a]}>","b":"<the same question in ${NAMES[b]}>"}.` },
    { role: "user", content: "Give us a topic." },
  ], true);
  const j = r.error ? null : parseJson<{ a?: string; b?: string }>(r.text);
  if (!j?.a || !j?.b) return { a: "", b: "", error: r.error ?? "unavailable" };
  return { a: j.a, b: j.b, error: null as string | null };
}

/** Whole-sentence translation for a chat message; labelled as AI in the UI. */
export async function translateMessageAi(text: string, target: L) {
  const r = await runGemini([
    { role: "system", content: `Translate the user's chat message into ${NAMES[target]}. Keep meaning and tone. If you cannot translate it, return an empty string. Respond ONLY with JSON {"t":"<translation>"}.` },
    { role: "user", content: text },
  ], true);
  const j = r.error ? null : parseJson<{ t?: string }>(r.text);
  return j?.t ? { text: j.t, error: null as string | null } : { text: "", error: r.error ?? "unavailable" };
}

const obj = (properties: Record<string, unknown>) => ({ type: "object", properties, required: Object.keys(properties), additionalProperties: false });
const str = { type: "string" };

export type Polish = { polished: string; note: string; changed: boolean; error: string | null };
/** How a native speaker would phrase the learner's draft, before it is sent. */
export async function polishMessageAi(text: string, native: L): Promise<Polish> {
  const r = await runStructured<{ polished: string; note: string; changed: boolean }>(
    "polish",
    obj({ polished: str, note: str, changed: { type: "boolean" } }),
    `A language learner wrote a chat message to a language-exchange partner. Keep the language the message is written in and its meaning and tone.
"polished": how a friendly native speaker would naturally write the same message. "changed": false when the draft is already natural and correct (then "polished" equals the draft). "note": one short sentence in ${NAMES[native]} explaining the most important change, or "" when nothing changed.
Do not add new content. The learner may be a child: keep it age-appropriate.`,
    text,
  );
  if (!r.data) return { polished: "", note: "", changed: false, error: r.error ?? "unavailable" };
  return { polished: r.data.polished.trim(), note: r.data.note.trim(), changed: r.data.changed && r.data.polished.trim() !== text.trim(), error: null };
}

/** First sentence of a story the two partners continue in turns. */
export async function storyOpeningAi(a: L, b: L, interests: string[]) {
  const r = await runStructured<{ a: string; b: string }>(
    "story_opening",
    obj({ a: str, b: str }),
    `Two language-exchange partners (they may be children, keep it safe and age-appropriate) will write a story together, one sentence each in turn. Write one intriguing opening sentence, simple enough for a learner, inspired by: ${interests.join(", ") || "everyday life"}.
"a": the sentence in ${NAMES[a]}. "b": the same sentence in ${NAMES[b]}.`,
    "Start our story.",
  );
  return r.data?.a && r.data.b ? { a: r.data.a, b: r.data.b, error: null as string | null } : { a: "", b: "", error: r.error ?? "unavailable" };
}

export type StoryReview = { feedback: string; phrases: { phrase: string; meaning: string }[]; error: string | null };
/** Kind feedback on the finished story plus a few phrases worth keeping. */
export async function storyReviewAi(lines: string[], native: L): Promise<StoryReview> {
  const r = await runStructured<{ feedback: string; phrases: { phrase: string; meaning: string }[] }>(
    "story_review",
    obj({ feedback: str, phrases: { type: "array", items: obj({ phrase: str, meaning: str }) } }),
    `Two language-exchange partners wrote a short story together, one line each. Reply for a reader whose native language is ${NAMES[native]}.
"feedback": two or three warm sentences in ${NAMES[native]} about the story and one thing to improve in the language.
"phrases": 3 to 5 useful words or short phrases taken from the story that are NOT in ${NAMES[native]}, each with its "meaning" in ${NAMES[native]}. If there are none, return an empty list. Never invent phrases that are not in the story.`,
    lines.join("\n"),
  );
  if (!r.data) return { feedback: "", phrases: [], error: r.error ?? "unavailable" };
  return { feedback: r.data.feedback.trim(), phrases: r.data.phrases.filter((x) => x.phrase.trim() && x.meaning.trim()).slice(0, 5), error: null };
}
