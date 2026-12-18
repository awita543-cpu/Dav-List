import type { SupabaseClient } from "@supabase/supabase-js";

export type Doomed = { user_id: string; username: string; linked_player_id: string | null };

export async function findInactive(service: SupabaseClient, days: number): Promise<Doomed[]> {
  const cutoff = new Date(Date.now() - days * 86400000).toISOString();
  const [profiles, staff] = await Promise.all([
    service
      .from("profiles")
      .select("user_id,username,linked_player_id,is_banned")
      .lt("last_seen_at", cutoff)
      .eq("is_banned", false),
    service.from("staff").select("user_id"),
  ]);
  if (profiles.error) throw new Error(profiles.error.message);
  const protectedIds = new Set(((staff.data ?? []) as { user_id: string }[]).map((row) => row.user_id));
  return ((profiles.data ?? []) as Doomed[]).filter((row) => !protectedIds.has(row.user_id));
}

export async function deleteAccounts(service: SupabaseClient, rows: Doomed[], deletePlayer: boolean) {
  let deleted = 0;
  const failed: string[] = [];
  for (const row of rows) {
    const removed = await service.auth.admin.deleteUser(row.user_id);
    if (removed.error) {
      failed.push(`${row.username}: ${removed.error.message}`);
      continue;
    }
    deleted += 1;
    if (deletePlayer && row.linked_player_id) {
      await service.from("players").delete().eq("id", row.linked_player_id);
    }
  }
  return { deleted, failed };
}
