# Agentic Gmail Briefing

Agentic Gmail Briefing is a Vercel-ready Next.js application that connects to your Gmail inbox, generates concise summaries for each thread, and surfaces the most important action items in a single dashboard.

## Features

- 🔄 Live sync with Gmail using the Gmail REST API and OAuth2 refresh tokens
- 🧠 Email-level summaries with optional GPT-powered enhancements
- 📋 Executive overview with action items and quick filters (label, time range, keyword)
- ⚡ Built with the Next.js App Router and Tailwind CSS for instant deploys on Vercel

## Prerequisites

1. **Google Cloud project with Gmail API enabled**
   - Create OAuth client credentials (type: Desktop or Web)
   - Obtain a refresh token for the Gmail account you want to monitor
2. **Environment variables** (copy `.env.local.example` → `.env.local`)

   ```bash
   GOOGLE_CLIENT_ID=your-google-client-id
   GOOGLE_CLIENT_SECRET=your-google-client-secret
   GOOGLE_REFRESH_TOKEN=the-refresh-token
   GOOGLE_REDIRECT_URI=https://developers.google.com/oauthplayground

   # Optional – improves summary quality
   OPENAI_API_KEY=sk-...
   ```

   If `OPENAI_API_KEY` is not provided the app falls back to an offline summarizer.

3. (Optional) **Vercel project** with the environment variables configured under *Project Settings → Environment Variables*.

## Local Development

```bash
npm install
npm run dev
```

Visit `http://localhost:3000` to view the dashboard. The serverless route at `/api/emails` proxies Gmail, so the environment variables must be present even during local development.

## Production Deployment

1. Push this repository to GitHub/GitLab.
2. Create a new Vercel project targeting this repo.
3. Add the environment variables from `.env.local` to the Vercel project.
4. Deploy. The default build command (`npm run build`) and output directory (`.vercel/output`) require no changes.

You can also deploy directly via CLI once the `VERCEL_TOKEN` environment variable is configured:

```bash
vercel deploy --prod --yes --token $VERCEL_TOKEN --name agentic-2718b040
```

## How It Works

- **API route** (`/api/emails`): Authenticates with Gmail via OAuth2 refresh tokens, fetches recent threads, and performs summarization.
- **Summarization engine**: Uses OpenAI GPT models when available and falls back to a lightweight heuristic summarizer otherwise.
- **UI**: React client components with Tailwind CSS provide filters, summaries, and quick actions.

## Security Notes

- Keep the refresh token scoped to the Gmail account you intend to monitor.
- Never commit `.env.local` or share your credentials.
- Configure Vercel environment variables with the "Encrypted" option enabled.
