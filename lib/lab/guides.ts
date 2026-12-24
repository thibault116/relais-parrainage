import { guideDocument } from "../guides";
/** Images d'un guide montrées dans son extrait public, par ordre d'apparition dans le guide. Les autres restent réservées aux membres. */
export const guidePictures: Record<string, number[]> = { "materiel-indispensable": [1, 2, 5, 7, 9, 12], "photos-et-annonces": [1, 2] };
export async function guidePicture(slug: string, index: number) {
  if (!guidePictures[slug]?.includes(index)) return null;
  const guide = await guideDocument(slug);
  const found = guide && [...guide.html.matchAll(/<img\b[^>]*\bsrc="data:(image\/(?:jpeg|png|webp));base64,([^"]+)"/gi)][index];
  return found ? { type: found[1], bytes: Buffer.from(found[2], "base64") } : null;
}
