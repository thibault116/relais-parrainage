import { after } from "next/server";
import { welcomeTick } from "@/lib/discord-community/welcome-sync";
export const maxDuration = 60;
export const dynamic = "force-dynamic";
export function GET() {
  after(welcomeTick);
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
