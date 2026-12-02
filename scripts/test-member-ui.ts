import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { getAuth } from "../lib/auth";
import { getMigrations } from "better-auth/db/migration";
import { query, database, migrateProfiles } from "../lib/db";
import {
  migrateMemberUI,
  memberUIActor,
  memberUIPreferences,
  saveMemberUI,
} from "../lib/member-ui/store";
import { GET, PUT } from "../app/api/member-ui/route";
if (
  process.env.DATABASE_URL ||
  process.env.VERCEL ||
  process.env.STRIPE_LIVE_SECRET_KEY
)
  throw Error("Isolated tests only");
const cwd = process.cwd(),
  dir = await mkdtemp(join(tmpdir(), "mentora-member-ui-"));
process.chdir(dir);
process.env.MENTORA_BILLING_MODE = "test";
try {
  const auth = getAuth();
  await (await getMigrations(auth.options)).runMigrations();
  await migrateProfiles();
  await query("CREATE TABLE moderators(user_id TEXT PRIMARY KEY,email TEXT)");
  await query("CREATE TABLE profile_blocks(user_id TEXT PRIMARY KEY)");
  await query(
    "CREATE TABLE beta_preferences(user_id TEXT PRIMARY KEY,enabled INTEGER)",
  );
  await query(
    "CREATE TABLE member_activity(user_id TEXT PRIMARY KEY,last_active_at TEXT)",
  );
  await query("CREATE TABLE money_ledger(owner_id TEXT,delta INTEGER)");
  const accounts: Record<string, { id: string; cookie: string }> = {};
  for (const [name, email] of [
    ["owner", "thibault.cordiez@hotmail.com"],
    ["admin", "admin@ui.example.test"],
    ["member", "member@ui.example.test"],
    ["beginner", "beginner@ui.example.test"],
  ]) {
    const r = await auth.api.signUpEmail({
        body: { email, name, password: "fixture-member-ui-2026" },
        asResponse: true,
      }),
      d = await r.json();
    accounts[name] = {
      id: d.user.id,
      cookie: r.headers
        .getSetCookie()
        .map((s) => s.split(";")[0])
        .join("; "),
    };
    await query("INSERT INTO beta_preferences VALUES($1,1)", [d.user.id]);
    if (["owner", "admin"].includes(name))
      await query("INSERT INTO moderators VALUES($1,$2)", [d.user.id, email]);
  }
  await migrateMemberUI();
  const owner = accounts.owner.id;
  await query("INSERT INTO money_ledger VALUES($1,1234)", [owner]);
  const url = "http://localhost:3000/api/member-ui",
    request = (
      who?: string,
      body?: unknown,
      origin = "http://localhost:3000",
    ) =>
      new Request(url, {
        method: body ? "PUT" : "GET",
        headers: {
          origin,
          "Content-Type": "application/json",
          ...(who ? { cookie: accounts[who].cookie } : {}),
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
  // Public release: anonymous visitors are refused, every signed-in member gets their own preferences.
  assert.equal((await GET(request())).status, 403);
  assert.equal((await PUT(request(undefined, { enabled: true }))).status, 403);
  for (const who of ["admin", "member", "beginner"]) {
    const r = await GET(request(who));
    assert.equal(r.status, 200);
    assert.equal((await r.json()).userId, accounts[who].id);
    assert.equal((await PUT(request(who, { enabled: false }))).status, 200);
    assert.equal((await memberUIPreferences(accounts[who].id)).enabled, true);
    assert.equal((await memberUIPreferences(owner)).enabled, true);
  }
  assert(await memberUIActor(owner));
  const initial = await memberUIPreferences(owner);
  assert.equal(initial.enabled, true);
  assert.equal(initial.balance, 1234);
  assert.equal(initial.tourState, "new");
  assert.equal(
    (await PUT(request("owner", { enabled: false }, "https://evil.example")))
      .status,
    403,
  );
  assert.equal((await PUT(request("owner", { role: "mentor" }))).status, 400);
  assert.equal((await PUT(request("owner", { tourStep: 999 }))).status, 400);
  await saveMemberUI(owner, { tourStep: 4, tourState: "paused" });
  assert.equal((await memberUIPreferences(owner)).tourStep, 4);
  assert.equal((await memberUIPreferences(owner)).tourState, "paused");
  await saveMemberUI(owner, { enabled: false });
  assert.equal((await memberUIPreferences(owner)).enabled, true);
  await saveMemberUI(owner, { enabled: true, tourState: "done" });
  assert.equal((await memberUIPreferences(owner)).enabled, true);
  await migrateMemberUI();
  assert.equal((await memberUIPreferences(owner)).tourState, "done");
  assert.equal((await memberUIPreferences(owner)).balance, 1234);
  await query("UPDATE beta_preferences SET enabled=0 WHERE user_id=$1", [
    owner,
  ]);
  assert(await memberUIActor(owner));
  assert.equal((await GET(request("owner"))).status, 200);
  await query("INSERT INTO profile_blocks VALUES($1)", [accounts.member.id]);
  assert(!(await memberUIActor(accounts.member.id)));
  assert.equal((await GET(request("member"))).status, 403);
  assert.equal((await query('SELECT COUNT(*) AS n FROM "user"'))[0].n, 4);
  assert.equal(
    (await query("SELECT SUM(delta) AS b FROM money_ledger"))[0].b,
    1234,
  );
  console.log(
    "PASS public release: every signed-in member (beta or not), own preferences only, anonymous and blocked denial, CSRF, strict preferences (no role mutation), tutorial persistence/restart, legacy interface retired, actual account balance unchanged. No payment or message sent.",
  );
} finally {
  const db = database();
  if ("close" in db) (db as any).close();
  process.chdir(cwd);
  await rm(dir, { recursive: true, force: true });
}
