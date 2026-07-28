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

---

### Step-by-Step Resolution Guide

If you have already followed basic steps and are still seeing the old Supabase URL being referenced, please carefully check the following advanced scenarios:

#### Scenario A: The Vercel Deployment is Caching the Build
Sometimes Vercel's build process reuses previous build caches to speed up deployments. This can result in old inlined env variables persisting.
1. Go to your **Vercel Project Dashboard**.
2. Click the **Deployments** tab.
3. Click on the latest deployment to open its detail page.
4. Click the **three dots (`...`)** next to the redeploy buttons, and select **Redeploy**.
5. **CRITICAL:** Ensure you select **"Clear Cache and Redeploy"** (not a standard redeploy). This forces Next.js to discard all build artifacts and perform a complete rebuild, pulling your updated environment variables from scratch.

#### Scenario B: Wrong Vercel Environment (Production vs. Preview vs. Development)
Vercel environment variables can be configured to apply to only certain environments.
1. Go to your Vercel project **Settings** -> **Environment Variables**.
2. Find `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`.
3. Check the checkboxes under **Environments** for each variable. Ensure **Production**, **Preview**, and **Development** are all checked. If they were only checked for "Production", your preview branch builds and local deployments via Vercel CLI will still use the old/default values!
4. Save the changes and trigger a clean redeployment.

#### Scenario C: System / Terminal Environment Variables Overriding local files
In Next.js, **system/terminal environment variables take absolute precedence over `.env` and `.env.local` files**. If you have exported these variables in your terminal session or shell profile (like `.bashrc`, `.zshrc`, or Windows System Properties), Next.js will ignore your local files completely!
1. Check your terminal for active overrides by running:
   ```bash
   echo $NEXT_PUBLIC_SUPABASE_URL
   ```
2. If it prints the old URL (`luooeqxeguqchvvycinz.supabase.co`), it is defined in your terminal environment.
3. Clear it from your current terminal session:
   ```bash
   unset NEXT_PUBLIC_SUPABASE_URL
   unset NEXT_PUBLIC_SUPABASE_ANON_KEY
   unset SUPABASE_SERVICE_ROLE_KEY
   ```
4. Verify your terminal profile files (e.g. `~/.bash_profile`, `~/.bashrc`, `~/.zshrc`, or `.env` templates in parent folders) do not have hardcoded exports for these variables.

#### Scenario D: Next.js Local Cache is Not Cleared
If you are running the application locally (`pnpm run dev` or `pnpm run build`), Next.js caches components and page pre-render data under `.next/`.
1. Stop your development server.
2. Delete the `.next/` cache directory and local node_modules cache completely:
   ```bash
   rm -rf .next
   ```
3. Ensure your `.env.local` is fully updated with the new credentials:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://axvptdeixcffyyqryphn.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-new-anon-key
   SUPABASE_SERVICE_ROLE_KEY=your-new-service-role-key
   ```
4. Run `pnpm run dev` (or `pnpm run build && pnpm run start`) to start fresh.

#### Scenario E: Local Vercel CLI is Pulling Old Variables
If you run your local server using Vercel CLI (`vercel dev`), it pulls environment variables from the Vercel project settings.
1. Run the pull command again to overwrite your local cache:
   ```bash
   vercel env pull .env.local
   ```
2. Open `.env.local` and manually check that it contains the updated `https://axvptdeixcffyyqryphn.supabase.co` URL.

#### Scenario F: Vercel's Supabase Integration Left Behind Variables
If you uninstalled the **Supabase Integration** on Vercel, the uninstallation does not always automatically clean up or delete the environment variables that the integration originally injected! This is a very common issue where Vercel retains the variables but marks them as standard environment variables, or leaves them locked.
1. Go to your **Vercel Project Settings** -> **Environment Variables**.
2. Look through the list of variables. If you see keys labeled `NEXT_PUBLIC_SUPABASE_URL` or `NEXT_PUBLIC_SUPABASE_ANON_KEY` that have a "Supabase" icon/label or are still showing the old URL (`https://luooeqxeguqchvvycinz.supabase.co`):
   - **Click the three dots next to each of these variables and Delete them entirely.**
3. Now, **manually add** your new Supabase variables as clean, standard variables:
   - Name: `NEXT_PUBLIC_SUPABASE_URL` | Value: `https://axvptdeixcffyyqryphn.supabase.co`
   - Name: `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Value: *(your new Supabase project's anon key)*
   - Name: `SUPABASE_SERVICE_ROLE_KEY` | Value: *(your new Supabase project's service role key)*
4. Go to **Deployments**, click the three dots (`...`) next to the latest deployment, and click **Redeploy** with **"Clear Cache and Redeploy"** checked. This forces Vercel to completely flush the old environment variable cache and compile with your new manual variables.
