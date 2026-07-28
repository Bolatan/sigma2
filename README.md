# Marketing survey app

*Automatically synced with your [v0.app](https://v0.app) deployments*

[![Deployed on Vercel](https://img.shields.io/badge/Deployed%20on-Vercel-black?style=for-the-badge&logo=vercel)](https://vercel.com/techtrends/v0-marketing-survey-app)
[![Built with v0](https://img.shields.io/badge/Built%20with-v0.app-black?style=for-the-badge)](https://v0.app/chat/projects/tFCdZYRAmLs)

## Overview

This repository will stay in sync with your deployed chats on [v0.app](https://v0.app).
Any changes you make to your deployed app will be automatically pushed to this repository from [v0.app](https://v0.app).

## Deployment

Your project is live at:

**[https://vercel.com/techtrends/v0-marketing-survey-app](https://vercel.com/techtrends/v0-marketing-survey-app)**

## Build your app

Continue building your app on:

**[https://v0.app/chat/projects/tFCdZYRAmLs](https://v0.app/chat/projects/tFCdZYRAmLs)**

## How It Works

1. Create and modify your project using [v0.app](https://v0.app)
2. Deploy your chats from the v0 interface
3. Changes are automatically pushed to this repository
4. Vercel deploys the latest version from this repository

---

## Troubleshooting: Supabase Connection Issues

### Why does the app reference the old Supabase project (`luooeqxeguqchvvycinz`)?

If you are seeing an error like:
`TypeError: fetch failed (cause: Error: getaddrinfo ENOTFOUND luooeqxeguqchvvycinz.supabase.co)`

This is because **Next.js inlines environment variables prefixed with `NEXT_PUBLIC_` during the build phase** (when Vercel compiles your application, or when you run `pnpm run build` locally).

If you migrated your database to the new Supabase project (`axvptdeixcffyyqryphn`), but did not trigger a new Vercel deployment/rebuild after updating your environment variables, the compiled site will continue trying to connect to the old, deleted project URL that was inlined during the previous build.

### Step-by-Step Resolution

#### 1. Update Vercel Environment Variables
Ensure your Vercel project's settings have the correct variables for the new Supabase project:
1. Go to your **Vercel Dashboard**.
2. Select your project: **v0-marketing-survey-app**.
3. Click on the **Settings** tab at the top, then click **Environment Variables** in the left sidebar.
4. Locate and update (or add) the following keys with the correct credentials:
   - **`NEXT_PUBLIC_SUPABASE_URL`**: `https://axvptdeixcffyyqryphn.supabase.co`
   - **`NEXT_PUBLIC_SUPABASE_ANON_KEY`**: *(your new Supabase project's anon key)*
   - **`SUPABASE_SERVICE_ROLE_KEY`**: *(your new Supabase project's service role key)*

#### 2. Trigger a Fresh Rebuild/Redeployment
For the new environment variables to be inlined into Next.js, **you must trigger a new build**:
1. Go to the **Deployments** tab in your Vercel project dashboard.
2. Click the three dots `...` next to the latest deployment (or any deployment), and select **Redeploy**.
3. Click **Redeploy** in the modal that appears.
4. Once the build finishes and status changes to "Ready", the application will successfully connect to the new project.

#### 3. Local Development (`.env.local`)
If you are running the project locally, remember that `.env.local` is git-ignored. You must create or update `.env.local` in your root directory:
```env
NEXT_PUBLIC_SUPABASE_URL=https://axvptdeixcffyyqryphn.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-new-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-new-service-role-key
```
After updating, restart your dev server (`pnpm run dev`) to apply the changes.
