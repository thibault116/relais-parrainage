// UX v2 (conseils UI/UX des vidéos) : en test, réservé à l'appareil du propriétaire.
// Activé seulement quand le compte propriétaire s'est connecté sur cet appareil (clé posée
// par PremiumWorkspace) et que la bascule « Avant / Après » du parcours est sur « Après ».
"use client";
import { useEffect, useState } from "react";

export const OWNER_DEVICE_KEY = "mentora-owner-ui";
export const UX2_KEY = "mentora-ux2";
export const UX2_EVENT = "mentora-ux2-change";

export function ownerDevice() {
  try {
    return localStorage.getItem(OWNER_DEVICE_KEY) === "1";
  } catch {
    return false;
  }
}

export function ux2Wanted() {
  try {
    return ownerDevice() && localStorage.getItem(UX2_KEY) !== "off";
  } catch {
    return false;
  }
}

export function ux2On() {
  return typeof document !== "undefined" && document.documentElement.dataset.ux2 === "on";
}

/** Applique l'état voulu sur <html data-ux2> et prévient les composants. */
export function applyUx2() {
  if (typeof document === "undefined") return;
  const on = ux2Wanted();
  const root = document.documentElement;
  if (on) root.dataset.ux2 = "on";
  else delete root.dataset.ux2;
  window.dispatchEvent(new Event(UX2_EVENT));
}

export function setUx2(on: boolean) {
  try {
    localStorage.setItem(UX2_KEY, on ? "on" : "off");
  } catch {}
  applyUx2();
}

/** true quand la version « Après » est active sur cet appareil. */
export function useUx2() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const sync = () => setOn(ux2On());
    sync();
    window.addEventListener(UX2_EVENT, sync);
    return () => window.removeEventListener(UX2_EVENT, sync);
  }, []);
  return on;
}

/** Point 9 : messages d'erreur vagues remplacés par une consigne claire. */
export const helpfulErrors: Record<string, string> = {
  "Une erreur est survenue.":
    "Ça n’a pas fonctionné. Vérifie ta connexion internet, puis réessaie. Si ça continue, écris-nous sur le Discord.",
  "Une erreur est survenue. Réessaie.":
    "Ça n’a pas fonctionné. Vérifie ta connexion internet, puis réessaie. Si ça continue, écris-nous sur le Discord.",
  "Envoi impossible.":
    "Ton message n’est pas parti. Vérifie ta connexion, puis appuie à nouveau sur Envoyer.",
  "Transmission impossible.":
    "L’envoi n’a pas abouti. Vérifie ta connexion, puis réessaie.",
  "Enregistrement impossible.":
    "Tes modifications ne sont pas enregistrées. Vérifie ta connexion, puis réessaie.",
  "Erreur de sauvegarde":
    "Tes modifications ne sont pas enregistrées. Vérifie ta connexion, puis réessaie.",
  "Chargement impossible.":
    "Impossible d’afficher ces informations pour l’instant. Vérifie ta connexion, puis recharge la page.",
  "Erreur de chargement.":
    "Impossible d’afficher ces informations pour l’instant. Vérifie ta connexion, puis recharge la page.",
  "Lecture impossible.":
    "Impossible d’afficher ce contenu pour l’instant. Vérifie ta connexion, puis recharge la page.",
  "Action impossible.":
    "Cette action n’a pas abouti. Réessaie dans un instant ; si ça bloque encore, écris-nous sur le Discord.",
  "Opération impossible.":
    "Cette action n’a pas abouti. Réessaie dans un instant ; si ça bloque encore, écris-nous sur le Discord.",
  "Changement impossible.":
    "Le changement n’a pas été pris en compte. Réessaie dans un instant.",
  "Connexion impossible. Réessaie.":
    "Connexion impossible. Vérifie ta connexion internet, puis réessaie.",
  "Import impossible.":
    "Le fichier n’a pas pu être importé. Vérifie son format (photo JPG ou PNG), puis réessaie.",
};

/** Point 12 : message de réussite selon l'action envoyée au serveur. */
export function successMessage(path: string, method: string, body: unknown): string | null {
  const action =
    body && typeof body === "object" && "action" in body ? String((body as { action: unknown }).action) : "";
  if (path === "/api/messages" && method === "POST") {
    return (
      {
        send: "Message envoyé ✓",
        connect: "Demande de contact envoyée ✓",
        unsend: "Message retiré ✓",
        clear: "Conversation supprimée ✓",
        accept: "Demande acceptée ✓",
        decline: "Demande refusée",
        block: "Membre bloqué ✓",
        unblock: "Membre débloqué ✓",
        pin: "Épinglage mis à jour ✓",
      } as Record<string, string>
    )[action] ?? null;
  }
  if (path === "/api/mobile" && method === "POST") {
    return ({ bookmark: "Favoris mis à jour ✓", note: "Note enregistrée ✓" } as Record<string, string>)[action] ?? null;
  }
  if (path === "/api/me" && (method === "PUT" || method === "PATCH")) return "Profil enregistré ✓";
  if (path === "/api/onboarding" && method !== "GET") return "Profil enregistré ✓";
  if (/^\/api\/profile-(photo|banner|biography|flex)/.test(path) && method !== "GET") return "Profil mis à jour ✓";
  if (path === "/api/mentor-portfolio" && method !== "GET") return "Portfolio enregistré ✓";
  if (path === "/api/follows") return method === "DELETE" ? "Tu ne suis plus ce membre" : method === "POST" ? "Tu suis ce membre ✓" : null;
  if (path === "/api/settings" && method !== "GET") return "Réglages enregistrés ✓";
  if (path === "/api/email-preferences" && method !== "GET") return "Préférences e-mail enregistrées ✓";
  if (path === "/api/reports" && method === "POST") return "Signalement envoyé ✓";
  if (path === "/api/suggestions" && method === "POST") return "Merci, ton retour est envoyé ✓";
  if (path === "/api/tasks" && method !== "GET") return "Tâche enregistrée ✓";
  return null;
}
