"use client";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import { useEffect } from "react";

export default function Editor({
  content, editable, onChange,
}: { content: string; editable: boolean; onChange: (html: string) => void }) {
  const editor = useEditor({
    extensions: [StarterKit, Underline],
    content,
    editable,
    editorProps: { attributes: { class: "editor-body" } },
    onUpdate: ({ editor }) => onChange(editor.getHTML()),
    immediatelyRender: false,
  });
  useEffect(() => { editor?.setEditable(editable); }, [editor, editable]);
  if (!editor) return null;
  const B = ({ on, c, children, title }: { on?: boolean; c: () => void; children: React.ReactNode; title: string }) => (
    <button type="button" title={title} className={on ? "on" : ""} onClick={c}>{children}</button>
  );
  return (
    <div>
      {editable && (
        <div className="toolbar">
          <B title="Bold" on={editor.isActive("bold")} c={() => editor.chain().focus().toggleBold().run()}><b>B</b></B>
          <B title="Italic" on={editor.isActive("italic")} c={() => editor.chain().focus().toggleItalic().run()}><i>I</i></B>
          <B title="Underline" on={editor.isActive("underline")} c={() => editor.chain().focus().toggleUnderline().run()}><u>U</u></B>
          <B title="Heading 1" on={editor.isActive("heading", { level: 1 })} c={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}>H1</B>
          <B title="Heading 2" on={editor.isActive("heading", { level: 2 })} c={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}>H2</B>
          <B title="Heading 3" on={editor.isActive("heading", { level: 3 })} c={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}>H3</B>
          <B title="Bullet list" on={editor.isActive("bulletList")} c={() => editor.chain().focus().toggleBulletList().run()}>• List</B>
          <B title="Numbered list" on={editor.isActive("orderedList")} c={() => editor.chain().focus().toggleOrderedList().run()}>1. List</B>
          <B title="Paragraph" c={() => editor.chain().focus().setParagraph().run()}>¶</B>
        </div>
      )}
      <EditorContent editor={editor} />
    </div>
  );
}
