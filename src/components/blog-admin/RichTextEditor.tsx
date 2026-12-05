"use client";

import { useRef, useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import LinkExtension from "@tiptap/extension-link";
import ImageExtension from "@tiptap/extension-image";
import TextAlign from "@tiptap/extension-text-align";
import { TextStyle } from "@tiptap/extension-text-style";
import Color from "@tiptap/extension-color";
import Highlight from "@tiptap/extension-highlight";
import { Table } from "@tiptap/extension-table";
import TableRow from "@tiptap/extension-table-row";
import TableCell from "@tiptap/extension-table-cell";
import TableHeader from "@tiptap/extension-table-header";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Code,
  Heading1,
  Heading2,
  Heading3,
  Highlighter,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  Palette,
  Quote,
  Redo2,
  RemoveFormatting,
  Strikethrough,
  Table2,
  Underline as UnderlineIcon,
  Undo2,
} from "lucide-react";
import { toast } from "sonner";

interface RichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
}

async function uploadInlineImageFile(file: File): Promise<string | null> {
  const formData = new FormData();
  formData.append("image", file);
  formData.append("folder", "inline");

  const res = await fetch("/api/blogs/upload-image", {
    method: "POST",
    body: formData,
  });
  const json = await res.json();
  if (!res.ok || !json.success || !json.data?.url) {
    throw new Error(json.message || "Inline image upload failed.");
  }
  return json.data.url as string;
}

export default function RichTextEditor({ value, onChange }: RichTextEditorProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
      }),
      Underline,
      TextStyle,
      Color,
      Highlight.configure({ multicolor: true }),
      TextAlign.configure({
        types: ["heading", "paragraph"],
      }),
      LinkExtension.configure({
        openOnClick: false,
        HTMLAttributes: {
          rel: "noopener noreferrer",
        },
      }),
      ImageExtension.configure({
        HTMLAttributes: {
          loading: "lazy",
          decoding: "async",
        },
      }),
      Table.configure({
        resizable: false,
      }),
      TableRow,
      TableHeader,
      TableCell,
    ],
    content: value,
    onUpdate: ({ editor: ed }) => {
      onChange(ed.getHTML());
    },
    editorProps: {
      attributes: {
        class:
          "blog-prose min-h-[340px] max-h-[620px] overflow-y-auto p-4 sm:p-5 focus:outline-none bg-white",
      },
      handlePaste: (_view, event) => {
        const items = event.clipboardData?.items;
        if (!items) return false;
        for (const item of Array.from(items)) {
          if (item.type.startsWith("image/")) {
            const file = item.getAsFile();
            if (!file) continue;
            event.preventDefault();
            setUploadingImage(true);
            uploadInlineImageFile(file)
              .then((url) => {
                if (url && editor) {
                  editor.chain().focus().setImage({ src: url, alt: file.name }).run();
                  toast.success("Pasted image uploaded.");
                }
              })
              .catch((err) => {
                toast.error(
                  err instanceof Error ? err.message : "Failed to upload pasted image."
                );
              })
              .finally(() => setUploadingImage(false));
            return true;
          }
        }
        return false;
      },
    },
  });

  if (!editor) {
    return (
      <div className="border border-[var(--color-border)] rounded-lg p-6 bg-[var(--color-paper)] text-sm text-[var(--color-muted)]">
        Loading editor...
      </div>
    );
  }

  const handleSetLink = () => {
    const previousUrl = editor.getAttributes("link").href || "";
    const url = window.prompt("Enter link URL (https://... or /...):", previousUrl);
    if (url === null) return;
    if (url.trim() === "") {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      return;
    }
    editor.chain().focus().extendMarkRange("link").setLink({ href: url.trim() }).run();
  };

  const handleInlineImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploadingImage(true);
    try {
      const url = await uploadInlineImageFile(file);
      if (url) {
        editor.chain().focus().setImage({ src: url, alt: file.name }).run();
        toast.success("Image inserted.");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to upload image.");
    } finally {
      setUploadingImage(false);
    }
  };

  const btnClass = (active = false) =>
    `p-1.5 rounded text-xs border transition-colors ${
      active
        ? "bg-[var(--color-primary)] text-white border-[var(--color-primary)]"
        : "bg-white text-[var(--color-ink)] border-transparent hover:bg-[var(--color-surface)]"
    }`;

  return (
    <div className="border border-[var(--color-border)] rounded-lg overflow-hidden bg-[var(--color-paper)]">
      {/* Toolbar */}
      <div
        className="flex flex-wrap items-center gap-1 p-2 border-b border-[var(--color-border)] bg-[var(--color-surface)]"
        role="toolbar"
        aria-label="Article formatting toolbar"
      >
        <button
          type="button"
          title="Heading 1"
          onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
          className={btnClass(editor.isActive("heading", { level: 1 }))}
        >
          <Heading1 className="w-4 h-4" />
        </button>
        <button
          type="button"
          title="Heading 2"
          onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
          className={btnClass(editor.isActive("heading", { level: 2 }))}
        >
          <Heading2 className="w-4 h-4" />
        </button>
        <button
          type="button"
          title="Heading 3"
          onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
          className={btnClass(editor.isActive("heading", { level: 3 }))}
        >
          <Heading3 className="w-4 h-4" />
        </button>

        <span className="w-px h-5 bg-[var(--color-border)] mx-1" aria-hidden="true" />

        <button
          type="button"
          title="Bold"
          onClick={() => editor.chain().focus().toggleBold().run()}
          className={btnClass(editor.isActive("bold"))}
        >
          <Bold className="w-4 h-4" />
        </button>
        <button
          type="button"
          title="Italic"
          onClick={() => editor.chain().focus().toggleItalic().run()}
          className={btnClass(editor.isActive("italic"))}
        >
          <Italic className="w-4 h-4" />
        </button>
        <button
          type="button"
          title="Underline"
          onClick={() => editor.chain().focus().toggleUnderline().run()}
          className={btnClass(editor.isActive("underline"))}
        >
          <UnderlineIcon className="w-4 h-4" />
        </button>
        <button
          type="button"
          title="Strikethrough"
          onClick={() => editor.chain().focus().toggleStrike().run()}
          className={btnClass(editor.isActive("strike"))}
        >
          <Strikethrough className="w-4 h-4" />
        </button>

        <label
          title="Text color"
          className="inline-flex items-center gap-1 px-1.5 py-1 rounded hover:bg-white cursor-pointer"
        >
          <Palette className="w-3.5 h-3.5 text-[var(--color-ink)]" />
          <input
            type="color"
            aria-label="Text color"
            onChange={(e) => editor.chain().focus().setColor(e.target.value).run()}
            className="!w-5 !h-5 !p-0 !border-0 bg-transparent cursor-pointer"
          />
        </label>

        <label
          title="Highlight color"
          className="inline-flex items-center gap-1 px-1.5 py-1 rounded hover:bg-white cursor-pointer"
        >
          <Highlighter className="w-3.5 h-3.5 text-[var(--color-ink)]" />
          <input
            type="color"
            defaultValue="#fef08a"
            aria-label="Background highlight color"
            onChange={(e) =>
              editor.chain().focus().toggleHighlight({ color: e.target.value }).run()
            }
            className="!w-5 !h-5 !p-0 !border-0 bg-transparent cursor-pointer"
          />
        </label>

        <span className="w-px h-5 bg-[var(--color-border)] mx-1" aria-hidden="true" />

        <button
          type="button"
          title="Align left"
          onClick={() => editor.chain().focus().setTextAlign("left").run()}
          className={btnClass(editor.isActive({ textAlign: "left" }))}
        >
          <AlignLeft className="w-4 h-4" />
        </button>
        <button
          type="button"
          title="Align center"
          onClick={() => editor.chain().focus().setTextAlign("center").run()}
          className={btnClass(editor.isActive({ textAlign: "center" }))}
        >
          <AlignCenter className="w-4 h-4" />
        </button>
        <button
          type="button"
          title="Align right"
          onClick={() => editor.chain().focus().setTextAlign("right").run()}
          className={btnClass(editor.isActive({ textAlign: "right" }))}
        >
          <AlignRight className="w-4 h-4" />
        </button>
        <button
          type="button"
          title="Justify"
          onClick={() => editor.chain().focus().setTextAlign("justify").run()}
          className={btnClass(editor.isActive({ textAlign: "justify" }))}
        >
          <AlignJustify className="w-4 h-4" />
        </button>

        <span className="w-px h-5 bg-[var(--color-border)] mx-1" aria-hidden="true" />

        <button
          type="button"
          title="Bullet list"
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          className={btnClass(editor.isActive("bulletList"))}
        >
          <List className="w-4 h-4" />
        </button>
        <button
          type="button"
          title="Ordered list"
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          className={btnClass(editor.isActive("orderedList"))}
        >
          <ListOrdered className="w-4 h-4" />
        </button>
        <button
          type="button"
          title="Blockquote"
          onClick={() => editor.chain().focus().toggleBlockquote().run()}
          className={btnClass(editor.isActive("blockquote"))}
        >
          <Quote className="w-4 h-4" />
        </button>
        <button
          type="button"
          title="Code block"
          onClick={() => editor.chain().focus().toggleCodeBlock().run()}
          className={btnClass(editor.isActive("codeBlock"))}
        >
          <Code className="w-4 h-4" />
        </button>

        <span className="w-px h-5 bg-[var(--color-border)] mx-1" aria-hidden="true" />

        <button
          type="button"
          title="Insert / Edit link"
          onClick={handleSetLink}
          className={btnClass(editor.isActive("link"))}
        >
          <Link2 className="w-4 h-4" />
        </button>

        <button
          type="button"
          title="Upload inline image"
          disabled={uploadingImage}
          onClick={() => fileInputRef.current?.click()}
          className={btnClass(false)}
        >
          <ImagePlus className="w-4 h-4" />
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={handleInlineImagePick}
          className="hidden"
        />

        <button
          type="button"
          title="Insert 3x3 table"
          onClick={() =>
            editor
              .chain()
              .focus()
              .insertTable({ rows: 3, cols: 3, withHeaderRow: true })
              .run()
          }
          className={btnClass(editor.isActive("table"))}
        >
          <Table2 className="w-4 h-4" />
        </button>

        <button
          type="button"
          title="Clear formatting"
          onClick={() => editor.chain().focus().unsetAllMarks().clearNodes().run()}
          className={btnClass(false)}
        >
          <RemoveFormatting className="w-4 h-4" />
        </button>

        <span className="w-px h-5 bg-[var(--color-border)] mx-1" aria-hidden="true" />

        <button
          type="button"
          title="Undo"
          disabled={!editor.can().undo()}
          onClick={() => editor.chain().focus().undo().run()}
          className={btnClass(false)}
        >
          <Undo2 className="w-4 h-4" />
        </button>
        <button
          type="button"
          title="Redo"
          disabled={!editor.can().redo()}
          onClick={() => editor.chain().focus().redo().run()}
          className={btnClass(false)}
        >
          <Redo2 className="w-4 h-4" />
        </button>

        {uploadingImage && (
          <span className="ml-2 text-xs text-[var(--color-muted)]">
            Uploading image...
          </span>
        )}
      </div>

      {/* Editable Content */}
      <EditorContent editor={editor} />
    </div>
  );
}
