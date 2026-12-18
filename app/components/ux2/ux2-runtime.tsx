"use client";
// Comportements globaux de la UX v2 (points 9, 10, 12, 14, 17) + parcours de test privé.
// Rien ne s'exécute tant que <html data-ux2="on"> n'est pas posé (appareil du propriétaire, version « Après »).
import { useEffect, useRef, useState } from "react";
import { applyUx2, helpfulErrors, ownerDevice, successMessage, ux2On, UX2_EVENT } from "./ux2-core";
import { Ux2Tour } from "./ux2-tour";
import "./ux2.css";

type Bubble = { id: number; text: string; x: number; y: number };

function fieldName(el: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement) {
  const label = el.closest("label") ?? (el.id ? document.querySelector(`label[for="${CSS.escape(el.id)}"]`) : null);
  const fromLabel = label
    ? [...label.childNodes]
        .filter((n) => n.nodeType === Node.TEXT_NODE || (n instanceof HTMLElement && !n.matches("input,textarea,select,small,.optional,.hint")))
        .map((n) => n.textContent ?? "")
        .join(" ")
        .replace(/\s+/g, " ")
        .trim()
    : "";
  return fromLabel || el.getAttribute("aria-label") || el.getAttribute("placeholder") || "ce champ";
}

/** Point 9 : message de validation qui dit quoi corriger. */
function validationMessage(el: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement) {
  const v = el.validity;
  const name = `« ${fieldName(el)} »`;
  if (v.valueMissing) return `Remplis ${name} pour continuer.`;
  if (v.typeMismatch && el.type === "email") return "Ajoute une adresse e-mail valide, par exemple prenom@mail.com.";
  if (v.typeMismatch) return `Le format de ${name} n’est pas valide.`;
  if (v.tooShort && "minLength" in el) return `${name} doit faire au moins ${el.minLength} caractères (là, ${el.value.length}).`;
  if (v.tooLong && "maxLength" in el) return `${name} doit faire au plus ${el.maxLength} caractères.`;
  if (v.rangeUnderflow && "min" in el) return `${name} doit être au moins ${el.min}.`;
  if (v.rangeOverflow && "max" in el) return `${name} doit être au plus ${el.max}.`;
  if (v.patternMismatch) return el.title || `Le format de ${name} n’est pas valide. Regarde l’aide sous le champ.`;
  return "";
}

/** Point 10 : pourquoi ce bouton est inactif. */
function disabledReason(btn: HTMLButtonElement) {
  const own = btn.dataset.ux2Reason || btn.title;
  if (own) return own;
  const form = btn.form;
  if (form) {
    const invalid = form.querySelector<HTMLInputElement>("input:invalid, textarea:invalid, select:invalid");
    if (invalid) return validationMessage(invalid) || `Complète « ${fieldName(invalid)} » pour continuer.`;
  }
  if (btn.getAttribute("aria-busy") === "true") return "Patiente, c’est en cours…";
  return "Ce bouton s’activera quand l’étape en cours sera terminée.";
}

const SKIP_TEXT = new Set(["SCRIPT", "STYLE", "TEXTAREA", "INPUT"]);

export function Ux2Runtime() {
  const [owner, setOwner] = useState(false);
  const [on, setOn] = useState(false);
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);
  const [bubble, setBubble] = useState<Bubble | null>(null);
  const seq = useRef(0);

  useEffect(() => {
    applyUx2();
    const sync = () => {
      setOwner(ownerDevice());
      setOn(ux2On());
    };
    sync();
    window.addEventListener(UX2_EVENT, sync);
    window.addEventListener("storage", applyUx2);
    return () => {
      window.removeEventListener(UX2_EVENT, sync);
      window.removeEventListener("storage", applyUx2);
    };
  }, []);

  // 12 : confirmation de réussite après chaque action envoyée au serveur.
  useEffect(() => {
    if (!on) return;
    const original = window.fetch;
    const patched: typeof fetch = async (input, init) => {
      const res = await original(input, init);
      try {
        const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url, location.href);
        const method = (init?.method || (input instanceof Request ? input.method : "GET")).toUpperCase();
        if (res.ok && url.origin === location.origin && method !== "GET") {
          let body: unknown = null;
          if (typeof init?.body === "string") {
            try {
              body = JSON.parse(init.body);
            } catch {}
          }
          const text = successMessage(url.pathname, method, body);
          if (text) setToast({ id: ++seq.current, text });
        }
      } catch {}
      return res;
    };
    window.fetch = patched;
    return () => {
      if (window.fetch === patched) window.fetch = original;
    };
  }, [on]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 2200);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!bubble) return;
    const timer = setTimeout(() => setBubble(null), 2800);
    return () => clearTimeout(timer);
  }, [bubble]);

  // 9 : validation des formulaires + messages d'erreur vagues réécrits.
  useEffect(() => {
    if (!on) return;
    type Field = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
    const isField = (t: EventTarget | null): t is Field =>
      t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement;
    const invalid = (e: Event) => {
      if (!isField(e.target)) return;
      e.target.setCustomValidity("");
      const msg = validationMessage(e.target);
      if (msg) e.target.setCustomValidity(msg);
    };
    const reset = (e: Event) => {
      if (isField(e.target)) e.target.setCustomValidity("");
    };
    const rewrite = (node: Node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        const parent = node.parentElement;
        const key = (node.nodeValue ?? "").trim();
        if (parent && !SKIP_TEXT.has(parent.tagName) && helpfulErrors[key]) node.nodeValue = helpfulErrors[key];
        return;
      }
      if (node instanceof Element && !SKIP_TEXT.has(node.tagName)) {
        const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
        for (let n = walker.nextNode(); n; n = walker.nextNode()) rewrite(n);
      }
    };
    const observer = new MutationObserver((records) => {
      for (const r of records) {
        if (r.type === "characterData") rewrite(r.target);
        else r.addedNodes.forEach(rewrite);
      }
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    rewrite(document.body);
    document.addEventListener("invalid", invalid, true);
    document.addEventListener("input", reset, true);
    document.addEventListener("change", reset, true);
    return () => {
      observer.disconnect();
      document.removeEventListener("invalid", invalid, true);
      document.removeEventListener("input", reset, true);
      document.removeEventListener("change", reset, true);
    };
  }, [on]);

  // 10 : un bouton grisé explique pourquoi quand on le touche (le CSS laisse passer le toucher).
  // 17 : active l'état « appuyé » instantané sur iPhone.
  useEffect(() => {
    if (!on) return;
    const touch = () => {};
    const tap = (e: PointerEvent) => {
      // Les boutons grisés laissent passer le toucher (CSS) : on retrouve celui qui est sous le doigt.
      const btn = [...document.querySelectorAll<HTMLButtonElement>("button:disabled")].find((b) => {
        const r = b.getBoundingClientRect();
        return r.width > 0 && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      });
      if (!btn) return;
      const r = btn.getBoundingClientRect();
      setBubble({ id: ++seq.current, text: disabledReason(btn), x: r.left + r.width / 2, y: r.top });
    };
    document.addEventListener("touchstart", touch, { passive: true });
    document.addEventListener("pointerup", tap, true);
    return () => {
      document.removeEventListener("touchstart", touch);
      document.removeEventListener("pointerup", tap, true);
    };
  }, [on]);

  // 14 : au retour en arrière, on revient au même endroit de la page.
  useEffect(() => {
    if (!on) return;
    const push = history.pushState;
    history.pushState = function (data: unknown, unused: string, url?: string | URL | null) {
      try {
        history.replaceState({ ...(history.state ?? {}), ux2Scroll: window.scrollY }, "");
      } catch {}
      return push.call(this, data, unused, url);
    };
    let restoring = 0;
    const pop = (e: PopStateEvent) => {
      const target = Number(e.state?.ux2Scroll);
      if (!Number.isFinite(target) || target <= 0) return;
      const started = performance.now();
      cancelAnimationFrame(restoring);
      const step = () => {
        if (Math.abs(window.scrollY - target) > 2) window.scrollTo({ top: target, behavior: "instant" });
        if (performance.now() - started < 1200) restoring = requestAnimationFrame(step);
      };
      restoring = requestAnimationFrame(step);
      const stop = () => cancelAnimationFrame(restoring);
      window.addEventListener("wheel", stop, { once: true, passive: true });
      window.addEventListener("touchmove", stop, { once: true, passive: true });
    };
    window.addEventListener("popstate", pop);
    return () => {
      history.pushState = push;
      window.removeEventListener("popstate", pop);
      cancelAnimationFrame(restoring);
    };
  }, [on]);

  return (
    <>
      {on && toast && (
        <div className="ux2-toast" role="status" key={toast.id}>
          {toast.text}
        </div>
      )}
      {on && bubble && (
        <div
          className="ux2-bubble"
          role="status"
          key={bubble.id}
          style={{ left: Math.min(Math.max(bubble.x, 130), window.innerWidth - 130), top: Math.max(bubble.y - 10, 60) }}
        >
          {bubble.text}
        </div>
      )}
      {owner && <Ux2Tour on={on} />}
    </>
  );
}
