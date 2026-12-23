"use client";

import { useCallback, useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { DEFAULT_PREFS, resetPrefs, savePrefs, usePrefs, type ListView, type Prefs } from "@/lib/prefs";
import { clearRemembered } from "@/lib/remember";
import { supabase } from "@/lib/supabase";
import { setSyncEnabled, syncEnabled, SYNC_EVENT, syncStatus } from "@/lib/sync";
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
  { id: "lists", label: "🗂 Listas" },
  { id: "nav", label: "🧭 Navegación" },
  { id: "access", label: "♿ Accesibilidad" },
  { id: "sound", label: "🔊 Sonido" },
] as const;
type TabId = (typeof TABS)[number]["id"];

const VIEWS: Option<ListView>[] = [{ value: "cards", label: "Tarjetas" }, { value: "rows", label: "Filas" }, { value: "grid", label: "Cuadrícula" }];

const PRESETS: { label: string; patch: Partial<Prefs> }[] = [
  { label: "Minimalista", patch: { bg: "plain", banners: false, podiumGlow: false, ripple: false, showDesc: false, showBadges: false, viewPlayers: "rows", viewDemons: "rows", viewUnrated: "rows", density: "compact" } },
  { label: "Rendimiento", patch: { anim: "off", bg: "plain", banners: false, cards: "solid", ripple: false, podiumGlow: false, sound: false } },
  { label: "Lectura cómoda", patch: { font: "l", contrast: true, plainFont: true, underline: true, bigTouch: true, anim: "reduced", density: "roomy" } },
  { label: "Vitrina", patch: { bg: "aurora", cards: "glass", banners: true, podiumGlow: true, anim: "full", viewDemons: "grid", viewUnrated: "grid" } },
];

function SyncRow() {
  const [email, setEmail] = useState("");
  const [on, setOn] = useState(true);
  const [status, setStatus] = useState("");

  useEffect(() => {
    setOn(syncEnabled());
    setStatus(syncStatus());
    supabase?.auth.getSession().then(({ data }) => setEmail(data.session?.user.email ?? ""));
    const update = () => setStatus(syncStatus());
    window.addEventListener(SYNC_EVENT, update);
    return () => window.removeEventListener(SYNC_EVENT, update);
  }, []);

  if (!email) {
    return (
      <Row title="Sincronización" hint="Inicia sesión para llevar tus ajustes a otros dispositivos.">
        <a className="secondary" href="/cuenta">Mi cuenta</a>
      </Row>
    );
  }
  return (
    <Row title="Sincronizar con mi cuenta" hint={status || "Tus ajustes viajan contigo. Pantalla, lado de botones y tamaño táctil se guardan por dispositivo."}>
      <Switch on={on} onChange={(v) => { setOn(v); setSyncEnabled(v); }} label={on ? "Activada" : "Desactivada"} />
    </Row>
  );
}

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
          <p className="muted">Todo se guarda automáticamente y solo lo ves tú.</p>
          <div className="preset-row">
            <span className="muted">Perfiles rápidos:</span>
            {PRESETS.map((item) => (
              <button key={item.label} type="button" className="secondary" onClick={() => savePrefs(item.patch)}>{item.label}</button>
            ))}
          </div>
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
                <Seg value={prefs.bg} onChange={(v) => set("bg", v)} options={[{ value: "glow", label: "Resplandor" }, { value: "aurora", label: "Aurora" }, { value: "grid", label: "Cuadrícula" }, { value: "plain", label: "Liso" }, { value: "oled", label: "Negro OLED" }]} />
              </Row>
              <Row title="Luz cálida" hint="Suaviza los azules. Automática se activa de 20:00 a 7:00.">
                <Seg value={prefs.night} onChange={(v) => set("night", v)} options={[{ value: "off", label: "No" }, { value: "auto", label: "Automática" }, { value: "on", label: "Siempre" }]} />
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

          {tab === "lists" && (
            <div className="pref-list">
              <Row title="Vista de jugadores">
                <Seg value={prefs.viewPlayers} onChange={(v) => set("viewPlayers", v)} options={VIEWS} />
              </Row>
              <Row title="Vista de la Demon List">
                <Seg value={prefs.viewDemons} onChange={(v) => set("viewDemons", v)} options={VIEWS} />
              </Row>
              <Row title="Vista de Unrated">
                <Seg value={prefs.viewUnrated} onChange={(v) => set("viewUnrated", v)} options={VIEWS} />
              </Row>
              <Row title="Imágenes de niveles" hint="Completas nunca recorta la foto. Rellenas ocupa todo el hueco.">
                <Seg value={prefs.thumbs} onChange={(v) => set("thumbs", v)} options={[{ value: "full", label: "Completas" }, { value: "cover", label: "Rellenas" }]} />
              </Row>
              <Row title="Mostrar descripciones">
                <Switch on={prefs.showDesc} onChange={(v) => set("showDesc", v)} label={prefs.showDesc ? "Sí" : "No"} />
              </Row>
              <Row title="Mostrar creadores">
                <Switch on={prefs.showCreator} onChange={(v) => set("showCreator", v)} label={prefs.showCreator ? "Sí" : "No"} />
              </Row>
              <Row title="Mostrar puntos">
                <Switch on={prefs.showPoints} onChange={(v) => set("showPoints", v)} label={prefs.showPoints ? "Sí" : "No"} />
              </Row>
              <Row title="Mostrar insignias" hint="Dificultad y roles verificados.">
                <Switch on={prefs.showBadges} onChange={(v) => set("showBadges", v)} label={prefs.showBadges ? "Sí" : "No"} />
              </Row>
              <Row title="Mostrar banderas">
                <Switch on={prefs.showFlags} onChange={(v) => set("showFlags", v)} label={prefs.showFlags ? "Sí" : "No"} />
              </Row>
              <Row title="Elementos por página">
                <div className="seg" role="group">
                  {([20, 50, 100] as const).map((size) => (
                    <button type="button" key={size} aria-pressed={prefs.pageSize === size} className={prefs.pageSize === size ? "on" : ""} onClick={() => set("pageSize", size)}>{size}</button>
                  ))}
                </div>
              </Row>
            </div>
          )}

          {tab === "nav" && (
            <div className="pref-list">
              <Row title="Sección inicial de la portada">
                <Seg value={prefs.startView} onChange={(v) => set("startView", v)} options={[{ value: "players", label: "Jugadores" }, { value: "demons", label: "Demons" }, { value: "submit", label: "Enviar" }, { value: "credits", label: "Créditos" }, { value: "last", label: "La última" }]} />
              </Row>
              <Row title="Dificultad inicial">
                <Seg value={prefs.demonTab} onChange={(v) => set("demonTab", v)} options={[{ value: "", label: "Sin fijar" }, { value: "extreme", label: "Extreme" }, { value: "insane", label: "Insane" }, { value: "hard", label: "Hard" }, { value: "medium", label: "Medium" }, { value: "easy", label: "Easy" }]} />
              </Row>
              <Row title="Recordar filtros y orden" hint="Búsqueda, país, pestaña, favoritos y orden.">
                <Switch on={prefs.remember} onChange={(v) => { set("remember", v); if (!v) clearRemembered(); }} label={prefs.remember ? "Sí" : "No"} />
              </Row>
              <Row title="Botón de búsqueda rápida" hint="Ctrl+K y / siguen funcionando.">
                <Switch on={prefs.quickSearch} onChange={(v) => set("quickSearch", v)} label={prefs.quickSearch ? "Sí" : "No"} />
              </Row>
              <Row title="Botón de volver arriba">
                <Switch on={prefs.quickTop} onChange={(v) => set("quickTop", v)} label={prefs.quickTop ? "Sí" : "No"} />
              </Row>
              <Row title="Lado de los botones flotantes" hint="Útil si usas el móvil con una mano.">
                <Seg value={prefs.dock} onChange={(v) => set("dock", v)} options={[{ value: "left", label: "Izquierda" }, { value: "right", label: "Derecha" }]} />
              </Row>
              <Row title="Confirmar enlaces externos" hint="Pregunta antes de abrir vídeos, Discord o descargas.">
                <Switch on={prefs.confirmExternal} onChange={(v) => set("confirmExternal", v)} label={prefs.confirmExternal ? "Sí" : "No"} />
              </Row>
              <Row title="Avisos de conexión">
                <Switch on={prefs.netToast} onChange={(v) => set("netToast", v)} label={prefs.netToast ? "Sí" : "No"} />
              </Row>
              <SyncRow />
            </div>
          )}

          {tab === "access" && (
            <div className="pref-list">
              <Row title="Alto contraste">
                <Switch on={prefs.contrast} onChange={(v) => set("contrast", v)} label={prefs.contrast ? "Sí" : "No"} />
              </Row>
              <Row title="Fuente sencilla" hint="Usa la fuente del sistema, también en títulos.">
                <Switch on={prefs.plainFont} onChange={(v) => set("plainFont", v)} label={prefs.plainFont ? "Sí" : "No"} />
              </Row>
              <Row title="Subrayar enlaces">
                <Switch on={prefs.underline} onChange={(v) => set("underline", v)} label={prefs.underline ? "Sí" : "No"} />
              </Row>
              <Row title="Controles táctiles grandes">
                <Switch on={prefs.bigTouch} onChange={(v) => set("bigTouch", v)} label={prefs.bigTouch ? "Sí" : "No"} />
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
                if (!window.confirm("¿Restablecer todos los ajustes? Tus favoritos no se borran.")) return;
                clearRemembered();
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
