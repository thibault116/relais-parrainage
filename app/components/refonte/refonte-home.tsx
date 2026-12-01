"use client";
// Refonte progressive (Claude) : accueil de l'interface privée memberUiV2.
// Composant purement visuel : il lit les API existantes et délègue la navigation au parent.
import { useEffect, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  ChevronRight,
  Coins,
  Compass,
  Inbox,
  Plus,
  Sparkles,
  Wallet,
} from "lucide-react";
import { CreditCoin } from "../credit-coin";
import "./refonte.css";

type Pending = {
  key: string;
  name: string;
  title: string;
  detail: string;
  mine: boolean;
  at: string;
  go: () => void;
};
type Guide = { slug: string; title: string; number: number; description: string };
type Article = {
  id: string;
  published_slug: string;
  published_at: string;
  readingMinutes: number;
  published: { title: string; cover?: string; coverAlt?: string; category?: string };
};

const getJson = (url: string, signal: AbortSignal) =>
  fetch(url, { cache: "no-store", signal }).then((r) => (r.ok ? r.json() : null)).catch(() => null);

function Discord({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M20.3 4.4A19.6 19.6 0 0 0 15.4 3l-.6 1.3a18 18 0 0 0-5.6 0L8.6 3a19.6 19.6 0 0 0-4.9 1.4C.6 9 .1 13.5.3 18a19.8 19.8 0 0 0 6 3l1.3-2a12.7 12.7 0 0 1-2-1l.5-.4a14 14 0 0 0 11.8 0l.5.4-2 1 1.3 2a19.8 19.8 0 0 0 6-3c.4-5.2-.7-9.7-3.4-13.6ZM8.7 15.3c-1.2 0-2.1-1-2.1-2.3s.9-2.3 2.1-2.3 2.2 1 2.1 2.3c0 1.3-.9 2.3-2.1 2.3Zm6.6 0c-1.2 0-2.1-1-2.1-2.3s.9-2.3 2.1-2.3 2.2 1 2.1 2.3c0 1.3-.9 2.3-2.1 2.3Z" />
    </svg>
  );
}

function ago(iso: string) {
  const t = Date.parse(iso);
  if (!t) return "";
  const m = Math.max(0, Math.round((Date.now() - t) / 60000));
  if (m < 1) return "à l’instant";
  if (m < 60) return `il y a ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `il y a ${h} h`;
  const d = Math.round(h / 24);
  return d < 30 ? `il y a ${d} j` : new Date(t).toLocaleDateString("fr-FR");
}
const initials = (n: string) =>
  n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "M";

export function RefonteHome({
  userId,
  firstName,
  mentor,
  preview,
  discordUrl,
  onExplore,
  onWallet,
  onGuides,
  onGuide,
  onRequests,
  onChat,
  onServices,
  onTutorial,
}: {
  userId: string;
  firstName: string;
  mentor: boolean;
  preview: boolean;
  discordUrl: string;
  onExplore: () => void;
  onWallet: () => void;
  onGuides: () => void;
  onGuide: (slug: string) => void;
  onRequests: () => void;
  onChat: (id: string) => void;
  onServices: () => void;
  onTutorial: () => void;
}) {
  const [pending, setPending] = useState<Pending[] | null>(null);
  const [guides, setGuides] = useState<Guide[]>([]);
  const [articles, setArticles] = useState<Article[]>([]);

  useEffect(() => {
    const abort = new AbortController();
    const s = abort.signal;
    void Promise.all([
      getJson("/api/admin/prestations", s),
      getJson("/api/messages", s),
      getJson("/api/accompaniments", s),
      getJson("/api/guides", s),
      getJson("/api/blog/articles", s),
    ]).then(([prest, msgs, pairs, g, blog]) => {
      if (s.aborted) return;
      const list: Pending[] = [];
      for (const b of (prest?.requests || []) as Record<string, unknown>[]) {
        if (b.status !== "reserved") continue;
        const incoming = b.side === "mentor";
        const snap = (b.snapshot || {}) as { title?: string };
        list.push({
          key: `b-${b.id}`,
          name: String(b.name || "Membre"),
          title: snap.title || "Prestation",
          detail: `Prestation · ${incoming ? `demandée par ${b.name}` : `envoyée à ${b.name}`}`,
          mine: incoming,
          at: String(b.created_at || ""),
          go: onRequests,
        });
      }
      for (const c of (msgs?.chats || []) as Record<string, unknown>[]) {
        if (c.status !== "pending") continue;
        const incoming = c.requested_by !== userId;
        list.push({
          key: `c-${c.id}`,
          name: String(c.name || "Membre"),
          title: String(c.name || "Membre"),
          detail: `Message · ${incoming ? "demande de contact" : "demande envoyée"}`,
          mine: incoming,
          at: String(c.last_at || c.created_at || ""),
          go: () => onChat(String(c.id)),
        });
      }
      for (const p of (pairs?.accompaniments || []) as Record<string, unknown>[]) {
        if (p.status !== "pending") continue;
        const incoming = p.direction === "received";
        list.push({
          key: `p-${p.id}`,
          name: String(p.partner_name || "Membre"),
          title: String(p.partner_name || "Membre"),
          detail: `Binôme · ${incoming ? "nouvelle demande" : "demande envoyée"}`,
          mine: incoming,
          at: String(p.created_at || ""),
          go: onRequests,
        });
      }
      list.sort((a, b) => Number(b.mine) - Number(a.mine) || Date.parse(b.at) - Date.parse(a.at));
      setPending(list);
      setGuides(g?.guides || []);
      setArticles((blog?.articles || []).slice(0, 1));
    });
    return () => abort.abort();
    // Les callbacks du parent changent à chaque rendu : on ne recharge qu'au montage.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preview]);

  const shortcuts = [
    { label: "Guides gratuits", icon: <BookOpen size={22} />, go: onGuides, target: "home-guides" },
    { label: "Prestations", icon: <Compass size={22} />, go: onExplore },
    { label: "Acheter des crédits", icon: <Coins size={22} />, go: onWallet },
    { label: "Discord", icon: <Discord />, go: () => window.open(discordUrl, "_blank", "noopener") },
    { label: "Tutoriel", icon: <Sparkles size={22} />, go: onTutorial, target: "home-tutorial" },
  ];

  return (
    <section className="rf-home" aria-labelledby="rf-home-title">
      <div className="rf-home-main">
        <h1 id="rf-home-title" className="rf-hello">Bonjour {firstName}</h1>

        {mentor ? (
          <div className="rf-hero">
            <div>
              <strong className="rf-hero-title">Tes prestations</strong>
              <span className="rf-hero-sub">Publie une aide, réponds aux demandes et suis tes gains dans le Portefeuille.</span>
              <span className="rf-hero-actions">
                <button className="rf-btn primary" onClick={onServices}><Plus size={16} />Ajouter une prestation</button>
                <button className="rf-btn ghost" onClick={onWallet}><Wallet size={16} />Portefeuille</button>
              </span>
            </div>
            <span className="rf-hero-deco" aria-hidden="true"><CreditCoin /></span>
          </div>
        ) : (
          <button className="rf-hero" onClick={onExplore}>
            <div>
              <strong className="rf-hero-title">Découvre les prestations</strong>
              <span className="rf-hero-sub">Choisis une aide, envoie ta demande : le parrain répond et vous échangez dans Messages.</span>
              <span className="rf-hero-cta">Voir les prestations<ArrowRight size={18} /></span>
            </div>
            <span className="rf-hero-deco" aria-hidden="true"><CreditCoin /></span>
          </button>
        )}

        <nav aria-label="Raccourcis" className="rf-shortcuts">
          {shortcuts.map((s) => (
            <button key={s.label} onClick={s.go} data-premium-target={s.target}>
              <span className="rf-sc-ic">{s.icon}</span>
              <span>{s.label}</span>
            </button>
          ))}
        </nav>

        <section className="rf-sect">
          <div className="rf-head">
            <h2>Mes demandes en attente</h2>
            {!!pending?.length && <span className="rf-count">{pending.length}</span>}
            <button className="rf-link" onClick={onRequests}>Tout voir</button>
          </div>
          {pending === null ? (
            <div className="rf-skeleton" role="status" aria-label="Chargement des demandes" />
          ) : pending.length ? (
            <div className="rf-list">
              {pending.map((p) => (
                <button key={p.key} className="rf-row" onClick={p.go}>
                  <span className="rf-avatar" aria-hidden="true">{initials(p.name)}</span>
                  <span className="rf-row-main">
                    <strong>{p.title}</strong>
                    <small>{p.detail}{p.at ? ` · ${ago(p.at)}` : ""}</small>
                  </span>
                  <span className={`rf-status ${p.mine ? "todo" : "wait"}`}>{p.mine ? "À traiter" : "En attente"}</span>
                </button>
              ))}
            </div>
          ) : (
            <div className="rf-empty">
              <span className="rf-empty-ic"><Inbox /></span>
              <strong>Aucune demande en attente</strong>
              <p>Les demandes sans réponse apparaissent ici.</p>
              {!mentor && <button className="rf-btn primary" onClick={onExplore}>Voir les prestations</button>}
            </div>
          )}
        </section>
      </div>

      <aside className="rf-home-aside">
        {!!guides.length && (
          <section className="rf-sect rf-panel">
            <div className="rf-head"><h2>Guides gratuits</h2><button className="rf-link" onClick={onGuides}>Tous</button></div>
            <div className="rf-list">
              {guides.map((g) => (
                <button key={g.slug} className="rf-guide" onClick={() => onGuide(g.slug)}>
                  <span className="rf-guide-num">{g.number}</span>
                  <span className="rf-row-main"><strong>{g.title}</strong><small>{g.description}</small></span>
                  <ChevronRight size={16} />
                </button>
              ))}
            </div>
          </section>
        )}
        {!!articles.length && (
          <section className="rf-sect rf-panel">
            <div className="rf-head"><h2>Le blog Mentora</h2><a className="rf-link" href="/#blog">Tout lire</a></div>
            {articles.map((a) => (
              <a key={a.id} className="rf-blog" href={`/blog/${a.published_slug}`}>
                {a.published.cover && <img src={a.published.cover} alt={a.published.coverAlt || ""} loading="lazy" />}
                <span className="rf-eyebrow">À la une{a.published.category ? ` · ${a.published.category}` : ""}</span>
                <strong>{a.published.title}</strong>
                <small>{new Date(a.published_at).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })} · {a.readingMinutes} min</small>
              </a>
            ))}
          </section>
        )}
      </aside>
    </section>
  );
}
