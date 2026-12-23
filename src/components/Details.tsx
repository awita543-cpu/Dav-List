"use client";

import { useEffect, useState } from "react";
import { CountryLabel } from "@/components/Flag";
import { Modal } from "@/components/Modal";
import { PlayerName } from "@/components/PlayerName";
import { bannerStyle } from "@/lib/banner";
import { DIFFICULTIES, diffInfo, unratedInfo } from "@/lib/difficulty";
import { safeColor } from "@/lib/perms";
import { medalClass } from "@/lib/podium";
import { fmtRange } from "@/lib/progress";
import { fmtPoints } from "@/lib/points";
import { useSiteSettings } from "@/lib/site";
import { supabase } from "@/lib/supabase";

export type PlayerInfo = {
  id: string;
  username: string;
  country: string | null;
  country_code: string | null;
  points: number;
  avatar_url?: string | null;
  name_color?: string | null;
  description?: string | null;
  role_label?: string | null;
  role_color?: string | null;
  verified?: boolean;
  banner_url?: string | null;
  completions?: number;
  rank: number;
};

export type DemonInfo = {
  id: string;
  name: string;
  creator: string | null;
  points: number;
  image_url?: string | null;
  name_color?: string | null;
  creator_color?: string | null;
  description?: string | null;
  difficulty?: string;
  rank: number;
};

type RunDemon = {
  id: string;
  name: string;
  points: number;
  image_url: string | null;
  name_color: string | null;
  difficulty: string;
  position: number;
  is_active: boolean;
};

type RunUnrated = {
  id: string;
  name: string;
  points: number;
  image_url: string | null;
};

type Run = {
  id: string;
  gives_points: boolean;
  points_override: number | null;
  unrated: RunUnrated | null;
  progress: number;
  progress_from: number;
  video_url: string | null;
  played_from: string | null;
  played_to: string | null;
  demon: RunDemon | null;
};

const order = (value?: string | null) => {
  const index = DIFFICULTIES.findIndex((item) => item.value === value);
  return index < 0 ? DIFFICULTIES.length : index;
};
const day = (value: string) => new Date(`${value}T00:00:00`).toLocaleDateString("es-CO");

function useKept<T>(value: T | null): T | null {
  const [kept, setKept] = useState<T | null>(value);
  useEffect(() => {
    if (value) setKept(value);
  }, [value]);
  return value ?? kept;
}

function RunRow({ run, showDates, showVideos }: { run: Run; showDates: boolean; showVideos: boolean }) {
  const demon = run.demon;
  const level = demon ?? run.unrated;
  if (!level) return null;
  const badge = demon ? diffInfo(demon.difficulty) : unratedInfo;
  const from = Number(run.progress_from);
  const to = Number(run.progress);
  const link = showVideos && run.video_url && /^https?:\/\//i.test(run.video_url) ? run.video_url : null;
  const dates = showDates && (run.played_from || run.played_to);
  const worth = Number(run.points_override ?? level.points);
  const nameColor = demon ? safeColor(demon.name_color) : undefined;
  return (
    <li className={`run-row${level.image_url ? " has-banner" : ""}`} style={bannerStyle(level.image_url)}>
      {level.image_url ? <img className="run-thumb" src={level.image_url} alt="" /> : <span className="run-thumb blank">◆</span>}
      <div className="run-info">
        <div className="run-title">
          <strong style={{ color: nameColor }}>{level.name}</strong>
          <span className="diff-badge" style={{ color: badge.color, borderColor: badge.color }}>
            {badge.label}
          </span>
        </div>
        <div className="run-bar" aria-hidden="true">
          <span style={{ left: `${from}%`, width: `${Math.max(to - from, 1)}%` }} />
        </div>
        <div className="run-meta-line">
          {to >= 100 && run.gives_points && worth > 0 && <span>+{fmtPoints(worth)} pts</span>}
          {to >= 100 && !run.gives_points && <span>Sin puntos</span>}
          {dates && (
            <span>
              {run.played_from ? day(run.played_from) : ""}
              {run.played_from && run.played_to ? " → " : ""}
              {run.played_to ? day(run.played_to) : ""}
            </span>
          )}
          {link && (
            <a href={link} target="_blank" rel="noopener noreferrer" onClick={(event) => event.stopPropagation()}>
              ▶ Vídeo
            </a>
          )}
        </div>
      </div>
      <div className="run-best">
        <strong>{fmtRange(from, to)}</strong>
      </div>
    </li>
  );
}

export function PlayerDetail({ player, onClose }: { player: PlayerInfo | null; onClose: () => void }) {
  const shown = useKept(player);
  const settings = useSiteSettings();
  const [runs, setRuns] = useState<Run[] | null>(null);
  const id = player?.id;

  useEffect(() => {
    if (!id || !supabase) return;
    let alive = true;
    setRuns(null);
    supabase
      .from("completions")
      .select("id,progress,progress_from,video_url,played_from,played_to,gives_points,points_override,demon:demons(id,name,points,image_url,name_color,difficulty,position,is_active),unrated:unrated_levels(id,name,points,image_url)")
      .eq("player_id", id)
      .eq("status", "approved")
      .then(({ data }) => {
        if (!alive) return;
        const rows = ((data ?? []) as unknown as Run[]).filter((row) => row.unrated || (row.demon && row.demon.is_active));
        rows.sort(
          (a, b) =>
            Number(b.progress) - Number(a.progress) ||
            order(a.demon?.difficulty) - order(b.demon?.difficulty) ||
            (a.demon?.position ?? 0) - (b.demon?.position ?? 0),
        );
        setRuns(rows);
      });
    return () => {
      alive = false;
    };
  }, [id]);

  return (
    <Modal open={!!player} onClose={onClose} label={shown ? `Ficha de ${shown.username}` : "Ficha"} wide>
      {shown && (
        <div className={`detail ${medalClass(shown.rank)}`}>
          {shown.banner_url && <img className="detail-banner" src={shown.banner_url} alt="" />}
          <div className={`detail-hero${shown.banner_url ? " below-banner" : ""}`}>
            <div className="detail-head">
              {shown.avatar_url ? (
                <img className="detail-avatar" src={shown.avatar_url} alt="" />
              ) : (
                <span className="detail-avatar blank">{shown.username.slice(0, 1).toUpperCase()}</span>
              )}
              <div className="detail-id">
                <h2>
                  <PlayerName name={shown.username} color={shown.name_color} roleLabel={shown.role_label} roleColor={shown.role_color} verified={shown.verified} />
                </h2>
                <div className="muted big-meta">
                  <CountryLabel code={shown.country_code} name={shown.country} />
                </div>
              </div>
            </div>
          </div>
          <div className="detail-body">
            <div className="detail-stats">
              <div>
                <small>PUNTOS</small>
                <strong>{fmtPoints(shown.points)}</strong>
              </div>
              <div>
                <small>POSICIÓN</small>
                <strong>#{shown.rank}</strong>
              </div>
              <div>
                <small>COMPLETACIONES</small>
                <strong>{shown.completions ?? (runs ? runs.filter((row) => Number(row.progress) >= 100).length : "—")}</strong>
              </div>
            </div>
            {shown.description && (
              <>
                <h4>Descripción</h4>
                <p className="detail-text">{shown.description}</p>
              </>
            )}
            <h4>Mejores runs{runs ? ` (${runs.length})` : ""}</h4>
            {runs === null ? (
              <div className="empty">Cargando…</div>
            ) : runs.length ? (
              <ul className="run-list">
                {runs.map((run) => <RunRow key={run.id} run={run} showDates={settings.show_run_dates !== "no"} showVideos={settings.show_run_videos !== "no"} />)}
              </ul>
            ) : (
              <div className="empty">Todavía no tiene runs registradas.</div>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}

export function DemonDetail({ demon, onClose }: { demon: DemonInfo | null; onClose: () => void }) {
  const shown = useKept(demon);
  const info = diffInfo(shown?.difficulty);
  return (
    <Modal open={!!demon} onClose={onClose} label={shown ? `Ficha de ${shown.name}` : "Ficha"} wide>
      {shown && (
        <div className="detail">
          {shown.image_url ? (
            <img className="detail-cover" src={shown.image_url} alt="" />
          ) : (
            <div className="detail-cover blank">◆</div>
          )}
          <div className="detail-body">
            <div className="detail-id">
              <span className="diff-badge" style={{ color: info.color, borderColor: info.color, marginLeft: 0 }}>
                {info.label}
              </span>
              <h2 style={{ color: safeColor(shown.name_color) }}>{shown.name}</h2>
              <div className="muted big-meta">
                {shown.creator && (
                  <span>
                    por <span style={{ color: safeColor(shown.creator_color) }}>{shown.creator}</span>
                  </span>
                )}
              </div>
            </div>
            <div className="detail-stats">
              <div>
                <small>PUNTOS</small>
                <strong>{fmtPoints(shown.points)}</strong>
              </div>
              <div>
                <small>POSICIÓN</small>
                <strong>#{shown.rank}</strong>
              </div>
              <div>
                <small>LISTA</small>
                <strong>{info.label}</strong>
              </div>
            </div>
            {shown.description && (
              <>
                <h4>Descripción</h4>
                <p className="detail-text">{shown.description}</p>
              </>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
