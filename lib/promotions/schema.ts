import { query, database } from "../monetization/db";
import { Pool } from "pg";
import { migratePromotionAccess } from "./access";
export async function migratePromotions() {
  await migratePromotionAccess();
  for (const sql of [
    `CREATE TABLE IF NOT EXISTS money_promo_config(id TEXT PRIMARY KEY,hold_days INTEGER NOT NULL DEFAULT 14,revision INTEGER NOT NULL DEFAULT 1)`,
    `INSERT INTO money_promo_config(id) VALUES('main') ON CONFLICT(id) DO NOTHING`,
    `CREATE TABLE IF NOT EXISTS money_promo_codes(id TEXT PRIMARY KEY,code TEXT NOT NULL UNIQUE,owner_id TEXT NOT NULL,discount_bps INTEGER NOT NULL DEFAULT 1000,commission_bps INTEGER NOT NULL DEFAULT 500,expires_at TEXT,max_uses INTEGER,first_purchase INTEGER NOT NULL DEFAULT 0,allow_campaign INTEGER NOT NULL DEFAULT 0,status TEXT NOT NULL DEFAULT 'active',revision INTEGER NOT NULL DEFAULT 1,created_at TEXT NOT NULL,updated_at TEXT NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS money_promo_names(code TEXT PRIMARY KEY,code_id TEXT NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS money_promo_orders(order_id TEXT PRIMARY KEY,code_id TEXT NOT NULL,buyer_id TEXT NOT NULL,owner_id TEXT NOT NULL,code TEXT NOT NULL,code_revision INTEGER NOT NULL,discount_bps INTEGER NOT NULL,commission_bps INTEGER NOT NULL,gross_cents INTEGER NOT NULL,discount_cents INTEGER NOT NULL,paid_cents INTEGER NOT NULL,credits INTEGER NOT NULL,commission_cents INTEGER NOT NULL,hold_days INTEGER NOT NULL,first_purchase INTEGER NOT NULL,status TEXT NOT NULL DEFAULT 'reserved',coupon_id TEXT,created_at TEXT NOT NULL)`,
    `CREATE INDEX IF NOT EXISTS money_promo_usage ON money_promo_orders(code_id,status)`,
    `CREATE TABLE IF NOT EXISTS money_promo_attempts(id TEXT PRIMARY KEY,buyer_id TEXT NOT NULL,created_at TEXT NOT NULL)`,
    `CREATE INDEX IF NOT EXISTS money_promo_attempts_buyer ON money_promo_attempts(buyer_id,created_at)`,
    `CREATE TABLE IF NOT EXISTS money_promo_commissions(payment_id TEXT PRIMARY KEY,status TEXT NOT NULL DEFAULT 'pending',validated_at TEXT,validated_by TEXT,paid_at TEXT,paid_by TEXT,paid_cents INTEGER NOT NULL DEFAULT 0,payment_reference TEXT NOT NULL DEFAULT '',revision INTEGER NOT NULL DEFAULT 1)`,
    `CREATE TABLE IF NOT EXISTS money_promo_audit(id TEXT PRIMARY KEY,actor_id TEXT NOT NULL,action TEXT NOT NULL,subject_id TEXT NOT NULL,details TEXT NOT NULL,created_at TEXT NOT NULL)`,
  ])
    await query(sql);
  // bonus_bps: extra credits at the same price. members: usable by every member, not only the owner account.
  for (const column of ["bonus_bps", "members"])
    if (database() instanceof Pool)
      await query(`ALTER TABLE money_promo_codes ADD COLUMN IF NOT EXISTS ${column} INTEGER NOT NULL DEFAULT 0`);
    else if (!(await query("PRAGMA table_info(money_promo_codes)")).some((c) => c.name === column))
      await query(`ALTER TABLE money_promo_codes ADD COLUMN ${column} INTEGER NOT NULL DEFAULT 0`);
  // Existing commission rows keep their historical behavior; only new promotions use manual validation.
}
