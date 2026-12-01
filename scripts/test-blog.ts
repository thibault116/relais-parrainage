import {publicBlogList,blogLandingHref} from "../lib/blog/public-list";
import {GET as articlesGET} from "../app/api/blog/articles/route";
import {GET as subscriberGET} from "../app/api/admin/blog/newsletter/route";
import {POST as newsletterPOST} from "../app/api/blog/newsletter/route";
import {GET as linksGET} from "../app/api/blog/links/route";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { getAuth } from "../lib/auth";
import { getMigrations } from "better-auth/db/migration";
import { database, query, migrateProfiles } from "../lib/db";
import {
  migrateBlog,
  createArticle,
  saveArticle,
  articleAction,
  publicArticles,
  publicArticle,
  getArticle,
  publishDue,
} from "../lib/blog/store";
import { addBlogImage, removeBlogImage } from "../lib/blog/media";
import { articleSchema, cleanDocument, safeLink } from "../lib/blog/schema";
import { parisToUTC, parisInput } from "../lib/blog/time";
import { canManageBlog, canReadBlog } from "../lib/blog/access";
import { GET, POST } from "../app/api/admin/blog/route";
import { GET as imageGET } from "../app/api/blog/images/[id]/route";
if (
  process.env.DATABASE_URL ||
  process.env.VERCEL ||
  process.env.BLOB_READ_WRITE_TOKEN
)
  throw Error("Local isolated fixture required");
const dir = await mkdtemp(join(tmpdir(), "mentora-blog-")),
  cwd = process.cwd();
process.chdir(dir);
try {
  const auth = getAuth();
  await (await getMigrations(auth.options)).runMigrations();
  await migrateProfiles();
  await query("CREATE TABLE moderators(user_id TEXT PRIMARY KEY,email TEXT)");
  await query(
    "CREATE TABLE member_activity(user_id TEXT PRIMARY KEY,last_active_at TEXT)",
  );
  await migrateBlog();
  await migrateBlog();
  async function member(email: string) {
    const r = await auth.api.signUpEmail({
      body: {
        email,
        name: "Blog fixture",
        password: "fixture-password-123456",
      },
      asResponse: true,
    });
    return {
      id: String((await r.json()).user.id),
      cookie: r.headers
        .getSetCookie()
        .map((v) => v.split(";")[0])
        .join("; "),
    };
  }
  const owner = await member("thibault.cordiez@hotmail.com"),
    normal = await member("reader@example.test"),
    mod = await member("moderator@example.test");
  for (const u of [owner, mod])
    await query("INSERT INTO moderators VALUES($1,$2)", [
      u.id,
      u === owner ? "thibault.cordiez@hotmail.com" : "moderator@example.test",
    ]);
  const base = "http://localhost:3000",
    url = base + "/api/admin/blog";
  const req = (u: typeof owner | undefined, body?: unknown, origin = base) =>
    new Request(url, {
      method: body ? "POST" : "GET",
      headers: {
        ...(u ? { cookie: u.cookie } : {}),
        origin,
        "content-type": "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  for (const u of [undefined, normal, mod]) {
    assert.equal((await GET(req(u))).status, 403);
    assert.equal((await POST(req(u, { action: "create" }))).status, 403);
    assert.equal(await canReadBlog(u?.id), true);
    assert.equal(await canManageBlog(u?.id), false);
    assert.equal((await subscriberGET(req(u))).status,403);
    assert.equal((await linksGET(req(u))).status,200);
    assert.equal((await newsletterPOST(req(u,{email:'reader@example.test',consent:false}))).status,400);
  }
  assert(await canManageBlog(owner.id));
  assert.equal((await subscriberGET(req(owner))).status,200);
  assert.equal((await newsletterPOST(req(owner,{email:'reader@example.test',consent:false}))).status,400);

  assert.equal(
    (await POST(req(owner, { action: "create" }, "https://evil.example")))
      .status,
    403,
  );
  let a = await createArticle();
  assert.equal(a.status, "draft");
  assert.equal(await publicArticle(a.draft.slug), null);
  const body = {
    ...a.draft,
    title: "Débuter sans se précipiter",
    slug: "debuter-mentora",
    excerpt: "Des conseils concrets pour organiser ses premières ventes.",
    content: {
      type: "doc",
      content: [
        {
          type: "heading",
          attrs: { level: 2 },
          content: [{ type: "text", text: "Un premier conseil" }],
        },
        {
          type: "paragraph",
          content: [
            {
              type: "text",
              text: "Écrire un article utile. ",
              marks: [{ type: "bold" }],
            },
            {
              type: "text",
              text: "Mentora",
              marks: [
                {
                  type: "link",
                  attrs: { href: "https://www.mentora-resell.app/" },
                },
              ],
            },
          ],
        },
      ],
    },
  };
  a = await saveArticle(a.id, body, a.revision, crypto.randomUUID());
  const savedRevision = a.revision;
  await assert.rejects(
    () => saveArticle(a.id, body, 1, crypto.randomUUID()),
    /autre onglet/,
  );
  const mutation = crypto.randomUUID();
  a = await saveArticle(a.id, body, a.revision, mutation);
  assert.equal(
    (await saveArticle(a.id, body, savedRevision, mutation)).revision,
    a.revision,
  );
  await assert.rejects(() =>
    saveArticle(
      a.id,
      {
        ...body,
        content: {
          type: "doc",
          content: [{ type: "script", text: "alert(1)" }],
        },
      },
      a.revision,
      crypto.randomUUID(),
    ),
  );
  assert.equal(safeLink("javascript:alert(1)"), null);
  assert.equal(safeLink("//evil.example"), null);
  assert.equal(
    safeLink("https://safe.example/path"),
    "https://safe.example/path",
  );
  assert.throws(() =>
    cleanDocument({
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            {
              type: "text",
              text: "x",
              marks: [{ type: "link", attrs: { href: "data:text/html,evil" } }],
            },
          ],
        },
      ],
    }),
  );
  const large = {
    ...body,
    content: {
      type: "doc",
      content: Array.from({ length: 40 }, () => ({
        type: "paragraph",
        content: [{ type: "text", text: "Texte assez long. ".repeat(100) }],
      })),
    },
  };
  let r = await POST(
    req(owner, {
      action: "save",
      id: a.id,
      article: large,
      revision: a.revision,
      key: crypto.randomUUID(),
    }),
  );
  assert.equal(r.status, 200, JSON.stringify(await r.clone().json()));
  a = (await r.json()).article;
  assert(JSON.stringify(large).length > 20000);
  a = await articleAction(a.id, "publish", a.revision, crypto.randomUUID());
  assert.equal(
    (await publicArticle(body.slug))?.article.published?.title,
    body.title,
  );
  await assert.rejects(() =>
    articleAction(
      a.id,
      "date",
      a.revision,
      crypto.randomUUID(),
      "2099-01-01T12:00",
    ),
  );
  a = await articleAction(
    a.id,
    "date",
    a.revision,
    crypto.randomUUID(),
    "2025-11-15T12:00",
  );
  assert.equal(a.published_at, "2025-11-15T11:00:00.000Z");

  a = await saveArticle(
    a.id,
    { ...body, title: "Titre modifié privé", slug: "nouvelle-url" },
    a.revision,
    crypto.randomUUID(),
  );
  assert.equal(
    (await publicArticle(body.slug))?.article.published?.title,
    body.title,
  );
  assert.equal(await publicArticle("nouvelle-url"), null);
  a = await articleAction(a.id, "publish", a.revision, crypto.randomUUID());
  assert.equal((await publicArticle(body.slug))?.redirect, true);
  assert.equal(
    (await publicArticle("nouvelle-url"))?.article.published?.title,
    "Titre modifié privé",
  );
  assert.equal((await publicArticles("MODIFIE")).total, 1);
  const listing=await publicBlogList("MODIFIE");
  assert.equal(listing.total,1);
  assert.equal(listing.articles.length,1);
  assert.ok(listing.articles[0].readingMinutes>0);
  assert.equal("draft" in listing.articles[0],false);
  assert.equal("content" in listing.articles[0].published,false);
  assert.equal((await publicBlogList("", "Organisation")).total,0);
  const apiListing=await articlesGET(new Request("http://localhost/api/blog/articles?q=MODIFIE"));
  assert.equal(apiListing.status,200);
  assert.equal((await apiListing.json()).total,1);
  assert.equal(blogLandingHref(),"/#blog");
  assert.equal(blogLandingHref({q:"Vinted",category:"Débuter",page:"2"}),"/?blogQ=Vinted&blogCategory=D%C3%A9buter&blogPage=2#blog");

  assert.equal((await publicArticles("", "Débuter")).total, 1);
  assert.equal((await publicArticles("", "Organisation")).total, 0);
  let other = await createArticle();
  await assert.rejects(
    () =>
      saveArticle(
        other.id,
        { ...body, slug: "nouvelle-url" },
        other.revision,
        crypto.randomUUID(),
      ),
    /déjà utilisée/,
  );
  const duplicateKey = crypto.randomUUID(),
    copy = await articleAction(a.id, "duplicate", a.revision, duplicateKey);
  assert.equal(
    (await articleAction(a.id, "duplicate", a.revision, duplicateKey)).id,
    copy.id,
  );
  assert.equal(copy.status, "draft");
  assert.notEqual(copy.draft.slug, a.draft.slug);
  const actualPublishedUpdate=a.published_updated_at;
  a = await articleAction(a.id, "unpublish", a.revision, crypto.randomUUID());
  assert.equal(await publicArticle("nouvelle-url"), null);
  a = await articleAction(
    a.id,
    "schedule",
    a.revision,
    crypto.randomUUID(),
    "2099-12-04T23:59",
  );
  assert.equal(a.scheduled_at, "2099-12-04T22:59:00.000Z");
  assert.equal(await publicArticle("nouvelle-url"), null);
  a = await articleAction(
    a.id,
    "schedule",
    a.revision,
    crypto.randomUUID(),
    "2099-12-05T23:59",
  );
  assert.equal(a.scheduled_at, "2099-12-05T22:59:00.000Z");
  assert.equal(await publishDue("2099-12-05T22:58:00.000Z"), 0);
  assert.deepEqual(
    (
      await Promise.all([
        publishDue("2099-12-05T23:00:00.000Z"),
        publishDue("2099-12-05T23:00:00.000Z"),
      ])
    ).sort(),
    [0, 1],
  );
  a = await getArticle(a.id);
  assert.equal(a.status, "published");
  assert.equal(a.published_at, "2025-11-15T11:00:00.000Z");
  assert.equal(a.published_updated_at, actualPublishedUpdate);
  a = await articleAction(a.id, "delete", a.revision, crypto.randomUUID());
  assert.equal(await publicArticle("nouvelle-url"), null);
  a = await articleAction(a.id, "restore", a.revision, crypto.randomUUID());
  assert.equal(a.status, "draft");
  assert.equal(a.draft.title, "Titre modifié privé");
  assert.equal(parisToUTC("2027-06-15T12:30"), "2027-06-15T10:30:00.000Z");
  assert.equal(parisInput("2027-01-15T11:00:00.000Z"), "2027-01-15T12:00");
  assert.throws(() => parisToUTC("2027-03-28T02:30"));
  assert.throws(() => parisToUTC("2027-10-31T02:30"));
  const asset = await addBlogImage(
    await sharp({
      create: { width: 2400, height: 1200, channels: 3, background: "#8844bb" },
    })
      .png()
      .toBuffer(),
    "Illustration",
  );
  assert.equal(asset.width, 2000);
  assert.equal(asset.height, 1000);
  for (const u of [undefined, normal, mod])
    assert.equal(
      (
        await imageGET(
          new Request(base + asset.url, {
            headers: u ? { cookie: u.cookie } : {},
          }),
          { params: Promise.resolve({ id: asset.id }) },
        )
      ).status,
      404,
    );
  const img = await imageGET(
    new Request(base + asset.url, { headers: { cookie: owner.cookie } }),
    { params: Promise.resolve({ id: asset.id }) },
  );
  assert.equal(img.status, 200);
  assert.equal(img.headers.get("content-type"), "image/webp");
  assert.equal(img.headers.get("cache-control"), "private, no-store");
  assert((await img.arrayBuffer()).byteLength > 0);
  a = await saveArticle(
    a.id,
    { ...a.draft, cover: asset.url, coverAlt: asset.alt },
    a.revision,
    crypto.randomUUID(),
  );
  await assert.rejects(() => removeBlogImage(asset.id), /utilisée/);
  a=await articleAction(a.id,"publish",a.revision,crypto.randomUUID());
  for(const u of [undefined,normal,mod])assert.equal((await imageGET(new Request(base+asset.url,{headers:u?{cookie:u.cookie}:{}}),{params:Promise.resolve({id:asset.id})})).status,200,"Published media is readable without CMS access");
  a=await articleAction(a.id,"unpublish",a.revision,crypto.randomUUID());
  assert.equal((await imageGET(new Request(base+asset.url),{params:Promise.resolve({id:asset.id})})).status,404,"Unpublished media becomes private again");

  a = await saveArticle(
    a.id,
    { ...a.draft, cover: "" },
    a.revision,
    crypto.randomUUID(),
  );
  await removeBlogImage(asset.id);
  await assert.rejects(() =>
    addBlogImage(Buffer.from('<svg onload="alert(1)"></svg>'), ""),
  );
  assert(
    !articleSchema.safeParse({ ...body, cover: "https://evil.example/image" })
      .success,
  );
  for (let i = 0; i < 11; i++) {
    let b = await createArticle();
    b = await saveArticle(
      b.id,
      { ...body, title: "Conseil " + i, slug: "conseil-" + i },
      b.revision,
      crypto.randomUUID(),
    );
    await articleAction(b.id, "publish", b.revision, crypto.randomUUID());
  }
  assert.equal((await publicArticles("", "", 1)).articles.length, 9);
  assert.equal((await publicArticles("", "", 2)).articles.length, 2);
  const { POST: uploadPOST } =
    await import("../app/api/admin/blog/images/route");
  function uploadRequest(
    u: typeof owner,
    bytes: Buffer,
    name = "fixture.png",
    origin = base,
  ) {
    const form = new FormData();
    form.set(
      "file",
      new File([new Uint8Array(bytes)], name, { type: "image/png" }),
    );
    form.set("alt", "Illustration du guide");
    return new Request(base + "/api/admin/blog/images", {
      method: "POST",
      headers: { cookie: u.cookie, origin },
      body: form,
    });
  }
  const png = await sharp({
    create: { width: 60, height: 40, channels: 3, background: "#7744aa" },
  })
    .png()
    .toBuffer();
  for (const u of [normal, mod])
    assert.equal((await uploadPOST(uploadRequest(u, png))).status, 403);
  assert.equal(
    (
      await uploadPOST(
        uploadRequest(owner, png, "fixture.png", "https://evil.test"),
      )
    ).status,
    403,
  );
  const uploadedResponse = await uploadPOST(uploadRequest(owner, png));
  assert.equal(uploadedResponse.status, 200);
  const uploadedAsset = await uploadedResponse.json();
  assert.equal(uploadedAsset.alt, "Illustration du guide");
  assert.equal(uploadedAsset.width, 60);
  await removeBlogImage(uploadedAsset.id);
  assert.equal(
    (await uploadPOST(uploadRequest(owner, Buffer.from("not an image"))))
      .status,
    400,
  );
  // Migrate existing draft and published taxonomies without losing their content.
  let legacy = await createArticle();
  legacy = await saveArticle(
    legacy.id,
    { ...body, title: "Legacy", slug: "legacy-category" },
    legacy.revision,
    crypto.randomUUID(),
  );
  legacy = await articleAction(
    legacy.id,
    "publish",
    legacy.revision,
    crypto.randomUUID(),
  );
  const oldDraft = { ...legacy.draft, category: "Développer son activité" },
    oldPublished = { ...legacy.published, category: "Actualités" };
  delete (oldDraft as any).categories;
  delete (oldPublished as any).categories;
  await query(
    "UPDATE blog_articles SET draft_data=$2,published_data=$3,published_category='Actualités' WHERE id=$1",
    [legacy.id, JSON.stringify(oldDraft), JSON.stringify(oldPublished)],
  );
  await query("DELETE FROM blog_lock WHERE id='categories-business-outils-v1'");
  await migrateBlog();
  let migrated = await getArticle(legacy.id);
  assert.equal(migrated.draft.category, "Business");
  assert.equal(migrated.published?.category, "Outils");
  assert.equal((await publicArticles("", "Outils")).total, 1);
  await migrateBlog();
  assert.equal((await getArticle(legacy.id)).revision, migrated.revision);
  const { finishScheduledJob } = await import("../lib/blog/store");
  const { dispatchBlogSchedules } = await import("../lib/blog/scheduler");
  let timer = await createArticle();
  timer = await saveArticle(
    timer.id,
    { ...body, slug: "durable-timer" },
    timer.revision,
    crypto.randomUUID(),
  );
  const job = crypto.randomUUID();
  timer = await articleAction(
    timer.id,
    "schedule",
    timer.revision,
    job,
    "2099-06-15T18:00",
  );
  await dispatchBlogSchedules(async (id) => "fake-run-" + id);
  assert.equal(
    (await query("SELECT state FROM blog_schedule_jobs WHERE id=$1", [job]))[0]
      .state,
    "registered",
  );
  await assert.rejects(() =>
    finishScheduledJob(job, "2099-06-15T15:00:00.000Z"),
  );
  // A durable worker wakes independently of any reader or administrator visit.
  const outcomes = await Promise.all([
    finishScheduledJob(job, "2099-06-15T16:00:00.000Z"),
    finishScheduledJob(job, "2099-06-15T16:00:00.000Z"),
  ]);
  assert.deepEqual(outcomes.sort(), ["published", "skipped"]);
  timer = await getArticle(timer.id);
  assert.equal(timer.status, "published");
  const newJob = crypto.randomUUID();
  timer = await articleAction(
    timer.id,
    "schedule",
    timer.revision,
    newJob,
    "2099-07-15T18:00",
  );
  timer = await articleAction(
    timer.id,
    "unpublish",
    timer.revision,
    crypto.randomUUID(),
  );
  assert.equal(
    await finishScheduledJob(newJob, "2100-01-01T00:00:00.000Z"),
    "skipped",
  );
  assert.equal((await getArticle(timer.id)).status, "draft");
  console.log(
    "PASS: public reading/links, principal-only CMS/media editing, private draft images, CSRF, rich content/XSS, large article, CAS/idempotency, snapshots, slug redirects, draft/publish/schedule/update/unpublish/trash/restore/duplicate, Paris/DST, search/category/pagination, optimized images and reference protection.",
  );
} finally {
  process.chdir(cwd);
  (database() as any).close?.();
  await rm(dir, { recursive: true, force: true });
}
