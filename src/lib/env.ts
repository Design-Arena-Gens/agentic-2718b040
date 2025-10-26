import { z } from "zod";

export class MissingConfigError extends Error {
  readonly code = "CONFIG_ERROR";

  constructor(message: string) {
    super(message);
    this.name = "MissingConfigError";
  }
}

const gmailEnvSchema = z.object({
  GOOGLE_CLIENT_ID: z.string().min(1, "GOOGLE_CLIENT_ID is required"),
  GOOGLE_CLIENT_SECRET: z.string().min(1, "GOOGLE_CLIENT_SECRET is required"),
  GOOGLE_REFRESH_TOKEN: z.string().min(1, "GOOGLE_REFRESH_TOKEN is required"),
  GOOGLE_REDIRECT_URI: z
    .string()
    .optional()
    .default("https://developers.google.com/oauthplayground"),
});

export type GmailEnvConfig = z.infer<typeof gmailEnvSchema>;

let cachedConfig: GmailEnvConfig | null = null;

export function loadGmailEnv(): GmailEnvConfig {
  if (cachedConfig) return cachedConfig;

  const parsed = gmailEnvSchema.safeParse({
    GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET,
    GOOGLE_REFRESH_TOKEN: process.env.GOOGLE_REFRESH_TOKEN,
    GOOGLE_REDIRECT_URI: process.env.GOOGLE_REDIRECT_URI,
  });

  if (!parsed.success) {
    const [issue] = parsed.error.issues;
    throw new MissingConfigError(issue?.message ?? "Missing Gmail configuration");
  }

  cachedConfig = parsed.data;
  return cachedConfig;
}

export const openAISchema = z
  .object({
    OPENAI_API_KEY: z.string().min(1),
  })
  .partial();

export type OpenAIEnvConfig = z.infer<typeof openAISchema>;

let openAiChecked = false;

export function hasOpenAIKey(): boolean {
  if (openAiChecked) return Boolean(process.env.OPENAI_API_KEY);
  openAiChecked = true;
  return Boolean(process.env.OPENAI_API_KEY);
}
