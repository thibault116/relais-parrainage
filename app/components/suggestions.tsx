"use client";
import { t as translateUi, locale } from "@/app/components/language";
import { useEffect, useState } from "react";
type Suggestion = {
  id: string;
  kind: "idea" | "bug";
  message: string;
  page: string;
  status: "new" | "reviewed";
  created_at: string;
  name: string;
  email: string;
  attachment: {
    name: string;
    size: number;
  } | null;
};
export function AdminSuggestions() {
  const [items, setItems] = useState<Suggestion[]>([]),
    [page, setPage] = useState(0),
    [total, setTotal] = useState(0),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [reload, setReload] = useState(0),
    [busy, setBusy] = useState("");
  useEffect(() => {
    let live = true;
    setLoading(true);
    setError("");
    fetch("/api/suggestions?page=" + page, { cache: "no-store" })
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw Error(d.error);
        if (live) {
          setItems(d.items);
          setTotal(d.total);
        }
      })
      .catch((e) => {
        if (live) setError(e.message);
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [page, reload]);
  async function mark(s: Suggestion) {
    setBusy(s.id);
    setError("");
    try {
      const r = await fetch("/api/suggestions", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: s.id,
          status: s.status === "new" ? "reviewed" : "new",
        }),
      });
      const d = await r.json();
      if (!r.ok) throw Error(d.error);
      setReload((v) => v + 1);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy("");
    }
  }
  return (
    <section>
      <h2>{translateUi("Retours des bêta-testeurs")}</h2>
      <p>
        {total}
        {translateUi(" retour")}
        {translateUi(total === 1 ? "" : "s")}
        {translateUi(" \u00B7 Les nouvelles sont affich\u00E9es en premier.")}
      </p>
      <button className="text-btn" onClick={() => setReload((v) => v + 1)}>
        {translateUi("Actualiser les suggestions")}
      </button>
      {translateUi(
        error && (
          <p role="alert" className="error">
            {translateUi(error)}
          </p>
        ),
      )}
      {loading ? (
        <p>{translateUi("Chargement\u2026")}</p>
      ) : !items.length ? (
        <p>{translateUi("Aucune suggestion pour le moment.")}</p>
      ) : (
        items.map((s) => (
          <article className="verification-panel" key={s.id}>
            <span className="badge">
              {translateUi(s.status === "new" ? "Nouvelle" : "Examinée")}
            </span>
            <span className="badge">
              {translateUi(s.kind === "bug" ? "Problème" : "Idée")}
            </span>
            <h3>{s.name || "Ancien membre"}</h3>
            <p>
              {s.email} ·{" "}
              {translateUi(new Date(s.created_at).toLocaleString(locale()))}
              {translateUi(" \u00B7 Page :")}{" "}
              {translateUi(
                (
                  {
                    community: "Communauté",
                    menu: "Menu",
                    home: "Accueil",
                    directory: "Trouver mon binôme",
                    guide: "Comment ça marche",
                    faq: "FAQ",
                    profile: "Mon profil",
                    moderation: "Administration",
                    help: "Aide",
                  } as Record<string, string>
                )[s.page] || "Accueil",
              )}
            </p>
            <p className="suggestion-message">{translateUi(s.message)}</p>
            {s.attachment && (
              <p>
                <a
                  href={"/api/suggestions?file=" + s.id}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {translateUi("T\u00E9l\u00E9charger : ")}
                  {s.attachment.name}
                </a>{" "}
                ({Math.ceil(s.attachment.size / 1024)}
                {translateUi(" Ko)")}
              </p>
            )}
            <button
              className="btn secondary"
              disabled={!!busy}
              onClick={() => void mark(s)}
            >
              {translateUi(
                busy === s.id
                  ? "Enregistrement…"
                  : s.status === "new"
                    ? "Marquer comme examinée"
                    : "Remettre dans les nouvelles",
              )}
            </button>
          </article>
        ))
      )}
      {total > 30 && (
        <div className="pagination">
          <button disabled={!page} onClick={() => setPage((v) => v - 1)}>
            {translateUi("Pr\u00E9c\u00E9dent")}
          </button>
          <span>
            {translateUi("Page ")}
            {page + 1}
          </span>
          <button
            disabled={(page + 1) * 30 >= total}
            onClick={() => setPage((v) => v + 1)}
          >
            {translateUi("Suivant")}
          </button>
        </div>
      )}
    </section>
  );
}
