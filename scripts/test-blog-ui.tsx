import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { BlogSeoPreview } from "../app/components/blog-seo-preview";
import { categories, slugify } from "../lib/blog/schema";
assert.deepEqual(categories, ['Débuter','Vinted','Outils','Achat','Revente']);
assert.equal(
  slugify("Comment commencer l’achat-revente Vinted ?"),
  "comment-commencer-achat-revente-vinted",
);
const preview = renderToStaticMarkup(
  <BlogSeoPreview
    title={"Titre <script> privé"}
    description="Description de l’article"
    slug="article-test"
  />,
);
assert(preview.includes("Simulation du résultat Google"));
assert(preview.includes("Google peut adapter"));
assert(preview.includes("/blog/article-test"));
assert(!preview.includes("<script>"));
assert(preview.includes("&lt;script&gt;"));
console.log(
  "PASS: canonical taxonomy, French URL generation, escaped SEO simulation and search-result disclaimer.",
);
