import { query } from "./db";
import { labTables, now } from "./lab/store";
import { principalAccount } from "./monetization/access";
import { rechargeOffers } from "./monetization/catalog";
import { query as moneyQuery } from "./monetization/db";

// Outils ouverts à tous les membres. Chaque fonction ne lit et n'écrit que les données de la personne passée en paramètre.
const list = (n: number) => Array.from({ length: n }, (_, i) => `$${i + 1}`).join(",");

/* Pack réellement le plus vendu, ou rien tant qu'on ne peut pas l'affirmer honnêtement */
let known: { at: number; best: string | null } | undefined;
export async function bestPack() {
  if (known && Date.now() - known.at < 600000) return known.best;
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
  known = { at: Date.now(), best: total >= 10 && best[0][1] > (best[1]?.[1] || 0) ? best[0][0] : null };
  return known.best;
}

/* Bilan mensuel et annuel */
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

/* Conversations archivées : elles reviennent seules au prochain message */
export async function archives(userId: string) {
  await labTables();
  return query("SELECT chat_id,archived_at FROM lab_archives WHERE user_id=$1", [userId]);
}
export async function setArchive(userId: string, chat: string, on: boolean) {
  await labTables();
  await query("DELETE FROM lab_archives WHERE user_id=$1 AND chat_id=$2", [userId, chat]);
  const [{ n }] = await query("SELECT COUNT(*) AS n FROM lab_archives WHERE user_id=$1", [userId]);
  if (on && Number(n) < 1000) await query("INSERT INTO lab_archives(user_id,chat_id,archived_at) VALUES($1,$2,$3)", [userId, chat, now()]);
}

/* Photo envoyée dès sa sélection, puis rattachée au message */
export async function stageUpload(userId: string, path: string, mime: string) {
  await labTables();
  const old = await query("SELECT id,path FROM lab_uploads WHERE user_id=$1 AND created_at<$2", [userId, new Date(Date.now() - 86400000).toISOString()]);
  const [{ n }] = await query("SELECT COUNT(*) AS n FROM lab_uploads WHERE user_id=$1", [userId]);
  if (Number(n) - old.length >= 20) throw Error("LIMIT");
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
