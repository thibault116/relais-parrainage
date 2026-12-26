import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { getAuth } from "./auth";
import { isCrmOwner } from "./crm";

export const ownerPreviewUserId = cache(async () => {
  const session = await getAuth().api.getSession({ headers: await headers() });
  return session && await isCrmOwner(session.user) ? session.user.id : null;
});

export async function ownerPreviewEnabled() {
  return (await ownerPreviewUserId()) !== null;
}

/** Les anciennes adresses /atelier : introuvables pour tous, sauf pour le compte principal qui arrive dans son espace administrateur. */
export async function versEspace(ecran: string): Promise<never> {
  if (!(await ownerPreviewEnabled())) notFound();
  redirect(`/?mobile=${ecran}&uiTab=profile#workspace`);
}
