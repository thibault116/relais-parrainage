import sharp from "sharp";
import { saveProof, deleteProof, readProof } from "../proof-storage";
import { query } from "../db";
import { imageIsUsed, transaction } from "./store";
export async function addBlogImage(bytes: Buffer, alt: string) {
  if (!bytes.length || bytes.length > 3800000)
    throw Error("Choisis une image de moins de 3,8 Mo.");
  const input = sharp(bytes, { limitInputPixels: 40000000, failOn: "warning" }),
    meta = await input.metadata();
  if (!["jpeg", "png", "webp", "gif", "avif"].includes(meta.format || ""))
    throw Error("Formats acceptés : JPG, PNG, WebP, GIF et AVIF.");
  const result = await input
    .rotate()
    .resize({
      width: 2000,
      height: 2000,
      fit: "inside",
      withoutEnlargement: true,
    })
    .webp({ quality: 85 })
    .toBuffer({ resolveWithObject: true });
  const id = crypto.randomUUID(),
    path = await saveProof("blog-" + id, result.data, "image/webp");
  try {
    await query(
      "INSERT INTO blog_images(id,stored_path,mime,width,height,alt,created_at) VALUES($1,$2,$3,$4,$5,$6,$7)",
      [
        id,
        path,
        "image/webp",
        result.info.width,
        result.info.height,
        alt.slice(0, 250),
        new Date().toISOString(),
      ],
    );
  } catch (e) {
    await deleteProof(path).catch(() => {});
    throw e;
  }
  return {
    id,
    url: `/api/blog/images/${id}`,
    width: result.info.width,
    height: result.info.height,
    alt: alt.slice(0, 250),
  };
}
export async function listBlogImages() {
  return (
    await query(
      "SELECT id,width,height,alt,created_at FROM blog_images ORDER BY created_at DESC LIMIT 300",
    )
  ).map((r) => ({ ...r, url: `/api/blog/images/${r.id}` }));
}
export async function removeBlogImage(id: string) {
  return transaction(async (q) => {
    if (await imageIsUsed(id, q))
      throw Error(
        "Cette image est utilisée dans un article ou un brouillon. Remplace-la avant de la supprimer.",
      );
    const [r] = await q("SELECT stored_path FROM blog_images WHERE id=$1", [
      id,
    ]);
    if (r) {
      await deleteProof(String(r.stored_path));
      await q("DELETE FROM blog_images WHERE id=$1", [id]);
    }
  });
}
export { readProof };
