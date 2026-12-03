"use client";
import { useCallback, useEffect, useState } from "react";
import { dmCategories } from "@/lib/discord-dm-options";
import { SITE_ORIGIN } from "@/lib/site";
import { useFeature } from "./beta";
import { DiscordLogo } from "./discord-logo";
import { usePlatformSettings } from "./platform-settings";
import { useRolePreview } from "./role-preview";
type Data = {
  linked: boolean;
  account: { status: string } | null;
  dm: { enabled: boolean; muted: string[]; member: boolean | null; blocked: boolean };
};
async function call(body?: unknown) {
  const r = await fetch("/api/discord-account", {
    cache: "no-store",
    signal: AbortSignal.timeout(55000),
    ...(body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}),
  });
  const d = await r.json();
  if (!r.ok) throw Error(d.error || "Impossible de modifier les notifications Discord.");
  return d as Data;
}
export function DiscordDmSettings() {
  const own = !useRolePreview(),
    feature = useFeature("discordAccount"),
    { discordUrl } = usePlatformSettings();
  const [data, setData] = useState<Data | null>(null),
    [busy, setBusy] = useState(false),
    [notice, setNotice] = useState(""),
    [error, setError] = useState("");
  const load = useCallback(() => {
    call().then(setData).catch(() => {});
  }, []);
  useEffect(() => {
    if (!own || !feature) return;
    load();
    window.addEventListener("mentora-discord-synced", load);
    return () => window.removeEventListener("mentora-discord-synced", load);
  }, [own, feature, load]);
  if (!own || !feature || !data) return null;
  const { dm } = data;
  const linked = data.linked && data.account?.status !== "revoked";
  async function run(body: unknown, done: string) {
    setBusy(true);
    setNotice("");
    setError("");
    try {
      setData(await call(body));
      setNotice(done);
    } catch (e) {
      setError((e as Error).message);
      load();
    } finally {
      setBusy(false);
    }
  }
  const save = (enabled: boolean, muted: string[]) => run({ action: "dm", enabled, muted }, "Préférences enregistrées.");
  return (
    <section className="verification-panel discord-dm-settings">
      <h2>
        <DiscordLogo /> Notifications en message privé
      </h2>
      {!linked ? (
        <>
          <p>Relie ton compte Discord pour recevoir tes notifications en message privé du bot Mentora.</p>
          <a className="btn" href={`${SITE_ORIGIN}/api/discord-account/connect`}>
            Relier mon compte Discord
          </a>
        </>
      ) : (
        <>
          <p>Le bot Mentora t’envoie tes notifications en message privé, avec un aperçu du contenu.</p>
          {dm.member === false && (
            <p className="info-box">
              Rejoins le serveur Mentora pour recevoir ces messages.{" "}
              <a href={discordUrl} target="_blank" rel="noopener noreferrer">
                Rejoindre le Discord
              </a>
            </p>
          )}
          {dm.blocked && dm.member !== false && (
            <p className="info-box" role="alert">
              Discord a refusé le dernier message. Dans Discord, ouvre les paramètres de confidentialité du serveur Mentora et autorise les messages privés, puis envoie un test.
            </p>
          )}
          <label className="email-choice">
            <input type="checkbox" checked={dm.enabled} disabled={busy} onChange={(e) => void save(e.target.checked, dm.muted)} />
            Recevoir mes notifications sur Discord
          </label>
          {dm.enabled && (
            <fieldset className="discord-dm-choices" disabled={busy}>
              <legend>Ce que je reçois</legend>
              {dmCategories.map((c) => (
                <label className="email-choice" key={c.id}>
                  <input
                    type="checkbox"
                    checked={!dm.muted.includes(c.id)}
                    onChange={(e) => void save(true, e.target.checked ? dm.muted.filter((k) => k !== c.id) : [...dm.muted, c.id])}
                  />
                  {c.label}
                </label>
              ))}
            </fieldset>
          )}
          <button
            className="btn secondary"
            disabled={busy || !dm.enabled}
            onClick={() => void run({ action: "dm-test" }, "Message envoyé. Regarde tes messages privés Discord.")}
          >
            Envoyer un message de test
          </button>
        </>
      )}
      {notice && <p role="status">{notice}</p>}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </section>
  );
}
