# DAV List

Independent Geometry Dash rankings. Next.js + Supabase.

## Included in v1

- Public player ranking calculated from approved 100% completions.
- Public active Demon List.
- Dark responsive layout.
- Staff login.
- Admin forms to add players and demons.
- Supabase Row Level Security policies.
- Per-demon point values editable in the database.

## 1. Create the database

1. Create a free project at https://supabase.com.
2. Open **SQL Editor** in your Supabase dashboard.
3. Paste and run `supabase/schema.sql`.
4. Open **Project Settings → API** and copy the Project URL and anon/public key.

## 2. Create the first administrator

1. In Supabase, open **Authentication → Users**.
2. Add a user with an email and password.
3. Copy that user's UUID.
4. In SQL Editor, run this statement, replacing the UUID:

```sql
insert into public.staff (user_id, role)
values ('PASTE-USER-UUID-HERE', 'admin');
```

Do not put a service-role key in the website. The browser uses only the anon/public key; database permissions are enforced by RLS.

## 3. Run locally

Create `.env.local` in the project root:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
```

Then run:

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## 4. Deploy

1. Push this project to a GitHub repository.
2. Import the repository at https://vercel.com.
3. Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in Vercel project environment variables.
4. Deploy.

## Points model

Each demon has a `points` value. A player receives those points for each approved 100% completion. The public ranking is calculated by the `player_rankings` database view.

To register a completion in this starter version, use the Supabase table editor and insert a row into `completions` with:
- `player_id`
- `demon_id`
- `progress = 100`
- `status = approved`

Only staff can insert or approve completions under the included policies.

## Important next steps before public launch

- Decide and publish the point curve.
- Add a full completion-review interface with video links and evidence history.
- Add player and demon detail pages.
- Add edit/delete tools and audit logs.
- Define accepted gameplay rules and disclose assisted categories clearly.
- Add a second staff account and test permissions.
