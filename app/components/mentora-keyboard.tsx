"use client";
// Clavier Mentora (compte propriétaire, téléphone) : remplace le clavier du téléphone dans la messagerie
// pour supprimer la barre « flèches + ✓ » de Safari et l'espace vide au-dessus du clavier.
import { ArrowBigUp, ArrowBigUpDash, CornerDownLeft, Delete, Globe, Smile } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { createPortal } from "react-dom";
import "./mentora-keyboard.css";

type Layer = "letters" | "numbers" | "symbols" | "emoji";
type Shift = "off" | "once" | "lock";

const LETTERS = [
  ["a", "z", "e", "r", "t", "y", "u", "i", "o", "p"],
  ["q", "s", "d", "f", "g", "h", "j", "k", "l", "m"],
  ["w", "x", "c", "v", "b", "n", "'"],
];
const NUMBERS = [
  ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"],
  ["-", "/", ":", ";", "(", ")", "€", "&", "@", "\""],
  [".", ",", "?", "!", "'"],
];
const SYMBOLS = [
  ["[", "]", "{", "}", "#", "%", "^", "*", "+", "="],
  ["_", "\\", "|", "~", "<", ">", "$", "£", "¥", "•"],
  [".", ",", "?", "!", "'"],
];
const EMOJI = "😀 😂 🥹 😊 😍 😘 😎 🤔 😅 😭 😡 🥳 👍 👎 👏 🙏 💪 🤝 👀 🔥 ✨ 🎉 ❤️ 💜 💯 ✅ ❌ ⚡ 💸 💰 📦 🛍️ 👕 👟 📸 ⏰ 🚀 😴 🙌 😉".split(" ");
const ACCENTS: Record<string, string[]> = {
  e: ["é", "è", "ê", "ë", "ē"],
  a: ["à", "â", "æ", "á", "ä", "ã"],
  u: ["ù", "û", "ü", "ú"],
  i: ["î", "ï", "í", "ì"],
  o: ["ô", "œ", "ö", "ó", "ò", "õ"],
  c: ["ç", "ć"],
  y: ["ÿ"],
  n: ["ñ"],
  "'": ["’", "«", "»"],
};

function dropLast(text: string) {
  if (!text) return text;
  try {
    const parts = [...new Intl.Segmenter("fr", { granularity: "grapheme" }).segment(text)];
    return text.slice(0, text.length - parts[parts.length - 1].segment.length);
  } catch {
    return Array.from(text).slice(0, -1).join("");
  }
}
const sentenceStart = (text: string) => !text.trim() || /[.!?…]\s+$/.test(text) || /\n\s*$/.test(text);

export function MentoraKeyboard({
  value,
  onChange,
  onClose,
  onSystemKeyboard,
}: {
  value: string;
  onChange: (value: string) => void;
  onClose: () => void;
  onSystemKeyboard: () => void;
}) {
  const [layer, setLayer] = useState<Layer>("letters");
  const [shift, setShift] = useState<Shift>("off");
  const [noAuto, setNoAuto] = useState(false);
  // Aperçu de la touche : élément séparé, la touche elle-même ne change jamais (Safari iOS).
  const [preview, setPreview] = useState<{ label: string; left: number; top: number; width: number } | null>(null);
  const [spaceDown, setSpaceDown] = useState(false);
  const [popup, setPopup] = useState<{ key: string; options: string[]; pick: number; left: number; top: number } | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const text = useRef(value);
  text.current = value;
  const lastSpace = useRef(0);
  const lastShift = useRef(0);
  const repeat = useRef<{ wait?: number; tick?: number }>({});
  const longPress = useRef<number | undefined>(undefined);

  const upper = layer === "letters" && (shift !== "off" || (!noAuto && sentenceStart(value)));

  // Hauteur réelle du clavier : la conversation se raccourcit d'autant, sans espace vide.
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const html = document.documentElement;
    const set = () => html.style.setProperty("--mk-h", `${Math.ceil(el.getBoundingClientRect().height)}px`);
    set();
    html.classList.add("mk-open");
    const observer = new ResizeObserver(set);
    observer.observe(el);
    return () => {
      observer.disconnect();
      html.classList.remove("mk-open");
      html.style.removeProperty("--mk-h");
    };
  }, []);
  useEffect(() => () => stopRepeat(), []);

  function emit(next: string) {
    text.current = next;
    onChange(next.slice(0, 3000));
  }
  function type(char: string) {
    const now = Date.now();
    let current = text.current;
    if (char === " ") {
      // Double espace → « . » comme sur iPhone.
      if (now - lastSpace.current < 450 && /[\p{L}\p{N}] $/u.test(current)) {
        emit(current.slice(0, -1) + ". ");
        lastSpace.current = 0;
        setNoAuto(false);
        return;
      }
      lastSpace.current = now;
    } else lastSpace.current = 0;
    const out = layer === "letters" && upper ? char.toUpperCase() : char;
    current += out;
    emit(current);
    if (shift === "once") setShift("off");
    setNoAuto(false);
    if ((layer === "numbers" || layer === "symbols") && (char === " " || char === "'")) setLayer("letters");
  }
  function erase() {
    emit(dropLast(text.current));
  }
  function stopRepeat() {
    window.clearTimeout(repeat.current.wait);
    window.clearInterval(repeat.current.tick);
    repeat.current = {};
  }
  function toggleShift() {
    const now = Date.now();
    if (shift === "lock") setShift("off");
    else if (now - lastShift.current < 320) setShift("lock");
    else if (upper) {
      setShift("off");
      setNoAuto(true);
    } else setShift("once");
    lastShift.current = now;
  }

  function charDown(e: ReactPointerEvent<HTMLButtonElement>, key: string) {
    e.preventDefault();
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
    const rect = e.currentTarget.getBoundingClientRect();
    const frame = root.current?.getBoundingClientRect();
    setPreview({ label: layer === "letters" && upper ? key.toUpperCase() : key, left: rect.left - (frame?.left || 0), top: rect.top - (frame?.top || 0), width: rect.width });
    const accents = layer === "letters" ? ACCENTS[key] : undefined;
    if (accents) {
      longPress.current = window.setTimeout(() => {
        setPreview(null);
        const options = upper ? accents.map((a) => a.toUpperCase()) : accents;
        const box = root.current?.getBoundingClientRect();
        const width = options.length * 40 + 12;
        const left = Math.max(6, Math.min(window.innerWidth - width - 6, rect.left + rect.width / 2 - 26));
        setPopup({ key, options, pick: 0, left, top: rect.top - (box?.top || 0) - 58 });
      }, 380);
    }
  }
  function charMove(e: ReactPointerEvent<HTMLButtonElement>) {
    if (!popup) return;
    const index = Math.floor((e.clientX - popup.left - 6) / 40);
    const pick = Math.max(0, Math.min(popup.options.length - 1, index));
    if (pick !== popup.pick) setPopup({ ...popup, pick });
  }
  function charUp(key: string) {
    window.clearTimeout(longPress.current);
    setPreview(null);
    if (popup) {
      const chosen = popup.options[popup.pick];
      setPopup(null);
      // L'accent choisi garde déjà la bonne casse.
      emit(text.current + chosen);
      if (shift === "once") setShift("off");
      setNoAuto(false);
      return;
    }
    type(key);
  }
  function charCancel() {
    window.clearTimeout(longPress.current);
    setPreview(null);
    setPopup(null);
  }

  const charKey = (key: string, wide = false) => {
    const label = layer === "letters" && upper ? key.toUpperCase() : key;
    return (
      <button
        key={key}
        type="button"
        className={`mk-key${wide ? " wide" : ""}`}
        data-label={label}
        aria-label={label}
        onPointerDown={(e) => charDown(e, key)}
        onPointerMove={charMove}
        onPointerUp={() => charUp(key)}
        onPointerCancel={charCancel}
        onContextMenu={(e) => e.preventDefault()}
      >
        {label}
      </button>
    );
  };
  const action = (label: string, content: React.ReactNode, run: () => void, className = "", hold = false) => (
    <button
      key={label}
      type="button"
      aria-label={label}
      className={`mk-key mk-action ${className}`}
      onPointerDown={(e) => {
        e.preventDefault();
        run();
        if (hold) {
          repeat.current.wait = window.setTimeout(() => {
            repeat.current.tick = window.setInterval(run, 70);
          }, 420);
        }
      }}
      onPointerUp={stopRepeat}
      onPointerCancel={stopRepeat}
      onPointerLeave={stopRepeat}
      onContextMenu={(e) => e.preventDefault()}
    >
      {content}
    </button>
  );
  const backspace = action("Effacer", <Delete size={22} />, erase, "mk-erase", true);
  const rows = layer === "numbers" ? NUMBERS : layer === "symbols" ? SYMBOLS : LETTERS;
  const bottomRow = (
    <div className="mk-row mk-bottom">
      {action(layer === "letters" ? "Chiffres" : "Lettres", layer === "letters" ? "123" : "ABC", () => setLayer(layer === "letters" ? "numbers" : "letters"), "mk-mode")}
      {action("Clavier du téléphone", <Globe size={19} />, onSystemKeyboard, "mk-small")}
      {action("Emojis", <Smile size={20} />, () => setLayer(layer === "emoji" ? "letters" : "emoji"), `mk-small${layer === "emoji" ? " on" : ""}`)}
      <button
        type="button"
        className="mk-key mk-space"
        aria-label="Espace"
        onPointerDown={(e) => { e.preventDefault(); setSpaceDown(true); }}
        onPointerUp={() => { setSpaceDown(false); type(" "); }}
        onPointerCancel={() => setSpaceDown(false)}
      >
        espace
      </button>
      {action("Retour à la ligne", <CornerDownLeft size={20} />, () => type("\n"), "mk-return")}
    </div>
  );

  return createPortal(
    <div
      ref={root}
      className={`mk-keyboard${spaceDown ? " mk-space-down" : ""}`}
      role="group"
      aria-label="Clavier Mentora"
      onPointerDown={(e) => e.preventDefault()}
    >
      <div className="mk-grabber">
        <button type="button" aria-label="Masquer le clavier" onPointerDown={(e) => { e.preventDefault(); onClose(); }} />
      </div>
      {layer === "emoji" ? (
        <>
          <div className="mk-emoji">
            {EMOJI.map((emoji) => (
              <button key={emoji} type="button" aria-label={emoji} onPointerDown={(e) => { e.preventDefault(); emit(text.current + emoji); }}>
                {emoji}
              </button>
            ))}
          </div>
          <div className="mk-row mk-bottom">
            {action("Lettres", "ABC", () => setLayer("letters"), "mk-mode")}
            {action("Clavier du téléphone", <Globe size={19} />, onSystemKeyboard, "mk-small")}
            <button type="button" className="mk-key mk-space" aria-label="Espace" onPointerDown={(e) => { e.preventDefault(); type(" "); }}>espace</button>
            {backspace}
          </div>
        </>
      ) : (
        <>
          <div className="mk-row mk-grid">{rows[0].map((k) => charKey(k))}</div>
          <div className="mk-row mk-grid">{rows[1].map((k) => charKey(k))}</div>
          <div className="mk-row mk-grid mk-third" style={{ gridTemplateColumns: `1.35fr 4px repeat(${rows[2].length}, ${layer === "letters" ? "1fr" : "1.3fr"}) 4px 1.35fr` }}>
            {layer === "letters"
              ? action(
                  shift === "lock" ? "Majuscules verrouillées" : "Majuscule",
                  shift === "lock" ? <ArrowBigUpDash size={22} fill="currentColor" /> : <ArrowBigUp size={22} fill={upper ? "currentColor" : "none"} />,
                  toggleShift,
                  `mk-shift${upper ? " on" : ""}`,
                )
              : action(layer === "numbers" ? "Symboles" : "Chiffres", layer === "numbers" ? "#+=" : "123", () => setLayer(layer === "numbers" ? "symbols" : "numbers"), "mk-shift")}
            <span aria-hidden="true" />
            {rows[2].map((k) => charKey(k, layer !== "letters"))}
            <span aria-hidden="true" />
            {backspace}
          </div>
          {bottomRow}
        </>
      )}
      {preview && !popup && (
        <div className="mk-preview" aria-hidden="true" style={{ left: preview.left + preview.width / 2, top: preview.top }}>
          {preview.label}
        </div>
      )}
      {popup && (
        <div className="mk-popup" style={{ left: popup.left, top: popup.top }} role="listbox" aria-label="Accents">
          {popup.options.map((o, i) => (
            <span key={o} role="option" aria-selected={i === popup.pick} className={i === popup.pick ? "on" : ""}>{o}</span>
          ))}
        </div>
      )}
    </div>,
    document.body,
  );
}
