"use client";
// Conversations de prestations façon messagerie (inspiration Messages d'Apple).
// Activé côté serveur pour le compte administrateur principal (`design: "messages"`).
import { CreditPrice } from "./credit-coin";
import { BriefcaseBusiness, Check, ChevronLeft } from "lucide-react";
import { useLayoutEffect, useState, type RefObject } from "react";
import { useRouter } from "next/navigation";
import { ImsgComposer, ImsgFeed, listTime, type ImsgItem } from "./imessage-kit";
import type { Detail, ServiceThread } from "./service-conversations";
import "./service-messenger.css";
import { LabReviewForm } from "./lab/lab-commerce";

export type Counterpart = { name: string; profileId: string | null; photo: boolean };

const statusLabel: Record<string, string> = {
  reserved: "En attente",
  accepted: "En cours",
  completion_pending: "À confirmer",
  completed: "Terminée",
  declined: "Refusée",
  cancelled: "Annulée",
  refunded: "Remboursée",
};

export function Avatar({ person, size = "md" }: { person?: Counterpart; size?: "md" | "lg" }) {
  const name = person?.name || "Membre";
  return (
    <span className={`imsg-avatar ${size}`} aria-hidden="true">
      {person?.photo && person.profileId ? <img src={`/api/profile-photo?id=${person.profileId}`} alt="" /> : name.slice(0, 1).toUpperCase()}
    </span>
  );
}

export function serviceThreadMatches(t: ServiceThread, search: string) {
  const q = search.trim().toLowerCase();
  return !q || (t.counterpart?.name || "").toLowerCase().includes(q) || t.snapshot.title.toLowerCase().includes(q);
}

/** Ligne de la liste Messages, au même format que les messages privés. */
export function ServiceThreadRow({ thread: t, onOpen }: { thread: ServiceThread; onOpen: (id: string) => void }) {
  const mine = !t.selfTest && t.last_role === t.viewerRole;
  const preview = t.last_body ? `${mine ? "Toi : " : ""}${t.last_body}` : "Commencer la discussion";
  return (
    <button className="mobile-chat-row imsg-row" onClick={() => onOpen(`service:${t.id}`)}>
      <span className="imsg-row-avatar">
        <Avatar person={t.counterpart} />
        <i aria-hidden="true"><BriefcaseBusiness size={11} /></i>
      </span>
      <span className="imsg-row-text">
        <span className="imsg-row-top">
          <strong>{t.counterpart?.name || "Membre"}</strong>
          <time>{listTime(t.last_at)}</time>
        </span>
        <span className="imsg-row-service">
          <span className="imsg-row-title">{t.snapshot.title}</span>
          <b data-status={t.status}>{statusLabel[t.status] || t.status}</b>
        </span>
        <small>{preview}</small>
      </span>
    </button>
  );
}

export function ServiceMessenger({
  containerRef,
  feedRef,
  data,
  role,
  setRole,
  body,
  setBody,
  busy,
  error,
  onBack,
  onSend,
  onSendFile,
  onError,
  onComplete,
  onConfirm,
}: {
  containerRef: RefObject<HTMLElement | null>;
  feedRef: RefObject<HTMLDivElement | null>;
  data: Detail | null;
  role: string;
  setRole: (r: string) => void;
  body: string;
  setBody: (v: string) => void;
  busy: boolean;
  error: string;
  onBack: () => void;
  onSend: () => void;
  onSendFile: (file: File, body: string) => Promise<boolean>;
  onError: (message: string) => void;
  onComplete: () => void;
  onConfirm: (revision: number, yes: boolean) => void;
}) {
  const messages = data?.messages || [];
  const router = useRouter();
  // Compte propriétaire : le nom et la photo ouvrent le profil.
  const [studio, setStudio] = useState(false);
  useLayoutEffect(() => { setStudio(!!containerRef.current?.closest(".premium-workspace[data-studio]")); }, [containerRef]);
  const status = data?.booking.status || "";
  return (
    <section ref={containerRef} className="service-chat imsg">
      <header className="imsg-head">
        <button className="imsg-back" onClick={onBack} aria-label="Retour aux messages">
          <ChevronLeft size={28} strokeWidth={2.6} />
        </button>
        {studio && data?.counterpart?.profileId ? (
          <button
            className="imsg-peer"
            aria-label={`Voir le profil de ${data.counterpart.name}`}
            onClick={() => router.push("/membres/" + encodeURIComponent(String(data.counterpart!.profileId)), { scroll: false })}
          >
            <Avatar person={data.counterpart} size="lg" />
            <strong>{data.counterpart.name}</strong>
          </button>
        ) : (
        <div className="imsg-peer">
          {data ? (
            <>
              <Avatar person={data.counterpart} size="lg" />
              <strong>{data.counterpart?.name || "Prestation"}</strong>
            </>
          ) : (
            <span className="imsg-avatar lg imsg-skeleton" aria-label="Chargement" />
          )}
        </div>
        )}
        <span className="imsg-head-spacer" />
      </header>
      {data && (
        <div className="imsg-booking">
          <span className="imsg-booking-icon" aria-hidden="true"><BriefcaseBusiness size={16} /></span>
          <span className="imsg-booking-text">
            <strong>{data.booking.title}</strong>
            <small>
              {data.booking.credits > 0 ? <CreditPrice credits={data.booking.credits} /> : "Gratuite"}
              {data.selfTest ? " · essai administrateur" : ""}
            </small>
          </span>
          <b data-status={status}>{statusLabel[status] || status}</b>
          {status === "accepted" && role === "mentor" && (
            <button className="imsg-booking-action" disabled={busy} onClick={onComplete}>
              <Check size={15} />Terminée
            </button>
          )}
        </div>
      )}
      {data?.selfTest && (
        <nav className="imsg-roles" aria-label="Rôle du test privé">
          <button className={role === "mentor" ? "selected" : ""} onClick={() => setRole("mentor")}>Vue Parrain</button>
          <button className={role === "buyer" ? "selected" : ""} onClick={() => setRole("buyer")}>Vue Débutant</button>
        </nav>
      )}
      <ImsgFeed
        className="service-chat-feed"
        feedRef={feedRef}
        items={messages.map((m): ImsgItem => {
          const showConfirm =
            m.kind === "completion" &&
            status === "completion_pending" &&
            m.revision === data?.booking.revision &&
            data.canConfirm &&
            (role === "buyer" || !data.selfTest);
          return {
            id: m.id,
            mine: m.role === role,
            system: m.role === "system",
            body: m.body,
            at: new Date(m.created_at),
            file: m.file,
            extra: showConfirm ? (
              <div className="imsg-confirm">
                <button className="yes" disabled={busy} onClick={() => onConfirm(m.revision, true)}>Oui, c’est terminé</button>
                <button disabled={busy} onClick={() => onConfirm(m.revision, false)}>Non, continuer</button>
              </div>
            ) : undefined,
          };
        })}
        empty={data && !messages.length ? <p className="imsg-stamp">Aucun message pour l’instant</p> : null}
      />
      {data && status === "completed" && role === "buyer" && <LabReviewForm kind="service" refId={data.booking.id} title={data.booking.title} />}
      {error && <p role="alert" className="imsg-error">{error}</p>}
      <ImsgComposer
        className="service-chat-composer"
        label="Écrire un message sur la prestation"
        value={body}
        onChange={setBody}
        busy={busy}
        onSend={onSend}
        onSendFile={onSendFile}
        onError={onError}
      />
    </section>
  );
}
