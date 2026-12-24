export const runtime = "nodejs";
// Mots de passe piratés : seuls les 5 premiers caractères d'une empreinte passent ici, jamais le mot de passe.
export async function GET(request: Request) {
  const prefix = new URL(request.url).searchParams.get("prefix") || "";
  if (!/^[0-9A-F]{5}$/.test(prefix)) return Response.json({ error: "Préfixe invalide." }, { status: 400 });
  try {
    const r = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`, { headers: { "Add-Padding": "true" }, signal: AbortSignal.timeout(4000) });
    if (!r.ok) throw Error();
    return new Response(await r.text(), { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=86400" } });
  } catch {
    return Response.json({ error: "Vérification indisponible." }, { status: 503 });
  }
}
