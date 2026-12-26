"use client";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { X, ArrowLeft, ArrowRight } from "lucide-react";
export type TourStep = {
  tab: string;
  screen: string;
  target: string;
  title: string;
  text: string;
};
export function MemberUITour({
  steps,
  index,
  onStep,
  onPause,
  onDone,
  onNavigate,
  guide,
}: {
  steps: TourStep[];
  index: number;
  onStep: (i: number) => void;
  onPause: () => void;
  onDone: () => void;
  onNavigate: (tab: string, screen: string) => void;
  /** Personnage qui accompagne la visite. */
  guide?: ReactNode;
}) {
  const step = steps[Math.min(index, steps.length - 1)],
    bubble = useRef<HTMLDivElement>(null),
    [rect, setRect] = useState<DOMRect | null>(null),
    [size, setSize] = useState({ w: 390, h: 844 }),
    [bubbleHeight, setBubbleHeight] = useState(250);
  // Steps have texts of different lengths: place the bubble from its real height.
  useLayoutEffect(() => {
    const h = bubble.current?.offsetHeight || 0;
    if (h && Math.abs(h - bubbleHeight) > 2) setBubbleHeight(h);
  });
  useEffect(() => {
    onNavigate(step.tab, step.screen);
  }, [step.tab, step.screen, onNavigate]);
  useLayoutEffect(() => {
    let frame = 0,
      tries = 0,
      scrolled = false;
    setRect(null);
    const measure = () => {
      setSize({ w: window.innerWidth, h: window.innerHeight });
      const el = document.querySelector<HTMLElement>(
        `[data-premium-target="${step.target}"]`,
      );
      if (el) {
        // The target may appear after the screen loads: bring it into view once, when found.
        if (!scrolled) {
          scrolled = true;
          centerInView(el);
        }
        const r = el.getBoundingClientRect();
        setRect(r.width && r.height ? r : null);
      } else if (tries++ < 240) frame = requestAnimationFrame(measure); // about 4 s: some screens load their data first
    };
    frame = requestAnimationFrame(measure);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [step.target]);
  useEffect(() => {
    const old = document.activeElement as HTMLElement | null;
    bubble.current?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onPause();
      }
      if (e.key === "Tab") {
        const items = bubble.current?.querySelectorAll<HTMLButtonElement>(
          "button:not(:disabled)",
        );
        if (!items?.length) return;
        const first = items[0],
          last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus({ preventScroll: true });
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus({ preventScroll: true });
        }
      }
    };
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("keydown", key);
      old?.focus({ preventScroll: true });
    };
  }, [onPause]);
  const width = Math.min(340, size.w - 32),
    below = rect && rect.bottom + bubbleHeight + 34 < size.h,
    top = rect
      ? Math.max(
          16,
          Math.min(size.h - bubbleHeight - 16, below ? rect.bottom + 18 : rect.top - bubbleHeight - 18),
        )
      : Math.max(16, (size.h - bubbleHeight) / 2),
    left = rect
      ? Math.max(
          16,
          Math.min(size.w - width - 16, rect.left + rect.width / 2 - width / 2),
        )
      : (size.w - width) / 2;
  return (
    <div className="premium-tour" role="presentation">
      <div
        className="premium-tour-shield"
        style={rect ? { background: "transparent" } : undefined}
      />
      {rect && (
        <div
          className="premium-tour-ring"
          style={{
            left: rect.left - 5,
            top: rect.top - 5,
            width: rect.width + 10,
            height: rect.height + 10,
            boxShadow: "0 0 0 9999px #06030ebd,0 0 0 5px #a464ef30",
          }}
        />
      )}
      <div
        className="premium-tour-bubble"
        ref={bubble}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="premium-tour-title"
        aria-describedby="premium-tour-description"
        style={{ top, left, width, maxHeight: "calc(100dvh - 32px)", overflowY: "auto" }}
      >
        <button
          className="premium-tour-close"
          onClick={onPause}
          aria-label="Fermer et reprendre plus tard"
        >
          <X size={18} />
        </button>
        {rect && (
          <span
            className={`premium-tour-arrow ${below ? "above" : "below"}`}
            style={{
              left: Math.max(
                20,
                Math.min(width - 30, rect.left + rect.width / 2 - left),
              ),
            }}
          />
        )}
        {guide}
        <small>
          PRISE EN MAIN · {index + 1}/{steps.length}
        </small>
        <h2 id="premium-tour-title">{step.title}</h2>
        <p id="premium-tour-description">{step.text}</p>
        <progress
          value={index + 1}
          max={steps.length}
          aria-label="Progression du tutoriel"
        />
        <div>
          <button disabled={index === 0} onClick={() => onStep(index - 1)}>
            <ArrowLeft size={16} /> Précédent
          </button>
          <button
            className="premium-primary"
            onClick={() =>
              index === steps.length - 1 ? onDone() : onStep(index + 1)
            }
          >
            {index === steps.length - 1 ? "C’est noté" : "Suivant"}
            <ArrowRight size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}

// Centre la cible du tutoriel en ne faisant défiler que l'app elle-même.
// (scrollIntoView ferait aussi défiler la page qui contient la démo de l'accueil, et couperait le téléphone.)
function centerInView(el: HTMLElement) {
  if (window === window.top) {
    el.scrollIntoView({ block: "center", behavior: "instant" });
    return;
  }
  for (let p = el.parentElement; p; p = p.parentElement) {
    const o = getComputedStyle(p).overflowY;
    if ((o === "auto" || o === "scroll") && p.scrollHeight > p.clientHeight + 1) {
      const r = el.getBoundingClientRect(), pr = p.getBoundingClientRect();
      p.scrollTop += r.top + r.height / 2 - (pr.top + pr.height / 2);
    }
  }
  const r = el.getBoundingClientRect();
  window.scrollBy({ top: r.top + r.height / 2 - window.innerHeight / 2, behavior: "instant" });
}
