// Shared Gemini helpers (server only).
import { streamChatCompletion, streamResponse, GatewayError } from "@lovable.dev/ai-gateway";

type Part = { type: "text"; text: string } | { type: "image_url"; image_url: { url: string } };
export type Msg = { role: "system" | "user" | "assistant"; content: string | Part[] };

export const GEORGIAN_HEBREW_TRANSLIT_RULES = `STRICT GEORGIAN PHONETIC TRANSLITERATION RULES FOR HEBREW:
Whenever you write Hebrew pronunciation or transliteration for a Georgian learner, use ONLY the Georgian alphabet (მხედრული) and NEVER Latin letters.
Follow these exact consonant mappings without exception:
- פ and פּ = ფ (e.g. פתח -> ფათახ, ספר -> სეფერ)
- ט = ტ (e.g. טוֹבָה -> ტოვა)
- ק = კ (e.g. קַיִץ -> კაიც)
- ח = ხ (e.g. חַם -> ხამ)
- ע = ყ (or silent vowel / ყ as appropriate, e.g. עִבְרִית -> ივრით / ყივრით)
- כ = ხ
- כּ = ქ
- ת = თ
- ה = ჰ
- ב = ვ
- בּ = ბ
Reference examples: "שְׁאֵלָה טוֹבָה — შეელა ტოვა", "קַיִץ — კაიც", "חַם — ხამ", "עִבְרִית — ივრით / ყივრით".`;

export async function runGemini(messages: Msg[], json = false): Promise<{ text: string; error: string | null }> {
  try {
    const stream = await streamChatCompletion({
      model: "google/gemini-3.8-flash",
      messages: messages as never,
      ...(json ? { response_format: { type: "json_object" as const } } : {}),
    });
    let text = "";
    for await (const ev of stream) {
      const c = ev.choices?.[0]?.delta?.content;
      if (typeof c === "string") text += c;
    }
    return { text, error: null };
  } catch (e) {
    return { text: "", error: failure(e) };
  }
}
function failure(e: unknown): string {
  if (e instanceof GatewayError) {
    console.error("AI call failed", e.code, e.httpStatus);
    return e.httpStatus === 429 ? "rate_limited" : e.httpStatus === 402 ? "credits" : "unavailable";
  }
  console.error("AI call failed", e);
  return "unavailable";
}
/** Structured answer from the default text model. `schema` is a strict JSON schema: every property required, no extra ones. */
export async function runStructured<T>(name: string, schema: Record<string, unknown>, instructions: string, input: string): Promise<{ data: T | null; error: string | null }> {
  try {
    const stream = await streamResponse({
      model: "openai/gpt-6.1-sol",
      instructions,
      input,
      text: { format: { type: "json_schema", name, schema, strict: true } },
    });
    let text = "";
    for await (const ev of stream) if (ev.type === "response.output_text.delta") text += ev.delta;
    const data = parseJson<T>(text);
    return data ? { data, error: null } : { data: null, error: "unavailable" };
  } catch (e) {
    return { data: null, error: failure(e) };
  }
}
export function parseJson<T>(t: string): T | null {
  try { return JSON.parse(t.replace(/^\s*```json\s*|```\s*$/g, "")) as T; } catch { return null; }
}
