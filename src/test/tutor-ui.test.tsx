import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const converseMock = vi.fn();
const summarizeMock = vi.fn();

vi.mock("@tanstack/react-router", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@tanstack/react-router")>();
  return {
    ...actual,
    Link: ({
      to,
      children,
      activeOptions: _ao,
      ...rest
    }: {
      to: string;
      children: ReactNode;
      activeOptions?: unknown;
      [k: string]: unknown;
    }) => (
      <a href={to} {...rest}>
        {children}
      </a>
    ),
  };
});

vi.mock("@tanstack/react-start", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@tanstack/react-start")>();
  return {
    ...actual,
    useServerFn: (fn: unknown) => {
      if (fn === tutorConverse) return converseMock;
      if (fn === tutorSummarizeSession) return summarizeMock;
      return vi.fn().mockResolvedValue({ ok: true, memories: [], sessions: [] });
    },
  };
});

import { LangProvider, type UiLang } from "@/lib/i18n";
import { clearAllIntelligence } from "@/lib/intelligence";
import { setSettings } from "@/lib/settings";
import { clearAllTutorData } from "@/lib/tutor";
import { tutorConverse, tutorSummarizeSession } from "@/lib/tutor.functions";
import { replaceVocab } from "@/lib/vocab";
import { TeacherWorkspace } from "@/routes/teacher";

function renderTutor(lang: UiLang = "en") {
  return render(
    <LangProvider initial={lang}>
      <TeacherWorkspace />
    </LangProvider>,
  );
}

describe("AI Tutor With Learning Memory UI", () => {
  beforeEach(() => {
    localStorage.clear();
    clearAllTutorData();
    clearAllIntelligence();
    replaceVocab([]);
    setSettings({ aiConsent: true });
    converseMock.mockReset();
    summarizeMock.mockReset();
  });

  afterEach(() => {
    cleanup();
  });

  it("renders all 6 supported modes in English and RTL Hebrew without fake pronunciation scoring", () => {
    renderTutor("en");
    expect(screen.getByRole("tab", { name: "Free conversation" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Guided conversation" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Role-play" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Vocabulary practice" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Grammar coaching" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Exam / Interview prep" })).toBeInTheDocument();
    // Must not expose an unsupported pronunciation scoring mode
    expect(screen.queryByRole("tab", { name: /pronunciation/i })).not.toBeInTheDocument();

    // Exam prep shows explicit practice-only disclosure
    fireEvent.click(screen.getByRole("tab", { name: "Exam / Interview prep" }));
    expect(screen.getByTestId("exam-prep-disclaimer")).toHaveTextContent(
      "Practice only — this is not an official exam or certification result.",
    );

    cleanup();
    renderTutor("he");
    expect(screen.getByRole("main")).toHaveAttribute("dir", "rtl");
    expect(screen.getByRole("tab", { name: "שיחה חופשית" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "זיכרון למידה" })).toBeInTheDocument();
  });

  it("supports conversation, structured corrections, 1-click vocab save, mode switching without losing context, and grounded summary", async () => {
    converseMock.mockResolvedValueOnce({
      ok: true,
      safetyNotice: false,
      data: {
        reply: "שלום! איזה קפה אתה אוהב?",
        nativeGloss: "Hello! Which coffee do you like?",
        corrections: [
          {
            original: "אני רוצה קפה",
            suggested: "אני רוצה קפה, בבקשה",
            reason: "Polite phrasing in a café",
            naturalAlternative: "אפשר קפה, בבקשה?",
            category: "register",
          },
        ],
        selfCorrectionPrompt: "Try adding a polite closing word.",
        tip: "Use בבקשה for polite requests.",
        vocabSuggestions: [{ word: "בבקשה", meaning: "please", note: "polite", example: "קפה, בבקשה" }],
      },
    });

    summarizeMock.mockResolvedValueOnce({
      ok: true,
      cached: false,
      summary: {
        idempotencyKey: "k1",
        overview: "Practiced polite café requests in Hebrew.",
        keyCorrections: [],
        usefulVocab: [{ word: "קפה", meaning: "coffee" }],
        practiceTasks: [
          {
            id: "pt1",
            title: "Order tea",
            prompt: "Ask politely for tea.",
            skill: "pragmatic",
          },
        ],
        nextAction: "Review saved words in Vocabulary.",
        observedPatterns: [
          {
            category: "vocab_pattern",
            content: "Uses polite café expressions",
            reason: "Practiced in this session",
          },
        ],
        generatedAt: Date.now(),
      },
    });

    renderTutor("en");
    const textarea = screen.getByPlaceholderText("Write an answer or question…");
    fireEvent.change(textarea, { target: { value: "אני רוצה קפה" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    await waitFor(() => {
      expect(screen.getByText("שלום! איזה קפה אתה אוהב?")).toBeInTheDocument();
    });
    expect(screen.getByTestId("correction")).toHaveTextContent("אני רוצה קפה, בבקשה");

    // 1-click vocabulary save & deduplication
    const vocabBtn = screen.getByRole("button", { name: /בבקשה/i });
    fireEvent.click(vocabBtn);
    expect(vocabBtn).toBeDisabled();

    // Switching mode must preserve conversation context!
    fireEvent.click(screen.getByRole("tab", { name: "Grammar coaching" }));
    expect(screen.getByText("שלום! איזה קפה אתה אוהב?")).toBeInTheDocument();

    // End & Summarize session
    fireEvent.click(screen.getByRole("button", { name: "End & summarize session" }));
    await waitFor(() => {
      expect(screen.getByTestId("session-summary")).toBeInTheDocument();
    });
    expect(screen.getByText("Practiced polite café requests in Hebrew.")).toBeInTheDocument();

    // Save selected observed pattern to Learning Memory on explicit user confirmation
    fireEvent.click(screen.getByRole("button", { name: "Save selected to memory" }));
    expect(screen.getAllByText("Uses polite café expressions").length).toBeGreaterThanOrEqual(2);
  });

  it("allows inspecting, adding, pausing, and deleting learning memory items", () => {
    renderTutor("en");
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    fireEvent.change(
      screen.getByPlaceholderText("What should the tutor remember? (e.g., practicing café dialogues)"),
      { target: { value: "Focus on past tense verbs" } },
    );
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByText("Focus on past tense verbs")).toBeInTheDocument();

    // Pause item
    fireEvent.click(screen.getByRole("button", { name: "Pause" }));
    expect(screen.getByRole("button", { name: "Continue" })).toBeInTheDocument();

    // Delete item
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(screen.queryByText("Focus on past tense verbs")).not.toBeInTheDocument();
  });

  it("recovers gracefully from provider timeouts with an explicit retry button", async () => {
    converseMock
      .mockResolvedValueOnce({ ok: false, error: "timeout" })
      .mockResolvedValueOnce({
        ok: true,
        safetyNotice: false,
        data: {
          reply: "שלום! בוא נמשיך.",
          nativeGloss: "",
          corrections: [],
          selfCorrectionPrompt: "",
          tip: "",
          vocabSuggestions: [],
        },
      });

    renderTutor("en");
    const textarea = screen.getByPlaceholderText("Write an answer or question…");
    fireEvent.change(textarea, { target: { value: "שלום" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent("The response took too long.");
    });
    // User message stays preserved
    expect(screen.getByText("שלום")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => {
      expect(screen.getByText("שלום! בוא נמשיך.")).toBeInTheDocument();
    });
  });
});
