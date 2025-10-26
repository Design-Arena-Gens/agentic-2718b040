import { google } from "googleapis";
import { OAuth2Client } from "google-auth-library";
import { MissingConfigError, loadGmailEnv } from "./env";
import { summarizeEmail, buildAggregateSummary } from "./summarize";

type GmailMessageHeader = {
  name?: string | null;
  value?: string | null;
};

type GmailPayload = {
  body?: { data?: string | null } | null;
  parts?: GmailPayload[] | null;
  mimeType?: string | null;
};

export type FetchedEmail = {
  id: string;
  threadId: string;
  subject: string;
  from: string;
  to: string;
  date: string;
  snippet: string;
  body: string;
  summary: string;
};

function getHeader(headers: GmailMessageHeader[] | null | undefined, key: string) {
  if (!headers) return "";
  const match = headers.find(
    (header) => header.name?.toLowerCase() === key.toLowerCase(),
  );
  return match?.value ?? "";
}

function decodePayloadData(data: string | null | undefined) {
  if (!data) return "";
  try {
    const normalized = data.replace(/-/g, "+").replace(/_/g, "/");
    const buffer = Buffer.from(normalized, "base64");
    return buffer.toString("utf-8");
  } catch {
    return "";
  }
}

function stripHtml(html: string) {
  return html.replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ");
}

function extractBody(payload: GmailPayload | null | undefined): string {
  if (!payload) return "";

  const bodyData = payload.body?.data;
  if (bodyData) {
    const decoded = decodePayloadData(bodyData);
    if (payload.mimeType?.includes("text/html")) {
      return stripHtml(decoded);
    }
    return decoded;
  }

  if (!payload.parts?.length) return "";

  const partBodies = payload.parts
    .map((part) => extractBody(part))
    .filter((part) => part.trim().length > 0);

  return partBodies.join("\n");
}

let cachedClient: OAuth2Client | null = null;

function getGmailClient(): { gmail: ReturnType<typeof google.gmail>; oauth: OAuth2Client } {
  if (cachedClient) {
    return {
      gmail: google.gmail({ version: "v1", auth: cachedClient }),
      oauth: cachedClient,
    };
  }

  const env = loadGmailEnv();

  const oauth = new google.auth.OAuth2(
    env.GOOGLE_CLIENT_ID,
    env.GOOGLE_CLIENT_SECRET,
    env.GOOGLE_REDIRECT_URI,
  );

  oauth.setCredentials({
    refresh_token: env.GOOGLE_REFRESH_TOKEN,
  });

  cachedClient = oauth;

  return {
    gmail: google.gmail({ version: "v1", auth: oauth }),
    oauth,
  };
}

export interface FetchOptions {
  maxResults?: number;
  query?: string;
  labelIds?: string[];
}

export interface FetchResult {
  emails: FetchedEmail[];
  aggregateSummary: string;
  aggregateActionItems: string[];
}

export async function fetchInbox(options: FetchOptions = {}): Promise<FetchResult> {
  const { gmail } = getGmailClient();

  const maxResults = Math.min(Math.max(options.maxResults ?? 10, 1), 50);

  const listResponse = await gmail.users.messages.list({
    userId: "me",
    labelIds: options.labelIds,
    maxResults,
    q: options.query,
  });

  const messages = listResponse.data.messages ?? [];

  if (!messages.length) {
    return {
      emails: [],
      aggregateSummary: "Your inbox is clear. No new conversations to review.",
      aggregateActionItems: [],
    };
  }

  const detailedMessages = await Promise.all(
    messages.map(async (message) => {
      if (!message.id) {
        throw new Error("Encountered message without id");
      }

      const response = await gmail.users.messages.get({
        userId: "me",
        id: message.id,
        format: "full",
      });

      const data = response.data;
      const headers = data.payload?.headers ?? [];
      const subject = getHeader(headers, "Subject");
      const from = getHeader(headers, "From");
      const to = getHeader(headers, "To");
      const date = getHeader(headers, "Date");
      const snippet = data.snippet ?? "";
      const body = extractBody(data.payload) || snippet;

      const summary = await summarizeEmail({
        id: message.id,
        subject,
        from,
        to,
        date,
        snippet,
        body,
      });

      return {
        id: message.id,
        threadId: data.threadId ?? message.threadId ?? message.id,
        subject: subject || "(no subject)",
        from,
        to,
        date,
        snippet,
        body,
        summary,
      };
    }),
  );

  const { summary: aggregateSummary, actionItems: aggregateActionItems } =
    await buildAggregateSummary(detailedMessages);

  return {
    emails: detailedMessages,
    aggregateSummary,
    aggregateActionItems,
  };
}

export function assertGmailCredentialsAvailable() {
  try {
    loadGmailEnv();
    return true;
  } catch (error) {
    if (error instanceof MissingConfigError) {
      return false;
    }
    throw error;
  }
}
