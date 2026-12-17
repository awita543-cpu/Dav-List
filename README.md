# DAV List

Independent Geometry Dash rankings built with Next.js and Supabase.

## Features

- Public player and Demon List rankings.
- Public record submission form without account registration.
- Video upload directly from mobile/desktop, or an external video link (both may be supplied).
- Private staff inbox with an in-page video player (play, pause, seek) and download button for uploaded evidence.
- Description is optional on public submissions; player name, level and a video (file or link) are required.
- Staff-only approval/rejection. Approval creates or finds the player and awards the demon's configured points.
- Staff-only panel with tabs: inbox, players, demons and add.
- Edit, ban, reset points, delete and re-rank players; photos and country flags.
- Edit, hide, delete and re-order demons with images; positions shift automatically.
- Manual point adjustments and image uploads.
- Row Level Security for database and storage access.

## Supabase setup

1. Create a Supabase project.
2. Open **SQL Editor** and run the complete `supabase/schema.sql` file. For an existing installation, this script adds the new columns, submissions table, policies and storage buckets. If your existing `player_rankings` view has dependent objects and the `drop view` statement fails, update the view manually after checking dependencies.
3. In **Authentication → Users**, create the first admin account.
4. Copy that user's UUID and run:

```sql
insert into public.staff (user_id, role)
values ('PASTE-USER-UUID-HERE', 'admin');
```

5. Add the project URL and anon key to `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
```

6. Run `npm install` then `npm run dev`, or deploy the repository to Vercel with the same environment variables.

## Video uploads

The `dav-media` bucket is private. Anonymous visitors can upload evidence but cannot list or read submitted videos. Only staff can read evidence, through short-lived signed links in `/admin`. The included bucket limit is 50 MB per video; adjust the bucket limit and Supabase project's global Storage limit if your plan supports larger uploads. The public form also accepts a video URL. Supabase's free plan and browser/network limits may affect large uploads.

## Images

The `dav-images` bucket is public for profile and level thumbnails. Only staff accounts can upload or manage its contents. Do not store private evidence in this bucket.

## Access control

The `/admin` page checks membership in `public.staff`, and database/storage RLS policies enforce staff permissions independently of the UI. Never expose a Supabase service-role key in the browser. Public visitors can only insert pending submissions; they cannot read the inbox, approve records, award points, or edit rankings.

## Changelog

See `CHANGELOG.md`.

## Deploy

After running `supabase/schema.sql`, push these files to the branch Vercel deploys (usually `main`) and wait for the new deployment to finish. If `/admin` still shows the old English panel, Vercel is serving an older commit.

## Points

Approved 100% completions award the current point value of their demon. `players.manual_points` stores separate manual adjustments, so changing manual points does not alter completion history. The ranking view combines both values.

## Before launch

- Set a reasonable global upload limit and monitor Storage usage.
- Add CAPTCHA/rate limiting or an Edge Function with abuse protection if public spam becomes an issue. The current public insert policy validates basic fields but does not include CAPTCHA.
- Publish accepted verification rules and permitted gameplay modifications.
- Test with a non-staff account and a test submission before opening the site.
