"use client";
import { ChatTextbox } from "./chat-textbox";
import {useMessageArrival} from "./motion-system";
import { useCallback, useEffect, useRef, useState } from "react";
import {useMobileChatViewport} from "./use-mobile-chat-viewport";
import { ArrowLeft, Send, MessageCircle } from "lucide-react";
import { ServiceMessenger, type Counterpart } from "./service-messenger";
import { AudioBubble, type ImsgFile } from "./imessage-kit";
import { labActive, labReceipt, labSound } from "./lab/lab-core";
export type Message = {
  id: string;
  role: string;
  kind: string;
  body: string;
  revision: number;
  created_at: string;
  file?: ImsgFile;
};
export type ServiceThread = {
  id: string;
  snapshot: { title: string };
  status: string;
  last_at?: string;
  last_body?: string;
  last_role?: string;
  viewerRole?: "mentor" | "buyer";
  selfTest?: boolean;
  counterpart?: Counterpart;
};
type Thread = ServiceThread;
export type Detail = {
  design?: "messages" | "classic";
  counterpart?: Counterpart;
  mode: "test" | "live";
  viewerRole:"mentor"|"buyer";selfTest:boolean;canConfirm:boolean;
  booking: {
    id: string;
    title: string;
    status: string;
    revision: number;
    credits: number;
    payoutCents: number;
  };
  messages: Message[];
};
async function api(id?: string, body?: unknown) {
  const r = await fetch(`/api/admin/prestations/chat${id ? `?id=${id}` : ""}`, {
    cache: "no-store",
    ...(body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {}),
  });
  const d = await r.json();
  if (!r.ok) throw Error(d.error || "Conversation indisponible.");
  return d;
}
export function openServiceChat(id: string) {
  window.dispatchEvent(
    new CustomEvent("mentora-mobile", {
      detail: { screen: "messages", chat: `service:${id}` },
    }),
  );
}
/** Conversations de prestations, rechargées toutes les 15 s. `design` vient du serveur. */
let knownDesign: "messages" | "classic" | null = null;
export function useServiceThreads(active = true) {
  const [threads, setThreads] = useState<Thread[]>([]),
    [design, setDesign] = useState<"messages" | "classic" | null>(null),
    [error, setError] = useState("");
  useEffect(() => {
    if (!active) return;
    let live = true;
    const load = () =>
      void api()
        .then((d) => {
          if (!live) return;
          setThreads(d.threads);
          knownDesign = d.design === "messages" ? "messages" : "classic";
          setDesign(knownDesign);
          setError("");
        })
        .catch(() => {
          if (live) setError("Conversations de prestations indisponibles.");
        });
    load();
    const timer = setInterval(load, 15000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [active]);
  return { threads, design, error };
}
export function ServiceConversationList({
  threads,
  error,
  onOpen,
}: {
  threads: Thread[];
  error: string;
  onOpen: (id: string) => void;
}) {
  return (
    <section className="service-threads">
      {threads.length > 0 && <h2>Mes prestations</h2>}
      {threads.map((t) => (
        <button
          key={t.id}
          className="commerce-row"
          onClick={() => onOpen(`service:${t.id}`)}
        >
          <MessageCircle size={20} />
          <span>
            {t.snapshot.title}
            <small>
              {t.status === "completion_pending"
                ? "Confirmation attendue"
                : t.status === "completed"
                  ? "Prestation terminée"
                  : "Échanger sur la prestation"}
            </small>
          </span>
        </button>
      ))}
      {error && <p role="status">{error}</p>}
    </section>
  );
}
export function ServiceConversation({
  id,
  onBack,
}: {
  id: string;
  onBack: () => void;
}) {
  const [data, setData] = useState<Detail | null>(null),
    [error, setError] = useState(""),
    [role, setRole] = useState("mentor"),
    [body, setBody] = useState(""),
    [busy, setBusy] = useState(false);
  const feed = useRef<HTMLDivElement>(null),
    key = useRef<string | null>(null);
  const load = useCallback(async () => setData(await api(id)), [id]);
  useEffect(()=>{if(data&&!data.selfTest)setRole(data.viewerRole);},[data?.viewerRole,data?.selfTest]);
  const container = useRef<HTMLElement>(null);
  useMobileChatViewport(container,true);
  useMessageArrival(feed,(data?.messages||[]).map(m=>m.id),id,!!data);

  useEffect(() => {
    let live = true;
    const refresh = () =>
      void api(id)
        .then((d) => {
          if (live) setData(d);
        })
        .catch((e) => {
          if (live) setError(e.message);
        });
    refresh();
    const timer = setInterval(refresh, 5000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [id]);
  useEffect(() => {
    if (feed.current) feed.current.scrollTop = feed.current.scrollHeight;
  }, [data?.messages.length]);
  async function act(payload: unknown) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await api(undefined, payload);
      await load();
      window.dispatchEvent(new Event("mentora-bank-changed"));
      window.dispatchEvent(new Event("mentora-billing-updated"));
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  async function complete() {
    if (busy) return;
    setBusy(true);
    try {
      const r = await fetch("/api/admin/prestations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "decision", id, transition: "complete" }),
      });
      const d = await r.json();
      if (!r.ok) throw Error(d.error);
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function send() {
    key.current ||= crypto.randomUUID();
    // Compte principal : le message s'affiche tout de suite, et revient dans le champ si l'envoi échoue.
    if (labActive() && data && !busy) {
      const text = body.trim(), requestKey = key.current, id_ = "envoi-" + requestKey;
      setData({ ...data, messages: [...data.messages, { id: id_, role, kind: "message", body: text, revision: 0, created_at: new Date().toISOString() }] });
      setBody("");
      labSound("send");
      if (await act({ action: "send", id, role, body: text, key: requestKey })) key.current = null;
      else {
        setData((d) => d && { ...d, messages: d.messages.filter((m) => m.id !== id_) });
        setBody(text);
      }
      return;
    }
    if (await act({ action: "send", id, role, body, key: key.current })) {
      setBody("");
      key.current = null;
    }
  }
  async function sendFile(file: File, text: string) {
    if (busy) return false;
    setBusy(true);
    setError("");
    try {
      const f = new FormData();
      f.set("id", id);
      f.set("role", role);
      f.set("key", crypto.randomUUID());
      f.set("body", text);
      f.set("file", file);
      const r = await fetch("/api/admin/prestations/chat", { method: "POST", body: f });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw Error(d.error || "Envoi impossible.");
      if (text) setBody("");
      await load();
      requestAnimationFrame(() => feed.current?.scrollTo({ top: feed.current.scrollHeight }));
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  if (data ? data.design === "messages" : knownDesign === "messages")
    return (
      <ServiceMessenger
        containerRef={container}
        feedRef={feed}
        data={data}
        role={role}
        setRole={setRole}
        body={body}
        setBody={(v) => {
          setBody(v);
          key.current = null;
        }}
        busy={busy}
        error={error}
        onBack={onBack}
        onSend={send}
        onSendFile={sendFile}
        onError={setError}
        onComplete={complete}
        onConfirm={(revision, yes) => void act({ action: "confirm", id, revision, yes }).then((ok) => {
          if (ok && yes && data) labReceipt({ title: "Aide terminée", lines: [["Prestation", data.booking.title], ["Parrain", data.counterpart?.name || "Membre"]], total: ["Crédits utilisés", data.booking.credits.toLocaleString("fr-FR")], stamp: "Terminé" });
        })}
      />
    );
  return (
    <section ref={container} className="service-chat">
      <header>
        <button
          className="commerce-icon"
          onClick={onBack}
          aria-label="Retour aux messages"
        >
          <ArrowLeft />
        </button>
        <strong>{data?.booking.title || "Prestation"}</strong>
      </header>
      {data?.selfTest&&<small>Essai administrateur · rémunération non retirable</small>}
      {data?.selfTest && (
        <nav className="service-request-tabs" aria-label="Rôle du test privé">
          <button
            className={role === "mentor" ? "selected" : ""}
            onClick={() => setRole("mentor")}
          >
            Vue Parrain
          </button>
          <button
            className={role === "buyer" ? "selected" : ""}
            onClick={() => setRole("buyer")}
          >
            Vue Débutant
          </button>
        </nav>
      )}
      <div className="service-chat-feed" ref={feed}>
        {data?.messages.map((m) => (
          <article
            key={m.id}
            data-motion-message={m.id}
            className={`service-chat-bubble ${m.role === "system" ? "system" : m.role === role ? "mine" : ""}`}
          >
            <small>
              {m.role === "system"
                ? "Suivi de la prestation"
                : m.role === "mentor"
                  ? "Parrain"
                  : "Débutant"}
            </small>
            {m.file?.mime.startsWith("image/") ? (
              <a href={m.file.url} target="_blank" rel="noreferrer">
                <img src={m.file.url} alt="Photo partagée" loading="lazy" style={{ display: "block", maxWidth: "100%", maxHeight: 260, borderRadius: 12 }} />
              </a>
            ) : m.file?.mime.startsWith("audio/") ? (
              <AudioBubble id={m.id} file={m.file} body={m.body} mine={m.role === role} />
            ) : (
              <p>{m.body}</p>
            )}
            {m.kind === "completion" &&
              data.booking.status === "completion_pending" &&
              m.revision === data.booking.revision &&
              data.canConfirm && (role === "buyer" || !data.selfTest) && (
                <div className="service-confirm-actions">
                  <button
                    className="commerce-primary"
                    disabled={busy}
                    onClick={() =>
                      void act({
                        action: "confirm",
                        id,
                        revision: m.revision,
                        yes: true,
                      })
                    }
                  >
                    Oui, c’est terminé
                  </button>
                  <button
                    className="commerce-row"
                    disabled={busy}
                    onClick={() =>
                      void act({
                        action: "confirm",
                        id,
                        revision: m.revision,
                        yes: false,
                      })
                    }
                  >
                    Non, continuer
                  </button>
                </div>
              )}
            <time>
              {new Date(m.created_at).toLocaleTimeString("fr-FR", {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </time>
          </article>
        ))}
      </div>
      {data?.booking.status === "accepted" && role === "mentor" && (
        <button
          className="commerce-row"
          disabled={busy}
          onClick={async () => {
            if (busy) return;
            setBusy(true);
            try {
              const r = await fetch("/api/admin/prestations", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  action: "decision",
                  id,
                  transition: "complete",
                }),
              });
              const d = await r.json();
              if (!r.ok) throw Error(d.error);
              await load();
            } catch (e) {
              setError((e as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          Prestation terminée
        </button>
      )}
      {error && <p role="alert">{error}</p>}
      <form
        className="service-chat-composer"
        onSubmit={async (e) => {
          e.preventDefault();
          key.current ||= crypto.randomUUID();
          if (await act({ action: "send", id, role, body, key: key.current })) {
            setBody("");
            key.current = null;
          }
        }}
      >
        <div className="chat-input-pill"><ChatTextbox
          label="Écrire un message sur la prestation"
          placeholder="Écrire un message…"
          value={body}
          onChange={(value) => {setBody(value);key.current=null;}}
        />
        <button
          className="commerce-icon"
          aria-label="Envoyer"
          disabled={busy || !body.trim()}
        >
          <Send size={20} />
        </button>
        </div>
      </form>
    </section>
  );
}
