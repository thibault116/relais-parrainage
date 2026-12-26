"use client";
// Espace administrateur → Atelier (compte principal uniquement).
import { ChartNoAxesColumn, ListChecks, ShieldCheck } from "lucide-react";
import { Espace, useOnglet, type Onglet } from "./atelier-nav";
import { Checklist } from "./checklist";
import { FunnelView } from "./funnel-view";
import { SecurityView } from "./security-view";
const tabs: readonly Onglet<"verifier" | "securite" | "mesure">[] = [["verifier", "À vérifier", ListChecks], ["securite", "Sécurité", ShieldCheck], ["mesure", "Mesure", ChartNoAxesColumn]];
export function Atelier() {
  const [tab, open] = useOnglet(tabs);
  return (
    <Espace title="Atelier" intro="Les nouveautés à tester, les alertes et les chiffres. Toi seul y as accès." tabs={tabs} tab={tab} onTab={open}>
      {tab === "verifier" ? <Checklist /> : tab === "securite" ? <SecurityView /> : <FunnelView />}
    </Espace>
  );
}
