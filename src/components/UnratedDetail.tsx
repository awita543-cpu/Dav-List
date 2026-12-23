"use client";

import { useCallback, useEffect, useState } from "react";
import { Flag } from "@/components/Flag";
import { Modal } from "@/components/Modal";
import { unratedInfo } from "@/lib/difficulty";
import { fmtPoints } from "@/lib/points";
import { fmtRange } from "@/lib/progress";
import { useSiteSettings } from "@/lib/site";
import { supabase } from "@/lib/supabase";

export type UnratedLevel = { id: string; name: string; creator: string | null; image_url: string | null; description: string | null; points: number; position: number };

type Victor = {
  id: string;
  progress: number;
  progress_from: number;
  video_url: string | null;
  player: { username: string; country: string | null; country_code: string | null } | null;
};

type Props = { level: (UnratedLevel & { rank: number }) | null; onClose: () => void; onPrev?: () => void; onNext?: () => void };

export function UnratedDetail({ level, onClose, onPrev, onNext }: Props) {
  const settings = useSiteSettings();
  const [kept, setKept] = useState(level);
  const [victors, setVictors] = useState<Victor[] | null>(null);
  const id = level?.id;
  const close = useCallback(() => onClose(), []);

  useEffect(() => {
    if (level) setKept(level);
  }, [level]);

  useEffect(() => {
    if (!id || !supabase) return;
    let alive = true;
    setVictors(null);
    supabase
      .from("completions")
      .select("id,progress,progress_from,video_url,player:players(username,country,country_code)")
      .eq("unrated_id", id)
      .eq("status", "approved")
      .order("progress", { ascending: false })
      .then(({ data }) => {
        if (alive) setVictors(((data ?? []) as unknown as Victor[]).filter((row) => row.player));
      });
    return () => {
      alive = false;
    };
  }, [id]);

  const shown = level ?? kept;

  return (
    <Modal open={!!level} onClose={close} label={shown ? `Ficha de ${shown.name}` : "Ficha"} wide>
      {shown && (
        <div className="detail">
          {shown.image_url ? <img className="detail-cover" src={shown.image_url} alt="" /> : <div className="detail-cover blank">◆</div>}
          <div className="detail-body">
            <div className="detail-id">
              <span className="diff-badge" style={{ color: unratedInfo.color, borderColor: unratedInfo.color, marginLeft: 0 }}>{unratedInfo.label}</span>
              <h2>{shown.name}</h2>
              {shown.creator && <div className="muted big-meta">por {shown.creator}</div>}
            </div>
            <div className="detail-stats">
              <div><small>PUNTOS</small><strong>{fmtPoints(shown.points)}</strong></div>
              <div><small>POSICIÓN</small><strong>#{shown.rank}</strong></div>
              <div><small>RUNS</small><strong>{victors ? victors.length : "—"}</strong></div>
            </div>
            {shown.description && (
              <>
                <h4>Descripción</h4>
                <p className="detail-text">{shown.description}</p>
              </>
            )}
            <h4>Jugadores</h4>
            {victors === null ? (
              <div className="empty">Cargando…</div>
            ) : victors.length ? (
              <ul className="run-list">
                {victors.map((row) => (
                  <li className="run-row" key={row.id}>
                    <div className="run-info">
                      <div className="run-title">
                        <Flag code={row.player?.country_code} name={row.player?.country} />
                        <strong>{row.player?.username}</strong>
                      </div>
                      {settings.show_run_videos !== "no" && row.video_url && /^https?:\/\//i.test(row.video_url) && (
                        <div className="run-meta-line"><a href={row.video_url} target="_blank" rel="noopener noreferrer">▶ Vídeo</a></div>
                      )}
                    </div>
                    <div className="run-best"><strong>{fmtRange(Number(row.progress_from), Number(row.progress))}</strong></div>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="empty">Todavía nadie tiene runs en este nivel.</div>
            )}
            <div className="ur-pager">
              <button type="button" className="secondary" disabled={!onPrev} onClick={onPrev}>← Anterior</button>
              <button type="button" className="secondary" disabled={!onNext} onClick={onNext}>Siguiente →</button>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
