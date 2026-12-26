"use client";
import { useState } from "react";
import { MoveHorizontal } from "lucide-react";
const picture = (guide: string, n: number) => `/api/guide-image?guide=${guide}&n=${n}`;
const photos = "photos-et-annonces",
  gear = "materiel-indispensable";
/** Les 11 plateformes prises en charge par Klork (klork.app, 26/12/2026), icônes officielles des applications. */
const platforms = [["vinted", "leboncoin", "ebay", "depop"], ["vestiaire", "whatnot", "beebs"], ["grailed", "tiktok", "deuxememain", "vitesell"]];
/** Une couverture propre à chaque guide, faite avec son contenu. */
export function GuideCover({ slug }: { slug: string }) {
  if (slug === photos) return <span className="gd-cover gd-cover-photos" aria-hidden="true"><img src={picture(photos, 1)} alt="" /><img src={picture(photos, 2)} alt="" /></span>;
  if (slug === gear) return <span className="gd-cover gd-cover-gear" aria-hidden="true">{[1, 9, 12, 7].map((n) => <img key={n} src={picture(gear, n)} alt="" />)}</span>;
  if (slug === "comment-se-sourcer") return <span className="gd-cover gd-cover-source" aria-hidden="true"><i>Brocante</i><i>Friperie</i><i>Vinted</i><i>Grossiste</i></span>;
  if (slug === "vendre-ailleurs-que-vinted") return <span className="gd-cover gd-cover-partout" aria-hidden="true">{platforms.map((row) => <span key={row[0]}>{row.map((n) => <i key={n}><img src={`/plateformes/${n}.png`} alt="" /></i>)}</span>)}</span>;
  return <span className="gd-cover gd-cover-start" aria-hidden="true"><i>0 €</i></span>;
}
const budgets = [
  { label: "0 €", title: "Vends ce qui dort chez toi", steps: ["Sors les vêtements, chaussures et sacs que tu n’utilises plus.", "Demande à ta famille et à tes voisins s’ils veulent vider un placard. Propose de passer.", "Garde une petite réserve et teste quelques achats à l’unité."], sum: "5 vêtements revendus 10 € chacun, c’est 50 € pour commencer." },
  { label: "Un peu d’argent", title: "Achète quelques pièces, une par une", steps: ["Cherche sur Vinted, en friperie et en brocante.", "Choisis chaque pièce : tu découvres ce que tu aimes vendre.", "Regarde ce qui part vraiment avant d’acheter en quantité."], sum: "Pas de lot de 100 pièces tant que tu ne connais pas ton marché." },
];
function Budget() {
  const [i, setI] = useState(0),
    b = budgets[i];
  return (
    <div className="gd-budget">
      <div role="group" aria-label="Ton budget de départ">{budgets.map((x, n) => <button type="button" key={x.label} aria-pressed={n === i} onClick={() => setI(n)}>{x.label}</button>)}</div>
      <div key={i} aria-live="polite"><h3>{b.title}</h3><ul>{b.steps.map((s) => <li key={s}>{s}</li>)}</ul><p>{b.sum}</p></div>
    </div>
  );
}
function Compare() {
  const [x, setX] = useState(50);
  return (
    <figure className="gd-compare" style={{ "--x": `${x}%` } as React.CSSProperties}>
      <div>
        <img src={picture(photos, 2)} alt="Bonne photo : lumière claire, fond neutre, jean bien à plat" />
        <img src={picture(photos, 1)} alt="Mauvaise photo : fond chargé, lumière jaune, jean froissé" />
        <b>À éviter</b><b>À copier</b>
        <i aria-hidden="true"><MoveHorizontal size={22} /></i>
        <input type="range" min={0} max={100} value={x} aria-label="Comparer la mauvaise et la bonne photo" onChange={(e) => setX(Number(e.target.value))} />
      </div>
      <figcaption><span>Fond chargé, lumière jaune, jean froissé.</span><span>Lumière du jour, sol propre, jean bien à plat.</span></figcaption>
    </figure>
  );
}
const shelf: [number, string, string][] = [
  [1, "Deux softbox", "Pour une lumière régulière, même le soir."],
  [2, "Un portant", "Suspends et trie tes vêtements avant les photos."],
  [5, "Un mètre ruban", "Montre la taille réelle : largeur, longueur, entrejambe."],
  [7, "Un rouleau anti-poils", "Poussières et poils disparaissent avant la photo."],
  [9, "Un défroisseur vapeur", "Il enlève les plis des pulls et des chemises."],
  [12, "Une imprimante thermique", "Tes bordereaux en quelques secondes, sans cartouche d’encre."],
];
const sources: [string, string, string][] = [
  ["Brocantes", "Pièces vintage, prix cassés", "Il faut se lever tôt"],
  ["Friperies", "Parfois ×2 ou ×3 sur une trouvaille", "Des prix souvent déjà élevés"],
  ["Vinted", "Presque de tout, choisi à l’unité", "Demande du temps et l’œil"],
  ["Grossistes", "Du volume en une commande", "Arnaques et lots décevants existent"],
];
export function GuidePiece({ slug }: { slug: string }) {
  if (slug === photos) return <Compare />;
  if (slug === gear) return <ul className="gd-gear">{shelf.map(([n, name, use]) => <li key={n}><span><img src={picture(gear, n)} alt="" loading="lazy" /></span><div><b>{name}</b><p>{use}</p></div></li>)}</ul>;
  if (slug === "comment-se-sourcer") return <ul className="gd-sources">{sources.map(([name, good, bad]) => <li key={name}><h3>{name}</h3><p><b>Pour</b>{good}</p><p><b>Contre</b>{bad}</p></li>)}</ul>;
  return <Budget />;
}
