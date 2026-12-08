// Pièces jointes des messageries : photos et messages vocaux, reconnus par leur contenu (jamais par le nom du fichier).
export const CHAT_MEDIA_MAX = 4_000_000;
const IMAGE_BRANDS = ["heic", "heix", "hevc", "hevx", "mif1", "msf1", "avif", "avis"];
export function detectChatMedia(b: Buffer): { mime: string; kind: "photo" | "audio" } | null {
  if (b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return { mime: "image/png", kind: "photo" };
  if (b[0] === 255 && b[1] === 216 && b[2] === 255) return { mime: "image/jpeg", kind: "photo" };
  if (b.subarray(0, 4).toString() === "RIFF" && b.subarray(8, 12).toString() === "WEBP") return { mime: "image/webp", kind: "photo" };
  if (["GIF87a", "GIF89a"].includes(b.subarray(0, 6).toString())) return { mime: "image/gif", kind: "photo" };
  if (b.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]))) return { mime: "audio/webm", kind: "audio" };
  if (b.subarray(0, 4).toString() === "OggS") return { mime: "audio/ogg", kind: "audio" };
  if (b.subarray(4, 8).toString() === "ftyp" && !IMAGE_BRANDS.includes(b.subarray(8, 12).toString())) return { mime: "audio/mp4", kind: "audio" };
  return null;
}
/** Texte affiché dans les aperçus pour un vocal, avec sa durée (ex. « Message vocal · 0:12 »). */
export function voiceLabel(raw: string) {
  const m = /(\d{1,2}):(\d{2})/.exec(raw);
  return m ? `Message vocal · ${Number(m[1])}:${m[2]}` : "Message vocal";
}
