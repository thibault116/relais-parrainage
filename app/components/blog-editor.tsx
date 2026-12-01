"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Bold,
  Italic,
  List,
  ListOrdered,
  Link2,
  ImagePlus,
  Images,
  Table2,
  Quote,
  Minus,
  Undo2,
  Redo2,
  MoreHorizontal,
} from "lucide-react";
import { useEditor, EditorContent, useEditorState, Node, ReactNodeViewRenderer, NodeViewWrapper } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import { TableKit } from "@tiptap/extension-table";
import type { RichNode } from "@/lib/blog/schema";
import { safeLink } from "@/lib/blog/schema";
import {
  BlogMediaLibrary,
  uploadBlogImage,
  type BlogMedia,
} from "./blog-media";
import {BlogBlock} from './blog-block';
import {BlogBlockComposer} from './blog-block-composer';
import type {BlogBlockData} from '@/lib/blog/blocks';
const MentoraBlock=Node.create<{onEdit:(pos:number,data:BlogBlockData)=>void}>({name:'mentoraBlock',group:'block',atom:true,addOptions(){return{onEdit:()=>{}};},addAttributes(){return{data:{default:null}};},parseHTML(){return[];},renderHTML(){return['div',{'data-mentora-block':''}];},addNodeView(){return ReactNodeViewRenderer(({node,getPos,extension,editor})=><NodeViewWrapper className="blog-block-node" contentEditable={false}><BlogBlock data={node.attrs.data}/><button type="button" disabled={!editor.isEditable} onClick={()=>{const pos=getPos();if(typeof pos==='number')extension.options.onEdit(pos,node.attrs.data);}}>Modifier le bloc</button></NodeViewWrapper>);}});
export default function BlogEditor({
  initial,
  onChange,
  disabled,
}: {
  initial: RichNode;
  onChange: (value: RichNode) => void;
  disabled: boolean;
}) {
  const [block,setBlock]=useState<{pos?:number;data?:BlogBlockData}|null>(null);
  const latestChange = useRef(onChange);
  latestChange.current = onChange;
  const uploadHandler = useRef<(file: File) => void>(() => {}),
    more = useRef<HTMLDetailsElement>(null);
  const file = useRef<HTMLInputElement>(null),
    [error, setError] = useState(""),
    [uploading, setUploading] = useState(false),
    [library, setLibrary] = useState(false),
    [link, setLink] = useState<string | null>(null);
  const editor = useEditor({
    extensions: [
      MentoraBlock.configure({onEdit:(pos,data)=>setBlock({pos,data})}),
      StarterKit.configure({
        heading: { levels: [2, 3] },
        link: {
          openOnClick: false,
          HTMLAttributes: { rel: "noopener noreferrer" },
        },
      }),
      Image.configure({ allowBase64: false, resize: false }),
      TableKit.configure({ table: { resizable: true } }),
    ],
    content: initial,
    immediatelyRender: false,
    onUpdate: ({ editor }) =>
      latestChange.current(editor.getJSON() as RichNode),
    editorProps: {
      handlePaste: (_view, event) => {
        const image = Array.from(event.clipboardData?.files || []).find((f) =>
          f.type.startsWith("image/"),
        );
        if (!image) return false;
        event.preventDefault();
        uploadHandler.current(image);
        return true;
      },
      attributes: {
        "aria-label": "Contenu de l’article",
        class: "blog-rich-editor",
      },
      transformPastedHTML: (html) => {
        const doc = new DOMParser().parseFromString(html, "text/html");
        doc
          .querySelectorAll(
            "script,style,iframe,svg,object,embed,form,meta,link",
          )
          .forEach((e) => e.remove());
        doc.querySelectorAll("img").forEach((e) => {
          if (
            !/^\/api\/blog\/images\/[0-9a-f-]{36}$/.test(
              e.getAttribute("src") || "",
            )
          )
            e.remove();
        });
        doc.querySelectorAll("a").forEach((e) => {
          if (!safeLink(e.getAttribute("href"))) e.removeAttribute("href");
        });
        return doc.body.innerHTML;
      },
    },
  });
  const state = useEditorState({
    editor,
    selector: ({ editor }) =>
      editor
        ? {
            bold: editor.isActive("bold"),
            italic: editor.isActive("italic"),
            heading: editor.isActive("heading", { level: 2 })
              ? "2"
              : editor.isActive("heading", { level: 3 })
                ? "3"
                : "0",
            bullet: editor.isActive("bulletList"),
            ordered: editor.isActive("orderedList"),
            quote: editor.isActive("blockquote"),
            table: editor.isActive("table"),
            image: editor.isActive("image"),
            attrs: editor.getAttributes("image"),
            canUndo: editor.can().undo(),
            canRedo: editor.can().redo(),
          }
        : null,
  });
  useEffect(() => {
    editor?.setEditable(!disabled && !uploading, false);
  }, [editor, disabled, uploading]);
  const insert = (asset: BlogMedia) => {
    editor
      ?.chain()
      .focus()
      .setImage({
        src: asset.url,
        alt: asset.alt,
        width: asset.width,
        height: asset.height,
      })
      .run();
    setLibrary(false);
  };
  async function upload(selected: File) {
    setUploading(true);
    setError("");
    try {
      insert(await uploadBlogImage(selected));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setUploading(false);
    }
  }
  uploadHandler.current = (selected) => {
    if (!disabled && !uploading) void upload(selected);
  };
  if (!editor) return <p role="status">Ouverture de l’éditeur…</p>;
  const tool = (
    label: string,
    text: ReactNode,
    action: () => void,
    active = false,
    unavailable = false,
  ) => (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled || uploading || unavailable}
      onClick={action}
    >
      {text}
    </button>
  );
  return (
    <section className="blog-editor-box">
      <div
        className="blog-editor-toolbar"
        role="toolbar"
        aria-label="Mise en forme de l’article"
      >
        <div
          className="blog-toolbar-primary"
          role="group"
          aria-label="Styles et mise en forme"
        >
          <select
            aria-label="Style du paragraphe"
            disabled={disabled || uploading}
            value={state?.heading || "0"}
            onChange={(e) => {
              if (e.target.value === "0")
                editor.chain().focus().setParagraph().run();
              else
                editor
                  .chain()
                  .focus()
                  .toggleHeading({ level: Number(e.target.value) as 2 | 3 })
                  .run();
            }}
          >
            <option value="0">Texte</option>
            <option value="2">Titre H2</option>
            <option value="3">Titre H3</option>
          </select>
          {tool(
            "Gras",
            <Bold size={18} />,
            () => editor.chain().focus().toggleBold().run(),
            state?.bold,
          )}
          {tool(
            "Italique",
            <Italic size={18} />,
            () => editor.chain().focus().toggleItalic().run(),
            state?.italic,
          )}
          {tool(
            "Liste à puces",
            <List size={18} />,
            () => editor.chain().focus().toggleBulletList().run(),
            state?.bullet,
          )}
          {tool("Insérer un lien", <Link2 size={18} />, () =>
            setLink(editor.getAttributes("link").href || ""),
          )}
          {tool("Ajouter une image", <ImagePlus size={18} />, () =>
            file.current?.click(),
          )}
          <details className="blog-toolbar-more" ref={more}>
            <summary aria-label="Plus de mise en forme">
              <MoreHorizontal size={19} />
            </summary>
            <div className="blog-tools-popover">
              {tool("Blocs de contenu", "Blocs de contenu",()=>{setBlock({});more.current?.removeAttribute("open");})}
              {tool(
                "Liste numérotée",
                <>
                  <ListOrdered size={18} />
                  Liste numérotée
                </>,
                () => {
                  editor.chain().focus().toggleOrderedList().run();
                  more.current?.removeAttribute("open");
                },
                state?.ordered,
              )}
              {tool(
                "Bibliothèque d’images",
                <>
                  <Images size={18} />
                  Bibliothèque
                </>,
                () => {
                  setLibrary(true);
                  more.current?.removeAttribute("open");
                },
              )}
              {tool(
                "Insérer un tableau",
                <>
                  <Table2 size={18} />
                  Tableau
                </>,
                () => {
                  editor
                    .chain()
                    .focus()
                    .insertTable({ rows: 3, cols: 3, withHeaderRow: true })
                    .run();
                  more.current?.removeAttribute("open");
                },
              )}
              {tool(
                "Citation",
                <>
                  <Quote size={18} />
                  Citation
                </>,
                () => {
                  editor.chain().focus().toggleBlockquote().run();
                  more.current?.removeAttribute("open");
                },
                state?.quote,
              )}
              {tool(
                "Séparateur",
                <>
                  <Minus size={18} />
                  Séparateur
                </>,
                () => {
                  editor.chain().focus().setHorizontalRule().run();
                  more.current?.removeAttribute("open");
                },
              )}
              {tool(
                "Annuler",
                <>
                  <Undo2 size={18} />
                  Annuler
                </>,
                () => editor.chain().focus().undo().run(),
                false,
                !state?.canUndo,
              )}
              {tool(
                "Rétablir",
                <>
                  <Redo2 size={18} />
                  Rétablir
                </>,
                () => editor.chain().focus().redo().run(),
                false,
                !state?.canRedo,
              )}
            </div>
          </details>
        </div>
        <div
          className="blog-toolbar-desktop"
          role="group"
          aria-label="Insertion et historique"
        >
          {tool("Blocs de contenu", "Blocs",()=>setBlock({}))}
          {tool(
            "Liste numérotée",
            <ListOrdered size={18} />,
            () => editor.chain().focus().toggleOrderedList().run(),
            state?.ordered,
          )}
          {tool("Bibliothèque d’images", <Images size={18} />, () =>
            setLibrary(true),
          )}
          {tool("Insérer un tableau", <Table2 size={18} />, () =>
            editor
              .chain()
              .focus()
              .insertTable({ rows: 3, cols: 3, withHeaderRow: true })
              .run(),
          )}
          {tool(
            "Citation",
            <Quote size={18} />,
            () => editor.chain().focus().toggleBlockquote().run(),
            state?.quote,
          )}
          {tool("Séparateur", <Minus size={18} />, () =>
            editor.chain().focus().setHorizontalRule().run(),
          )}
          {tool(
            "Annuler",
            <Undo2 size={18} />,
            () => editor.chain().focus().undo().run(),
            false,
            !state?.canUndo,
          )}
          {tool(
            "Rétablir",
            <Redo2 size={18} />,
            () => editor.chain().focus().redo().run(),
            false,
            !state?.canRedo,
          )}
        </div>
      </div>
      {link !== null && (
        <div className="blog-link-editor">
          <input
            aria-label="Adresse du lien"
            value={link}
            placeholder="https://… ou /blog/…"
            onChange={(e) => setLink(e.target.value)}
          />
          <button
            type="button"
            onClick={() => {
              const href = safeLink(link);
              if (!href) {
                setError("Saisis une adresse de lien valide.");
                return;
              }
              editor
                .chain()
                .focus()
                .extendMarkRange("link")
                .setLink({ href })
                .run();
              setLink(null);
            }}
          >
            Appliquer le lien
          </button>
          <button
            type="button"
            onClick={() => {
              editor.chain().focus().unsetLink().run();
              setLink(null);
            }}
          >
            Retirer
          </button>
          <button type="button" onClick={() => setLink(null)}>
            Fermer
          </button>
        </div>
      )}
      {state?.table && (
        <div className="blog-editor-settings">
          {tool("Ajouter une ligne", "+ Ligne", () =>
            editor.chain().focus().addRowAfter().run(),
          )}
          {tool("Ajouter une colonne", "+ Colonne", () =>
            editor.chain().focus().addColumnAfter().run(),
          )}
          {tool("Supprimer la ligne", "− Ligne", () =>
            editor.chain().focus().deleteRow().run(),
          )}
          {tool("Supprimer la colonne", "− Colonne", () =>
            editor.chain().focus().deleteColumn().run(),
          )}
          {tool("Supprimer le tableau", "Retirer le tableau", () =>
            editor.chain().focus().deleteTable().run(),
          )}
        </div>
      )}
      {state?.image && (
        <div className="blog-editor-settings">
          <label>
            Texte alternatif
            <input
              maxLength={250}
              value={state.attrs.alt || ""}
              onChange={(e) =>
                editor
                  .chain()
                  .updateAttributes("image", { alt: e.target.value })
                  .run()
              }
            />
          </label>
          <label>
            Légende
            <input maxLength={250} value={state.attrs.title||""} onChange={e=>editor.chain().updateAttributes("image",{title:e.target.value}).run()}/>
          </label>
          <label>
            Largeur (px)
            <input
              type="number"
              min={100}
              max={2000}
              value={state.attrs.width || 1200}
              onChange={(e) =>
                editor
                  .chain()
                  .updateAttributes("image", { width: Number(e.target.value) })
                  .run()
              }
            />
          </label>
          <button
            type="button"
            onClick={() => editor.chain().focus().deleteSelection().run()}
          >
            Retirer l’image
          </button>
        </div>
      )}
      <input
        hidden
        className="blog-native-file"
        ref={file}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
        onChange={(e) => {
          const selected = e.target.files?.[0];
          if (selected) void upload(selected);
          e.target.value = "";
        }}
      />
      {uploading && (
        <p role="status">Importation et optimisation de l’image…</p>
      )}
      {error && <p role="alert">{error}</p>}
      <EditorContent editor={editor} />
      {block&&<BlogBlockComposer initial={block.data} onClose={()=>setBlock(null)} onSave={data=>{if(typeof block.pos==='number'){const node=editor.state.doc.nodeAt(block.pos);if(node?.type.name==='mentoraBlock')editor.view.dispatch(editor.state.tr.setNodeMarkup(block.pos,undefined,{data}));}else editor.chain().focus().insertContent([{type:'mentoraBlock',attrs:{data}},{type:'paragraph'}]).run();setBlock(null);}}/>}
      {library && (
        <BlogMediaLibrary onChoose={insert} onClose={() => setLibrary(false)} />
      )}
    </section>
  );
}
