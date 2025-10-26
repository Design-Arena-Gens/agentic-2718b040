import { DateTime } from "luxon";
import { OpenAI } from "openai";
import { hasOpenAIKey } from "./env";
import type { FetchedEmail } from "./gmail";

const ACTION_KEYWORDS = [
  "action",
  "approve",
  "asap",
  "confirm",
  "deadline",
  "due",
  "follow up",
  "need",
  "next step",
  "reminder",
  "review",
  "schedule",
  "submit",
  "urgent",
];

type SummarizableEmail = Pick<
  FetchedEmail,
  "id" | "subject" | "from" | "to" | "date" | "snippet" | "body"
>;

let openAIClient: OpenAI | null = null;

function getOpenAI(): OpenAI | null {
  if (!hasOpenAIKey()) return null;
  if (openAIClient) return openAIClient;
  openAIClient = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
  });
  return openAIClient;
}

function normalizeWhitespace(text: string) {
  return text.replace(/\s+/g, " ").trim();
}

function parseSentences(text: string) {
  const cleaned = normalizeWhitespace(text);
  if (!cleaned) return [];
  return cleaned
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);
}

function fallbackSummary(email: SummarizableEmail) {
  const combined = normalizeWhitespace(
    [email.subject, email.snippet, email.body].join(". "),
  );

  const sentences = parseSentences(combined);

  if (!sentences.length) {
    return email.subject ? `Subject: ${email.subject}` : "No readable content.";
  }

  if (sentences.length === 1) {
    return sentences[0];
  }

  const candidates = sentences.slice(0, 3);
  return candidates.join(" ");
}

export async function summarizeEmail(email: SummarizableEmail): Promise<string> {
  const client = getOpenAI();
  const truncatedBody = normalizeWhitespace(email.body || email.snippet || "").slice(
    0,
    4000,
  );

  if (!client) {
    return fallbackSummary({
      ...email,
      body: truncatedBody,
    });
  }

  try {
    const response = await client.responses.create({
      model: "gpt-4o-mini",
      input: [
        {
          role: "system",
          content:
            "You help busy professionals stay on top of their inbox. Summaries must be concise (2 sentences max) and note clear asks or deadlines.",
        },
        {
          role: "user",
          content: [
            `From: ${email.from}`,
            `To: ${email.to}`,
            `Date: ${email.date}`,
            `Subject: ${email.subject}`,
            "Body:",
            truncatedBody || "(empty)",
          ].join("\n"),
        },
      ],
      temperature: 0.2,
      max_output_tokens: 150,
    });

    const summary = response.output_text?.trim();
    if (summary) return summary;

    return fallbackSummary({
      ...email,
      body: truncatedBody,
    });
  } catch (error) {
    console.error("OpenAI summarization failed", error);
    return fallbackSummary({
      ...email,
      body: truncatedBody,
    });
  }
}

function findActionItems(text: string) {
  const sentences = parseSentences(text);
  const lowerKeywords = ACTION_KEYWORDS;

  const matches = sentences.filter((sentence) => {
    const lower = sentence.toLowerCase();
    return lowerKeywords.some((keyword) => lower.includes(keyword));
  });

  if (matches.length) {
    return matches.slice(0, 5);
  }

  // If no matches, pick the first sentence as a fallback action.
  return sentences.slice(0, 1);
}

function fallbackAggregate(emails: FetchedEmail[]) {
  if (!emails.length) {
    return {
      summary: "Your inbox is clear. No new conversations to review.",
      actionItems: [] as string[],
    };
  }

  const topSubjects = emails
    .slice(0, 5)
    .map((email) => email.subject || "(no subject)")
    .join("; ");

  const summary = `Latest ${emails.length} threads touch on: ${topSubjects}.`;

  const actionItems = emails
    .map((email) => fallbackSummary(email))
    .flatMap((text) => findActionItems(text))
    .slice(0, 5);

  return {
    summary,
    actionItems,
  };
}

export async function buildAggregateSummary(emails: FetchedEmail[]) {
  const client = getOpenAI();

  if (!client) {
    return fallbackAggregate(emails);
  }

  try {
    const response = await client.responses.create({
      model: "gpt-4o-mini",
      input: [
        {
          role: "system",
          content:
            "You summarize inbox activity for an executive. Provide a one paragraph overview and extract up to 5 bullet action items with owners and deadlines when present.",
        },
        {
          role: "user",
          content:
            "Summarize the following emails:\n" +
            emails
              .map((email, index) => {
                const timestamp = DateTime.fromJSDate(new Date(email.date ?? Date.now()));
                const formattedDate = timestamp.isValid
                  ? timestamp.toISO()
                  : new Date(email.date ?? Date.now()).toISOString();
                const trimmedBody = normalizeWhitespace(email.body).slice(0, 2000);
                return [
                  `Email ${index + 1}`,
                  `Subject: ${email.subject}`,
                  `From: ${email.from}`,
                  `Date: ${formattedDate}`,
                  `Summary: ${email.summary}`,
                  `Body: ${trimmedBody}`,
                ].join("\n");
              })
              .join("\n\n"),
        },
      ],
      temperature: 0.3,
      max_output_tokens: 300,
    });

    const text = response.output_text ?? "";
    if (!text) return fallbackAggregate(emails);

    const [summaryBlock, ...rest] = text.split("\n").filter((line) => line.trim().length);
    const actionItems = rest
      .filter((line) => line.trim().startsWith("-"))
      .map((line) => line.replace(/^-+\s*/, "").trim())
      .slice(0, 5);

    return {
      summary: summaryBlock ?? "Inbox overview unavailable.",
      actionItems,
    };
  } catch (error) {
    console.error("OpenAI aggregate summary failed", error);
    return fallbackAggregate(emails);
  }
}
