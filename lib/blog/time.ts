export function parisInput(iso: string) {
  const parts = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Paris",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(iso));
  return parts.replace(" ", "T");
}
export function parisToUTC(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value))
    throw Error("Choisis une date et une heure de Paris valides.");
  const candidates = [60, 120]
    .map((offset) => new Date(Date.parse(value + "Z") - offset * 60000))
    .filter(
      (d) =>
        Number.isFinite(d.getTime()) && parisInput(d.toISOString()) === value,
    );
  if (candidates.length !== 1)
    throw Error(
      candidates.length
        ? "Cette heure est ambiguë lors du changement d’heure. Choisis une autre heure."
        : "Cette heure n’existe pas en Europe/Paris.",
    );
  return candidates[0].toISOString();
}
