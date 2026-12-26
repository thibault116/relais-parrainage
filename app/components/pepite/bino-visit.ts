// La visite guidée racontée par Bino (compte principal pour l'instant).
import type { TourStep } from "../member-ui-tour";
const key = "mentora-bino-visite";
type Role = "beginner" | "mentor";
/** L'atelier choisit la version à essayer, puis ouvre la visite. */
export function askBinoVisit(role: Role) {
  try { sessionStorage.setItem(key, role); } catch {}
  location.assign("/?tuto=1");
}
export function takeBinoVisit(): Role | null {
  try { const role = sessionStorage.getItem(key); sessionStorage.removeItem(key); return role === "beginner" || role === "mentor" ? role : null; } catch { return null; }
}
export const binoSteps = (steps: TourStep[]) => steps.map((s, i) =>
  i === 0 ? { ...s, title: "Salut, moi c’est Bino !", text: "Tout se passe dans 5 onglets : Accueil, Explorer, Messages, Portefeuille et Profil. Je te montre l’essentiel, ça prend une minute." }
  : i === steps.length - 1 ? { ...s, title: "Et voilà, tu connais la maison", text: "Tu peux refaire la visite quand tu veux depuis Accueil → Tutoriel. Une question ? Toutes les réponses sont ici, dans Aide." }
  : s);
