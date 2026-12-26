"use client";
// Refonte progressive (Claude) : écran unique « Demandes » de l'interface privée memberUiV2.
// Réutilise les demandes de prestations existantes et l'API Messages (accepter / refuser un contact).
import { useCallback, useEffect, useState } from "react";
import { Inbox, MessageCircle } from "lucide-react";
import { ServiceRequests } from "../private-services";
import { Accompaniments } from "../accompaniments";
import { mobileApi } from "../mobile-experience";
import { BinoEmpty } from "../pepite/bino-gate";
import "./refonte.css";

type Chat = {
  id: string;
  status: string;
  name?: string;
  requested_by?: string;
  created_at?: string;
  last_at?: string;
  last_body?: string;
};

function initials(n: string) {
  return n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "M";
}

export function RefonteRequests({
  userId,
  preview,
  onChat,
}: {
  userId: string;
  preview: boolean;
  onChat: (id: string) => void;
}) {
  const [chats, setChats] = useState<Chat[] | null>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [pairs, setPairs] = useState(false);
  useEffect(() => {
    const abort = new AbortController();
    fetch("/api/accompaniments", { cache: "no-store", signal: abort.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const list = (d?.accompaniments || []) as { status?: string; side?: string; rating?: number | null }[];
        // Affiché tant qu'il reste une demande à traiter ou un avis à donner.
        if (!abort.signal.aborted) setPairs(list.some((a) => a.status === "pending" || (a.status === "completed" && a.side === "beginner" && a.rating === null)));
      })
      .catch(() => {});
    return () => abort.abort();
  }, []);
  const load = useCallback(async () => {
    const d = await mobileApi("/api/messages");
    setChats(((d.chats || []) as Chat[]).filter((c) => c.status === "pending"));
  }, []);
  useEffect(() => {
    void load().catch((e) => setError((e as Error).message));
  }, [load]);
  async function decide(id: string, action: "accept" | "decline") {
    if (busy || preview) return;
    setBusy(id);
    setError("");
    try {
      await mobileApi("/api/messages", { action, id });
      await load();
      if (action === "accept") onChat(id);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy("");
    }
  }
  return (
    <section className="rf-page" aria-labelledby="rf-requests-title">
      <h1 id="rf-requests-title" className="rf-page-title">Demandes</h1>

      <section className="rf-sect">
        <div className="rf-head"><h2>Demandes de prestations</h2></div>
        <div className="rf-services-requests" inert={preview}>
          <ServiceRequests />
        </div>
      </section>

      <section className="rf-sect">
        <div className="rf-head">
          <h2>Demandes de messages</h2>
          {!!chats?.length && <span className="rf-count">{chats.length}</span>}
        </div>
        {chats === null && !error ? (
          <div className="rf-skeleton" role="status" aria-label="Chargement des demandes de messages" />
        ) : chats?.length ? (
          <div className="rf-list">
            {chats.map((c) => {
              const incoming = c.requested_by !== userId;
              const name = c.name || "Membre";
              return (
                <div key={c.id} className="rf-row rf-row-col">
                  <span className="rf-row-top">
                    <span className="rf-avatar" aria-hidden="true">{initials(name)}</span>
                    <span className="rf-row-main">
                      <strong>{name}</strong>
                      <small>{incoming ? "Veut échanger avec toi" : "Demande envoyée, en attente de réponse"}</small>
                    </span>
                    <span className={`rf-status ${incoming ? "todo" : "wait"}`}>{incoming ? "À traiter" : "En attente"}</span>
                  </span>
                  {incoming ? (
                    <span className="rf-row-actions">
                      <button className="rf-btn primary" disabled={!!busy || preview} onClick={() => void decide(c.id, "accept")}>Accepter</button>
                      <button className="rf-btn ghost" disabled={!!busy || preview} onClick={() => void decide(c.id, "decline")}>Refuser</button>
                    </span>
                  ) : (
                    <span className="rf-row-actions">
                      <button className="rf-btn ghost" onClick={() => onChat(c.id)}><MessageCircle size={16} />Voir la conversation</button>
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          !error && (
            <BinoEmpty kind="contacts"><div className="rf-empty">
              <span className="rf-empty-ic"><Inbox /></span>
              <strong>Aucune demande de message</strong>
              <p>Les demandes de contact en attente apparaissent ici.</p>
            </div></BinoEmpty>
          )
        )}
        {error && <p role="alert" className="rf-error">{error}</p>}
      </section>

      {pairs && (
        <section className="rf-sect">
          <div className="rf-head"><h2>Demandes de binôme</h2></div>
          <div className="rf-pairs" inert={preview}>
            <Accompaniments mode="requests" onChange={async () => {}} />
          </div>
        </section>
      )}
    </section>
  );
}
