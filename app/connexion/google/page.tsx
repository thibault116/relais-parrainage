import type { Metadata } from "next";
import { GoogleReturn } from "../../components/google-return";
export const metadata: Metadata = { title: "Connexion avec Google — Mentora", robots: { index: false, follow: false }, referrer: "no-referrer" };
export default function Page() { return <GoogleReturn />; }
