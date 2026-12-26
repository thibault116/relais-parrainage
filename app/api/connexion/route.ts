import { json } from "@/lib/http";
import { socialLogins } from "@/lib/social-login";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export function GET() { return json(socialLogins()); }
