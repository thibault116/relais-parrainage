"use client";
import {useRolePreview} from "./role-preview";
import { useEffect, useState } from "react";
export function useOwnerBilling(enabled: boolean) {
  const preview=useRolePreview();
  const [data, setData] = useState<{ plan: string; balance: number } | null>(
    null,
  );
  useEffect(() => {
    if (!enabled || preview) {
      setData(null);
      return;
    }
    let live = true;
    const load = () =>
      fetch("/api/admin/monetization/summary", { cache: "no-store" })
        .then(async (r) => {
          if (r.ok && live) setData(await r.json());
        })
        .catch(() => {});
    void load();
    const timer = setInterval(load, 30000);
    window.addEventListener("focus", load);
    window.addEventListener("mentora-billing-updated", load);
    return () => {
      live = false;
      clearInterval(timer);
      window.removeEventListener("focus", load);
      window.removeEventListener("mentora-billing-updated", load);
    };
  }, [enabled,preview]);
  return enabled ? preview ? {plan:"credits",balance:0} : data : null;
}
export function OwnerPlanBadge({enabled}:{enabled:boolean}){const d=useOwnerBilling(enabled);return d?<span className="owner-plan-badge">{d.balance.toLocaleString("fr-FR")} crédits</span>:null;}
