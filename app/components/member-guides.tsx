"use client";
import { useCallback, useEffect, useState } from "react";
import { ChevronLeft } from "lucide-react";
import { guideLink } from "@/lib/guides-catalog";
import { GuideArticle } from "./guide-article";
import { GuideCover } from "./guide-pieces";
type Guide = {
  slug: string;
  title: string;
  number: string;
  description: string;
};
type Document = {
  slug: string;
  title: string;
  html: string;
  pdf: boolean;
  missing: string[];
};
async function read(url: string, signal: AbortSignal) {
  const r = await fetch(url, { cache: "no-store", signal });
  const d = await r.json();
  if (!r.ok) throw Error(d.error || "Lecture impossible.");
  return d;
}
export function MemberGuides({
  onNavigate,
  onBack,
}: {
  onNavigate: (slug: string) => void;
  onBack: () => void;
}) {
  const [guides, setGuides] = useState<Guide[]>([]),
    [slug, setSlug] = useState(() =>
      typeof window === "undefined"
        ? ""
        : new URLSearchParams(window.location.search).get("guide") || "",
    ),
    [doc, setDoc] = useState<Document | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(true),
    [copied, setCopied] = useState(""),
    [fallback, setFallback] = useState(""),
    [retry, setRetry] = useState(0);
  useEffect(() => {
    const restore = () => {
      setSlug(new URLSearchParams(window.location.search).get("guide") || "");
    };
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, []);
  useEffect(() => {
    const c = new AbortController();
    setBusy(true);
    setError("");
    setDoc(null);
    void (async () => {
      try {
        if (slug)
          setDoc(
            await read(`/api/guides/${encodeURIComponent(slug)}`, c.signal),
          );
        else setGuides((await read("/api/guides", c.signal)).guides);
      } catch (e) {
        if (!c.signal.aborted) setError((e as Error).message);
      } finally {
        if (!c.signal.aborted) setBusy(false);
      }
    })();
    return () => c.abort();
  }, [slug, retry]);
  const select = useCallback(
    (id: string) => {
      setSlug(id);
      setCopied("");
      setFallback("");
      onNavigate(id);
    },
    [onNavigate],
  );
  async function copy(id: string) {
    const link = guideLink(window.location.origin, id);
    try {
      await navigator.clipboard.writeText(link);
      setCopied(id);
      setFallback("");
    } catch {
      setFallback(link);
      setCopied("");
    }
  }
  return (
    <section
      className="member-guides"
      aria-label="Guides Mentora"
    >
      <div className="guides-toolbar">
        <button
          className="mobile-back"
          onClick={() => (slug ? select("") : onBack())}
        >
          <ChevronLeft size={18} />
          {slug ? "Tous les guides" : "Retour"}
        </button>
      </div>
      {fallback && (
        <label className="guides-copy-fallback">
          Copie ce lien
          <input
            readOnly
            value={fallback}
            onFocus={(e) => e.currentTarget.select()}
          />
        </label>
      )}
      {!slug && (
        <header className="guides-heading">
          <h1>Guides gratuits</h1>
          <p>Des repères concrets pour progresser dans l’achat-revente.</p>
        </header>
      )}
      {copied && (
        <span role="status" className="guides-copy-status">
          Lien du guide copié.
        </span>
      )}
      {error && (
        <div role="alert" className="commerce-card">
          <p>{error}</p>
          <button
            className="btn secondary"
            onClick={() => setRetry((n) => n + 1)}
          >
            Réessayer
          </button>
        </div>
      )}
      {busy && <p role="status">Chargement du guide…</p>}
      {!slug && !busy && !error && (
        <div className="ga-shelf">
          {guides.map((g) => (
            <button type="button" key={g.slug} onClick={() => select(g.slug)}>
              <GuideCover slug={g.slug} />
              <b>{g.title}</b>
              <small>{g.description}</small>
            </button>
          ))}
        </div>
      )}
      {doc && !busy && !error && (
        <GuideArticle key={doc.slug} slug={doc.slug} title={doc.title} source={doc.html} copied={copied === doc.slug} onCopy={() => void copy(doc.slug)} onOpen={(id) => { select(id); window.scrollTo(0, 0); }} />
      )}
    </section>
  );
}
