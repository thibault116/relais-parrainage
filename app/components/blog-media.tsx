"use client";
import { confirmOrUndo } from "./lab/lab-core";
import { useEffect, useRef, useState } from "react";
import { ImagePlus, LoaderCircle, X, Trash2 } from "lucide-react";
export type BlogMedia = {
  id: string;
  url: string;
  width: number;
  height: number;
  alt: string;
};
export async function uploadBlogImage(file: File): Promise<BlogMedia> {
  if (file.size > 3800000) throw Error("Choisis une image de moins de 3,8 Mo.");
  const form = new FormData();
  form.set("file", file);
  form.set("alt", file.name.replace(/\.[^.]+$/, ""));
  const r = await fetch("/api/admin/blog/images", {
    method: "POST",
    body: form,
  });
  const d = await r.json();
  if (!r.ok) throw Error(d.error);
  return d;
}
export function BlogMediaLibrary({
  onChoose,
  onClose,
}: {
  onChoose: (image: BlogMedia) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null),
    [images, setImages] = useState<BlogMedia[]>([]),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [uploaded, setUploaded] = useState<BlogMedia | null>(null),
    [uploadAlt, setUploadAlt] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const load = async () => {
    const r = await fetch("/api/admin/blog/images", { cache: "no-store" }),
      d = await r.json();
    if (!r.ok) throw Error(d.error);
    setImages(d.images);
  };
  useEffect(() => {
    ref.current?.showModal();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    void load().catch((e) => setError(e.message));
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);
  return (
    <dialog
      className="blog-media-dialog"
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
    >
      <header>
        <h2>Images du blog</h2>
        <button
          onClick={onClose}
          disabled={busy}
          aria-label="Fermer les images"
        >
          <X size={20} />
        </button>
      </header>
      {error && <p role="alert">{error}</p>}
      <div className="blog-upload">
        <button
          className="blog-upload-trigger"
          disabled={busy}
          onClick={() => file.current?.click()}
        >
          {busy ? (
            <LoaderCircle size={19} className="blog-upload-spin" />
          ) : (
            <ImagePlus size={19} />
          )}{" "}
          {busy ? "Importation…" : "Ajouter une image"}
        </button>
        <p>JPG, PNG, WebP, GIF ou AVIF · 3,8 Mo maximum</p>
        <input
          className="blog-native-file"
          hidden
          ref={file}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
          onChange={async (e) => {
            const input = e.currentTarget,
              selected = input.files?.[0];
            if (!selected) return;
            setBusy(true);
            setError("");
            try {
              const image = await uploadBlogImage(selected);
              setUploaded(image);
              setUploadAlt(image.alt);
              await load();
            } catch (error) {
              setError((error as Error).message);
            } finally {
              setBusy(false);
              input.value = "";
            }
          }}
        />
      </div>
      {uploaded && (
        <section className="blog-upload-preview">
          <img src={uploaded.url} alt={uploadAlt} />
          <div>
            <label>
              Texte alternatif de l’image
              <input
                maxLength={250}
                value={uploadAlt}
                onChange={(e) => setUploadAlt(e.target.value)}
              />
            </label>
            <button
              disabled={busy}
              onClick={() => onChoose({ ...uploaded, alt: uploadAlt })}
            >
              Utiliser cette image
            </button>
            <button disabled={busy} onClick={() => file.current?.click()}>
              Remplacer
            </button>
            <button disabled={busy} onClick={() => setUploaded(null)}>
              Fermer l’aperçu
            </button>
          </div>
        </section>
      )}
      <div className="blog-media-grid">
        {images.map((image) => (
          <article key={image.id}>
            <button
              disabled={busy}
              className="blog-media-select"
              onClick={() => onChoose(image)}
            >
              <img src={image.url} alt={image.alt} />
              <span>
                {image.alt || "Image"} · {image.width} × {image.height}
              </span>
            </button>
            <button
              disabled={busy}
              onClick={() => confirmOrUndo("Supprimer cette image de la bibliothèque ?", { text: "Image supprimée.", run: async () => {
                setBusy(true);
                setError("");
                try {
                  const r = await fetch("/api/admin/blog/images/" + image.id, {
                      method: "DELETE",
                    }),
                    d = await r.json();
                  if (!r.ok) throw Error(d.error);
                  await load();
                } catch (e) {
                  setError((e as Error).message);
                } finally {
                  setBusy(false);
                }
              } })}
            >
              Supprimer
            </button>
          </article>
        ))}
      </div>
      {!images.length && !busy && <p>Aucune image importée.</p>}
    </dialog>
  );
}
