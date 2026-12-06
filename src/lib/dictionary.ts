// Small built-in offline dictionary of very common words, curated by hand.
// Entries here are marked "dictionary" (verified); everything else comes from AI or is unavailable.
import type { Lang } from "./text";

type Entry = { ka: string; en?: string; he?: string; pos?: string };

const HE: Record<string, Entry> = {
  שלום: { ka: "მშვიდობა; გამარჯობა", en: "peace; hello", pos: "noun" },
  בראשית: { ka: "დასაბამად", en: "in the beginning", pos: "noun" },
  ברא: { ka: "შექმნა", en: "created", pos: "verb" },
  אלהים: { ka: "ღმერთი", en: "God", pos: "noun" },
  את: { ka: "(პირდაპირი დამატების ნიშანი)", en: "(direct object marker)", pos: "particle" },
  השמים: { ka: "ცა", en: "the heavens", pos: "noun" },
  הארץ: { ka: "დედამიწა", en: "the earth", pos: "noun" },
  ארץ: { ka: "ქვეყანა; მიწა", en: "land; earth", pos: "noun" },
  אור: { ka: "სინათლე", en: "light", pos: "noun" },
  יום: { ka: "დღე", en: "day", pos: "noun" },
  לילה: { ka: "ღამე", en: "night", pos: "noun" },
  ספר: { ka: "წიგნი", en: "book", pos: "noun" },
  מים: { ka: "წყალი", en: "water", pos: "noun" },
  אני: { ka: "მე", en: "I", pos: "pronoun" },
  אתה: { ka: "შენ (მამრ.)", en: "you (m.)", pos: "pronoun" },
  הוא: { ka: "ის (მამრ.)", en: "he", pos: "pronoun" },
  היא: { ka: "ის (მდედრ.)", en: "she", pos: "pronoun" },
  אנחנו: { ka: "ჩვენ", en: "we", pos: "pronoun" },
  לא: { ka: "არა", en: "no; not", pos: "adverb" },
  כן: { ka: "კი; დიახ", en: "yes", pos: "adverb" },
  טוב: { ka: "კარგი", en: "good", pos: "adjective" },
  אהבה: { ka: "სიყვარული", en: "love", pos: "noun" },
  בית: { ka: "სახლი", en: "house", pos: "noun" },
  ילד: { ka: "ბავშვი", en: "child", pos: "noun" },
  אמא: { ka: "დედა", en: "mother", pos: "noun" },
  אבא: { ka: "მამა", en: "father", pos: "noun" },
  תודה: { ka: "მადლობა", en: "thank you", pos: "interjection" },
  ויאמר: { ka: "და თქვა", en: "and said", pos: "verb" },
  ויהי: { ka: "და იყო", en: "and there was", pos: "verb" },
  על: { ka: "ზე; შესახებ", en: "on; about", pos: "preposition" },
  עם: { ka: "ერი; -თან ერთად", en: "people; with", pos: "noun/preposition" },
  כל: { ka: "ყველა", en: "all; every", pos: "determiner" },
  שאלה: { ka: "კითხვა; შეკითხვა", en: "question", pos: "noun" },
  טובה: { ka: "კარგი (მდედრ.); სიკეთე", en: "good (f.); favor", pos: "adjective" },
  קיץ: { ka: "ზაფხული", en: "summer", pos: "noun" },
  חם: { ka: "ცხელი; თბილი", en: "hot; warm", pos: "adjective" },
  עברית: { ka: "ებრაული", en: "Hebrew", pos: "noun" },
};

const EN: Record<string, Entry> = {
  the: { ka: "(განსაზღვრული არტიკლი)", pos: "article" },
  a: { ka: "(განუსაზღვრელი არტიკლი)", pos: "article" },
  and: { ka: "და", he: "ו", pos: "conjunction" },
  hello: { ka: "გამარჯობა", he: "שלום", pos: "interjection" },
  peace: { ka: "მშვიდობა", he: "שלום", pos: "noun" },
  book: { ka: "წიგნი", he: "ספר", pos: "noun" },
  water: { ka: "წყალი", he: "מים", pos: "noun" },
  light: { ka: "სინათლე", he: "אור", pos: "noun" },
  day: { ka: "დღე", he: "יום", pos: "noun" },
  night: { ka: "ღამე", he: "לילה", pos: "noun" },
  house: { ka: "სახლი", he: "בית", pos: "noun" },
  love: { ka: "სიყვარული", he: "אהבה", pos: "noun" },
  good: { ka: "კარგი", he: "טוב", pos: "adjective" },
  i: { ka: "მე", he: "אני", pos: "pronoun" },
  you: { ka: "შენ; თქვენ", he: "אתה", pos: "pronoun" },
  we: { ka: "ჩვენ", he: "אנחנו", pos: "pronoun" },
  is: { ka: "არის", pos: "verb" },
  read: { ka: "კითხვა", pos: "verb" },
  language: { ka: "ენა", pos: "noun" },
  word: { ka: "სიტყვა", pos: "noun" },
  world: { ka: "სამყარო", pos: "noun" },
  in: { ka: "-ში", pos: "preposition" },
  of: { ka: "-ის", pos: "preposition" },
  to: { ka: "-ს; -კენ", pos: "preposition" },
  thank: { ka: "მადლობა", pos: "verb" },
  child: { ka: "ბავშვი", he: "ילד", pos: "noun" },
  mother: { ka: "დედა", he: "אמא", pos: "noun" },
  father: { ka: "მამა", he: "אבא", pos: "noun" },
  yes: { ka: "კი; დიახ", he: "כן", pos: "adverb" },
  no: { ka: "არა", he: "לא", pos: "adverb" },
};

const KA: Record<string, { en: string; he?: string; pos?: string }> = {
  გამარჯობა: { en: "hello", he: "שלום", pos: "interjection" },
  მადლობა: { en: "thank you", he: "תודה", pos: "interjection" },
  წიგნი: { en: "book", he: "ספר", pos: "noun" },
  წყალი: { en: "water", he: "מים", pos: "noun" },
  სახლი: { en: "house", he: "בית", pos: "noun" },
  დედა: { en: "mother", he: "אמא", pos: "noun" },
  მამა: { en: "father", he: "אבא", pos: "noun" },
  და: { en: "and", he: "ו", pos: "conjunction" },
  მე: { en: "I", he: "אני", pos: "pronoun" },
  შენ: { en: "you", he: "אתה", pos: "pronoun" },
  ჩვენ: { en: "we", he: "אנחנו", pos: "pronoun" },
  კარგი: { en: "good", he: "טוב", pos: "adjective" },
  სიყვარული: { en: "love", he: "אהבה", pos: "noun" },
  დღე: { en: "day", he: "יום", pos: "noun" },
  ღამე: { en: "night", he: "לילה", pos: "noun" },
  სინათლე: { en: "light", he: "אור", pos: "noun" },
  ენა: { en: "language; tongue", pos: "noun" },
  სიტყვა: { en: "word", pos: "noun" },
  არის: { en: "is", pos: "verb" },
  არა: { en: "no; not", he: "לא", pos: "adverb" },
  კი: { en: "yes", he: "כן", pos: "adverb" },
  ბავშვი: { en: "child", he: "ילד", pos: "noun" },
  მშვიდობა: { en: "peace", he: "שלום", pos: "noun" },
  სამყარო: { en: "world", pos: "noun" },
};

export function lookupLocal(norm: string, src: Lang, target: Lang): { t: string; pos?: string } | null {
  if (src === target) return null;
  if (src === "he") {
    const e = HE[norm];
    const t = e && (target === "ka" ? e.ka : e.en);
    return t ? { t, ...(e?.pos ? { pos: e.pos } : {}) } : null;
  }
  if (src === "en") {
    const e = EN[norm];
    const t = e && (target === "ka" ? e.ka : e.he);
    return t ? { t, ...(e?.pos ? { pos: e.pos } : {}) } : null;
  }
  const e = KA[norm];
  const t = e && (target === "en" ? e.en : e.he);
  return t ? { t, ...(e?.pos ? { pos: e.pos } : {}) } : null;
}

/** Verified Hebrew→Georgian pairs, used as a starter practice deck. */
export function hebrewStarterDeck(): { word: string; meaning: string }[] {
  return Object.entries(HE).filter(([, e]) => !e.ka.startsWith("(")).map(([word, e]) => ({ word, meaning: e.ka }));
}
