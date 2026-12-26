"use client";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { useOwnerPreview } from "../owner-preview";
// Chargé seulement pour le compte principal : les membres ne téléchargent rien.
const PepiteCompanion = dynamic(() => import("./companion").then((m) => m.PepiteCompanion), { ssr: false });
export function PepiteGate() {
  const owner = useOwnerPreview(), [ready, setReady] = useState(false);
  useEffect(() => setReady(window.name !== "mentora-demo"), []);
  return owner && ready ? <PepiteCompanion /> : null;
}
