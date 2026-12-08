import {moneyMode,salesVersion} from "@/lib/monetization/mode";
import { user, json } from "@/lib/http";
import {commerceActor} from "@/lib/monetization/access";
import { query } from "@/lib/monetization/db";
import {rechargeOffers,creditSeasons} from "@/lib/monetization/catalog";
import {creditSeasonAt} from "@/lib/monetization/black-friday";
export async function GET(r: Request) {
  const u = await user(r);
  if (!u)
    return json({ error: "Connecte-toi pour consulter les offres." }, 401);
  const actor=await commerceActor(u);
  if(!actor)return json({error:"Offres indisponibles."},403);
  const season=creditSeasonAt();
  return json({offers:rechargeOffers.filter(p=>p.season===season),seasons:creditSeasons.filter(s=>s.id===season),mode:moneyMode(),salesVersion:salesVersion()});
}
