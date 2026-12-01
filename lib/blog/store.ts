import {migrateCategories,registerCategories,indexArticleCategories,articleCategories} from "./categories";
import {createHash} from "node:crypto";
import {migrateNewsletter,queueArticleNewsletter} from "./newsletter";
import { query, database } from "../db";
import { Pool } from "pg";
import {
  articleSchema,
  emptyDocument,
  imageIds,
  normalizeSearch,
  plainText,
  type ArticleData,
} from "./schema";
import { parisToUTC } from "./time";
export class BlogError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
export {transaction} from "./transaction";
import {transaction} from "./transaction";
export async function migrateBlog() {
  for (const sql of [
    "CREATE TABLE IF NOT EXISTS blog_lock(id TEXT PRIMARY KEY)",
    "INSERT INTO blog_lock(id) VALUES('main') ON CONFLICT(id) DO NOTHING",
    "CREATE TABLE IF NOT EXISTS blog_articles(id TEXT PRIMARY KEY,draft_data TEXT NOT NULL,published_data TEXT,revision INTEGER NOT NULL DEFAULT 1,status TEXT NOT NULL DEFAULT 'draft',draft_slug TEXT NOT NULL,published_slug TEXT,published_title TEXT NOT NULL DEFAULT '',published_excerpt TEXT NOT NULL DEFAULT '',published_category TEXT NOT NULL DEFAULT '',published_search TEXT NOT NULL DEFAULT '',featured INTEGER NOT NULL DEFAULT 0,created_at TEXT NOT NULL,updated_at TEXT NOT NULL,published_at TEXT,scheduled_at TEXT,deleted_at TEXT,last_mutation TEXT NOT NULL DEFAULT '')",
    "CREATE TABLE IF NOT EXISTS blog_slug_claims(slug TEXT PRIMARY KEY,article_id TEXT NOT NULL)",
    "CREATE TABLE IF NOT EXISTS blog_redirects(slug TEXT PRIMARY KEY,article_id TEXT NOT NULL)",
    "CREATE TABLE IF NOT EXISTS blog_actions(id TEXT PRIMARY KEY,article_id TEXT NOT NULL,action TEXT NOT NULL,result_id TEXT NOT NULL)",
    "CREATE TABLE IF NOT EXISTS blog_images(id TEXT PRIMARY KEY,stored_path TEXT NOT NULL,mime TEXT NOT NULL,width INTEGER NOT NULL,height INTEGER NOT NULL,alt TEXT NOT NULL DEFAULT '',created_at TEXT NOT NULL)",
    "CREATE TABLE IF NOT EXISTS blog_schedule_jobs(id TEXT PRIMARY KEY,article_id TEXT NOT NULL,scheduled_at TEXT NOT NULL,state TEXT NOT NULL DEFAULT 'pending',run_id TEXT,attempts INTEGER NOT NULL DEFAULT 0,last_error TEXT NOT NULL DEFAULT '')",
    "CREATE INDEX IF NOT EXISTS blog_publication ON blog_articles(status,scheduled_at,published_at)",
  ])
    await query(sql);
  const columns=database() instanceof Pool?null:await query("PRAGMA table_info(blog_articles)");
  for(const [name,type] of [["published_updated_at","TEXT"],["published_hash","TEXT NOT NULL DEFAULT ''"]]){
    if(columns&&!columns.some(c=>c.name===name))await query(`ALTER TABLE blog_articles ADD COLUMN ${name} ${type}`);
    else if(!columns)await query(`ALTER TABLE blog_articles ADD COLUMN IF NOT EXISTS ${name} ${type}`);
  }
  await migrateNewsletter();
  await migrateCategories();
  await transaction(async q=>{const marker=await q("INSERT INTO blog_lock(id) VALUES('multiple-categories-v1') ON CONFLICT(id) DO NOTHING RETURNING id");if(!marker.length)return;for(const row of await q('SELECT id,published_data FROM blog_articles WHERE published_data IS NOT NULL'))await indexArticleCategories(q,String(row.id),JSON.parse(String(row.published_data)));});
  await transaction(async q=>{
    const marker=await q("INSERT INTO blog_lock(id) VALUES('correct-vintage-to-vinted-v1') ON CONFLICT(id) DO NOTHING RETURNING id");
    if(!marker.length)return;
    for(const row of await q('SELECT id,draft_data,published_data FROM blog_articles')){
      const draft=JSON.parse(String(row.draft_data)),published=row.published_data?JSON.parse(String(row.published_data)):null;
      let changed=false;
      for(const data of [draft,published]){if(!data)continue;if(data.category==='Vintage'){data.category='Vinted';changed=true;}if(data.categories?.includes('Vintage')){data.categories=[...new Set(data.categories.map((c:string)=>c==='Vintage'?'Vinted':c))];changed=true;}}
      if(!changed)continue;
      await q('UPDATE blog_articles SET draft_data=$2,published_data=$3,published_category=$4,published_hash=$5,revision=revision+1 WHERE id=$1',[String(row.id),JSON.stringify(draft),published?JSON.stringify(published):null,published?.category||'',published?publishedHash(published):'']);
      if(published)await indexArticleCategories(q,String(row.id),published);
    }
    await q("DELETE FROM blog_categories WHERE id='vintage'");
  });
  await transaction(async (q) => {
    for (const row of await q(
      "SELECT id,scheduled_at FROM blog_articles WHERE status='scheduled' AND deleted_at IS NULL AND id NOT IN(SELECT article_id FROM blog_schedule_jobs WHERE state IN('pending','registered'))",
    ))
      await q(
        "INSERT INTO blog_schedule_jobs(id,article_id,scheduled_at) VALUES($1,$2,$3)",
        [crypto.randomUUID(), String(row.id), String(row.scheduled_at)],
      );
  });
  await transaction(async (q) => {
    const marker = await q(
      "INSERT INTO blog_lock(id) VALUES('categories-business-outils-v1') ON CONFLICT(id) DO NOTHING RETURNING id",
    );
    if (!marker.length) return;
    const mapping: Record<string, string> = {
      "Développer son activité": "Business",
      Actualités: "Outils",
    };
    for (const row of await q(
      "SELECT id,draft_data,published_data,published_category FROM blog_articles",
    )) {
      const draft = JSON.parse(String(row.draft_data)),
        published = row.published_data
          ? JSON.parse(String(row.published_data))
          : null;
      const changed =
        !!mapping[draft.category] || !!mapping[published?.category];
      if (!changed) continue;
      draft.category = mapping[draft.category] || draft.category;
      if(draft.categories)draft.categories=draft.categories.map((c:string)=>mapping[c]||c);
      if (published){
        published.category = mapping[published.category] || published.category;
        if(published.categories)published.categories=published.categories.map((c:string)=>mapping[c]||c);
        await indexArticleCategories(q,String(row.id),published);
      }
      await q(
        "UPDATE blog_articles SET draft_data=$2,published_data=$3,published_category=$4,revision=revision+1 WHERE id=$1",
        [
          String(row.id),
          JSON.stringify(draft),
          published ? JSON.stringify(published) : null,
          published?.category || String(row.published_category),
        ],
      );
    }
  });
  await transaction(async q=>{
    const marker=await q("INSERT INTO blog_lock(id) VALUES('published-content-index-v1') ON CONFLICT(id) DO NOTHING RETURNING id");
    if(!marker.length)return;
    for(const row of await q("SELECT id,published_data,published_at FROM blog_articles WHERE published_data IS NOT NULL")){
      const d=JSON.parse(String(row.published_data));await q("UPDATE blog_articles SET published_updated_at=published_at,published_hash=$2,published_search=$3 WHERE id=$1",[String(row.id),publishedHash(d),normalizeSearch(d.title+' '+d.excerpt+' '+plainText(d.content))]);
    }
  });
}
const publishedHash=(data:ArticleData)=>createHash("sha256").update(JSON.stringify({...data,slugManual:false})).digest("hex");
const normalizeCategories=(d:ArticleData)=>({...d,categories:articleCategories(d)});
const decode = (r: Record<string, unknown>) => ({
  ...r,
  id: String(r.id),
  revision: Number(r.revision),
  status: String(r.status),
  draft: normalizeCategories(JSON.parse(String(r.draft_data))),
  published: r.published_data
    ? normalizeCategories(JSON.parse(String(r.published_data)))
    : null,
  created_at: String(r.created_at),
  updated_at: String(r.updated_at),
  published_updated_at: r.published_updated_at ? String(r.published_updated_at) : null,
  published_at: r.published_at ? String(r.published_at) : null,
  scheduled_at: r.scheduled_at ? String(r.scheduled_at) : null,
  deleted_at: r.deleted_at ? String(r.deleted_at) : null,
  published_slug: r.published_slug ? String(r.published_slug) : null,
});
export type Article = ReturnType<typeof decode>;
async function find(q: typeof query, id: string) {
  const [row] = await q("SELECT * FROM blog_articles WHERE id=$1", [id]);
  if (!row) throw new BlogError("Article introuvable.", 404);
  return row;
}
async function claimSlug(q: typeof query, slug: string, id: string) {
  const [r] = await q(
    "INSERT INTO blog_slug_claims(slug,article_id) VALUES($1,$2) ON CONFLICT(slug) DO UPDATE SET article_id=blog_slug_claims.article_id RETURNING article_id",
    [slug, id],
  );
  if (r.article_id !== id)
    throw new BlogError(
      "Cette URL est déjà utilisée. Choisis-en une autre.",
      409,
    );
}
async function validateImages(q: typeof query, data: ArticleData) {
  for (const id of imageIds(data))
    if (!(await q("SELECT id FROM blog_images WHERE id=$1", [id])).length)
      throw new BlogError("Une image de cet article est introuvable.");
}
function publishable(data: ArticleData) {
  if (
    data.title.length < 3 ||
    data.excerpt.length < 10 ||
    !data.author ||
    (!plainText(data.content).trim() && !imageIds(data).length)
  )
    throw new BlogError(
      "Ajoute un titre, une description, un auteur et du contenu avant de publier.",
    );
}
export async function createArticle() {
  return transaction(async (q) => {
    const id = crypto.randomUUID(),
      now = new Date().toISOString(),
      slug = "nouvel-article-" + id.slice(0, 8),
      data: ArticleData = {
        title: "",
        slug,
        excerpt: "",
        category: "Débuter",
        categories: ["Débuter"],
        author: "Mentora",
        content: emptyDocument,
        cover: "",
        coverAlt: "",
        seoTitle: "",
        seoDescription: "",
        socialImage: "",
        featured: false,
        slugManual: false,
      };
    await claimSlug(q, slug, id);
    await q(
      "INSERT INTO blog_articles(id,draft_data,draft_slug,created_at,updated_at) VALUES($1,$2,$3,$4,$4)",
      [id, JSON.stringify(data), slug, now],
    );
    return decode(await find(q, id));
  });
}
export async function saveArticle(
  id: string,
  raw: unknown,
  revision: number,
  mutation: string,
) {
  const parsed = articleSchema.safeParse(raw);
  if (!parsed.success)
    throw new BlogError(parsed.error.issues[0]?.message || "Article invalide.");
  const data = parsed.data;
  return transaction(async (q) => {
    data.categories=await registerCategories(q,data.categories);
    data.category=data.categories[0];
    const row = await find(q, id);
    if (row.deleted_at)
      throw new BlogError("Restaure cet article avant de le modifier.");
    if (row.last_mutation === mutation) {
      if (row.draft_data !== JSON.stringify(data))
        throw new BlogError("Confirmation déjà utilisée.", 409);
      return decode(row);
    }
    if (Number(row.revision) !== revision)
      throw new BlogError(
        "Cet article a changé dans un autre onglet. Ton texte local est conservé ; recharge ou crée une copie.",
        409,
      );
    await claimSlug(q, data.slug, id);
    await validateImages(q, data);
    if (row.status === "scheduled") publishable(data);
    await q(
      "UPDATE blog_articles SET draft_data=$2,draft_slug=$3,revision=revision+1,updated_at=$4,last_mutation=$5 WHERE id=$1",
      [id, JSON.stringify(data), data.slug, new Date().toISOString(), mutation],
    );
    return decode(await find(q, id));
  });
}
async function publish(
  q: typeof query,
  row: Record<string, unknown>,
  at: string,
) {
  const data = articleSchema.parse(JSON.parse(String(row.draft_data)));
  publishable(data);
  await validateImages(q, data);
  await claimSlug(q, data.slug, String(row.id));
  await indexArticleCategories(q,String(row.id),data);
  if (row.published_slug && row.published_slug !== data.slug)
    await q(
      "INSERT INTO blog_redirects(slug,article_id) VALUES($1,$2) ON CONFLICT(slug) DO UPDATE SET article_id=excluded.article_id",
      [String(row.published_slug), String(row.id)],
    );
  await q(
    "UPDATE blog_articles SET published_data=draft_data,published_slug=draft_slug,published_title=$2,published_excerpt=$3,published_category=$4,published_search=$5,featured=$6,status='published',published_at=$7,scheduled_at=NULL,revision=revision+1,updated_at=$8,published_updated_at=$9,published_hash=$10 WHERE id=$1",
    [
      String(row.id),
      data.title,
      data.excerpt,
      data.category,
      normalizeSearch(data.title + " " + data.excerpt+" "+plainText(data.content)),
      data.featured ? 1 : 0,
      row.published_at?String(row.published_at):at,
      new Date().toISOString(),
      row.published_hash===publishedHash(data)?String(row.published_updated_at||row.published_at||at):at,
      publishedHash(data),
    ],
  );
  if(!row.published_at)await queueArticleNewsletter(q,String(row.id),at);
}
export async function publishDue(now = new Date().toISOString()) {
  return transaction(async (q) => {
    const rows = await q(
      "SELECT * FROM blog_articles WHERE status='scheduled' AND scheduled_at<=$1 AND deleted_at IS NULL ORDER BY scheduled_at",
      [now],
    );
    for (const row of rows) await publish(q, row, String(row.scheduled_at));
    return rows.length;
  });
}
export async function articleAction(
  id: string,
  action: string,
  revision: number,
  key: string,
  schedule?: string,
) {
  return transaction(async (q) => {
    const [previous] = await q("SELECT * FROM blog_actions WHERE id=$1", [key]);
    if (previous) {
      if (previous.article_id !== id || previous.action !== action)
        throw new BlogError("Confirmation déjà utilisée.", 409);
      return decode(await find(q, String(previous.result_id)));
    }
    const row = await find(q, id);
    if (Number(row.revision) !== revision)
      throw new BlogError(
        "L’article a changé. Actualise avant cette action.",
        409,
      );
    if (row.deleted_at && action !== "restore")
      throw new BlogError("Cet article est dans la corbeille.");
    let result = id;
    if (["publish", "schedule", "unpublish", "delete"].includes(action))
      await q(
        "UPDATE blog_schedule_jobs SET state='cancelled' WHERE article_id=$1 AND state IN('pending','registered')",
        [id],
      );
    if (action === "publish") await publish(q, row, new Date().toISOString());
    else if (action === "date") {
      if (
        !row.published_data ||
        !["published", "scheduled"].includes(String(row.status))
      )
        throw new BlogError("Publie l’article avant de modifier sa date.");
      const at = parisToUTC(schedule || "");
      if (Date.parse(at) > Date.now())
        throw new BlogError("Pour une date future, utilise Programmer.");
      await q(
        "UPDATE blog_articles SET published_at=$2,revision=revision+1,updated_at=$3 WHERE id=$1",
        [id, at, new Date().toISOString()],
      );
    } else if (action === "schedule") {
      const at = parisToUTC(schedule || "");
      if (Date.parse(at) <= Date.now())
        throw new BlogError("Choisis une date future.");
      publishable(JSON.parse(String(row.draft_data)));
      await q(
        "INSERT INTO blog_schedule_jobs(id,article_id,scheduled_at) VALUES($1,$2,$3)",
        [key, id, at],
      );
      await q(
        "UPDATE blog_articles SET status='scheduled',scheduled_at=$2,revision=revision+1,updated_at=$3 WHERE id=$1",
        [id, at, new Date().toISOString()],
      );
    } else if (action === "unpublish")
      await q(
        "UPDATE blog_articles SET status='draft',published_data=NULL,scheduled_at=NULL,revision=revision+1,updated_at=$2 WHERE id=$1",
        [id, new Date().toISOString()],
      );
    else if (action === "delete")
      await q(
        "UPDATE blog_articles SET deleted_at=$2,status='draft',published_data=NULL,scheduled_at=NULL,revision=revision+1 WHERE id=$1",
        [id, new Date().toISOString()],
      );
    else if (action === "restore")
      await q(
        "UPDATE blog_articles SET deleted_at=NULL,status='draft',scheduled_at=NULL,revision=revision+1 WHERE id=$1",
        [id],
      );
    else if (action === "duplicate") {
      result = crypto.randomUUID();
      const data = JSON.parse(String(row.draft_data)) as ArticleData;
      data.title = (data.title + " (copie)").slice(0, 180);
      data.slug = data.slug.slice(0, 140) + "-copie-" + result.slice(0, 8);
      const now = new Date().toISOString();
      await claimSlug(q, data.slug, result);
      await q(
        "INSERT INTO blog_articles(id,draft_data,draft_slug,created_at,updated_at) VALUES($1,$2,$3,$4,$4)",
        [result, JSON.stringify(data), data.slug, now],
      );
    } else throw new BlogError("Action inconnue.");
    await q(
      "INSERT INTO blog_actions(id,article_id,action,result_id) VALUES($1,$2,$3,$4)",
      [key, id, action, result],
    );
    return decode(await find(q, result));
  });
}
export async function getArticle(id: string) {
  await publishDue();
  return decode(await find(query, id));
}
export async function adminArticles() {
  await publishDue();
  return (
    await query("SELECT * FROM blog_articles ORDER BY updated_at DESC,id")
  ).map(decode);
}
export async function publicArticles(search = "", category = "", page = 1) {
  await publishDue();
  const q = "%" + normalizeSearch(search).replace(/[%_\\]/g, "") + "%",
    offset = (page - 1) * 9;
  const condition =
    "status IN ('published','scheduled') AND deleted_at IS NULL AND published_data IS NOT NULL AND published_search LIKE $1 AND ($2='' OR EXISTS(SELECT 1 FROM blog_article_categories bc WHERE bc.article_id=blog_articles.id AND bc.category=$2))";
  const rows = await query(
    `SELECT * FROM blog_articles WHERE ${condition} ORDER BY featured DESC,published_at DESC,id LIMIT 9 OFFSET $3`,
    [q, category, offset],
  );
  const [count] = await query(
    `SELECT COUNT(*) AS n FROM blog_articles WHERE ${condition}`,
    [q, category],
  );
  return { articles: rows.map(decode), total: Number(count.n) };
}
export async function publicArticle(slug: string) {
  await publishDue();
  const [row] = await query(
    "SELECT a.* FROM blog_articles a WHERE a.status IN ('published','scheduled') AND a.deleted_at IS NULL AND a.published_data IS NOT NULL AND (a.published_slug=$1 OR a.id IN(SELECT article_id FROM blog_redirects WHERE slug=$1))",
    [slug],
  );
  if (!row) return null;
  return { article: decode(row), redirect: row.published_slug !== slug };
}
export async function imageIsUsed(id: string, q = query) {
  return (await q("SELECT draft_data,published_data FROM blog_articles")).some(
    (r) =>
      [r.draft_data, r.published_data]
        .filter(Boolean)
        .some((s) => imageIds(JSON.parse(String(s))).includes(id)),
  );
}

export async function finishScheduledJob(
  id: string,
  now = new Date().toISOString(),
) {
  return transaction(async (q) => {
    const [job] = await q("SELECT * FROM blog_schedule_jobs WHERE id=$1", [id]);
    if (!job || !["pending", "registered"].includes(String(job.state)))
      return "skipped";
    const row = await find(q, String(job.article_id));
    if (
      row.status !== "scheduled" ||
      row.deleted_at ||
      row.scheduled_at !== job.scheduled_at
    ) {
      await q("UPDATE blog_schedule_jobs SET state='cancelled' WHERE id=$1", [
        id,
      ]);
      return "skipped";
    }
    if (String(job.scheduled_at) > now)
      throw new BlogError("L’heure de publication n’est pas encore arrivée.");
    await publish(q, row, String(job.scheduled_at));
    await q("UPDATE blog_schedule_jobs SET state='completed' WHERE id=$1", [
      id,
    ]);
    return "published";
  });
}

export async function blogCategoryCounts(){await publishDue();return query("SELECT bc.category,COUNT(*) AS count FROM blog_article_categories bc JOIN blog_articles a ON a.id=bc.article_id WHERE a.published_data IS NOT NULL AND a.deleted_at IS NULL AND a.status IN('published','scheduled') GROUP BY bc.category");}
export async function blogHomeArticles(){await publishDue();return (await query("SELECT * FROM blog_articles WHERE published_data IS NOT NULL AND deleted_at IS NULL AND status IN('published','scheduled') ORDER BY featured DESC,published_at DESC,id LIMIT 100")).map(decode);}
