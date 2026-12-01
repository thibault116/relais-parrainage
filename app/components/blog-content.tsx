import {BlogBlock} from "./blog-block";
import type { ReactNode } from "react";
import { plainText, type RichNode } from "@/lib/blog/schema";
export function articleHeadings(content: RichNode) {
  const headings: { id: string; text: string; level: number }[] = [];
  function walk(n: RichNode) {
    if (n.type === "heading" || (n.type==="mentoraBlock"&&["faq","conclusion"].includes(n.attrs?.data?.kind)))
      headings.push({
        id: `section-${headings.length + 1}`,
        text:n.type==="heading"?plainText(n):String(n.attrs?.data?.title||""),
        level: n.attrs?.level || 2,
      });
    n.content?.forEach(walk);
  }
  walk(content);
  return headings;
}
export function BlogContent({ content }: { content: RichNode }) {
  let heading = 0;
  function render(n: RichNode, key: string): ReactNode {
    const children = n.content?.map((v, i) => render(v, key + "-" + i));
    if(n.type==="mentoraBlock")return <BlogBlock key={key} data={n.attrs!.data} headingId={["faq","conclusion"].includes(n.attrs!.data.kind)?"section-"+(++heading):undefined}/>;
    if (n.type === "text") {
      let text: ReactNode = n.text || "";
      for (const [i, m] of (n.marks || []).entries()) {
        const k = key + "-m" + i;
        if (m.type === "bold") text = <strong key={k}>{text}</strong>;
        if (m.type === "italic") text = <em key={k}>{text}</em>;
        if (m.type === "strike") text = <s key={k}>{text}</s>;
        if (m.type === "underline") text = <u key={k}>{text}</u>;
        if (m.type === "code") text = <code key={k}>{text}</code>;
        if (m.type === "link")
          text = (
            <a
              key={k}
              href={m.attrs?.href}
              rel="noopener noreferrer"
              target={m.attrs?.href?.startsWith("http") ? "_blank" : undefined}
            >
              {text}
            </a>
          );
      }
      return <span key={key}>{text}</span>;
    }
    if (n.type === "doc") return <div key={key}>{children}</div>;
    if (n.type === "paragraph")
      return <p key={key}>{children?.length ? children : <br />}</p>;
    if (n.type === "heading") {
      const id = "section-" + ++heading;
      return n.attrs?.level === 3 ? (
        <h3 key={key} id={id}>
          {children}
        </h3>
      ) : (
        <h2 key={key} id={id}>
          {children}
        </h2>
      );
    }
    if (n.type === "bulletList") return <ul key={key}>{children}</ul>;
    if (n.type === "orderedList")
      return (
        <ol start={n.attrs?.start || 1} key={key}>
          {children}
        </ol>
      );
    if (n.type === "listItem") return <li key={key}>{children}</li>;
    if (n.type === "blockquote")
      return <blockquote key={key}>{children}</blockquote>;
    if (n.type === "horizontalRule") return <hr key={key} />;
    if (n.type === "hardBreak") return <br key={key} />;
    if (n.type === "image")
      return (
        <figure key={key}>
          <img
            src={n.attrs!.src}
            alt={n.attrs!.alt || ""}
            title={n.attrs!.title || undefined}
            width={n.attrs!.width || 1200}
            height={n.attrs!.height || undefined}
            loading="lazy"
            decoding="async"
          />
          {n.attrs!.title && <figcaption>{n.attrs!.title}</figcaption>}
        </figure>
      );
    if (n.type === "table")
      return (
        <div className="blog-table-scroll" key={key}>
          <table>
            <tbody>{children}</tbody>
          </table>
        </div>
      );
    if (n.type === "tableRow") return <tr key={key}>{children}</tr>;
    if (n.type === "tableHeader")
      return (
        <th
          key={key}
          colSpan={n.attrs?.colspan || 1}
          rowSpan={n.attrs?.rowspan || 1}
        >
          {children}
        </th>
      );
    if (n.type === "tableCell")
      return (
        <td
          key={key}
          colSpan={n.attrs?.colspan || 1}
          rowSpan={n.attrs?.rowspan || 1}
        >
          {children}
        </td>
      );
    if (n.type === "codeBlock")
      return (
        <pre key={key}>
          <code>{children}</code>
        </pre>
      );
    return null;
  }
  return <div className="blog-content">{render(content, "body")}</div>;
}
