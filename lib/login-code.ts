import { MAIL_FROM } from "./email-templates";
import { createMailTransport } from "./mail-transport";

/** Durée de vie du code, en minutes (lib/auth.ts). */
export const LOGIN_CODE_MINUTES = 10;
export function loginCodeMail(code: string) {
  if (!/^\d{6}$/.test(code)) throw Error("Code invalide.");
  const subject = `${code} — ton code Mentora`;
  const text = `Ton code de connexion Mentora : ${code}\n\nIl est valable ${LOGIN_CODE_MINUTES} minutes et ne sert qu’une fois. Ne le donne à personne : l’équipe Mentora ne te le demandera jamais.\n\nTu n’as rien demandé ? Ignore cet e-mail, personne ne peut entrer sans ce code.\n\nL’équipe Mentora`;
  const html = `<!doctype html><html lang="fr"><body style="margin:0;background:#0b0612;color:#f7f3ff;font-family:Arial,sans-serif;padding:24px"><main style="max-width:560px;margin:auto;background:#181020;border:1px solid #513069;border-radius:24px;padding:28px"><p style="font-size:24px;font-weight:bold;color:#b75cf8">Mentora</p><h1 style="font-size:25px">Ton code de connexion</h1><p style="margin:26px 0;font-size:38px;font-weight:bold;letter-spacing:8px;color:#fff">${code}</p><p style="line-height:1.7">Il est valable <strong>${LOGIN_CODE_MINUTES} minutes</strong> et ne sert qu’une fois. Ne le donne à personne : l’équipe Mentora ne te le demandera jamais.</p><p style="line-height:1.7;color:#c3b6cf">Tu n’as rien demandé ? Ignore cet e-mail, personne ne peut entrer sans ce code.</p><p>L’équipe Mentora 💜</p></main></body></html>`;
  return { subject, text, html };
}
export async function sendLoginCode({ email, otp, type }: { email: string; otp: string; type: string }) {
  // Seule la connexion passe par un code : le mot de passe oublié garde son lien (lib/password-reset.ts).
  if (type !== "sign-in") return;
  const transport = createMailTransport();
  try {
    const result = await transport.sendMail({
      from: { name: "Mentora", address: MAIL_FROM },
      replyTo: MAIL_FROM,
      to: email,
      ...loginCodeMail(otp),
      disableFileAccess: true,
      disableUrlAccess: true,
    });
    if (!result.accepted.length) throw Error("Envoi du code indisponible.");
  } finally { transport.close(); }
}
