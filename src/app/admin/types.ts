import type { SupabaseClient } from "@supabase/supabase-js";
import type { PermKey, StaffMe } from "@/lib/perms";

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
  points_awarded: number | null;
  user_id: string | null;
  player_id: string | null;
  played_from: string | null;
  played_to: string | null;
  level_source: string | null;
  progress_from: number | null;
  progress_to: number | null;
};

export type Player = {
  id: string;
  username: string;
  country: string | null;
  country_code: string | null;
  manual_points: number;
  avatar_url: string | null;
  is_banned: boolean;
  ban_until: string | null;
  ban_reason: string | null;
  created_by: string | null;
  name_color: string | null;
  description: string | null;
  lock_avatar: boolean;
  lock_name: boolean;
  banner_url: string | null;
  lock_banner: boolean;
};

export type Demon = {
  id: string;
  name: string;
  position: number;
  creator: string | null;
  points: number;
  image_url: string | null;
  is_active: boolean;
  name_color: string | null;
  creator_color: string | null;
  description: string | null;
  difficulty: string;
};

export type UnratedLevel = {
  id: string;
  name: string;
  creator: string | null;
  position: number;
  image_url: string | null;
  description: string | null;
  points: number;
};

export type VideoLinks = { play: string; download: string };

export type Ranked = { id: string; username: string; points: number; completions: number };

export type Completion = {
  id: string;
  player_id: string;
  demon_id: string | null;
  unrated_id: string | null;
  gives_points: boolean;
  points_override: number | null;
  progress: number;
  progress_from: number;
  video_url: string | null;
  status: string;
  played_from: string | null;
  played_to: string | null;
};

export type Ctx = {
  db: SupabaseClient;
  userId: string;
  me: StaffMe;
  can: (key: PermKey) => boolean;
  busy: string;
  run: (key: string, job: () => Promise<string | void>) => Promise<void>;
  fail: (text: string) => void;
};
