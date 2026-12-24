"use client";
// Briques communes de la messagerie façon Messages d'Apple : fil de bulles, photos, vocaux et barre d'envoi.
import { ArrowUp, Camera, Copy, Images, Mic, Pause, Play, Plus, Reply, Trash2, Undo2, X } from "lucide-react";
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { ChatTextbox } from "./chat-textbox";
import "./service-messenger.css";

export type ImsgFile = { url: string; mime: string };
export type ImsgItem = {
  id: string;
  mine: boolean;
  system?: boolean;
  body: string;
  at: Date;
  file?: ImsgFile;
  /** Contenu ajouté sous un message système (ex. boutons de confirmation). */
  extra?: ReactNode;
  reactions?: { emoji: string; mine: boolean }[];
  reply?: { id: string; body: string; mine: boolean; gone?: boolean } | null;
};
/** Réactions proposées à l'appui long (même liste que REACTIONS côté serveur). */
export const TAPBACKS = ["❤️", "👍", "👎", "😂", "‼️", "❓", "🔥", "🙏"];
export type ImsgActions = {
  peerName: string;
  onReply: (m: ImsgItem) => void;
  onReact: (m: ImsgItem, emoji: string) => void;
  onUnsend?: (m: ImsgItem) => void;
};
/** Texte court d'un message pour une citation ou le menu. */
export function excerpt(m: Pick<ImsgItem, "body" | "file">) {
  if (m.file?.mime.startsWith("audio/")) return "🎤 Message vocal";
  if (m.file?.mime.startsWith("image/")) return m.body && m.body !== "Photo" ? "📷 " + m.body : "📷 Photo";
  return m.body;
}
const UNSEND_MS = 15 * 60000;

const day = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
export const hour = (d: Date) => d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
/** Liste : heure aujourd'hui, « Hier », jour de la semaine, puis date. */
export function listTime(iso?: string) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const diff = Math.round((day(new Date()) - day(d)) / 86400000);
  if (diff <= 0) return hour(d);
  if (diff === 1) return "Hier";
  if (diff < 7) return d.toLocaleDateString("fr-FR", { weekday: "long" });
  return d.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "2-digit" });
}
/** Séparateur centré dans la conversation, comme « Aujourd'hui 14:05 ». */
export function stampTime(d: Date) {
  const diff = Math.round((day(new Date()) - day(d)) / 86400000);
  if (diff <= 0) return `Aujourd’hui ${hour(d)}`;
  if (diff === 1) return `Hier ${hour(d)}`;
  if (diff < 7) return `${d.toLocaleDateString("fr-FR", { weekday: "long" })} ${hour(d)}`;
  return `${d.toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" })} à ${hour(d)}`;
}
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
function secondsFrom(body: string) {
  const m = /(\d{1,2}):(\d{2})/.exec(body);
  return m ? Number(m[1]) * 60 + Number(m[2]) : 0;
}
/** Barres de l'onde, stables pour un même message. */
function bars(seed: string, n = 28) {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) | 0;
  return Array.from({ length: n }, (_, i) => {
    h = (h * 1103515245 + 12345) | 0;
    const wave = Math.sin((i / n) * Math.PI);
    return 0.25 + 0.75 * wave * (0.45 + ((h >>> 8) % 100) / 180);
  });
}

/** Lecteur de message vocal dans une bulle. Le fichier n'est chargé qu'au premier appui. */
export function AudioBubble({ id, file, body, mine }: { id: string; file: ImsgFile; body: string; mine: boolean }) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [state, setState] = useState<"idle" | "loading" | "playing" | "paused">("idle");
  const [progress, setProgress] = useState(0);
  const [total, setTotal] = useState(secondsFrom(body));
  const [failed, setFailed] = useState(false);
  useEffect(() => () => {
    audio.current?.pause();
    if (audio.current?.src.startsWith("blob:")) URL.revokeObjectURL(audio.current.src);
  }, []);
  async function toggle() {
    if (state === "loading") return;
    if (audio.current) {
      if (audio.current.paused) void audio.current.play();
      else audio.current.pause();
      return;
    }
    setState("loading");
    try {
      const r = await fetch(file.url, { cache: "no-store" });
      if (!r.ok) throw Error();
      const a = new Audio(URL.createObjectURL(await r.blob()));
      audio.current = a;
      a.onplay = () => setState("playing");
      a.onpause = () => setState("paused");
      a.onended = () => { setState("idle"); setProgress(0); a.currentTime = 0; };
      a.ontimeupdate = () => {
        const d = Number.isFinite(a.duration) && a.duration > 0 ? a.duration : total;
        if (Number.isFinite(a.duration) && a.duration > 0) setTotal(a.duration);
        setProgress(d ? Math.min(1, a.currentTime / d) : 0);
      };
      await a.play();
    } catch {
      setFailed(true);
      setState("idle");
    }
  }
  const shape = bars(id);
  const playing = state === "playing";
  const shown = playing || state === "paused" ? (audio.current?.currentTime || 0) : total;
  return (
    <div className={`imsg-audio${mine ? " mine" : ""}`}>
      <button type="button" className="imsg-audio-play" onClick={() => void toggle()} aria-label={playing ? "Mettre en pause" : "Écouter le message vocal"}>
        {playing ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" />}
      </button>
      <span className="imsg-wave" aria-hidden="true">
        {shape.map((v, i) => (
          <i key={i} style={{ height: `${Math.round(v * 100)}%` }} className={i / shape.length < progress ? "on" : ""} />
        ))}
      </span>
      <small>{failed ? "Indisponible" : state === "loading" ? "…" : clock(shown)}</small>
    </div>
  );
}

/** Photo plein écran, fermée d'un appui. */
function Viewer({ src, onClose }: { src: string; onClose: () => void }) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);
  return (
    <div className="imsg-viewer" role="dialog" aria-label="Photo" onClick={onClose}>
      <button type="button" aria-label="Fermer"><X size={22} /></button>
      <img src={src} alt="Photo partagée" />
    </div>
  );
}

/** Fil de messages : heures centrées, bulles groupées avec queue, photos et vocaux.
 *  Avec `actions` (compte propriétaire) : glisser à gauche pour voir les heures, à droite pour répondre,
 *  appui long pour réagir, répondre, copier ou annuler l'envoi. */
export function ImsgFeed({ items, feedRef, className = "", empty, before, actions }: { items: ImsgItem[]; feedRef: RefObject<HTMLDivElement | null>; className?: string; empty?: ReactNode; before?: ReactNode; actions?: ImsgActions }) {
  const [view, setView] = useState("");
  const [menu, setMenu] = useState<{ item: ImsgItem; rect: DOMRect; colors: Record<string, string> } | null>(null);
  const drag = useRef<{ x: number; y: number; pointer: number; id?: string; row?: HTMLElement | null; mode?: "times" | "reply"; pull?: number; timer?: number } | null>(null);
  const suppress = useRef(false);
  const lastText = [...items].reverse().find((m) => !m.system);
  const lastMine = lastText?.mine ? lastText.id : undefined;
  const byId = new Map(items.map((m) => [m.id, m]));
  useEffect(() => () => window.clearTimeout(drag.current?.timer), []);

  function reset(d: NonNullable<typeof drag.current>) {
    const el = feedRef.current;
    el?.classList.remove("dragging");
    el?.style.setProperty("--imsg-reveal", "0px");
    el?.style.setProperty("--imsg-reveal-o", "0");
    d.row?.style.setProperty("--imsg-pull", "0px");
    d.row?.style.setProperty("--imsg-pull-o", "0");
    d.row?.classList.remove("imsg-pull-ready");
  }
  function down(e: ReactPointerEvent<HTMLDivElement>) {
    if (!actions || e.button !== 0) return;
    suppress.current = false;
    const bubble = (e.target as Element).closest<HTMLElement>("[data-msg]");
    const d: NonNullable<typeof drag.current> = { x: e.clientX, y: e.clientY, pointer: e.pointerId, id: bubble?.dataset.msg, row: bubble?.closest<HTMLElement>(".imsg-item") };
    if (bubble && d.id) {
      d.timer = window.setTimeout(() => {
        const item = byId.get(d.id!);
        if (!item || drag.current !== d) return;
        drag.current = null;
        suppress.current = true;
        navigator.vibrate?.(8);
        const style = getComputedStyle(feedRef.current || bubble);
        const colors: Record<string, string> = {};
        for (const k of ["--imsg-mine", "--imsg-theirs", "--imsg-theirs-ink", "--imsg-muted"]) colors[k] = style.getPropertyValue(k);
        setMenu({ item, rect: bubble.getBoundingClientRect(), colors });
      }, 430);
    }
    drag.current = d;
  }
  function move(e: ReactPointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || e.pointerId !== d.pointer) return;
    const dx = e.clientX - d.x,
      dy = e.clientY - d.y;
    if (!d.mode) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      window.clearTimeout(d.timer);
      if (Math.abs(dx) < Math.abs(dy) * 1.2 || (dx > 0 && !d.id)) {
        drag.current = null;
        return;
      }
      d.mode = dx > 0 ? "reply" : "times";
      feedRef.current?.classList.add("dragging");
      try { feedRef.current?.setPointerCapture(e.pointerId); } catch {}
    }
    if (d.mode === "times") {
      const v = Math.max(0, Math.min(64, -dx));
      feedRef.current?.style.setProperty("--imsg-reveal", v + "px");
      feedRef.current?.style.setProperty("--imsg-reveal-o", String(v / 64));
    } else {
      const v = Math.max(0, Math.min(84, dx * 0.75));
      if (v >= 56 && (d.pull || 0) < 56) navigator.vibrate?.(6);
      d.pull = v;
      d.row?.style.setProperty("--imsg-pull", v + "px");
      d.row?.style.setProperty("--imsg-pull-o", String(Math.min(1, v / 56)));
      d.row?.classList.toggle("imsg-pull-ready", v >= 56);
    }
  }
  function up(e: ReactPointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || e.pointerId !== d.pointer) return;
    drag.current = null;
    window.clearTimeout(d.timer);
    if (!d.mode) return;
    suppress.current = true;
    reset(d);
    const item = d.id ? byId.get(d.id) : undefined;
    if (e.type === "pointerup" && d.mode === "reply" && (d.pull || 0) >= 56 && item && actions) actions.onReply(item);
  }
  function jump(id: string) {
    const el = feedRef.current?.querySelector<HTMLElement>(`[data-msg="${CSS.escape(id)}"]`);
    if (!el) return;
    el.scrollIntoView({ block: "center", behavior: "smooth" });
    el.classList.remove("imsg-flash");
    void el.offsetWidth;
    el.classList.add("imsg-flash");
  }
  const tapbacks = (m: ImsgItem) => {
    if (!m.reactions?.length) return null;
    const list = [...new Set(m.reactions.map((r) => r.emoji))].slice(0, 3);
    return (
      <span className={`imsg-tapback${m.reactions.some((r) => r.mine) ? " mine" : ""}`} aria-label={`Réactions : ${list.join(" ")}`}>
        {list.join("")}
        {m.reactions.length > 1 && <b>{m.reactions.length}</b>}
      </span>
    );
  };
  return (
    <>
    <div
      className={`imsg-feed ${className}${actions ? " gest" : ""}`}
      ref={feedRef}
      onPointerDown={actions ? down : undefined}
      onPointerMove={actions ? move : undefined}
      onPointerUp={actions ? up : undefined}
      onPointerCancel={actions ? up : undefined}
      onContextMenu={actions ? (e) => { if ((e.target as Element).closest("[data-msg]")) e.preventDefault(); } : undefined}
      onClickCapture={actions ? (e) => { if (suppress.current) { suppress.current = false; e.stopPropagation(); e.preventDefault(); } } : undefined}
    >
      {before}
      {items.map((m, i) => {
        const prev = items[i - 1],
          next = items[i + 1];
        const gap = !prev || m.at.getTime() - prev.at.getTime() > 15 * 60000;
        const same = (a?: ImsgItem) => !!a && !a.system && !m.system && a.mine === m.mine;
        const joinsNext = same(next) && next!.at.getTime() - m.at.getTime() < 2 * 60000 && !(next!.at.getTime() - m.at.getTime() > 15 * 60000) && !next!.reply;
        const joinsPrev = !gap && same(prev) && m.at.getTime() - prev!.at.getTime() < 2 * 60000 && !m.reply;
        const side = m.mine ? "mine" : "theirs";
        const photo = m.file?.mime.startsWith("image/");
        const voice = m.file?.mime.startsWith("audio/");
        const caption = photo && m.body && m.body !== "Photo" ? m.body : "";
        return (
          <div key={m.id} className="imsg-item">
            {gap && <p className="imsg-stamp">{stampTime(m.at)}</p>}
            {m.system ? (
              <div className="imsg-system" data-motion-message={m.id}>
                <p>{m.body}</p>
                {m.extra}
              </div>
            ) : (
              <>
                {actions && <span className="imsg-pull-icon" aria-hidden="true"><Reply size={17} /></span>}
                {m.reply && (
                  <button type="button" className={`imsg-quote ${side}`} onClick={() => jump(m.reply!.id)} aria-label="Voir le message cité">
                    <small>{m.mine ? (m.reply.mine ? "Tu t’es répondu" : `Tu as répondu à ${actions?.peerName || "ce message"}`) : `${actions?.peerName || "Réponse"} ${m.reply.mine ? "t’a répondu" : "a répondu"}`}</small>
                    <span>{m.reply.body}</span>
                  </button>
                )}
                {photo && (
                  <button type="button" data-motion-message={m.id} data-msg={m.id} className={`imsg-photo ${side}${joinsPrev ? " joined" : ""}`} onClick={() => setView(m.file!.url)} aria-label="Agrandir la photo">
                    <img src={m.file!.url} alt="Photo partagée" loading="lazy" draggable={false} />
                  </button>
                )}
                {photo && !caption && m.reactions?.length ? <div className={`imsg-tapback-row ${side}`}>{tapbacks(m)}</div> : null}
                {voice && (
                  <div data-motion-message={m.id} data-msg={m.id} title={hour(m.at)} className={`imsg-bubble ${side}${joinsNext ? "" : " tail"}${joinsPrev ? " joined" : ""}`}>
                    <AudioBubble id={m.id} file={m.file!} body={m.body} mine={m.mine} />
                    {tapbacks(m)}
                  </div>
                )}
                {!photo && !voice && (
                  <div data-motion-message={m.id} data-msg={m.id} title={hour(m.at)} className={`imsg-bubble ${side}${joinsNext ? "" : " tail"}${joinsPrev ? " joined" : ""}`}>
                    <p>{m.body}</p>
                    {tapbacks(m)}
                  </div>
                )}
                {caption && (
                  <div data-msg={m.id} title={hour(m.at)} className={`imsg-bubble ${side} joined${joinsNext ? "" : " tail"}`}>
                    <p>{caption}</p>
                    {tapbacks(m)}
                  </div>
                )}
                {m.id === lastMine && <small className="imsg-receipt">{m.id.startsWith("envoi-") ? "Envoi…" : "Envoyé"}</small>}
                {actions && <time className="imsg-time" dateTime={m.at.toISOString()}>{hour(m.at)}</time>}
              </>
            )}
          </div>
        );
      })}
      {empty}
      {view && <Viewer src={view} onClose={() => setView("")} />}
    </div>
    {/* Hors du fil : ses clics ne passent pas par les gestes du fil. */}
    {menu && actions && <MessageMenu {...menu} actions={actions} onClose={() => setMenu(null)} />}
    </>
  );
}

/** Appui long sur une bulle : réactions au-dessus, actions en dessous, le reste flouté. */
function MessageMenu({ item, rect, colors, actions, onClose }: { item: ImsgItem; rect: DOMRect; colors: Record<string, string>; actions: ImsgActions; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);
  const mine = item.reactions?.find((r) => r.mine)?.emoji;
  const text = !item.file || (item.file.mime.startsWith("image/") && item.body && item.body !== "Photo") ? item.body : "";
  const canUnsend = item.mine && !!actions.onUnsend && Date.now() - item.at.getTime() < UNSEND_MS;
  const height = Math.min(rect.height, 220);
  const menuHeight = 46 * (1 + (text ? 1 : 0) + (canUnsend ? 1 : 0)) + 8;
  const top = Math.max(64, Math.min(rect.top, window.innerHeight - height - menuHeight - 24));
  return createPortal(
    <div className="imsg-ctx" style={colors as React.CSSProperties} onClick={onClose} onContextMenu={(e) => e.preventDefault()}>
      <div className={`imsg-ctx-stack ${item.mine ? "mine" : "theirs"}`} style={{ top: top - 58 }} onClick={(e) => e.stopPropagation()}>
        <div className="imsg-ctx-reactions" role="group" aria-label="Réagir">
          {TAPBACKS.map((emoji) => (
            <button key={emoji} type="button" className={mine === emoji ? "on" : ""} aria-label={`Réagir ${emoji}`} aria-pressed={mine === emoji} onClick={() => { actions.onReact(item, mine === emoji ? "" : emoji); onClose(); }}>
              {emoji}
            </button>
          ))}
        </div>
        <div className={`imsg-ctx-bubble ${item.mine ? "mine" : "theirs"}`} style={{ maxHeight: height }}>
          <p>{excerpt(item)}</p>
        </div>
        <div className="imsg-ctx-menu" role="menu">
          <button type="button" role="menuitem" onClick={() => { actions.onReply(item); onClose(); }}>
            Répondre <Reply size={18} />
          </button>
          {text && (
            <button type="button" role="menuitem" onClick={() => { void navigator.clipboard?.writeText(text).then(() => { setCopied(true); window.setTimeout(onClose, 450); }, onClose); }}>
              {copied ? "Copié" : "Copier"} <Copy size={18} />
            </button>
          )}
          {canUnsend && (
            <button type="button" role="menuitem" className="danger" onClick={() => { actions.onUnsend!(item); onClose(); }}>
              Annuler l’envoi <Undo2 size={18} />
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** Réduit une photo (souvent 5 à 12 Mo sur iPhone) avant l'envoi : JPEG, 2048 px max. */
async function shrink(file: File): Promise<File> {
  if (file.type === "image/gif" && file.size < 4_000_000) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 2048 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/jpeg", 0.85));
    return blob ? new File([blob], "photo.jpg", { type: "image/jpeg" }) : file;
  } catch {
    return file;
  }
}
const recorderType = () =>
  typeof MediaRecorder === "undefined" ? "" : ["audio/mp4", "audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus"].find((t) => MediaRecorder.isTypeSupported(t)) || "";
const MAX_SECONDS = 120;

type Recording = { recorder: MediaRecorder; stream: MediaStream; chunks: Blob[]; started: number; context?: AudioContext; analyser?: AnalyserNode };

/** Barre d'envoi : « + » (appareil photo / photothèque), champ, micro pour les vocaux et flèche d'envoi. */
export function ImsgComposer({
  className = "",
  label,
  value,
  onChange,
  busy,
  onSend,
  onSendFile,
  onPick,
  onError,
  reply,
  onCancelReply,
}: {
  reply?: { id: string; body: string; who: string } | null;
  onCancelReply?: () => void;
  className?: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  busy: boolean;
  onSend: () => void;
  onSendFile: (file: File, body: string) => Promise<boolean>;
  onPick?: (file: File) => void;
  onError: (message: string) => void;
}) {
  const [sheet, setSheet] = useState(false);
  const [photo, setPhoto] = useState<{ file: File; url: string } | null>(null);
  const [rec, setRec] = useState<Recording | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [levels, setLevels] = useState<number[]>(() => Array(24).fill(0.15));
  const camera = useRef<HTMLInputElement>(null),
    library = useRef<HTMLInputElement>(null),
    recRef = useRef<Recording | null>(null),
    sendOnStop = useRef(false);
  recRef.current = rec;
  const form = useRef<HTMLFormElement>(null);
  // Répondre ouvre la saisie, comme sur iPhone (clavier Mentora : appui simulé sur le champ).
  useEffect(() => {
    if (!reply) return;
    const field = form.current?.querySelector<HTMLElement>(".chat-textbox");
    if (field?.classList.contains("mk-field")) field.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, cancelable: true }));
    else field?.focus();
  }, [reply?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { stopTracks(recRef.current); }, []);
  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo.url); }, [photo]);
  useEffect(() => {
    if (!rec) return;
    let frame = 0;
    const data = rec.analyser ? new Uint8Array(rec.analyser.fftSize) : null;
    const tick = () => {
      const s = (Date.now() - rec.started) / 1000;
      setElapsed(s);
      if (s >= MAX_SECONDS) return finish(true);
      if (rec.analyser && data) {
        rec.analyser.getByteTimeDomainData(data);
        let peak = 0;
        for (const v of data) peak = Math.max(peak, Math.abs(v - 128) / 128);
        setLevels((l) => [...l.slice(1), Math.max(0.12, Math.min(1, peak * 2.4))]);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rec]);
  function stopTracks(r: Recording | null) {
    r?.stream.getTracks().forEach((t) => t.stop());
    void r?.context?.close().catch(() => {});
  }
  async function pick(file?: File) {
    setSheet(false);
    if (!file) return;
    if (!file.type.startsWith("image/")) return onError("Choisis une photo.");
    const small = await shrink(file);
    if (small.size > 4_000_000) return onError("Photo trop volumineuse (4 Mo maximum).");
    onPick?.(small);
    setPhoto({ file: small, url: URL.createObjectURL(small) });
  }
  async function start() {
    if (busy || rec) return;
    setSheet(false);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") return onError("L’enregistrement vocal n’est pas disponible sur cet appareil.");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      const type = recorderType();
      const recorder = new MediaRecorder(stream, { ...(type ? { mimeType: type } : {}), audioBitsPerSecond: 48000 });
      const r: Recording = { recorder, stream, chunks: [], started: Date.now() };
      try {
        const context = new AudioContext();
        const analyser = context.createAnalyser();
        analyser.fftSize = 256;
        context.createMediaStreamSource(stream).connect(analyser);
        r.context = context;
        r.analyser = analyser;
      } catch {}
      recorder.ondataavailable = (e) => e.data.size && r.chunks.push(e.data);
      recorder.onstop = () => void stopped(r);
      sendOnStop.current = false;
      recorder.start(250);
      setLevels(Array(24).fill(0.15));
      setElapsed(0);
      setRec(r);
    } catch {
      onError("Autorise l’accès au micro pour envoyer un message vocal.");
    }
  }
  function finish(send: boolean) {
    const r = recRef.current;
    if (!r) return;
    sendOnStop.current = send;
    if (r.recorder.state !== "inactive") r.recorder.stop();
    else void stopped(r);
  }
  async function stopped(r: Recording) {
    stopTracks(r);
    setRec(null);
    const seconds = Math.round((Date.now() - r.started) / 1000);
    if (!sendOnStop.current) return;
    if (seconds < 1 || !r.chunks.length) return onError("Message vocal trop court.");
    const type = (r.recorder.mimeType || r.chunks[0]?.type || "audio/webm").split(";")[0];
    const blob = new Blob(r.chunks, { type });
    if (blob.size > 4_000_000) return onError("Message vocal trop long.");
    const ext = type.includes("mp4") ? "m4a" : type.includes("ogg") ? "ogg" : "webm";
    await onSendFile(new File([blob], `vocal.${ext}`, { type }), `Message vocal · ${clock(Math.min(seconds, MAX_SECONDS))}`);
  }
  async function submit() {
    if (busy) return;
    if (photo) {
      if (await onSendFile(photo.file, value.trim())) setPhoto(null);
    } else if (value.trim()) onSend();
  }
  const ready = !!photo || !!value.trim();
  return (
    <form
      ref={form}
      className={`imsg-composer ${className}`}
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <input ref={camera} hidden type="file" accept="image/*" capture="environment" onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ""; }} />
      <input ref={library} hidden type="file" accept="image/*" onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ""; }} />
      {sheet && (
        <>
          <button type="button" className="imsg-sheet-scrim" aria-label="Fermer" onClick={() => setSheet(false)} />
          <div className="imsg-sheet" role="menu">
            <button type="button" role="menuitem" onClick={() => camera.current?.click()}>
              <span className="imsg-sheet-icon camera"><Camera size={19} /></span>Appareil photo
            </button>
            <button type="button" role="menuitem" onClick={() => library.current?.click()}>
              <span className="imsg-sheet-icon photos"><Images size={19} /></span>Photos
            </button>
            <button type="button" role="menuitem" onClick={() => void start()}>
              <span className="imsg-sheet-icon audio"><Mic size={19} /></span>Message vocal
            </button>
          </div>
        </>
      )}
      {rec ? (
        <div className="imsg-recording" role="status" aria-label="Enregistrement en cours">
          <button type="button" className="imsg-rec-cancel" onClick={() => finish(false)} aria-label="Annuler le message vocal">
            <Trash2 size={20} />
          </button>
          <div className="imsg-rec-pill">
            <span className="imsg-rec-dot" aria-hidden="true" />
            <span className="imsg-rec-wave" aria-hidden="true">
              {levels.map((v, i) => <i key={i} style={{ height: `${Math.round(v * 100)}%` }} />)}
            </span>
            <time>{clock(elapsed)}</time>
            <button type="button" className="imsg-send" onClick={() => finish(true)} aria-label="Envoyer le message vocal">
              <ArrowUp size={19} strokeWidth={2.6} />
            </button>
          </div>
        </div>
      ) : (
        <>
          <button type="button" className={`imsg-plus${sheet ? " open" : ""}`} aria-label="Ajouter une photo" aria-expanded={sheet} onClick={() => setSheet(!sheet)} disabled={busy}>
            <Plus size={21} strokeWidth={2.4} />
          </button>
          <div className="chat-input-pill imsg-pill">
            {reply && (
              <div className="imsg-replying">
                <Reply size={15} aria-hidden="true" />
                <span>
                  <b>Réponse à {reply.who}</b>
                  <small>{reply.body}</small>
                </span>
                <button type="button" aria-label="Annuler la réponse" onPointerDown={(e) => e.preventDefault()} onClick={onCancelReply}><X size={13} strokeWidth={3} /></button>
              </div>
            )}
            {photo && (
              <div className="imsg-attachment">
                <img src={photo.url} alt="Photo à envoyer" />
                <button type="button" aria-label="Retirer la photo" onClick={() => setPhoto(null)}><X size={13} strokeWidth={3} /></button>
              </div>
            )}
            <div className="imsg-pill-row">
              <ChatTextbox label={label} placeholder="Message" value={value} onChange={onChange} />
              <button type="button" className="imsg-mic" aria-label="Enregistrer un message vocal" onClick={() => void start()} disabled={busy}>
                <Mic size={20} />
              </button>
              <button className="imsg-send" aria-label="Envoyer" disabled={busy || !ready} onPointerDown={(e) => e.preventDefault()}>
                <ArrowUp size={19} strokeWidth={2.6} />
              </button>
            </div>
          </div>
        </>
      )}
    </form>
  );
}
