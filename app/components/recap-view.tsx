"use client";
import { useEffect, useMemo, useState } from "react";
import { labSound, memberTools } from "./lab/lab-core";
type Recap = { period: string; year: boolean; name: string; messages: number; chats: number; asked: number; given: number; bought: number; spent: number; follows: number; favourites: number; activeDays: number; streak: number; bars: number[] };
const pad = (n: number) => String(n).padStart(2, "0");
const label = (p: string) => (p.length === 4 ? `Année ${p}` : new Date(`${p}-15`).toLocaleDateString("fr-FR", { month: "long", year: "numeric" }));
export function RecapView() {
  const now = useMemo(() => new Date(), []);
  const [kind, setKind] = useState<"month" | "year">("month"),
    [back, setBack] = useState(0),
    [data, setData] = useState<Recap | null>(null),
    [money, setMoney] = useState(false),
    [error, setError] = useState("");
  const date = kind === "year" ? new Date(now.getFullYear() - back, 0, 1) : new Date(now.getFullYear(), now.getMonth() - back, 1);
  const period = kind === "year" ? String(date.getFullYear()) : `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;
  useEffect(() => {
    let live = true;
    setData(null);
    setError("");
    void memberTools<Recap>(`recap&period=${period}`).then((d) => live && setData(d)).catch((e) => live && setError(e.message));
    return () => { live = false; };
  }, [period]);
  const facts: [string, number][] = data ? [["messages envoyés", data.messages], ["personnes ou conversations", data.chats], ["jours actifs", data.activeDays], ["jours d’affilée au mieux", data.streak], ["aides demandées", data.asked], ["aides données et terminées", data.given], ["nouveaux abonnés", data.follows], ["profils enregistrés", data.favourites], ...(money ? ([["crédits achetés", data.bought], ["crédits utilisés", data.spent]] as [string, number][]) : [])] : [];
  // « 1 messages envoyés » → « 1 message envoyé »
  const one = (label: string, n: number) => (n > 1 ? label : label.replace(/^jours d’affilée/, "jour d’affilée").replace("nouveaux", "nouvel").replace(/(^|\s)(\p{L}{3,}[^su\s])s(?=\s|$)/gu, "$1$2"));
  const shown = facts.filter(([, n]) => n > 0).map(([label, n]) => [one(label, n), n] as [string, number]),
    top = Math.max(1, ...(data?.bars || [1]));
  async function share() {
    if (!data) return;
    const c = document.createElement("canvas");
    c.width = 1080;
    c.height = 1350;
    const g = c.getContext("2d")!;
    await document.fonts.ready;
    g.fillStyle = "#08030b";
    g.fillRect(0, 0, 1080, 1350);
    g.fillStyle = "#883af5";
    g.fillRect(0, 0, 1080, 470);
    g.fillStyle = "#fff";
    g.font = "800 44px Manrope, sans-serif";
    g.fillText("mentora.", 80, 120);
    g.font = "800 92px Manrope, sans-serif";
    g.fillText(label(data.period), 80, 300, 920);
    g.font = "500 40px Manrope, sans-serif";
    g.fillText(`Le bilan de ${data.name}`, 80, 380, 920);
    shown.slice(0, 5).forEach(([text, n], i) => {
      const y = 610 + i * 120;
      g.fillStyle = "#b75cf8";
      g.font = "800 84px Manrope, sans-serif";
      g.fillText(n.toLocaleString("fr-FR"), 80, y);
      const w = Math.max(230, g.measureText(n.toLocaleString("fr-FR")).width + 40);
      g.fillStyle = "#f3f1f5";
      g.font = "500 40px Manrope, sans-serif";
      g.fillText(text, 80 + w, y - 8, 840 - w);
    });
    g.fillStyle = "#a79fb0";
    g.font = "500 32px Manrope, sans-serif";
    g.fillText("www.mentora-resell.app", 80, 1280);
    const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, "image/png"));
    if (!blob) return setError("Image impossible à créer.");
    const file = new File([blob], `bilan-mentora-${data.period}.png`, { type: "image/png" });
    labSound("done");
    try {
      if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) return await navigator.share({ files: [file] });
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  return (
    <div className="recap">
      <div className="recap-switch" role="group" aria-label="Type de bilan">
        <button type="button" aria-pressed={kind === "month"} onClick={() => { setKind("month"); setBack(0); }}>Mensuel</button>
        <button type="button" aria-pressed={kind === "year"} onClick={() => { setKind("year"); setBack(0); }}>Annuel</button>
      </div>
      <header><button type="button" onClick={() => setBack(back + 1)} aria-label="Période précédente">←</button><h1>{label(period)}</h1><button type="button" disabled={!back} onClick={() => setBack(back - 1)} aria-label="Période suivante">→</button></header>
      {error && <p role="alert">{error}</p>}
      {!data && !error && <p role="status">Calcul du bilan…</p>}
      {data && (shown.length ? (
        <>
          <dl>{shown.map(([text, n]) => <div key={text}><dt>{text}</dt><dd>{n.toLocaleString("fr-FR")}</dd></div>)}</dl>
          <figure aria-label={data.year ? "Messages envoyés par mois" : "Messages envoyés par jour"}><div>{data.bars.map((n, i) => <i key={i} style={{ height: `${n ? 8 + (n / top) * 92 : 3}%` }} data-zero={!n || undefined} title={`${data.year ? new Date(2026, i, 1).toLocaleDateString("fr-FR", { month: "long" }) : `${i + 1}`} : ${n}`} />)}</div><figcaption>Messages envoyés, {data.year ? "de janvier à décembre" : "du 1er au dernier jour"}</figcaption></figure>
          <label className="recap-check"><input type="checkbox" checked={money} onChange={(e) => setMoney(e.target.checked)} />Ajouter mes crédits (masqués par défaut)</label>
          <button type="button" className="recap-share" onClick={() => void share()}>Partager l’image de mon bilan</button>
        </>
      ) : <p>Rien à raconter sur cette période. Essaie une autre avec les flèches.</p>)}
    </div>
  );
}
