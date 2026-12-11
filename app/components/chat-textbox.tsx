"use client";
import { useEffect, useLayoutEffect, useRef, useState, type Ref } from "react";
import { MentoraKeyboard } from "./mentora-keyboard";

// Messagerie du compte propriétaire sur téléphone : clavier Mentora à la place du clavier du téléphone.
const OWNER_CHAT = ".premium-workspace[data-studio] .imsg";
const TOUCH_PHONE = "(max-width: 900px) and (pointer: coarse)";

/** A plain-text chat editor, outside the browser's form-field navigation. */
export function ChatTextbox({ value, onChange, placeholder, label, id, editorRef }: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  label: string;
  id?: string;
  editorRef?: Ref<HTMLDivElement>;
}) {
  const element = useRef<HTMLDivElement | null>(null);
  const composing = useRef(false);
  const emitted = useRef<string | null>(null);
  const [custom, setCustom] = useState(false);
  const [system, setSystem] = useState(false);
  const [open, setOpen] = useState(false);
  const mentora = custom && !system;
  useLayoutEffect(() => {
    const el = element.current;
    if (!el) return;
    const media = window.matchMedia(TOUCH_PHONE);
    const update = () => setCustom(media.matches && !!el.closest(OWNER_CHAT));
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  useLayoutEffect(() => {
    const el = element.current;
    if (!el || composing.current || value === emitted.current && el.innerText === value) return;
    if (value !== emitted.current || !value) {
      el.textContent = value;
      if (document.activeElement === el) {
        const range = document.createRange();
        range.selectNodeContents(el);
        range.collapse(false);
        const selection = window.getSelection();
        selection?.removeAllRanges();
        selection?.addRange(range);
      }
      if (mentora) el.scrollTop = el.scrollHeight;
    }
    emitted.current = value;
  }, [value, mentora]);
  // Le clavier se ferme d'un appui sur la conversation, comme sur iPhone ; il reste ouvert pour envoyer.
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      const target = e.target as Element | null;
      if (target?.closest(".mk-keyboard, form, .chat-input-pill")) return;
      setOpen(false);
    };
    const others = (e: Event) => { if ((e as CustomEvent).detail !== element.current) setOpen(false); };
    document.addEventListener("pointerdown", close, true);
    window.addEventListener("mentora-keyboard", others);
    return () => {
      document.removeEventListener("pointerdown", close, true);
      window.removeEventListener("mentora-keyboard", others);
    };
  }, [open]);
  useEffect(() => { if (!mentora) setOpen(false); }, [mentora]);
  function update(el: HTMLDivElement) {
    if (composing.current) return;
    let text = el.innerText.replace(/\r\n?/g, "\n");
    // WebKit may leave a single line break in an otherwise empty editor.
    if (!text.trim() && !el.textContent) text = "";
    if (text.length > 3000) {
      text = text.slice(0, 3000);
      el.textContent = text;
      const range = document.createRange();
      range.selectNodeContents(el);
      range.collapse(false);
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
    }
    emitted.current = text;
    onChange(text);
  }
  function openKeyboard() {
    if (!mentora) return;
    window.dispatchEvent(new CustomEvent("mentora-keyboard", { detail: element.current }));
    // La conversation rétrécit pendant que le clavier monte : on garde les derniers messages en vue.
    const feed = element.current?.closest(".imsg")?.querySelector<HTMLElement>(".imsg-feed");
    if (feed && !open && feed.scrollHeight - feed.scrollTop - feed.clientHeight < 120) {
      const until = performance.now() + 420;
      const follow = () => {
        feed.scrollTop = feed.scrollHeight;
        if (performance.now() < until) requestAnimationFrame(follow);
      };
      requestAnimationFrame(follow);
    }
    setOpen(true);
  }
  return <>
    <div
      ref={(el) => {
        element.current = el;
        if (typeof editorRef === "function") editorRef(el);
        else if (editorRef) editorRef.current = el;
      }}
      id={id}
      className={`chat-textbox${mentora ? " mk-field" : ""}${mentora && open ? " mk-active" : ""}`}
      role="textbox"
      aria-label={label}
      aria-multiline="true"
      data-placeholder={placeholder}
      contentEditable={mentora ? false : "plaintext-only"}
      suppressContentEditableWarning
      autoCapitalize="sentences"
      autoCorrect="on"
      spellCheck
      inputMode="text"
      enterKeyHint="enter"
      tabIndex={mentora ? 0 : undefined}
      onPointerDown={mentora ? (e) => { e.preventDefault(); openKeyboard(); } : undefined}
      onBlur={() => { if (system) setSystem(false); }}
      onInput={(e) => update(e.currentTarget)}
      onCompositionStart={() => { composing.current = true; }}
      onCompositionEnd={(e) => { composing.current = false; update(e.currentTarget); }}
    />
    {mentora && open && (
      <MentoraKeyboard
        value={value}
        onChange={(next) => onChange(next)}
        onClose={() => setOpen(false)}
        onSystemKeyboard={() => {
          // Bascule ponctuelle vers le clavier du téléphone (dictée, correcteur) jusqu'à la sortie du champ.
          // Le focus doit partir du geste lui-même, sinon iOS n'ouvre pas son clavier.
          const el = element.current;
          setOpen(false);
          setSystem(true);
          if (!el) return;
          el.contentEditable = "plaintext-only";
          el.focus();
          const range = document.createRange();
          range.selectNodeContents(el);
          range.collapse(false);
          window.getSelection()?.removeAllRanges();
          window.getSelection()?.addRange(range);
        }}
      />
    )}
  </>;
}
