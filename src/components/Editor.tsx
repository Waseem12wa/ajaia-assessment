"use client";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import LinkExt from "@tiptap/extension-link";
import TextAlign from "@tiptap/extension-text-align";
import { useEffect } from "react";

const IC = { w: 15, h: 15 };
const svg = (d: React.ReactNode, fill = false) => (
  <svg width={IC.w} height={IC.h} viewBox="0 0 24 24" fill={fill ? "currentColor" : "none"}
    stroke={fill ? "none" : "currentColor"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{d}</svg>
);

const ICONS = {
  bold: <svg width={IC.w} height={IC.h} viewBox="0 0 24 24" fill="currentColor"><path d="M6 4h7a4 4 0 0 1 2.5 7.1A4.5 4.5 0 0 1 13.5 20H6V4Zm3 3v4h3.5a2 2 0 0 0 0-4H9Zm0 7v3h4.5a1.5 1.5 0 0 0 0-3H9Z" /></svg>,
  italic: <svg width={IC.w} height={IC.h} viewBox="0 0 24 24" fill="currentColor"><path d="M10 4h9v2h-3.3l-4.1 12H15v2H6v-2h3.3l4.1-12H10V4Z" /></svg>,
  underline: <svg width={IC.w} height={IC.h} viewBox="0 0 24 24" fill="currentColor"><path d="M7 3v7a5 5 0 0 0 10 0V3h-2v7a3 3 0 0 1-6 0V3H7Zm-1 17h12v2H6v-2Z" /></svg>,
  strike: <svg width={IC.w} height={IC.h} viewBox="0 0 24 24" fill="currentColor"><path d="M17.2 5.3A6 6 0 0 0 12.5 3C9 3 6.5 5 6.5 8c0 .3 0 .6.1.9H4v2h16V8.9h-9.5c-.4-1-1-1.9-1-2.4 0-1.2 1.2-2 3-2 1.4 0 2.7.7 4.7.8ZM4 14h16v2h-6.3c.4.9.8 1.7.8 2.5 0 1.9-1.6 3.5-4 3.5-3.4 0-5.9-1.9-6.4-4.5h2.6c.3 1.3 1.8 2.3 3.8 2.3 1 0 1.9-.5 1.9-1.5 0-.6-.3-1.1-.8-1.5H4v-2Z" transform="translate(0 -1)"/></svg>,
  link: svg(<><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7" /><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7" /></>),
  bullet: svg(<><circle cx="4" cy="6" r="1.4" fill="currentColor" stroke="none" /><circle cx="4" cy="12" r="1.4" fill="currentColor" stroke="none" /><circle cx="4" cy="18" r="1.4" fill="currentColor" stroke="none" /><path d="M9 6h11M9 12h11M9 18h11" /></>),
  ordered: svg(<><path d="M9 6h11M9 12h11M9 18h11" /><text x="3.2" y="8" fontSize="7" fill="currentColor" stroke="none" fontWeight="700">1</text><text x="3.2" y="14" fontSize="7" fill="currentColor" stroke="none" fontWeight="700">2</text><text x="3.2" y="20" fontSize="7" fill="currentColor" stroke="none" fontWeight="700">3</text></>),
  quote: svg(<path d="M10 8c-3 .5-5 2.6-5 6v2h5v-5H7.5C7.8 9.7 8.8 8.8 10 8.5V8Zm9 0c-3 .5-5 2.6-5 6v2h5v-5h-2.5c.3-1.3 1.3-2.2 2.5-2.5V8Z" fill="currentColor" stroke="none" />),
  code: svg(<path d="m8 6-6 6 6 6M16 6l6 6-6 6" />),
  alignL: svg(<path d="M4 6h16M4 12h10M4 18h13" />),
  alignC: svg(<path d="M4 6h16M7 12h10M5.5 18h13" />),
  alignR: svg(<path d="M4 6h16M10 12h10M7 18h13" />),
  hr: svg(<path d="M4 12h16" />),
  undo: svg(<><path d="M3 7v6h6" /><path d="M21 17a9 9 0 0 0-15-6.7L3 13" /></>),
  redo: svg(<><path d="M21 7v6h-6" /><path d="M3 17a9 9 0 0 1 15-6.7L21 13" /></>),
};

export default function Editor({
  content, editable, onChange,
}: { content: string; editable: boolean; onChange: (html: string) => void }) {
  const editor = useEditor({
    extensions: [
      StarterKit,
      Underline,
      LinkExt.configure({ openOnClick: false, autolink: true }),
      TextAlign.configure({ types: ["heading", "paragraph"] }),
    ],
    content,
    editable,
    editorProps: { attributes: { class: "editor-body" + (editable ? "" : " read-only") } },
    onUpdate: ({ editor }) => onChange(editor.getHTML()),
    immediatelyRender: false,
  });
  useEffect(() => { editor?.setEditable(editable); }, [editor, editable]);
  useEffect(() => {
    editor?.setOptions({ editorProps: { attributes: { class: editable ? "editor-body" : "editor-body read-only" } } });
  }, [editor, editable]);
  if (!editor) return null;

  const setLink = () => {
    const prev = editor.getAttributes("link").href as string | undefined;
    const url = window.prompt("Link URL:", prev ?? "https://");
    if (url === null) return;
    if (!url.trim() || url.trim() === "https://") editor.chain().focus().unsetLink().run();
    else editor.chain().focus().extendMarkRange("link").setLink({ href: url.trim() }).run();
  };

  const B = ({ title, on, c, icon, label }: {
    title: string; on?: boolean; c: () => void; icon?: React.ReactNode; label?: string;
  }) => (
    <button type="button" title={title} className={"tbtn" + (on ? " on" : "")} onClick={c}>
      {icon}{label}
    </button>
  );
  const sep = <span className="t-sep" />;

  return (
    <div>
      {editable && (
        <div className="toolbar">
          <B title="Bold (Ctrl+B)" icon={ICONS.bold} on={editor.isActive("bold")} c={() => editor.chain().focus().toggleBold().run()} />
          <B title="Italic (Ctrl+I)" icon={ICONS.italic} on={editor.isActive("italic")} c={() => editor.chain().focus().toggleItalic().run()} />
          <B title="Underline (Ctrl+U)" icon={ICONS.underline} on={editor.isActive("underline")} c={() => editor.chain().focus().toggleUnderline().run()} />
          <B title="Strikethrough" icon={ICONS.strike} on={editor.isActive("strike")} c={() => editor.chain().focus().toggleStrike().run()} />
          <B title="Link" icon={ICONS.link} on={editor.isActive("link")} c={setLink} />
          {sep}
          <B title="Heading 1" label="H1" on={editor.isActive("heading", { level: 1 })} c={() => editor.chain().focus().toggleHeading({ level: 1 }).run()} />
          <B title="Heading 2" label="H2" on={editor.isActive("heading", { level: 2 })} c={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} />
          <B title="Heading 3" label="H3" on={editor.isActive("heading", { level: 3 })} c={() => editor.chain().focus().toggleHeading({ level: 3 }).run()} />
          {sep}
          <B title="Bullet list" icon={ICONS.bullet} on={editor.isActive("bulletList")} c={() => editor.chain().focus().toggleBulletList().run()} />
          <B title="Numbered list" icon={ICONS.ordered} on={editor.isActive("orderedList")} c={() => editor.chain().focus().toggleOrderedList().run()} />
          <B title="Quote" icon={ICONS.quote} on={editor.isActive("blockquote")} c={() => editor.chain().focus().toggleBlockquote().run()} />
          <B title="Code block" icon={ICONS.code} on={editor.isActive("codeBlock")} c={() => editor.chain().focus().toggleCodeBlock().run()} />
          {sep}
          <B title="Align left" icon={ICONS.alignL} on={editor.isActive({ textAlign: "left" })} c={() => editor.chain().focus().setTextAlign("left").run()} />
          <B title="Align center" icon={ICONS.alignC} on={editor.isActive({ textAlign: "center" })} c={() => editor.chain().focus().setTextAlign("center").run()} />
          <B title="Align right" icon={ICONS.alignR} on={editor.isActive({ textAlign: "right" })} c={() => editor.chain().focus().setTextAlign("right").run()} />
          <B title="Divider" icon={ICONS.hr} c={() => editor.chain().focus().setHorizontalRule().run()} />
          {sep}
          <B title="Undo (Ctrl+Z)" icon={ICONS.undo} c={() => editor.chain().focus().undo().run()} />
          <B title="Redo (Ctrl+Shift+Z)" icon={ICONS.redo} c={() => editor.chain().focus().redo().run()} />
        </div>
      )}
      <EditorContent editor={editor} />
    </div>
  );
}
