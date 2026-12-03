import {migrateDiscordCommunity} from "../lib/discord-community/store";
import {migrateDiscordDm,backfillDiscordDm} from "../lib/discord-dm";
import {migrateDiscordTickets} from "../lib/discord-tickets/store";
import {withMoneyMode} from "../lib/monetization/mode";
import {migrateMonetization} from "../lib/monetization/store";
import { migratePayoutTests } from "../lib/monetization/payout-tests";
import { migrateChangelog } from "../lib/changelog/store";
import { migrateLegal } from "../lib/legal-requests";
import { database } from "../lib/db";
import { Pool } from "pg";

try {
  await migrateLegal();
  await migrateDiscordTickets();
  await migrateDiscordCommunity();
  await migrateDiscordDm();
  // An empty database has no linked account yet.
  await backfillDiscordDm().catch(()=>console.warn("Notifications Discord : aucun compte lié repris."));
  await migrateChangelog();
  await migratePayoutTests();
  await withMoneyMode("test",()=>migrateMonetization());
  await withMoneyMode("live",()=>migrateMonetization());
  console.log("Tables de l’espace juridique privé initialisées.");
} finally {
  const connection = database();
  if (connection instanceof Pool) await connection.end();
  else connection.close();
}
