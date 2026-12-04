import { after } from "next/server";
import { welcomeTick } from "@/lib/discord-community/welcome-sync";
import { outboxTick } from "@/lib/discord-community/composer";
import { runPushWorker } from "@/lib/push";
export const maxDuration = 60;
export const dynamic = "force-dynamic";
let last = 0;
// Retries notifications left pending after a temporary Discord or push outage.
async function retryNotifications() {
  if (process.env.VERCEL_ENV !== "production" || Date.now() - last < 60000) return;
  last = Date.now();
  try { await runPushWorker(); } catch { console.error("PUSH_RETRY_FAILED"); }
}
export function GET() {
  after(welcomeTick);
  after(outboxTick);
  after(retryNotifications);
  return Response.json(
    {
      commit: process.env.VERCEL_GIT_COMMIT_SHA || null,
      environment: process.env.VERCEL_ENV || "local",
      version:
        process.env.VERCEL_DEPLOYMENT_ID ||
        process.env.VERCEL_GIT_COMMIT_SHA ||
        process.env.NEXT_PUBLIC_RELAIS_VERSION,
    },
    {
      headers: {
        "Cache-Control": "no-store, max-age=0",
        "Vercel-CDN-Cache-Control": "no-store",
      },
    },
  );
}
