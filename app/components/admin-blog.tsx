"use client";
import {BlogCategoryPicker} from "./blog-category-picker";
import {BlogConfirm} from "./blog-confirm";
import {AdminBlogNewsletter} from "./admin-blog-newsletter";
import dynamic from "next/dynamic";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  Copy,
  Eye,
  FileText,
  Globe,
  ImagePlus,
  MoreHorizontal,
  Save,
  Search,
  Send,
  Trash2,
  CalendarClock,
  ExternalLink,
} from "lucide-react";
import { BlogSeoPreview } from "./blog-seo-preview";
import { SITE_ORIGIN } from "@/lib/site";
import { useEffect, useRef, useState } from "react";
import { authClient } from "@/lib/auth-client";
import { categories, slugify, type ArticleData } from "@/lib/blog/schema";
import type { Article } from "@/lib/blog/store";
import { parisInput } from "@/lib/blog/time";
import {
  BlogMediaLibrary,
  uploadBlogImage,
  type BlogMedia,
} from "./blog-media";
import "../blog/blog.css";
const Editor = dynamic(() => import("./blog-editor"), {
  ssr: false,
  loading: () => <p role="status">Ouverture de l’éditeur…</p>,
});
const labels: Record<string, string> = {
  draft: "Brouillon",
  scheduled: "Programmé",
  published: "Publié",
};
async function request(body?: unknown, id?: string) {
  const r = await fetch(
      "/api/admin/blog" + (id ? "?id=" + encodeURIComponent(id) : ""),
      {
        cache: "no-store",
        method: body ? "POST" : "GET",
        headers: { "Content-Type": "application/json" },
        body: body ? JSON.stringify(body) : undefined,
      },
    ),
    d = await r.json();
  if (!r.ok) throw Error(d.error || "Le blog ne répond pas.");
  return d;
}
export function AdminBlog() {
  const [newsletter,setNewsletter]=useState(false);
  const [articles, setArticles] = useState<Article[]>([]),
    [selected, setSelected] = useState<Article | null>(null),
    [filter, setFilter] = useState("all"),
    [search, setSearch] = useState(""),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true),
    [creating, setCreating] = useState(false);
  const load = async () => {
    setArticles((await request()).articles);
    setLoading(false);
  };
  useEffect(() => {
    let active = true;
    request()
      .then((d) => {
        if (active) {
          setArticles(d.articles);
          setLoading(false);
          const id = new URLSearchParams(window.location.search).get(
            "blogArticle",
          );
          const article = d.articles.find(
            (a: Article) => a.id === id && !a.deleted_at,
          );
          if (article) setSelected(article);
        }
      })
      .catch((e) => {
        if (active) {
          setError(e.message);
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    if (loading) return;
    const url = new URL(window.location.href);
    if (selected) url.searchParams.set("blogArticle", selected.id);
    else url.searchParams.delete("blogArticle");
    window.history.replaceState(window.history.state, "", url);
  }, [selected?.id, loading]);
  if(newsletter)return <AdminBlogNewsletter onBack={()=>setNewsletter(false)}/>;
  if (selected)
    return (
      <ArticleEditor
        key={selected.id}
        initial={selected}
        onBack={() => {
          setSelected(null);
          void load().catch((e) => setError(e.message));
        }}
      />
    );
  const active = articles.filter((a) => !a.deleted_at),
    visible = articles.filter(
      (a) =>
        (filter === "trash"
          ? !!a.deleted_at
          : !a.deleted_at && (filter === "all" || a.status === filter)) &&
        `${a.draft.title} ${(a.draft.categories||[a.draft.category]).join(" ")} ${a.draft.excerpt}`
          .toLowerCase()
          .includes(search.toLowerCase()),
    );
  return (
    <section className="blog-admin">
      <header className="blog-admin-title">
        <div>
          <span className="blog-eyebrow">TES PUBLICATIONS</span>
          <h2>Blog</h2>
          <p>Rédige, organise et programme tes prochains articles.</p>
        </div>
        <div>
          <a href="/#blog">Voir le blog ↗</a>
          <button onClick={()=>setNewsletter(true)}>Newsletter</button>
          <button
            className="btn"
            disabled={creating}
            onClick={async () => {
              setCreating(true);
              setError("");
              try {
                setSelected((await request({ action: "create" })).article);
              } catch (e) {
                setError((e as Error).message);
              } finally {
                setCreating(false);
              }
            }}
          >
            Nouvel article
          </button>
        </div>
      </header>
      {error && <p role="alert">{error}</p>}
      <div className="blog-admin-stats">
        {["published", "draft", "scheduled"].map((status) => (
          <button key={status} onClick={() => setFilter(status)}>
            <b>{active.filter((a) => a.status === status).length}</b>
            <span>
              {status === "published"
                ? "Publiés"
                : status === "draft"
                  ? "Brouillons"
                  : "Programmés"}
            </span>
          </button>
        ))}
      </div>
      <div className="blog-admin-filters">
        <input
          type="search"
          aria-label="Rechercher mes articles"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Rechercher un article…"
        />
        <select
          aria-label="Statut des articles"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="all">Tous les articles</option>
          <option value="draft">Brouillons</option>
          <option value="published">Publiés</option>
          <option value="scheduled">Programmés</option>
          <option value="trash">Corbeille</option>
        </select>
      </div>
      {loading && <p role="status">Chargement du blog…</p>}
      {!loading && !visible.length && (
        <div className="blog-empty">
          <h3>
            {search
              ? "Aucun article trouvé."
              : "Prêt pour ton prochain article ?"}
          </h3>
        </div>
      )}
      <div className="blog-admin-list" aria-label="Liste des articles">
        {visible.map((a) => (
          <article key={a.id}>
            <button
              className="blog-admin-open"
              disabled={!!a.deleted_at}
              onClick={() => setSelected(a)}
            >
              {a.draft.cover && <img src={a.draft.cover} alt="" />}
              <span>
                <strong>{a.draft.title || "Sans titre"}</strong>
                <small>
                  {(a.draft.categories||[a.draft.category]).join(" · ")} · {labels[a.status]}
                </small>
                {a.scheduled_at && (
                  <small>
                    Prévu le{" "}
                    {new Date(a.scheduled_at).toLocaleString("fr-FR", {
                      timeZone: "Europe/Paris",
                    })}{" "}
                    · Paris
                  </small>
                )}
                <small>
                  {a.status === "published" ? "Publié le " : "Modifié le "}
                  {new Date(
                    a.status === "published" && a.published_at
                      ? a.published_at
                      : a.updated_at,
                  ).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" })}
                </small>
              </span>
            </button>
            {!a.deleted_at && (
              <button
                className="blog-row-edit"
                aria-label={`Modifier ${a.draft.title || "l’article sans titre"}`}
                onClick={() => setSelected(a)}
              >
                Modifier <ExternalLink size={15} />
              </button>
            )}
            {a.deleted_at && (
              <button
                onClick={async () => {
                  try {
                    await request({
                      action: "restore",
                      id: a.id,
                      revision: a.revision,
                      key: crypto.randomUUID(),
                    });
                    await load();
                  } catch (e) {
                    setError((e as Error).message);
                  }
                }}
              >
                Restaurer
              </button>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}
function ArticleEditor({
  initial,
  onBack,
}: {
  initial: Article;
  onBack: () => void;
}) {
  const [confirmation,setConfirmation]=useState<string|null>(null);
  const { data: session } = authClient.useSession();
  const [article, setArticle] = useState(initial),
    [form, setForm] = useState(initial.draft),
    [status, setStatus] = useState("Enregistré"),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [publicationDate, setPublicationDate] = useState(
      initial.published_at ? parisInput(initial.published_at) : "",
    ),
    [schedule, setSchedule] = useState(
      initial.scheduled_at ? parisInput(initial.scheduled_at) : "",
    ),
    [media, setMedia] = useState<"cover" | "socialImage" | null>(null),
    [recovery, setRecovery] = useState<ArticleData | null>(null),
    [editorReset, setEditorReset] = useState(0),
    [section, setSection] = useState("writing");
  const more = useRef<HTMLDetailsElement>(null),
    container = useRef<HTMLElement>(null);
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const update = () => {
      if (container.current)
        container.current.dataset.keyboard = String(
          window.innerHeight - viewport.height > 140 &&
            container.current.contains(document.activeElement),
        );
    };
    viewport.addEventListener("resize", update);
    document.addEventListener("focusin", update);
    document.addEventListener("focusout", update);
    return () => {
      viewport.removeEventListener("resize", update);
      document.removeEventListener("focusin", update);
      document.removeEventListener("focusout", update);
    };
  }, []);
  const latest = useRef(form),
    revision = useRef(initial.revision),
    dirty = useRef(false),
    timer = useRef<ReturnType<typeof setTimeout> | null>(null),
    flight = useRef<Promise<Article> | null>(null),
    pending = useRef<{
      article: ArticleData;
      revision: number;
      key: string;
    } | null>(null),
    mounted = useRef(true),
    autoSlug = useRef(
      !initial.published_slug &&
        !initial.draft.slugManual &&
        (!initial.draft.title ||
          initial.draft.slug === slugify(initial.draft.title) ||
          initial.draft.slug.startsWith("nouvel-article-")),
    ),
    backupKey = `mentora-blog-${session?.user.id || "owner"}-${initial.id}`;
  const preserve = (value: ArticleData) => {
    try {
      localStorage.setItem(
        backupKey,
        JSON.stringify({ data: value, savedAt: Date.now() }),
      );
    } catch {}
  };
  useEffect(() => {
    mounted.current = true;
    try {
      const saved = JSON.parse(localStorage.getItem(backupKey) || "null");
      if (
        saved?.data &&
        saved.savedAt > Date.parse(initial.updated_at) &&
        JSON.stringify(saved.data) !== JSON.stringify(initial.draft)
      )
        setRecovery(saved.data);
    } catch {}
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty.current || flight.current) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => {
      mounted.current = false;
      if (timer.current) clearTimeout(timer.current);
      window.removeEventListener("beforeunload", warn);
    };
  }, [backupKey, initial]);
  async function saveNow(): Promise<Article> {
    if (flight.current) {
      await flight.current;
      if (dirty.current) return saveNow();
      return article;
    }
    if (!dirty.current && !pending.current) return article;
    if (timer.current) clearTimeout(timer.current);
    const job = pending.current || {
      article: structuredClone(latest.current),
      revision: revision.current,
      key: crypto.randomUUID(),
    };
    pending.current = job;
    dirty.current =
      JSON.stringify(latest.current) !== JSON.stringify(job.article);
    setStatus("Enregistrement…");
    const work = request({ action: "save", id: initial.id, ...job })
      .then((d) => {
        const saved = d.article as Article;
        revision.current = saved.revision;
        pending.current = null;
        if (mounted.current) {
          setArticle(saved);
          setStatus(dirty.current ? "Modifications en cours…" : "Enregistré");
          setError("");
        }
        if (!dirty.current) {
          try {
            localStorage.removeItem(backupKey);
          } catch {}
        }
        return saved;
      })
      .catch((e) => {
        if (mounted.current) {
          setStatus("Erreur de sauvegarde");
          setError((e as Error).message);
        }
        throw e;
      })
      .finally(() => {
        flight.current = null;
        if (dirty.current && mounted.current)
          timer.current = setTimeout(
            () => void saveNow().catch(() => {}),
            1000,
          );
      });
    flight.current = work;
    return work;
  }
  const change = (patch: Partial<ArticleData>) => {
    const next = { ...latest.current, ...patch };
    latest.current = next;
    setForm(next);
    dirty.current = true;
    preserve(next);
    setStatus("Modifications en cours…");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void saveNow().catch(() => {}), 1200);
  };
  const action = async (kind: string,approved=false) => {
    if (busy) return;
    if(!approved&&['delete','publish','schedule'].includes(kind)){setConfirmation(kind);return;}
    setBusy(true);
    setError("");
    try {
      await saveNow();
      while (dirty.current) await saveNow();
      const result = (
        await request({
          action: kind,
          id: initial.id,
          revision: revision.current,
          key: crypto.randomUUID(),
          schedule: kind === "date" ? publicationDate : schedule,
        })
      ).article as Article;
      if (kind === "duplicate") {
        window.location.assign(
          `/?mobile=admin&adminTab=blog&blogArticle=${result.id}#moderation`,
        );
        return;
      }
      if (kind === "delete") {
        onBack();
        return;
      }
      if (result.published_slug) autoSlug.current = false;
      revision.current = result.revision;
      setArticle(result);
      setPublicationDate(
        result.published_at ? parisInput(result.published_at) : "",
      );
      setStatus("Enregistré");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const choose = (image: BlogMedia) => {
    if (media === "cover") change({ cover: image.url, coverAlt: image.alt });
    else change({ socialImage: image.url });
    setMedia(null);
  };
  const text = (
    key: keyof ArticleData,
    label: string,
    max: number,
    multiline = false,
  ) => (
    <label>
      {label}
      {multiline ? (
        <textarea
          disabled={busy}
          rows={3}
          maxLength={max}
          value={String(form[key] || "")}
          onChange={(e) => change({ [key]: e.target.value })}
        />
      ) : (
        <input
          disabled={busy}
          maxLength={max}
          value={String(form[key] || "")}
          onChange={(e) => change({ [key]: e.target.value })}
        />
      )}
    </label>
  );
  return (
    <section ref={container} className="blog-admin blog-writing">
      {confirmation&&<BlogConfirm message={confirmation==='delete'?'Déplacer cet article dans la corbeille ?':confirmation==='schedule'?`Programmer cet article pour le ${schedule.replace('T',' à ')} (Europe/Paris) ?`:'Publier cette version de l’article ?'} onCancel={()=>setConfirmation(null)} onConfirm={()=>{const kind=confirmation;setConfirmation(null);void action(kind,true);}}/>}
      <header className="blog-write-top">
        <button
          className="blog-back"
          aria-label="Retour aux articles"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await saveNow();
              while (dirty.current) await saveNow();
              onBack();
            } catch {
              setError(
                "Le texte n’a pas pu être enregistré. Réessaie avant de quitter.",
              );
            } finally {
              setBusy(false);
            }
          }}
        >
          <ArrowLeft size={18} />
          <span>Articles</span>
        </button>
        <span
          className={`blog-save-status ${status === "Erreur de sauvegarde" ? "is-error" : ""}`}
          role="status"
        >
          {status === "Enregistré" && <Check size={14} />}
          <span>{status}</span>
        </span>
        <button
          className="btn blog-publish"
          disabled={busy}
          onClick={() => void action("publish")}
        >
          <Send size={16} />
          {article.status === "published" ? "Mettre à jour" : "Publier"}
        </button>
        <details ref={more} className="blog-actions-more">
          <summary aria-label="Autres actions">
            <MoreHorizontal size={21} />
          </summary>
          <div className="blog-actions-popover">
            <button
              aria-label="Enregistrer maintenant"
              disabled={busy}
              onClick={() => {
                more.current?.removeAttribute("open");
                void saveNow().catch(() => {});
              }}
            >
              <Save size={17} />
              Enregistrer maintenant
            </button>
            <button
              aria-label="Prévisualiser"
              disabled={busy}
              onClick={async () => {
                more.current?.removeAttribute("open");
                try {
                  await saveNow();
                  while (dirty.current) await saveNow();
                  window.location.assign(`/blog/preview/${initial.id}`);
                } catch {
                  setError("Enregistre le texte avant de prévisualiser.");
                }
              }}
            >
              <Eye size={17} />
              Prévisualiser
            </button>
            <button
              aria-label="Programmer"
              disabled={busy}
              onClick={() => {
                setSection("publication");
                more.current?.removeAttribute("open");
              }}
            >
              <CalendarClock size={17} />
              Programmer
            </button>
            <button
              aria-label="Dupliquer"
              disabled={busy}
              onClick={() => {
                more.current?.removeAttribute("open");
                void action("duplicate");
              }}
            >
              <Copy size={17} />
              Dupliquer
            </button>
            <button
              aria-label="Supprimer"
              className="blog-delete"
              disabled={busy}
              onClick={() => {
                more.current?.removeAttribute("open");
                void action("delete");
              }}
            >
              <Trash2 size={17} />
              Supprimer
            </button>
          </div>
        </details>
      </header>
      <div
        className="blog-editor-tabs"
        role="tablist"
        aria-label="Sections de l’article"
      >
        {[
          ["writing", "Rédaction", FileText],
          ["publication", "Publication", CalendarClock],
          ["seo", "SEO et partage", Search],
        ].map(([id, label, Icon]) => (
          <button
            key={String(id)}
            role="tab"
            id={`blog-tab-${id}`}
            aria-selected={section === id}
            aria-controls={`blog-panel-${id}`}
            tabIndex={section === id ? 0 : -1}
            onClick={() => setSection(String(id))}
            onKeyDown={(e) => {
              if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key))
                return;
              e.preventDefault();
              const ids = ["writing", "publication", "seo"],
                i = ids.indexOf(section),
                next =
                  e.key === "Home"
                    ? 0
                    : e.key === "End"
                      ? 2
                      : (i + (e.key === "ArrowRight" ? 1 : 2)) % 3;
              setSection(ids[next]);
              document.getElementById(`blog-tab-${ids[next]}`)?.focus();
            }}
          >
            {typeof Icon !== "string" && <Icon size={17} />}
            <span>{String(label)}</span>
          </button>
        ))}
      </div>
      {error && (
        <div role="alert">
          <p>{error}</p>
          <button
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                const created = (await request({ action: "create" }))
                  .article as Article;
                const copy = {
                  ...latest.current,
                  slug:
                    latest.current.slug.slice(0, 135) +
                    "-copie-" +
                    created.id.slice(0, 8),
                };
                await request({
                  action: "save",
                  id: created.id,
                  revision: created.revision,
                  key: crypto.randomUUID(),
                  article: copy,
                });
                dirty.current = false;
                pending.current = null;
                window.location.assign(
                  `/?mobile=admin&adminTab=blog&blogArticle=${created.id}#moderation`,
                );
              } catch (e) {
                setError((e as Error).message);
                setBusy(false);
              }
            }}
          >
            Créer une copie de mon texte
          </button>
        </div>
      )}
      {recovery && (
        <aside className="blog-recovery">
          <p>Un texte local plus récent a été retrouvé.</p>
          <button
            onClick={() => {
              change(recovery);
              setEditorReset((v) => v + 1);
              setRecovery(null);
            }}
          >
            Récupérer mon texte
          </button>
          <button
            onClick={() => {
              setRecovery(null);
              try {
                localStorage.removeItem(backupKey);
              } catch {}
            }}
          >
            Garder la version enregistrée
          </button>
        </aside>
      )}
      <div className="blog-compose-panels">
        <section
          id="blog-panel-writing"
          role="tabpanel"
          aria-labelledby="blog-tab-writing"
          hidden={section !== "writing"}
          className="blog-writing-panel"
        >
          <label className="blog-title-input">
            Titre
            <textarea
              rows={2}
              disabled={busy}
              maxLength={180}
              placeholder="Le titre de ton prochain article"
              value={form.title}
              onChange={(e) => {
                const title = e.target.value;
                change({
                  title,
                  ...(autoSlug.current &&
                  !article.published_slug &&
                  slugify(title)
                    ? { slug: slugify(title) }
                    : {}),
                });
              }}
            />
          </label>
          {text("excerpt", "Description courte", 500, true)}
          <Editor
            key={editorReset}
            initial={form.content}
            disabled={busy}
            onChange={(content) => change({ content })}
          />
          <div className="blog-section-next">
            <span>Le texte est enregistré automatiquement.</span>
            <button onClick={() => setSection("publication")}>
              Préparer la publication <ChevronDown size={16} />
            </button>
          </div>
        </section>
        <section
          id="blog-panel-publication"
          role="tabpanel"
          aria-labelledby="blog-tab-publication"
          hidden={section !== "publication"}
        >
          <div className="blog-publication-summary">
            <div>
              <span className="blog-eyebrow">PUBLICATION</span>
              <h2>
                {article.status === "scheduled" && article.scheduled_at
                  ? `Programmé pour le ${new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/Paris" }).format(new Date(article.scheduled_at))}`
                  : labels[article.status]}
              </h2>
              <p>
                {article.status === "scheduled"
                  ? "Heure de Paris · la publication se déclenche automatiquement."
                  : "Prépare les informations de ton article, puis publie-le quand il est prêt."}
              </p>
            </div>
            <button
              disabled={busy}
              className="btn"
              onClick={() => void action("publish")}
            >
              {article.status === "published"
                ? "Mettre à jour"
                : "Publier maintenant"}
            </button>
          </div>
          <div className="blog-publication-grid">
            <section>
              <h3>Informations de l’article</h3>
              <BlogCategoryPicker value={form.categories||[form.category]} disabled={busy} onChange={selected=>change({category:selected[0],categories:selected})}/>
              {text("author", "Auteur", 100)}
              <label>
                URL de l’article
                <input
                  disabled={busy}
                  maxLength={160}
                  value={form.slug}
                  onChange={(e) => {
                    autoSlug.current = false;
                    change({ slug: e.target.value, slugManual: true });
                  }}
                />
                <small>
                  {SITE_ORIGIN}/blog/{form.slug}
                </small>
              </label>
              <label className="blog-checkbox">
                <input
                  type="checkbox"
                  disabled={busy}
                  checked={form.featured}
                  onChange={(e) => change({ featured: e.target.checked })}
                />
                Article mis en avant
              </label>
            </section>
            <section>
              <h3>Image de couverture</h3>
              {form.cover ? (
                <img
                  className="blog-cover-preview"
                  src={form.cover}
                  alt={form.coverAlt}
                />
              ) : (
                <div className="blog-image-empty">
                  <ImagePlus size={28} />
                  <span>Une image pour présenter ton article</span>
                </div>
              )}
              <div className="blog-inline-actions">
                <button disabled={busy} onClick={() => setMedia("cover")}>
                  <ImagePlus size={17} />
                  {form.cover ? "Remplacer l’image" : "Ajouter une image"}
                </button>
                {form.cover && (
                  <button
                    disabled={busy}
                    onClick={() => change({ cover: "", coverAlt: "" })}
                  >
                    Retirer
                  </button>
                )}
              </div>
              {text("coverAlt", "Texte alternatif de la couverture", 250)}
              <small>Décris brièvement ce que montre l’image.</small>
            </section>
            <section>
              <h3>Programmer la publication</h3>
              <p className="blog-field-help">
                Choisis une date et une heure en Europe/Paris.
              </p>
              <div className="blog-schedule-fields">
                <label>
                  Date
                  <input
                    disabled={busy}
                    aria-label="Date de programmation"
                    type="date"
                    value={schedule.split("T")[0] || ""}
                    onChange={(e) =>
                      setSchedule(
                        e.target.value +
                          "T" +
                          (schedule.split("T")[1] || "18:00"),
                      )
                    }
                  />
                </label>
                <label>
                  Heure
                  <input
                    disabled={busy}
                    aria-label="Heure de programmation"
                    type="time"
                    value={schedule.split("T")[1] || "18:00"}
                    onChange={(e) =>
                      setSchedule(
                        (schedule.split("T")[0] || "") + "T" + e.target.value,
                      )
                    }
                  />
                </label>
              </div>
              <button
                disabled={
                  busy || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(schedule)
                }
                onClick={() => void action("schedule")}
              >
                <CalendarClock size={17} />
                {article.status === "scheduled"
                  ? "Modifier la programmation"
                  : "Confirmer la programmation"}
              </button>
              {article.status !== "draft" && (
                <button
                  className="blog-text-action"
                  disabled={busy}
                  onClick={() => void action("unpublish")}
                >
                  {article.status === "scheduled"
                    ? "Annuler la programmation"
                    : "Dépublier l’article"}
                </button>
              )}
              {article.published && article.published_at && (
                <details className="blog-date-detail">
                  <summary>Modifier la date affichée</summary>
                  <label>
                    Date de publication · Paris
                    <input
                      type="datetime-local"
                      disabled={busy}
                      value={publicationDate}
                      onChange={(e) => setPublicationDate(e.target.value)}
                    />
                  </label>
                  <button
                    disabled={busy || !publicationDate}
                    onClick={() => void action("date")}
                  >
                    Mettre à jour la date
                  </button>
                </details>
              )}
            </section>
          </div>
        </section>
        <section
          id="blog-panel-seo"
          role="tabpanel"
          aria-labelledby="blog-tab-seo"
          hidden={section !== "seo"}
        >
          <div className="blog-seo-grid">
            <section>
              <h2>SEO et partage</h2>
              <p className="blog-field-help">
                Présente ton article dans les moteurs de recherche et les liens
                partagés.
              </p>
              {text("seoTitle", "Titre SEO", 180)}
              <small>
                Sans titre personnalisé, le titre de l’article est utilisé.
              </small>
              {text("seoDescription", "Méta-description", 320, true)}
              <small>
                Sans description personnalisée, le résumé de l’article est
                utilisé.
              </small>
              <h3>Image de partage</h3>
              {(form.socialImage || form.cover) && (
                <img
                  className="blog-cover-preview"
                  src={form.socialImage || form.cover}
                  alt="Aperçu de l’image de partage"
                />
              )}
              <div className="blog-inline-actions">
                <button disabled={busy} onClick={() => setMedia("socialImage")}>
                  <ImagePlus size={17} />
                  {form.socialImage ? "Remplacer l’image" : "Choisir une image"}
                </button>
                {form.socialImage && (
                  <button
                    disabled={busy}
                    onClick={() => change({ socialImage: "" })}
                  >
                    Utiliser la couverture
                  </button>
                )}
              </div>
            </section>
            <BlogSeoPreview
              title={form.seoTitle || form.title}
              description={form.seoDescription || form.excerpt}
              slug={form.slug}
            />
          </div>
        </section>
      </div>
      {media && (
        <BlogMediaLibrary onChoose={choose} onClose={() => setMedia(null)} />
      )}
    </section>
  );
}
