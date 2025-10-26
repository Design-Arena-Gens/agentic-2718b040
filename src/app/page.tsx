"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { formatDistanceToNow } from "date-fns";

type Email = {
  id: string;
  subject: string;
  from: string;
  to: string;
  date: string;
  snippet: string;
  body: string;
  summary: string;
  threadId: string;
};

type InboxResponse = {
  emails: Email[];
  aggregateSummary: string;
  aggregateActionItems: string[];
  refreshedAt: string;
};

const defaultResponse: InboxResponse = {
  emails: [],
  aggregateSummary: "",
  aggregateActionItems: [],
  refreshedAt: "",
};

const LABEL_OPTIONS = [
  { label: "All inbox", value: "INBOX" },
  { label: "Primary", value: "CATEGORY_PERSONAL" },
  { label: "Updates", value: "CATEGORY_UPDATES" },
  { label: "Promotions", value: "CATEGORY_PROMOTIONS" },
  { label: "Forums", value: "CATEGORY_FORUMS" },
  { label: "Starred", value: "STARRED" },
];

const TIME_RANGE_OPTIONS = [
  { label: "Any time", value: "" },
  { label: "Today", value: "newer_than:1d" },
  { label: "Last 3 days", value: "newer_than:3d" },
  { label: "Last week", value: "newer_than:7d" },
  { label: "Last 30 days", value: "newer_than:30d" },
];

function buildQuery(search: string, timeRange: string) {
  const parts = [search.trim(), timeRange.trim()].filter(Boolean);
  return parts.join(" ");
}

function formatSender(sender: string) {
  if (!sender) return "Unknown sender";
  const match = sender.match(/"?([^"]+)"?\s*<(.+)>/);
  if (!match) return sender;
  return `${match[1]} · ${match[2]}`;
}

function formatDate(date: string) {
  const parsed = date ? new Date(date) : null;
  if (!parsed || Number.isNaN(parsed.valueOf())) return "Unknown date";
  return formatDistanceToNow(parsed, { addSuffix: true });
}

function EmptyState({ onRefresh }: { onRefresh: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-zinc-200 bg-white px-8 py-16 text-center shadow-sm">
      <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-sky-100 text-sky-600">
        <span className="text-2xl font-semibold">✉️</span>
      </div>
      <h3 className="text-lg font-semibold text-zinc-900">
        Inbox is squeaky clean
      </h3>
      <p className="mt-2 text-sm text-zinc-500">
        No conversations match your filters. You&apos;re all caught up for now.
      </p>
      <button
        onClick={onRefresh}
        className="mt-6 rounded-full bg-sky-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-sky-500"
      >
        Refresh inbox
      </button>
    </div>
  );
}

export default function Home() {
  const [search, setSearch] = useState("");
  const [timeRange, setTimeRange] = useState("");
  const [label, setLabel] = useState<string>(LABEL_OPTIONS[0]?.value ?? "INBOX");
  const [limit, setLimit] = useState(10);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [response, setResponse] = useState<InboxResponse>(defaultResponse);

  const query = useMemo(() => buildQuery(search, timeRange), [search, timeRange]);

  const fetchInbox = useCallback(
    async (options?: { manual?: boolean }) => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        if (query) params.set("query", query);
        if (label) params.set("label", label);
        params.set("maxResults", limit.toString());

        const res = await fetch(`/api/emails?${params.toString()}`, {
          cache: "no-store",
        });

        const payload = (await res.json().catch(() => null)) as
          | InboxResponse
          | { error?: string }
          | null;

        if (!res.ok || !payload || "error" in payload) {
          throw new Error(
            (payload && "error" in payload && payload.error) || "Failed to load inbox.",
          );
        }

        const data = payload as InboxResponse;
        setResponse(data);
        if (options?.manual) {
          window.scrollTo({ top: 0, behavior: "smooth" });
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Unable to load inbox.");
      } finally {
        setLoading(false);
      }
    },
    [query, label, limit],
  );

  useEffect(() => {
    fetchInbox();
  }, [fetchInbox]);

  return (
    <div className="min-h-screen bg-slate-950 bg-[radial-gradient(circle_at_top,_#0ea5e9_0,_#020617_45%)] pb-16 font-sans">
      <header className="mx-auto flex w-full max-w-5xl flex-col gap-4 px-6 pt-12 text-white sm:pt-16">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm uppercase tracking-[0.3em] text-sky-200">
              Inbox autopilot
            </p>
            <h1 className="mt-2 text-3xl font-semibold sm:text-4xl">
              Daily Briefing for Gmail
            </h1>
          </div>
          <button
            onClick={() => fetchInbox({ manual: true })}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-sm font-medium text-white transition hover:bg-white/20 disabled:cursor-wait disabled:bg-white/5"
          >
            {loading ? (
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/60 border-t-transparent" />
            ) : (
              <span className="text-lg leading-none">⟳</span>
            )}
            Sync inbox
          </button>
        </div>
        <p className="text-sm text-sky-100/80">
          Pulls your latest Gmail threads, distills key takeaways, and highlights
          actions so you can respond fast.
        </p>
      </header>

      <main className="mx-auto mt-8 grid w-full max-w-5xl gap-6 px-6 md:grid-cols-[2fr,1fr]">
        <section className="space-y-6">
          <div className="rounded-2xl bg-white/95 p-6 shadow-xl shadow-sky-900/10 backdrop-blur">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap gap-3">
                <div className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 shadow-sm">
                  <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Label
                  </label>
                  <select
                    className="bg-transparent text-sm font-medium text-slate-800 outline-none"
                    value={label}
                    onChange={(event) => setLabel(event.target.value)}
                  >
                    {LABEL_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 shadow-sm">
                  <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Time range
                  </label>
                  <select
                    className="bg-transparent text-sm font-medium text-slate-800 outline-none"
                    value={timeRange}
                    onChange={(event) => setTimeRange(event.target.value)}
                  >
                    {TIME_RANGE_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 shadow-sm">
                  <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Limit
                  </label>
                  <select
                    className="bg-transparent text-sm font-medium text-slate-800 outline-none"
                    value={limit}
                    onChange={(event) => setLimit(Number.parseInt(event.target.value, 10))}
                  >
                    {[5, 10, 15, 20, 30].map((value) => (
                      <option key={value} value={value}>
                        {value}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="flex-1 rounded-xl border border-slate-200 bg-white px-4 py-2.5 shadow-sm">
                <input
                  type="text"
                  placeholder="Filter by name, subject, or keyword..."
                  className="w-full text-sm text-slate-700 outline-none placeholder:text-slate-400"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      fetchInbox({ manual: true });
                    }
                  }}
                />
              </div>
              <button
                onClick={() => fetchInbox({ manual: true })}
                disabled={loading}
                className="rounded-xl bg-sky-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-500 disabled:cursor-wait disabled:bg-sky-700/50"
              >
                Apply filters
              </button>
            </div>

            {response.refreshedAt && (
              <p className="mt-3 text-xs text-slate-500">
                Updated {formatDistanceToNow(new Date(response.refreshedAt))} ago
              </p>
            )}

            {error && (
              <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-600 shadow-sm">
                {error}
              </div>
            )}
          </div>

          <div className="space-y-4">
            {loading && !response.emails.length ? (
              <div className="rounded-xl border border-slate-100 bg-white p-6 shadow">
                <div className="flex items-center gap-3">
                  <span className="h-10 w-10 animate-spin rounded-full border-4 border-sky-200 border-t-sky-500" />
                  <div>
                    <p className="text-sm font-medium text-slate-800">
                      Syncing with Gmail…
                    </p>
                    <p className="text-xs text-slate-500">
                      Fetching threads and generating summaries.
                    </p>
                  </div>
                </div>
              </div>
            ) : null}

            {!loading && !response.emails.length ? (
              <EmptyState onRefresh={() => fetchInbox({ manual: true })} />
            ) : null}

            {response.emails.map((email) => (
              <article
                key={email.id}
                className="group rounded-xl border border-slate-100 bg-white p-6 shadow transition hover:-translate-y-[1px] hover:shadow-lg"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-xs font-semibold uppercase tracking-wide text-sky-600">
                        {formatDate(email.date)}
                      </p>
                    </div>
                    <h3 className="mt-1 text-lg font-semibold text-slate-900">
                      {email.subject || "(no subject)"}
                    </h3>
                    <p className="mt-1 text-sm text-slate-500">{formatSender(email.from)}</p>
                  </div>
                  <a
                    href={`https://mail.google.com/mail/u/0/#all/${encodeURIComponent(email.threadId)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-full border border-slate-200 px-3 py-1 text-xs font-medium text-slate-500 transition hover:border-sky-200 hover:text-sky-600"
                  >
                    Open in Gmail
                  </a>
                </div>

                <p className="mt-4 text-sm leading-relaxed text-slate-700">
                  {email.summary}
                </p>

                <details className="mt-4">
                  <summary className="text-xs font-semibold uppercase tracking-wide text-slate-400 transition hover:text-sky-600">
                    Read more
                  </summary>
                  <p className="mt-2 text-sm text-slate-500">{email.snippet}</p>
                </details>
              </article>
            ))}
          </div>
        </section>

        <aside className="flex flex-col gap-4">
          <div className="rounded-2xl bg-white/95 p-6 shadow-xl shadow-sky-900/10 backdrop-blur">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-sky-600">
              Executive summary
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-700">
              {response.aggregateSummary || "Summaries are generated once your inbox syncs."}
            </p>
          </div>

          <div className="rounded-2xl bg-slate-950/60 p-6 text-white shadow-lg shadow-sky-900/20 backdrop-blur">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-sky-300">
                Action items
              </h2>
              <span className="rounded-full bg-sky-500/20 px-2 py-0.5 text-xs font-medium text-sky-100">
                {response.aggregateActionItems.length}
              </span>
            </div>
            <ul className="mt-4 space-y-3">
              {response.aggregateActionItems.length ? (
                response.aggregateActionItems.map((item, index) => (
                  <li
                    key={`${item}-${index}`}
                    className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm leading-relaxed shadow-sm"
                  >
                    <span className="mt-1 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-white/40 text-xs text-white/80">
                      {index + 1}
                    </span>
                    <span>{item}</span>
                  </li>
                ))
              ) : (
                <li className="rounded-xl border border-white/10 bg-white/5 px-3 py-3 text-sm text-white/70">
                  Nothing urgent right now. Enjoy the calm.
                </li>
              )}
            </ul>
          </div>

          <div className="rounded-2xl border border-slate-800/60 bg-slate-950/80 p-6 text-sm text-sky-100 shadow-lg shadow-sky-900/30 backdrop-blur">
            <h3 className="text-sm font-semibold uppercase tracking-wide text-sky-400">
              Setup checklist
            </h3>
            <ul className="mt-3 space-y-2 text-xs leading-relaxed">
              <li>1. Create a Google Cloud project and enable the Gmail API.</li>
              <li>2. Configure OAuth credentials with a refresh token.</li>
              <li>3. Add environment variables in Vercel under Project Settings.</li>
              <li>4. (Optional) Add OpenAI API key for richer summaries.</li>
            </ul>
          </div>
        </aside>
      </main>
    </div>
  );
}
