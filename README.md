# Split AI

Type a sentence like **"I paid 1200 for Mia and Ria"** — Split AI uses a free LLM to
read it, works out who owes what, and keeps a running tab. No login, no spreadsheet,
no manual math.

Built by **Manashvi Kataria** (manashvikataria@gmail.com) for the Digital Heroes
developer trial task.

## How it works

- **Frontend + API**: one Next.js app (App Router). The UI is the "receipt" you see;
  the API routes (`/app/api/...`) are serverless functions that run on Vercel's free
  Hobby plan — no separate backend host needed.
- **AI parsing**: [Groq](https://console.groq.com) — a free LLM API (no card required)
  turns the sentence into `{ payer, amount, participants }`.
- **Database**: [Neon](https://neon.tech) — a free serverless Postgres (no card
  required) stores users, expenses, and the per-person splits.
- **Split logic**: `lib/split.js` — pure functions, unit-tested, that compute each
  person's net balance and the minimum set of "who pays whom" settlements.

Everything here runs on free tiers. Nothing in this stack requires a credit card.

## Run it locally (optional)

```bash
npm install
cp .env.example .env.local   # then fill in the two keys below
npm run dev
```

## Deploy it for free — step by step

### 1. Get a free Groq API key (for AI parsing)

1. Go to https://console.groq.com/keys and sign up (free, no card).
2. Create an API key and copy it.

### 2. Get a free Postgres database (for storage)

Either:

- **Easiest**: when you create the project on Vercel (step 4), open its **Storage**
  tab -> **Create Database** -> choose **Neon Postgres** (free). Vercel will set the
  `DATABASE_URL` environment variable for you automatically.
- **Or manually**: sign up free at https://neon.tech, create a project, and copy
  the connection string it gives you (starts with `postgresql://...`).

### 3. Push this code to a public GitHub repo

```bash
git init
git add .
git commit -m "Split AI"
gh repo create split-ai --public --source=. --push
# (or create the repo on github.com and `git remote add origin <url>` then `git push`)
```

### 4. Deploy on Vercel (free Hobby plan)

1. Go to https://vercel.com, sign up free with your GitHub account.
2. **Add New -> Project**, import your `split-ai` GitHub repo.
3. Under **Environment Variables**, add:
   - `GROQ_API_KEY` -> the key from step 1
   - `DATABASE_URL` -> the connection string from step 2 (skip this if you used
     Vercel's own Neon integration -- it's already set)
4. Click **Deploy**. No payment details are ever requested on the Hobby plan.
5. Once deployed, open the live URL and try it: set your name, then type something
   like "I paid 600 for Arjun" and confirm a real balance shows up.

## Project structure

```
app/
  page.js                     entry point
  layout.js                   metadata
  globals.css                 design tokens
  components/SplitAIApp.js    the whole UI
  api/
    parse-expense/route.js    POST  - AI-parses a sentence, creates the expense
    expenses/route.js         GET   - list expenses
    expenses/[id]/route.js    PUT/DELETE - edit or remove one expense
    balances/route.js         GET   - net balances + suggested settlements
    users/route.js            GET   - known names
lib/
  db.js                       Neon client + schema setup
  groq.js                     calls the free Groq API
  split.js                    split math + settlement engine (pure, testable)
```

## A note on the split rule

For an expense "X paid amount for [people]", the payer is always included in the
split (you benefit from your own spending too) -- so for 1200 paid by Sia
"for Mia and Ria", it's split three ways: Mia -400, Ria -400, Sia +800.
