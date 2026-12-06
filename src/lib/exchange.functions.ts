import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { exchangeTopicAi, polishMessageAi, storyOpeningAi, storyReviewAi, translateMessageAi } from "./exchange.server";

const lang = z.enum(["ka", "en", "he"]);
export const exchangeTopic = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ a: lang, b: lang, interests: z.array(z.string().max(30)).max(24) }).parse(d))
  .handler(async ({ data }) => exchangeTopicAi(data.a, data.b, data.interests));

export const exchangeTranslate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ text: z.string().min(1).max(2000), target: lang }).parse(d))
  .handler(async ({ data }) => translateMessageAi(data.text, data.target));

export const exchangePolish = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ text: z.string().min(2).max(2000), native: lang }).parse(d))
  .handler(async ({ data }) => polishMessageAi(data.text, data.native));

export const exchangeStoryOpening = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ a: lang, b: lang, interests: z.array(z.string().max(30)).max(24) }).parse(d))
  .handler(async ({ data }) => storyOpeningAi(data.a, data.b, data.interests));

export const exchangeStoryReview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ lines: z.array(z.string().min(1).max(600)).min(2).max(40), native: lang }).parse(d))
  .handler(async ({ data }) => storyReviewAi(data.lines, data.native));
