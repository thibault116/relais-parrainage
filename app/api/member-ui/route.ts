import { user, guard, json } from "@/lib/http";
import {
  memberUIActor,
  memberUIPreferences,
  saveMemberUI,
} from "@/lib/member-ui/store";
export const runtime = "nodejs";
export async function GET(r: Request) {
  const u = await user(r);
  if (!(await memberUIActor(u?.id)))
    return json({ error: "Accès refusé." }, 403);
  return json(await memberUIPreferences(u!.id));
}
export async function PUT(r: Request) {
  const u = await user(r);
  if (!(await memberUIActor(u?.id)))
    return json({ error: "Accès refusé." }, 403);
  const denied = await guard(r);
  if (denied) return denied;
  try {
    return json(await saveMemberUI(u!.id, await r.json()));
  } catch {
    return json({ error: "Préférences non enregistrées." }, 400);
  }
}
