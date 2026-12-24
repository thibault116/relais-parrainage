import { createHash } from "node:crypto";
import { query } from "../db";
import { query as moneyQuery } from "../monetization/db";
import { rechargeOffers } from "../monetization/catalog";
import { creditSeasonAt } from "../monetization/black-friday";
import { principalAccount } from "../monetization/access";
import { deleteProof } from "../proof-storage";

// Atelier : nouveautés en essai, visibles uniquement du compte administrateur principal.
const TABLES = [
  `CREATE TABLE IF NOT EXISTS lab_reviews(id TEXT PRIMARY KEY,kind TEXT NOT NULL CHECK(kind IN ('service','pair')),ref_id TEXT NOT NULL,author_id TEXT NOT NULL,mentor_id TEXT NOT NULL,service_id TEXT,rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),body TEXT NOT NULL,self_test INTEGER NOT NULL DEFAULT 0,created_at TEXT NOT NULL,UNIQUE(kind,ref_id))`,
  `CREATE TABLE IF NOT EXISTS lab_stories(id TEXT PRIMARY KEY,owner_id TEXT NOT NULL,member TEXT NOT NULL,before_text TEXT NOT NULL,after_text TEXT NOT NULL,consent_at TEXT NOT NULL,published INTEGER NOT NULL DEFAULT 0,created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS lab_archives(user_id TEXT NOT NULL,chat_id TEXT NOT NULL,archived_at TEXT NOT NULL,PRIMARY KEY(user_id,chat_id))`,
  `CREATE TABLE IF NOT EXISTS lab_alarms(id TEXT PRIMARY KEY,trap TEXT NOT NULL,source TEXT NOT NULL,agent TEXT NOT NULL,seen INTEGER NOT NULL DEFAULT 0,created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS lab_uploads(id TEXT PRIMARY KEY,user_id TEXT NOT NULL,path TEXT NOT NULL,mime TEXT NOT NULL,created_at TEXT NOT NULL)`,
];
let ready: Promise<void> | undefined;
export function labTables() {
  return (ready ??= (async () => {
    for (const sql of TABLES) await query(sql);
  })().catch((e) => {
    ready = undefined;
    throw e;
  }));
}
/** Suppression de compte : retire tout ce qui concerne la personne. */
export async function deleteLabMember(userId: string) {
  await labTables();
  await query("DELETE FROM lab_reviews WHERE author_id=$1 OR mentor_id=$1", [userId]);
  for (const row of await query("SELECT path FROM lab_uploads WHERE user_id=$1", [userId])) await deleteProof(String(row.path)).catch(() => {});
  for (const table of ["lab_archives", "lab_uploads"]) await query(`DELETE FROM ${table} WHERE user_id=$1`, [userId]);
  await query("DELETE FROM lab_stories WHERE owner_id=$1", [userId]);
}
const now = () => new Date().toISOString();
const list = (n: number, from = 1) => Array.from({ length: n }, (_, i) => `$${i + from}`).join(",");

/* 1. Avis : étoiles + petit texte */
export async function saveReview(author: string, kind: "service" | "pair", ref: string, rating: number, body: string) {
  await labTables();
  let mentor = "",
    service: string | null = null;
  if (kind === "service") {
    const [b] = await moneyQuery(
      "SELECT b.status,b.service_id,s.owner_id AS mentor FROM money_bookings b JOIN money_services s ON s.id=b.service_id WHERE b.id=$1 AND b.owner_id=$2",
      [ref, author],
    );
    if (!b || b.status !== "completed") throw Error("Tu peux laisser un avis une fois l’aide terminée.");
    mentor = String(b.mentor);
    service = String(b.service_id);
  } else {
    const [a] = await query("SELECT mentor_id,rating FROM accompaniments WHERE id=$1 AND beginner_id=$2 AND status='completed'", [ref, author]);
    if (!a) throw Error("Tu peux laisser un avis une fois l’accompagnement terminé.");
    if (a.rating !== null && Number(a.rating) !== rating) throw Error("Ta note est déjà enregistrée.");
    mentor = String(a.mentor_id);
  }
  const rows = await query(
    "INSERT INTO lab_reviews(id,kind,ref_id,author_id,mentor_id,service_id,rating,body,self_test,created_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) ON CONFLICT(kind,ref_id) DO NOTHING RETURNING id",
    [crypto.randomUUID(), kind, ref, author, mentor, service, rating, body, mentor === author ? 1 : 0, now()],
  );
  if (!rows.length) throw Error("Tu as déjà laissé un avis pour cette aide.");
}
export async function reviews(filter: { ref?: string; mentorProfile?: string; service?: string; limit?: number } = {}) {
  await labTables();
  const where: string[] = [],
    params: (string | number)[] = [];
  if (filter.ref) where.push(`r.ref_id=$${params.push(filter.ref)}`);
  if (filter.service) where.push(`r.service_id=$${params.push(filter.service)}`);
  if (filter.mentorProfile) where.push(`m.id=$${params.push(filter.mentorProfile)}`);
  return query(
    `SELECT r.id,r.kind,r.rating,r.body,r.self_test,r.created_at,COALESCE(a.name,'Membre') AS author,COALESCE(m.name,'Parrain') AS mentor FROM lab_reviews r LEFT JOIN profiles a ON a.user_id=r.author_id LEFT JOIN profiles m ON m.user_id=r.mentor_id ${where.length ? "WHERE " + where.join(" AND ") : ""} ORDER BY r.created_at DESC LIMIT ${filter.limit ?? 30}`,
    params,
  );
}

/* 4, 12, 14. Packs : prestations réellement achetables et pack réellement le plus choisi */
export async function packs() {
  const rows = await query(
    "SELECT s.id,s.data,p.id AS profile,p.name FROM money_services s JOIN profiles p ON p.user_id=s.owner_id WHERE s.archived=0 AND p.role='mentor' AND NOT EXISTS(SELECT 1 FROM profile_blocks b WHERE b.user_id=s.owner_id)",
  );
  const services = rows
    .map((r) => ({ id: String(r.id), mentor: String(r.name), profile: String(r.profile), ...(JSON.parse(String(r.data)) as { title: string; credits: number; published: boolean; image?: string }) }))
    .filter((s) => s.published)
    .map(({ id, mentor, profile, title, credits, image }) => ({ id, mentor, profile, title, credits, image: image || "" }))
    .sort((a, b) => b.credits - a.credits);
  const current = rechargeOffers.filter((p) => p.season === creditSeasonAt());
  const sold = new Map<string, number>();
  let total = 0;
  for (const o of await moneyQuery("SELECT o.owner_id,o.offer FROM money_orders o JOIN money_payments p ON p.owner_id=o.owner_id AND (p.id=o.id OR p.id=o.session_id) WHERE p.refund_amount=0")) {
    // Les achats de contrôle du compte principal ne comptent pas.
    if (await principalAccount(String(o.owner_id))) continue;
    const offer = rechargeOffers.find((p) => p.id === o.offer);
    if (!offer) continue;
    total++;
    sold.set(offer.name, (sold.get(offer.name) || 0) + 1);
  }
  const best = [...sold].sort((a, b) => b[1] - a[1]);
  // Sous 10 ventes, ou en cas d'égalité, on ne peut pas dire honnêtement « le plus choisi ».
  const proven = total >= 10 && best[0][1] > (best[1]?.[1] || 0) ? best[0][0] : null;
  return { services, best: proven, sales: total, names: current.map((p) => p.name) };
}

/* 8. Parrains correspondants, avant l'inscription */
const needs: Record<string, string[]> = {
  sell: ["photo", "annonce", "vinted", "prix", "vendre"],
  source: ["sourc", "fournisseur", "brocante", "stock", "achat"],
  start: ["début", "lancer", "suivi", "accompagn", "coaching"],
  grow: ["bot", "délégation", "stratégie", "business", "multicompte"],
};
export async function matchMentors(need: string, taste: string, time: string) {
  const words = needs[need] || [];
  const rows = await query(
    "SELECT p.id,p.user_id,p.name,p.details FROM profiles p WHERE p.role='mentor' AND p.visible=1 AND NOT EXISTS(SELECT 1 FROM profile_blocks b WHERE b.user_id=p.user_id)",
  );
  const offers = await query("SELECT owner_id,data FROM money_services WHERE archived=0");
  return rows
    .map((r) => {
      const d = JSON.parse(String(r.details)) as { specialty?: string[]; teaching?: string; bio?: string; availability?: string };
      const own = offers.filter((o) => o.owner_id === r.user_id).map((o) => JSON.parse(String(o.data)) as { title: string; published: boolean }).filter((o) => o.published);
      const text = [d.teaching, d.bio, ...(d.specialty || []), ...own.map((o) => o.title)].join(" ").toLowerCase();
      const why: string[] = [];
      let score = 0;
      if (words.some((w) => text.includes(w))) {
        score += 3;
        why.push("aide sur ton blocage");
      }
      if (taste !== "all" && (d.specialty || []).includes(taste)) {
        score += 2;
        why.push(taste);
      }
      if (time !== "any" && (d.availability === time || d.availability === "Flexible")) {
        score += 1;
        why.push("disponible quand tu l’es");
      }
      return { id: String(r.id), name: String(r.name), score, why, services: own.slice(0, 2).map((o) => o.title) };
    })
    .filter((m) => m.score > 0)
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
    .slice(0, 3);
}

/* 11. Bilan mensuel et annuel */
export async function recap(userId: string, period: string) {
  const year = /^\d{4}$/.test(period);
  const like = `${period}%`;
  const count = async (sql: string, params: (string | number)[], money = false) => Number((await (money ? moneyQuery : query)(sql, params))[0]?.n || 0);
  const [messages, chats, asked, given, bought, spent, follows, favourites] = await Promise.all([
    count("SELECT COUNT(*) AS n FROM private_messages WHERE author_id=$1 AND created_at LIKE $2", [userId, like]),
    count("SELECT COUNT(DISTINCT chat_id) AS n FROM private_messages WHERE author_id=$1 AND created_at LIKE $2", [userId, like]),
    count("SELECT COUNT(*) AS n FROM money_bookings WHERE owner_id=$1 AND created_at LIKE $2", [userId, like], true),
    count("SELECT COUNT(*) AS n FROM money_bookings b JOIN money_services s ON s.id=b.service_id WHERE s.owner_id=$1 AND b.status='completed' AND b.created_at LIKE $2", [userId, like], true),
    count("SELECT COALESCE(SUM(credits),0) AS n FROM money_payments WHERE owner_id=$1 AND created_at LIKE $2", [userId, like], true),
    count("SELECT COALESCE(SUM(b.credits),0) AS n FROM money_bookings b WHERE b.owner_id=$1 AND b.status='completed' AND b.created_at LIKE $2", [userId, like], true),
    count("SELECT COUNT(*) AS n FROM follows WHERE followed_id=$1 AND created_at LIKE $2", [userId, like]),
    count("SELECT COUNT(*) AS n FROM member_bookmarks WHERE user_id=$1 AND created_at LIKE $2", [userId, like]),
  ]);
  const days = await query("SELECT DISTINCT substr(created_at,1,10) AS day FROM private_messages WHERE author_id=$1 AND created_at LIKE $2 ORDER BY day", [userId, like]);
  let streak = 0,
    run = 0,
    last = 0;
  for (const d of days) {
    const t = Date.parse(String(d.day));
    run = t - last === 86400000 ? run + 1 : 1;
    last = t;
    streak = Math.max(streak, run);
  }
  // Une barre par mois (bilan annuel) ou par jour (bilan mensuel).
  const [y, m] = period.split("-").map(Number);
  const size = year ? 12 : new Date(y, m, 0).getDate();
  const bars = Array(size).fill(0) as number[];
  for (const r of await query(`SELECT substr(created_at,${year ? "6" : "9"},2) AS k,COUNT(*) AS n FROM private_messages WHERE author_id=$1 AND created_at LIKE $2 GROUP BY substr(created_at,${year ? "6" : "9"},2)`, [userId, like])) bars[Number(r.k) - 1] = Number(r.n);
  const [profile] = await query("SELECT name FROM profiles WHERE user_id=$1", [userId]);
  return { period, year, name: String(profile?.name || "Membre"), messages, chats, asked, given, bought, spent, follows, favourites, activeDays: days.length, streak, bars };
}

/* 5. Mesure du parcours, à partir de ce que la base connaît déjà (aucun traceur) */
export async function funnel(days: number) {
  const since = days ? new Date(Date.now() - days * 86400000).toISOString() : "";
  const users = await query('SELECT id,"createdAt" AS at FROM "user"');
  const excluded = new Set((await query("SELECT user_id FROM moderators")).map((m) => String(m.user_id)));
  const cohort = users.filter((u) => !excluded.has(String(u.id)) && (!since || new Date(u.at as string | number | Date).toISOString() >= since)).map((u) => String(u.id));
  const inside = new Set(cohort);
  const reach = async (sql: string, money = false) => new Set((await (money ? moneyQuery : query)(sql)).map((r) => String(r.id)).filter((id) => inside.has(id))).size;
  const steps = [
    { label: "Compte créé", n: inside.size },
    { label: "Profil rempli", n: await reach("SELECT user_id AS id FROM profiles") },
    { label: "Premier contact ou message", n: await reach("SELECT DISTINCT requested_by AS id FROM private_chats UNION SELECT DISTINCT author_id AS id FROM private_messages") },
    { label: "Crédits achetés", n: await reach("SELECT DISTINCT owner_id AS id FROM money_payments", true) },
    { label: "Prestation demandée", n: await reach("SELECT DISTINCT owner_id AS id FROM money_bookings", true) },
    { label: "Aide terminée", n: await reach("SELECT DISTINCT owner_id AS id FROM money_bookings WHERE status='completed'", true) },
  ];
  return { days, steps };
}

/* 27. Chiffres d'étude : uniquement des totaux, jamais une personne */
export async function study() {
  const { services } = await packs();
  const prices = services.map((s) => s.credits).filter((n) => n > 0).sort((a, b) => a - b);
  const mentors = await query("SELECT details FROM profiles WHERE role='mentor' AND visible=1");
  const specialties = new Map<string, number>();
  for (const m of mentors) for (const s of (JSON.parse(String(m.details)).specialty || []) as string[]) specialties.set(s, (specialties.get(s) || 0) + 1);
  return {
    services: services.length,
    free: services.filter((s) => s.credits === 0).length,
    median: prices.length ? prices[Math.floor(prices.length / 2)] : 0,
    low: prices[0] || 0,
    high: prices.at(-1) || 0,
    mentors: mentors.length,
    // Sous 3 parrains, une spécialité pourrait désigner quelqu'un.
    specialties: [...specialties].filter(([, n]) => n >= 3).sort((a, b) => b[1] - a[1]).slice(0, 6),
  };
}

/* 7. Avant / après : jamais sans accord enregistré */
export async function stories(publishedOnly = false) {
  await labTables();
  return query(`SELECT id,member,before_text,after_text,consent_at,published,created_at FROM lab_stories ${publishedOnly ? "WHERE published=1" : ""} ORDER BY created_at DESC LIMIT 50`);
}
export async function saveStory(owner: string, s: { member: string; before: string; after: string }) {
  await labTables();
  await query("INSERT INTO lab_stories(id,owner_id,member,before_text,after_text,consent_at,created_at) VALUES($1,$2,$3,$4,$5,$6,$6)", [crypto.randomUUID(), owner, s.member, s.before, s.after, now()]);
}

/* 39. Conversations archivées : elles reviennent seules au prochain message */
export async function archives(userId: string) {
  await labTables();
  return query("SELECT chat_id,archived_at FROM lab_archives WHERE user_id=$1", [userId]);
}
export async function setArchive(userId: string, chat: string, on: boolean) {
  await labTables();
  await query("DELETE FROM lab_archives WHERE user_id=$1 AND chat_id=$2", [userId, chat]);
  if (on) await query("INSERT INTO lab_archives(user_id,chat_id,archived_at) VALUES($1,$2,$3)", [userId, chat, now()]);
}

/* 32. Leurres : personne n'a de raison d'y toucher, donc chaque passage est une alerte */
export async function tripAlarm(trap: string, request: Request) {
  await labTables();
  const ip = (request.headers.get("x-forwarded-for") || "").split(",")[0].trim();
  // Empreinte seulement : jamais l'adresse IP en clair.
  const source = ip ? createHash("sha256").update(ip + (process.env.BETTER_AUTH_SECRET || "local")).digest("hex").slice(0, 12) : "inconnue";
  const month = new Date(Date.now() - 30 * 86400000).toISOString();
  await query("DELETE FROM lab_alarms WHERE created_at<$1", [month]);
  const [{ n }] = await query("SELECT COUNT(*) AS n FROM lab_alarms WHERE created_at>$1", [new Date(Date.now() - 3600000).toISOString()]);
  if (Number(n) >= 50) return;
  await query("INSERT INTO lab_alarms(id,trap,source,agent,created_at) VALUES($1,$2,$3,$4,$5)", [crypto.randomUUID(), trap, source, (request.headers.get("user-agent") || "inconnu").slice(0, 160), now()]);
}
export async function alarms() {
  await labTables();
  return query("SELECT id,trap,source,agent,seen,created_at FROM lab_alarms ORDER BY created_at DESC LIMIT 50");
}
export async function readAlarms() {
  await labTables();
  await query("UPDATE lab_alarms SET seen=1 WHERE seen=0");
}

/* 16. Photo envoyée dès sa sélection, puis rattachée au message */
export async function stageUpload(userId: string, path: string, mime: string) {
  await labTables();
  const old = await query("SELECT id,path FROM lab_uploads WHERE user_id=$1 AND created_at<$2", [userId, new Date(Date.now() - 86400000).toISOString()]);
  const id = crypto.randomUUID();
  await query("INSERT INTO lab_uploads(id,user_id,path,mime,created_at) VALUES($1,$2,$3,$4,$5)", [id, userId, path, mime, now()]);
  if (old.length) await query(`DELETE FROM lab_uploads WHERE id IN(${list(old.length)})`, old.map((o) => String(o.id)));
  return { id, stale: old.map((o) => String(o.path)) };
}
export async function takeUpload(userId: string, id: string) {
  await labTables();
  const [row] = await query("DELETE FROM lab_uploads WHERE id=$1 AND user_id=$2 RETURNING path,mime", [id, userId]);
  return row ? { path: String(row.path), mime: String(row.mime) } : null;
}
