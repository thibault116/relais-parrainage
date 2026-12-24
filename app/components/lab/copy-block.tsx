"use client";
export function CopyBlock({ title, text, note }: { title: string; text: string; note?: string }) {
  return <section className="at-copy"><header><h3>{title}</h3><button type="button" onClick={() => void navigator.clipboard.writeText(text)}>Copier</button></header><pre>{text}</pre>{note && <small>{note}</small>}</section>;
}
