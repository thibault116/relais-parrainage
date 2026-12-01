import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { BlogContent, articleHeadings } from "../app/components/blog-content";
import { cleanDocument } from "../lib/blog/schema";
const doc = cleanDocument({
  type: "doc",
  content: [
    {
      type: "heading",
      attrs: { level: 2 },
      content: [{ type: "text", text: "Conseils" }],
    },
    {
      type: "paragraph",
      content: [
        {
          type: "text",
          text: '<script>alert("x")</script>',
          marks: [{ type: "bold" }],
        },
      ],
    },
    {
      type: "heading",
      attrs: { level: 3 },
      content: [{ type: "text", text: "En pratique" }],
    },
    {
      type: "table",
      content: [
        {
          type: "tableRow",
          content: [
            {
              type: "tableHeader",
              content: [
                {
                  type: "paragraph",
                  content: [{ type: "text", text: "Méthode" }],
                },
              ],
            },
            {
              type: "tableCell",
              content: [
                {
                  type: "paragraph",
                  content: [{ type: "text", text: "Vinted" }],
                },
              ],
            },
          ],
        },
      ],
    },
  ],
});
const html = renderToStaticMarkup(<BlogContent content={doc} />);
assert(!html.includes("<script>"));
assert(html.includes("&lt;script&gt;"));
assert(html.includes('<h2 id="section-1">'));
assert(html.includes('<h3 id="section-2">'));
assert(html.includes("blog-table-scroll"));
assert(html.includes("<th"));
assert.deepEqual(
  articleHeadings(doc).map((x) => x.id),
  ["section-1", "section-2"],
);
console.log(
  "PASS: escaped rich text, semantic headings, TOC anchors, accessible table rendering.",
);
