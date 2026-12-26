"use client";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { authClient } from "@/lib/auth-client";
// Chargé seulement pour les membres connectés : les visiteurs ne téléchargent rien.
const PepiteCompanion = dynamic(() => import("./companion").then((m) => m.PepiteCompanion), { ssr: false });
export function PepiteGate() {
  const { data: session } = authClient.useSession(), [ready, setReady] = useState(false);
  useEffect(() => setReady(window.name !== "mentora-demo"), []);
  return session && ready ? <PepiteCompanion /> : null;
}
