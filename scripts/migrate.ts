import {migrateMemberUI} from "../lib/member-ui/store";
import {migrateBlog} from "../lib/blog/store";
import {migrateDiscordDm,backfillDiscordDm} from '../lib/discord-dm';
import {migrateDiscordAccounts} from '../lib/discord-account/store';
import {retireOwnerLegacyAccompaniments} from "../lib/legacy-retirement";
import {withMoneyMode} from "../lib/monetization/mode";
import {migrateDiscordCommunity} from "../lib/discord-community/store";
import {migrateDiscordTickets} from "../lib/discord-tickets/store";
import { migratePayoutTests } from "../lib/monetization/payout-tests";
import { migrateChangelog } from "../lib/changelog/store";
import { migrateLegal } from "../lib/legal-requests";
import { migrateMonetization } from "../lib/monetization/store";
import { migrateMobileSpace } from "../lib/mobile-space";
import { migrateOnboarding } from "../lib/onboarding";
import { migrateBeta } from "../lib/beta";
import { migrateCommunity } from "../lib/community";
import { migratePush } from "../lib/push";
import { migrateCrm } from "../lib/crm";
import { migrateTasks } from "../lib/tasks";
import { migratePlatformSettings } from "../lib/platform-settings";
import { migrateProfileTiming } from "../lib/profile-timing";
import { migrateEmail } from "../lib/email-migration";
import { getMigrations } from "better-auth/db/migration";
import { getAuth } from "../lib/auth";
import {
  migrateSuggestions,
  migrateFollows,
  migrateProfiles,
  migrateAccompaniments,
  migrateVerifications,
  migrateAdministration,
  migrateVerificationFiles,
} from "../lib/db";
await (await getMigrations(getAuth().options)).runMigrations();
await migrateProfiles();
await migrateFollows();
await migrateSuggestions();
await migrateAccompaniments();
await migrateTasks();
await migrateVerifications();
await retireOwnerLegacyAccompaniments();
await migrateAdministration();
await migrateVerificationFiles();
await migrateEmail();
await migratePush();
await migrateCommunity();
await migrateBeta();
await migrateOnboarding();
await migrateProfileTiming();
await migratePlatformSettings();
await migrateCrm();
await migrateMobileSpace();
await withMoneyMode("test",()=>migrateMonetization());
await withMoneyMode("live",()=>migrateMonetization());
await migrateLegal();
await migrateChangelog();
await migrateDiscordTickets();
  await migrateDiscordCommunity();
  await migrateDiscordAccounts();
  await migrateDiscordDm();
  await backfillDiscordDm();
  await migratePayoutTests();
await migrateBlog();
await migrateMemberUI();
console.log("Base Relais initialisée.");
process.exit(0);
