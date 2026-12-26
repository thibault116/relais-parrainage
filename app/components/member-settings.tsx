"use client";
import { useState, useEffect, type ReactNode, type FormEvent } from "react";
import { DiscordAccountSettings } from "./discord-account";
import { LoginMethods } from "./login-methods";
import { DiscordDmSettings } from "./discord-dm-settings";
import { DiscordLogo } from "./discord-logo";
import { useFeature } from "./beta";
import { useOwnerPreview } from "./owner-preview";
import { BinoVisible } from "./pepite/bino-visible";
import { LegalLinks } from "./legal-links";
import { authClient } from "@/lib/auth-client";
import { AppearanceSettings } from "./appearance";
import { MentorPortfolio } from "./mentor-portfolio";
import { PasswordInput, SoundSettings } from "./lab/lab-core";
import { PushSettings } from "./push-settings";
import { InstallMentora } from "./pwa";
import { EmailPreferences } from "./emails";
import { useLanguage, t } from "./language";
export function MemberSettings({
  dedicated = false,
  initialSection = "general",
  mentor = false,
  onVerificationChange,
  renderMenus,
  administration,
}: {
  dedicated?: boolean;
  renderMenus?: (query: string) => ReactNode;
  administration?: ReactNode;
  initialSection?: string;
  mentor?: boolean;
  onVerificationChange: () => Promise<void>;
}) {
  const ownerPreview = useOwnerPreview();
  const discordFeature=useFeature("discordAccount");
  const { language, changeLanguage } = useLanguage();
  const [search, setSearch] = useState("");
  const normalized = search
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
  const [section, setSection] = useState(initialSection);
  useEffect(() => setSection(initialSection), [initialSection]);
  useEffect(() => {
    const change = (e: Event) => setSection((e as CustomEvent<string>).detail);
    window.addEventListener("mentora-settings-section", change);
    return () => window.removeEventListener("mentora-settings-section", change);
  }, []);
  return (
    <div className="member-settings">
      <h1 className="compact-page-title">
        {t(
          dedicated
            ? {
                general: "Général",
                discord: "Compte Discord",
                security: "Sécurité",
                notifications: "Notifications",
                verification: ownerPreview?"Paramètres":"Finaliser mon profil",
              }[section] || "Paramètres"
            : "Paramètres",
        )}
      </h1>
      {!dedicated && (
        <label className="menu-search">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("Rechercher un menu ou un paramètre")}
            aria-label={t("Rechercher un menu ou un paramètre")}
          />
        </label>
      )}
      {!dedicated && (
        <nav
          className="settings-sections"
          aria-label={t("Sections des paramètres")}
        >
          {[
            ["general", "Général"],
            ["security", "Sécurité"],
            ...(discordFeature?[["discord","Compte Discord"]]:[]),
            ["notifications", "Notifications"],
            ["menus", "Menus et aide"],
            ...(administration ? [["administration", "Administration"]] : []),
            ...(false ? [["verification", "Finaliser mon profil"]] : []),
          ]
            .filter(
              ([id, label]) =>
                !normalized ||
                (
                  label +
                  " " +
                  ({
                    general:
                      "langue anglais français apparence sombre clair néon son sons bruit installer application bino mascotte masquer",
                    security: "mot de passe password sécurité",
                    notifications: "email push notification",
                    verification:
                      "finaliser profil parrain biographie images photos confiance",
                  }[id] || "")
                )
                  .normalize("NFD")
                  .replace(/[\u0300-\u036f]/g, "")
                  .toLowerCase()
                  .includes(normalized),
            )
            .map(([id, label]) => (
              <button
                key={id}
                className={section === id ? "selected" : ""}
                aria-pressed={section === id}
                onClick={() => {
                  setSection(id);
                  setSearch("");
                }}
              >
                {id === "discord" && <DiscordLogo size={17} />}
                {t(label)}
              </button>
            ))}
        </nav>
      )}
      {!dedicated && normalized && renderMenus?.(search)}
      {!normalized && section === "administration" && administration}
      {!dedicated && !normalized && section === "menus" && renderMenus?.("")}
      {!normalized && section === "general" && (
        <>
          <section className="verification-panel">
            <h2>{t("Langue du site")}</h2>
            <label>
              {t("Langue d’affichage")}
              <select
                value={language}
                onChange={(e) => {
                  const url = new URL(window.location.href);
                  url.searchParams.set("profileTab", "appearance");
                  url.hash = "profile";
                  window.history.replaceState(null, "", url);
                  changeLanguage(e.target.value === "en" ? "en" : "fr");
                }}
              >
                <option value="fr">Français</option>
                <option value="en">English</option>
              </select>
            </label>
            <p className="small-text">
              {t(
                "Ce choix est conservé sur cet appareil. Les messages des membres restent dans leur langue d’origine.",
              )}
            </p>
          </section>
          <DiscordAccountSettings />
          <AppearanceSettings />
          <SoundSettings />
          <BinoVisible />
          <InstallMentora />
          {<section className="verification-panel">
            <h2>Informations légales et droits</h2>
            <LegalLinks />
          </section>}
        </>
      )}
      {!normalized && section === "discord" && <><DiscordAccountSettings showTitle={false}/><DiscordDmSettings/></>}
      {!normalized && section === "security" && <><LoginMethods /><PasswordSettings /></>}
      {!normalized && section === "notifications" && (
        <>
          <PushSettings />
          <DiscordDmSettings />
          <EmailPreferences />
        </>
      )}
      {!normalized &&
        section === "verification" && !ownerPreview &&
        (mentor ? (
          <MentorPortfolio editing />
        ) : (
          <section className="verification-panel">
            <h2>{t("Finaliser mon profil")}</h2>
            <p>{t("Cet espace concerne uniquement les profils parrains.")}</p>
          </section>
        ))}
    </div>
  );
}
function PasswordSettings() {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [success, setSuccess] = useState("");
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const form = e.currentTarget,
      data = new FormData(form);
    const currentPassword = String(data.get("currentPassword") || ""),
      newPassword = String(data.get("newPassword") || "");
    setError("");
    setSuccess("");
    if (newPassword !== data.get("confirmPassword")) {
      setError("Les nouveaux mots de passe ne correspondent pas.");
      return;
    }
    if (newPassword === currentPassword) {
      setError("Choisis un mot de passe différent de l’ancien.");
      return;
    }
    setBusy(true);
    try {
      const result = await authClient.changePassword(
        {
          currentPassword,
          newPassword,
          revokeOtherSessions: data.get("revoke") === "on",
        },
        { signal: AbortSignal.timeout(20000) },
      );
      if (result.error) {
        setError(
          result.error.code === "INVALID_PASSWORD"
            ? "Le mot de passe actuel est incorrect."
            : result.error.status === 429
              ? "Trop de tentatives. Patiente une minute avant de réessayer."
              : result.error.status === 401
                ? "Reconnecte-toi pour modifier ton mot de passe."
                : "Le changement a échoué. Vérifie ton mot de passe actuel et réessaie.",
        );
      } else {
        form.reset();
        setSuccess("Ton mot de passe a été modifié.");
      }
    } catch {
      setError("Connexion impossible. Réessaie dans un instant.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="verification-panel">
      <h2>{t("Changer mon mot de passe")}</h2>
      <p>{t("Utilise un mot de passe unique de 12 à 128 caractères.")}</p>
      <form onSubmit={submit} className="password-settings">
        <label>
          {t("Mot de passe actuel")}
          <PasswordInput
            name="currentPassword"
            autoComplete="current-password"
            required
            maxLength={128}
            disabled={busy}
          />
        </label>
        <label>
          {t("Nouveau mot de passe")}
          <PasswordInput
            fresh
            name="newPassword"
            autoComplete="new-password"
            required
            minLength={12}
            maxLength={128}
            disabled={busy}
          />
        </label>
        <label>
          {t("Confirmer le nouveau mot de passe")}
          <PasswordInput
            name="confirmPassword"
            autoComplete="new-password"
            required
            minLength={12}
            maxLength={128}
            disabled={busy}
          />
        </label>
        <label className="email-choice">
          <input name="revoke" type="checkbox" defaultChecked disabled={busy} />
          {t("Déconnecter mes autres appareils")}
        </label>
        {error && (
          <p className="error" role="alert">
            {t(error)}
          </p>
        )}
        {success && <p role="status">{t(success)}</p>}
        <button className="btn" disabled={busy}>
          {t(busy ? "Modification…" : "Modifier mon mot de passe")}
        </button>
      </form>
    </section>
  );
}
