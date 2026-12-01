import { SITE_ORIGIN } from "@/lib/site";
export function BlogSeoPreview({
  title,
  description,
  slug,
}: {
  title: string;
  description: string;
  slug: string;
}) {
  return (
    <section
      className="blog-google-preview"
      aria-label="Simulation du résultat Google"
    >
      <small>Simulation du résultat Google</small>
      <div className="blog-google-site">
        <span>M</span>
        <div>
          <b>Mentora</b>
          <small>
            {SITE_ORIGIN}/blog/{slug}
          </small>
        </div>
      </div>
      <h3>{title || "Le titre de ton article"}</h3>
      <p>{description || "La description de ton article apparaîtra ici."}</p>
      <small>Google peut adapter le titre et la description affichés.</small>
    </section>
  );
}
