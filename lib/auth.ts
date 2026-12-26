import { deleteLabMember } from "./lab/store";
import {SITE_ORIGIN,LEGACY_SITE_ORIGINS} from "./site";
import { sendPasswordReset } from "./password-reset";
import { deleteMobileMember } from "./mobile-space";
import { deleteSuggestions } from "./suggestions";
import { deleteProfilePhoto } from "./profile-photo";
import { deleteUserProofs } from "./proof-storage";
import { betterAuth } from "better-auth";
import { emailOTP } from "better-auth/plugins/email-otp";
import { LOGIN_CODE_MINUTES, sendLoginCode } from "./login-code";
import { discordMember, discordRedirect, socialLogins } from "./social-login";
import { nextCookies } from "better-auth/next-js";
import { database, query } from "./db";
function createAuth() {
  if (process.env.VERCEL && !process.env.BETTER_AUTH_SECRET)
    throw new Error("BETTER_AUTH_SECRET manquant.");
  const social = socialLogins();
  return betterAuth({
    database: database(),
    secret:
      process.env.BETTER_AUTH_SECRET ||
      "local-development-only-relais-keep-out-of-production",
    baseURL: process.env.VERCEL_ENV === "production" ? SITE_ORIGIN : process.env.BETTER_AUTH_URL || "http://localhost:3000",
    trustedOrigins: [SITE_ORIGIN, ...LEGACY_SITE_ORIGINS],
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 12,
      maxPasswordLength: 128,
      resetPasswordTokenExpiresIn: 30 * 60,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: sendPasswordReset,
    },
    // Les jetons Discord ou Google ne sont jamais gardés en clair.
    account: { encryptOAuthTokens: true },
    socialProviders: {
      ...(social.discord ? { discord: {
        clientId: process.env.DISCORD_TICKET_APPLICATION_ID!,
        clientSecret: process.env.DISCORD_OAUTH_CLIENT_SECRET!,
        redirectURI: discordRedirect,
        mapProfileToUser: discordMember,
      } } : {}),
      ...(social.google ? { google: {
        clientId: process.env.GOOGLE_CLIENT_ID!,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
        prompt: "select_account" as const,
        mapProfileToUser: () => ({ image: undefined }),
      } } : {}),
    },
    rateLimit: {
      enabled: true,
      storage: "database",
      window: 60,
      max: 30,
      customRules: {
        "/sign-in/email": { window: 60, max: 5 },
        "/sign-up/email": { window: 60, max: 5 },
        "/request-password-reset": { window: 60, max: 3 },
        "/reset-password": { window: 60, max: 5 },
      },
    },
    user: {
      deleteUser: {
        enabled: true,
        beforeDelete: async (user) => {
          await deleteMobileMember(user.id);
          await deleteLabMember(user.id);
          await query("DELETE FROM discord_account_flows WHERE user_id=$1",[user.id]);
          await query("DELETE FROM discord_account_links WHERE user_id=$1",[user.id]);
          await query("DELETE FROM discord_dm_settings WHERE user_id=$1",[user.id]);
          await query("DELETE FROM beta_preferences WHERE user_id=$1", [
            user.id,
          ]);
          await query(
            "DELETE FROM community_mentions WHERE user_id=$1 OR message_id IN (SELECT id FROM community_messages WHERE author_id=$1)",
            [user.id],
          );
          await query("DELETE FROM community_reads WHERE user_id=$1", [user.id]);
          await query("DELETE FROM community_messages WHERE author_id=$1", [
            user.id,
          ]);
          await query("DELETE FROM push_outbox WHERE user_id=$1", [user.id]);
          await query("DELETE FROM push_subscriptions WHERE user_id=$1", [
            user.id,
          ]);
          await query("DELETE FROM push_preferences WHERE user_id=$1", [
            user.id,
          ]);
          await query("DELETE FROM crm_sales WHERE owner_id=$1", [user.id]);
          await query("DELETE FROM crm_connections WHERE owner_id=$1", [
            user.id,
          ]);
          await query("DELETE FROM email_outbox WHERE user_id=$1", [user.id]);
          await query("DELETE FROM email_preferences WHERE user_id=$1", [
            user.id,
          ]);
          await query("DELETE FROM member_activity WHERE user_id=$1", [
            user.id,
          ]);
          await query("DELETE FROM onboarding_answers WHERE user_id=$1", [
            user.id,
          ]);
          await query("DELETE FROM onboarding_confirmations WHERE user_id=$1", [
            user.id,
          ]);
          await deleteUserProofs(user.id);
          await deleteSuggestions(user.id);
          await deleteProfilePhoto(user.id);
          await query(
            "DELETE FROM follows WHERE follower_id=$1 OR followed_id=$1",
            [user.id],
          );
          await query("DELETE FROM verifications WHERE user_id=$1", [user.id]);

          await query(
            "DELETE FROM accompaniments WHERE beginner_id=$1 OR mentor_id=$1",
            [user.id],
          );
          await query("DELETE FROM profiles WHERE user_id=$1", [user.id]);
        },
      },
    },
    plugins: [
      emailOTP({
        otpLength: 6,
        expiresIn: LOGIN_CODE_MINUTES * 60,
        allowedAttempts: 5,
        storeOTP: "hashed",
        rateLimit: { window: 60, max: 5 },
        sendVerificationOTP: sendLoginCode,
      }),
      nextCookies(),
    ],
  });
}
let instance: ReturnType<typeof createAuth> | undefined;
export function getAuth() {
  return (instance ??= createAuth());
}
