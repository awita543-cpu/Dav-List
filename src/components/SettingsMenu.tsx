"use client";

import { useCallback, useState, type CSSProperties, type ReactNode } from "react";
import { DEFAULT_PREFS, resetPrefs, savePrefs, usePrefs, type Prefs } from "@/lib/prefs";
import { playSound } from "@/lib/sound";
import { THEMES } from "@/lib/themes";
import { setTheme, useTheme } from "@/lib/useTheme";
import { Modal } from "./Modal";

type Option<T extends string> = { value: T; label: string };

function Seg<T extends string>({ value, options, onChange }: { value: T; options: Option<T>[]; onChange: (value: T) => void }) {
  return (
    <div className="seg" role="group">
      {options.map((item) => (
        <button type="button" key={item.value} aria-pressed={value === item.value} className={value === item.value ? "on" : ""} onClick={() => onChange(item.value)}>
          {item.label}
        </button>
      ))}
    </div>
  );
}

function Switch({ on, onChange, label, hint }: { on: boolean; onChange: (value: boolean) => void; label: string; hint?: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} className={`cfg-switch pref-switch${on ? " on" : ""}`} onClick={() => onChange(!on)}>
      <span className="cfg-track" />
      <span className="cfg-state">
        {label}
        {hint && <small>{hint}</small>}
      </span>
    </button>
  );
}

function Row({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <div className="pref-row">
      <div className="pref-text">
        <b>{title}</b>
        {hint && <small>{hint}</small>}
      </div>
      <div className="pref-ctl">{children}</div>
    </div>
  );
}

const TABS = [
  { id: "look", label: "🎨 Aspecto" },
  { id: "layout", label: "🖥 Pantalla" },
  { id: "motion", label: "✨ Animación" },
  { id: "sound", label: "🔊 Sonido" },
] as const;
type TabId = (typeof TABS)[number]["id"];

export function SettingsMenu() {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<TabId>("look");
  const theme = useTheme();
  const prefs = usePrefs();
  const close = useCallback(() => setOpen(false), []);
  const set = <K extends keyof Prefs>(key: K, value: Prefs[K]) => savePrefs({ [key]: value } as Partial<Prefs>);

  return (
    <>
      <button type="button" className="settings-fab" aria-label="Ajustes" title="Ajustes" onClick={() => setOpen(true)}>
        {"\u2699\uFE0E"}
      </button>
      <Modal open={open} onClose={close} label="Ajustes" wide>
        <div className="settings-body">
          <div className="eyebrow">AJUSTES</div>
          <h2>Personaliza tu experiencia</h2>
          <p className="muted">Todo se guarda en este dispositivo y solo lo ves tú.</p>
          <div className="tabs pref-tabs no-sound-tabs" role="tablist">
            {TABS.map((item) => (
              <button key={item.id} type="button" role="tab" aria-selected={tab === item.id} className={`tab${tab === item.id ? " on" : ""}`} onClick={() => setTab(item.id)}>
                {item.label}
              </button>
            ))}
          </div>

          {tab === "look" && (
            <div className="pref-list">
              <Row title="Color del tema" hint="Elige uno de los colores prediseñados.">
                <div className="theme-grid">
                  {THEMES.map((item) => (
                    <button
                      type="button"
                      key={item.id}
                      aria-pressed={theme === item.id && !prefs.accent}
                      className={`theme-tile${item.id === "red" ? " featured" : ""}${theme === item.id && !prefs.accent ? " on" : ""}`}
                      style={{ "--tile": item.color } as CSSProperties}
                      onClick={() => {
                        set("accent", "");
                        setTheme(item.id);
                      }}
                    >
                      <span className="theme-dot" />
                      <span className="theme-name">{item.label}</span>
                      {item.id === "red" && <span className="theme-tag">Destacado</span>}
                      {item.id === "purple" && <span className="theme-tag soft">Original</span>}
                      {theme === item.id && !prefs.accent && <span className="theme-check">✓</span>}
                    </button>
                  ))}
                </div>
              </Row>
              <Row title="Color propio" hint="Elige cualquier color. Tiene prioridad sobre el tema.">
                <div className="inline-form">
                  <input type="color" className="color-pick" value={prefs.accent || "#9b8cff"} onChange={(e) => set("accent", e.target.value)} aria-label="Color propio" />
                  <code className="muted">{prefs.accent || "sin usar"}</code>
                  {prefs.accent && (
                    <button type="button" className="secondary" onClick={() => set("accent", "")}>
                      Quitar
                    </button>
                  )}
                </div>
              </Row>
              <Row title="Fondo">
                <Seg value={prefs.bg} onChange={(v) => set("bg", v)} options={[{ value: "glow", label: "Resplandor" }, { value: "aurora", label: "Aurora" }, { value: "grid", label: "Cuadrícula" }, { value: "plain", label: "Liso" }]} />
              </Row>
              <Row title="Estilo de tarjetas">
                <Seg value={prefs.cards} onChange={(v) => set("cards", v)} options={[{ value: "solid", label: "Sólidas" }, { value: "glass", label: "Cristal" }]} />
              </Row>
              <Row title="Esquinas">
                <Seg value={prefs.radius} onChange={(v) => set("radius", v)} options={[{ value: "sharp", label: "Rectas" }, { value: "normal", label: "Normales" }, { value: "round", label: "Redondas" }]} />
              </Row>
              <Row title="Banners de jugadores" hint="Si los apagas, el ranking se ve más limpio.">
                <Switch on={prefs.banners} onChange={(v) => set("banners", v)} label={prefs.banners ? "Visibles" : "Ocultos"} />
              </Row>
              <Row title="Brillo del podio" hint="El resplandor dorado, plateado y bronce del top 3.">
                <Switch on={prefs.podiumGlow} onChange={(v) => set("podiumGlow", v)} label={prefs.podiumGlow ? "Activado" : "Desactivado"} />
              </Row>
            </div>
          )}

          {tab === "layout" && (
            <div className="pref-list">
              <Row title="Modo de pantalla" hint="Automático usa el estilo de ordenador cuando la pantalla es ancha.">
                <Seg value={prefs.layout} onChange={(v) => set("layout", v)} options={[{ value: "auto", label: "Automático" }, { value: "desktop", label: "Ordenador" }, { value: "mobile", label: "Móvil" }]} />
              </Row>
              <Row title="Tamaño del texto">
                <Seg value={prefs.font} onChange={(v) => set("font", v)} options={[{ value: "s", label: "Pequeño" }, { value: "m", label: "Normal" }, { value: "l", label: "Grande" }, { value: "xl", label: "Enorme" }]} />
              </Row>
              <Row title="Espaciado">
                <Seg value={prefs.density} onChange={(v) => set("density", v)} options={[{ value: "compact", label: "Compacto" }, { value: "normal", label: "Normal" }, { value: "roomy", label: "Amplio" }]} />
              </Row>
              <Row title="Barra superior fija" hint="Se queda arriba mientras bajas (modo ordenador).">
                <Switch on={prefs.stickyNav} onChange={(v) => set("stickyNav", v)} label={prefs.stickyNav ? "Fija" : "Normal"} />
              </Row>
            </div>
          )}

          {tab === "motion" && (
            <div className="pref-list">
              <Row title="Animaciones" hint="“Reducidas” quita los movimientos grandes; “Apagadas” lo deja todo quieto.">
                <Seg value={prefs.anim} onChange={(v) => set("anim", v)} options={[{ value: "full", label: "Completas" }, { value: "reduced", label: "Reducidas" }, { value: "off", label: "Apagadas" }]} />
              </Row>
              <Row title="Efecto de onda al pulsar" hint="Un círculo que se expande en botones y pestañas.">
                <Switch on={prefs.ripple} onChange={(v) => set("ripple", v)} label={prefs.ripple ? "Activado" : "Desactivado"} />
              </Row>
            </div>
          )}

          {tab === "sound" && (
            <div className="pref-list">
              <Row title="Sonidos de clic" hint="Suenan al pulsar botones, pestañas, interruptores y al abrir ventanas.">
                <Switch on={prefs.sound} onChange={(v) => set("sound", v)} label={prefs.sound ? "Activados" : "Silenciados"} />
              </Row>
              <Row title="Volumen">
                <div className="inline-form">
                  <input type="range" min={0} max={100} value={prefs.volume} onChange={(e) => set("volume", Number(e.target.value))} onPointerUp={() => playSound("click", true)} />
                  <code className="muted">{prefs.volume}%</code>
                </div>
              </Row>
              <Row title="Tipo de clic">
                <Seg
                  value={prefs.clickSound}
                  onChange={(v) => {
                    set("clickSound", v);
                    setTimeout(() => playSound("click", true), 30);
                  }}
                  options={[{ value: "soft", label: "Suave" }, { value: "pop", label: "Pop" }, { value: "retro", label: "Retro" }, { value: "wood", label: "Madera" }]}
                />
              </Row>
              <Row title="Sonido al pasar el cursor" hint="Un tic muy suave al pasar por botones (ordenador).">
                <Switch on={prefs.hoverSound} onChange={(v) => set("hoverSound", v)} label={prefs.hoverSound ? "Activado" : "Desactivado"} />
              </Row>
              <Row title="Probar sonidos">
                <div className="inline-form">
                  <button type="button" className="secondary" onClick={() => playSound("click", true)}>Clic</button>
                  <button type="button" className="secondary" onClick={() => playSound("success", true)}>Éxito</button>
                  <button type="button" className="secondary" onClick={() => playSound("error", true)}>Error</button>
                </div>
              </Row>
            </div>
          )}

          <div className="pref-foot">
            <button
              type="button"
              className="secondary"
              onClick={() => {
                resetPrefs();
                setTheme(null);
              }}
            >
              ↺ Restablecer todo
            </button>
            {theme && !prefs.accent && (
              <button type="button" className="secondary" onClick={() => setTheme(null)}>
                Usar el color del sitio
              </button>
            )}
            <small className="muted">{JSON.stringify(prefs) === JSON.stringify(DEFAULT_PREFS) ? "Valores originales" : "Personalizado"}</small>
          </div>
        </div>
      </Modal>
    </>
  );
}
