import { createHash } from "node:crypto";
import { query } from "../db";
import { query as moneyQuery } from "../monetization/db";
import { deleteProof } from "../proof-storage";

// lab_reviews, lab_archives, lab_uploads et bino_known servent à tous les membres (/api/member-tools).
// lab_alarms et la mesure du parcours : compte administrateur principal seulement (/api/admin/lab).
const TABLES = [
  `CREATE TABLE IF NOT EXISTS lab_reviews(id TEXT PRIMARY KEY,kind TEXT NOT NULL CHECK(kind IN ('service','pair')),ref_id TEXT NOT NULL,author_id TEXT NOT NULL,mentor_id TEXT NOT NULL,service_id TEXT,rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),body TEXT NOT NULL,self_test INTEGER NOT NULL DEFAULT 0,created_at TEXT NOT NULL,UNIQUE(kind,ref_id))`,
  `CREATE TABLE IF NOT EXISTS lab_stories(id TEXT PRIMARY KEY,owner_id TEXT NOT NULL,member TEXT NOT NULL,before_text TEXT NOT NULL,after_text TEXT NOT NULL,consent_at TEXT NOT NULL,published INTEGER NOT NULL DEFAULT 0,created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS lab_archives(user_id TEXT NOT NULL,chat_id TEXT NOT NULL,archived_at TEXT NOT NULL,PRIMARY KEY(user_id,chat_id))`,
  `CREATE TABLE IF NOT EXISTS lab_alarms(id TEXT PRIMARY KEY,trap TEXT NOT NULL,source TEXT NOT NULL,agent TEXT NOT NULL,seen INTEGER NOT NULL DEFAULT 0,created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS lab_uploads(id TEXT PRIMARY KEY,user_id TEXT NOT NULL,path TEXT NOT NULL,mime TEXT NOT NULL,created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS bino_known(user_id TEXT PRIMARY KEY,known_at TEXT NOT NULL)`,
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
/** Bino s'est-il déjà présenté à ce membre ? */
export async function binoKnown(userId: string) {
  await labTables();
  return (await query("SELECT user_id FROM bino_known WHERE user_id=$1", [userId])).length > 0;
}
export async function meetBino(userId: string) {
  await labTables();
  await query("INSERT INTO bino_known(user_id,known_at) VALUES($1,$2) ON CONFLICT(user_id) DO NOTHING", [userId, new Date().toISOString()]);
}
/** Suppression de compte : retire tout ce qui concerne la personne. */
export async function deleteLabMember(userId: string) {
  await labTables();
  await query("DELETE FROM lab_reviews WHERE author_id=$1 OR mentor_id=$1", [userId]);
  for (const row of await query("SELECT path FROM lab_uploads WHERE user_id=$1", [userId])) await deleteProof(String(row.path)).catch(() => {});
  for (const table of ["lab_archives", "lab_uploads", "bino_known"]) await query(`DELETE FROM ${table} WHERE user_id=$1`, [userId]);
  await query("DELETE FROM lab_stories WHERE owner_id=$1", [userId]);
}
export const now = () => new Date().toISOString();

/* 1. Avis : étoiles + petit texte, pour tous les membres */
/** Renvoie null si l’avis est enregistré, sinon la raison du refus. */
export async function saveReview(author: string, kind: "service" | "pair", ref: string, rating: number, body: string): Promise<string | null> {
  await labTables();
  let mentor = "",
    service: string | null = null;
  if (kind === "service") {
    const [b] = await moneyQuery(
      "SELECT b.status,b.service_id,s.owner_id AS mentor FROM money_bookings b JOIN money_services s ON s.id=b.service_id WHERE b.id=$1 AND b.owner_id=$2",
      [ref, author],
    );
    if (!b || b.status !== "completed") return "Tu peux laisser un avis une fois l’aide terminée.";
    mentor = String(b.mentor);
    service = String(b.service_id);
  } else {
    const [a] = await query("SELECT mentor_id,rating FROM accompaniments WHERE id=$1 AND beginner_id=$2 AND status='completed'", [ref, author]);
    if (!a) return "Tu peux laisser un avis une fois l’accompagnement terminé.";
    if (a.rating !== null && Number(a.rating) !== rating) return "Ta note est déjà enregistrée.";
    mentor = String(a.mentor_id);
  }
  const rows = await query(
    "INSERT INTO lab_reviews(id,kind,ref_id,author_id,mentor_id,service_id,rating,body,self_test,created_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) ON CONFLICT(kind,ref_id) DO NOTHING RETURNING id",
    [crypto.randomUUID(), kind, ref, author, mentor, service, rating, body, mentor === author ? 1 : 0, now()],
  );
  return rows.length ? null : "Tu as déjà laissé un avis pour cette aide.";
}
/** Modération : le compte administrateur principal peut retirer un avis abusif. */
export async function removeReview(id: string) {
  await labTables();
  await query("DELETE FROM lab_reviews WHERE id=$1", [id]);
}
export async function reviews(filter: { ref?: string; viewer?: string; mentorProfile?: string; service?: string; limit?: number }) {
  await labTables();
  const where: string[] = [],
    params: (string | number)[] = [];
  // Par aide : seulement pour la personne qui a écrit l’avis. Ailleurs, un avis sur soi-même ne compte pas.
  if (filter.ref) where.push(`r.ref_id=$${params.push(filter.ref)}`, `r.author_id=$${params.push(filter.viewer || "")}`);
  else where.push("r.self_test=0", "NOT EXISTS(SELECT 1 FROM hidden_ratings h WHERE h.accompaniment_id=r.ref_id)");
  if (filter.service) where.push(`r.service_id=$${params.push(filter.service)}`);
  if (filter.mentorProfile) where.push(`m.id=$${params.push(filter.mentorProfile)}`);
  return query(
    `SELECT r.id,r.kind,r.rating,r.body,r.self_test,r.created_at,COALESCE(a.name,'Membre') AS author,COALESCE(m.name,'Parrain') AS mentor FROM lab_reviews r LEFT JOIN profiles a ON a.user_id=r.author_id LEFT JOIN profiles m ON m.user_id=r.mentor_id WHERE ${where.join(" AND ")} ORDER BY r.created_at DESC LIMIT ${filter.limit ?? 30}`,
    params,
  );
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
