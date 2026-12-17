import type { SupabaseClient } from "@supabase/supabase-js";

export type Submission = {
  id: string;
  player_name: string;
  country: string | null;
  demon_name: string;
  description: string;
  video_path: string | null;
  video_url: string | null;
  status: string;
  submitted_at: string;
  review_note: string | null;
};

export type Player = {
  id: string;
  username: string;
  country: string | null;
  country_code: string | null;
  manual_points: number;
  avatar_url: string | null;
  is_banned: boolean;
};

export type Demon = {
  id: string;
  name: string;
  position: number;
  creator: string | null;
  points: number;
  image_url: string | null;
  is_active: boolean;
};

export type VideoLinks = { play: string; download: string };

export type Ranked = { id: string; username: string; points: number; completions: number };

export type Completion = { player_id: string; demon_id: string };

export type Ctx = {
  db: SupabaseClient;
  userId: string;
  busy: string;
  run: (key: string, job: () => Promise<string | void>) => Promise<void>;
  fail: (text: string) => void;
};
