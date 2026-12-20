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
- Private messages between accounts (photo/video included), owner gifts with points, and an owner-only panel to read and moderate every conversation.
- Quick search (Ctrl+K), demon favorites, submission drafts, inbox duplicate warnings and reply templates.
- Row Level Security for database and storage access.

## Supabase setup

1. Create a Supabase project.
2. Open **SQL Editor** and run the complete `supabase/schema.sql` file. For an existing installation, this script adds the new columns, submissions table, policies and storage buckets. If your existing `player_rankings` view has dependent objects and the `drop view` statement fails, update the view manually after checking dependencies.
3. In **Authentication → Users**, make sure the owner account (`dmmcraftoficial@gmail.com`) exists. `schema.sql` marks it as **owner** automatically (and also if it is created later). To change the owner e-mail, edit `dav_owner_email()` at the top of `schema.sql`.
4. Add the project URL, anon key and (server only) service-role key to `.env.local` / Vercel:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY=YOUR_SERVICE_ROLE_KEY
```

The service-role key is only used by `/api/staff` (server side) so the owner can create admin accounts and change passwords. Never prefix it with `NEXT_PUBLIC_`.

5. Run `npm install` then `npm run dev`, or deploy the repository to Vercel with the same environment variables.

## Video uploads

The `dav-media` bucket is private. Anonymous visitors can upload evidence but cannot list or read submitted videos. Only staff can read evidence, through short-lived signed links in `/admin`. The included bucket limit is 50 MB per video; adjust the bucket limit and Supabase project's global Storage limit if your plan supports larger uploads. The public form also accepts a video URL. Supabase's free plan and browser/network limits may affect large uploads.

## Private messages

Users message each other from `/cuenta`. Files go to the private `dav-chat` bucket (50 MB max, inside a folder named after the sender). The owner can read every conversation, send messages/gifts (including points) to one user or everyone, mute users and delete messages from *Admin → ✉ Mensajes*. Users see a notice that the owner may review messages. Run `supabase/migration-v1.14.0.sql` to enable it.

## Images

The `dav-images` bucket is public for profile and level thumbnails. Only staff accounts can upload or manage its contents. Do not store private evidence in this bucket.

## Roles and permissions

- **Owner**: every permission, always. Cannot be banned or removed.
- **Staff** (admin, helper, …): only the permissions the owner enables in *Admin → Equipo*. Role name and colour are free text.
- A banned staff member (permanent or until a date) loses every permission and sees the ban message with the reason.
- Photo rule: staff without “change any player photo” can only change the photo of players they added themselves.
- Optional player accounts live at `/cuenta`; the owner links them to ranking players in *Admin → Cuentas*.
- Rules (ES/EN), credits, hero text and announcement are edited in *Admin → Sitio*.

## Access control

The `/admin` page checks membership in `public.staff`, and database triggers, RLS policies and storage policies enforce each permission independently of the UI. Never expose a Supabase service-role key in the browser. Public visitors can only insert pending submissions; they cannot read the inbox, approve records, award points, or edit rankings.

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
