/**
 * Code view: an inline, editable raw-markdown view that replaces the rendered
 * WYSIWYG editor in place. It flows in the same framed content area as the live
 * view (it carries the `markdown-editor` class) and grows with the document so
 * the editor scrolls as a whole - it is not a nested scrollable container.
 *
 * The view is a plain visible textarea (monospace, themed). On exit, the edited
 * markdown is parsed back into the ProseMirror document. Syntax highlighting is
 * a deliberate follow-up.
 *
 * Cursor continuity: toggling preserves the section the user is in (heading
 * granularity). Entering anchors the textarea to the heading nearest the live
 * cursor; exiting scrolls the live view back to the heading nearest the code
 * cursor. The outline can also drive the code-view cursor via
 * focusHeadingInCodeView.
 *
 * Format: a "Format markdown" checkbox tidies the source via the in-house
 * beautifier (table alignment, list/heading normalization, blank-line collapse)
 * on entry, and immediately when ticked. Default comes from the global setting
 * (markdownForHumans.codeView.autoFormat), overridable per editor.
 */
import type { Editor } from '@tiptap/core';
import { getEditorMarkdownForSync } from '../utils/markdownSerialization';
import { buildOutlineFromEditor } from '../utils/outline';
import { scrollToHeading } from '../utils/scrollToHeading';
import { beautifyMarkdown } from '../../shared/markdownBeautify';

let active = false;
let root: HTMLElement | null = null;
let input: HTMLTextAreaElement | null = null;

let autoFormatDefault = false;
let autoFormatOverride: boolean | null = null;

export function isCodeViewActive(): boolean {
  return active;
}

export function setAutoFormatDefault(on: boolean): void {
  autoFormatDefault = on;
}

function autoFormatEnabled(): boolean {
  return autoFormatOverride ?? autoFormatDefault;
}

export function toggleCodeView(editor: Editor): void {
  if (active) {
    exitCodeView(editor);
  } else {
    enterCodeView(editor);
  }
}

function setToolbarActive(on: boolean): void {
  document.querySelector('.code-view-button')?.classList.toggle('active', on);
}

function autoGrow(): void {
  if (!input) return;
  input.style.height = 'auto';
  input.style.height = `${input.scrollHeight}px`;
}

// --- Heading <-> position mapping (section-level cursor continuity) ---

function headingLineOffset(markdown: string, text: string): number {
  const target = text.trim();
  const lines = markdown.split('\n');
  let offset = 0;
  for (const line of lines) {
    const m = line.match(/^#{1,6}\s+(.*)$/);
    if (m && m[1].trim() === target) return offset;
    offset += line.length + 1;
  }
  return -1;
}

function headingTextAtOrAbove(markdown: string, charIndex: number): string | null {
  const lines = markdown.split('\n');
  let offset = 0;
  let last: string | null = null;
  for (const line of lines) {
    if (offset > charIndex) break;
    const m = line.match(/^#{1,6}\s+(.*)$/);
    if (m) last = m[1].trim();
    offset += line.length + 1;
  }
  return last;
}

function nearestHeadingTextFromEditor(editor: Editor): string | null {
  const entries = buildOutlineFromEditor(editor);
  const cursor = editor.state.selection.from;
  let best: string | null = null;
  for (const e of entries) {
    if (e.pos <= cursor) best = e.text;
    else break;
  }
  return best;
}

/** Move the code-view cursor to a heading and scroll it into view. */
export function focusHeadingInCodeView(text: string): void {
  if (!active || !input) return;
  const idx = headingLineOffset(input.value, text);
  if (idx < 0) return;
  input.focus();
  input.setSelectionRange(idx, idx);
  const linesBefore = input.value.slice(0, idx).split('\n').length - 1;
  const lineHeight = 13 * 1.6;
  const inputTop = input.getBoundingClientRect().top + document.documentElement.scrollTop;
  document.documentElement.scrollTop = Math.max(0, inputTop + linesBefore * lineHeight - 60);
}

// --- Auto-format control ---

function buildAutoFormatBar(): HTMLElement {
  const bar = document.createElement('div');
  bar.className = 'mdfh-code-actions';

  const label = document.createElement('label');
  label.className = 'mdfh-autoformat';

  const checkbox = document.createElement('input');
  checkbox.type = 'checkbox';
  checkbox.checked = autoFormatEnabled();

  const text = document.createElement('span');
  text.textContent = 'Format markdown';

  checkbox.addEventListener('change', () => {
    autoFormatOverride = checkbox.checked;
    if (checkbox.checked && input) {
      input.value = beautifyMarkdown(input.value);
      autoGrow();
    }
  });

  label.appendChild(checkbox);
  label.appendChild(text);
  bar.appendChild(label);

  const hint = document.createElement('span');
  hint.className = 'mdfh-code-hint';
  hint.textContent =
    'Aligns tables, normalizes lists and spacing. Tidies now and on each entry to code view.';
  bar.appendChild(hint);
  return bar;
}

function buildCodeView(markdown: string): HTMLElement {
  const container = document.createElement('div');
  container.className = 'markdown-editor mdfh-code-view';

  container.appendChild(buildAutoFormatBar());

  const textarea = document.createElement('textarea');
  textarea.className = 'mdfh-code-input';
  textarea.spellcheck = false;
  textarea.value = markdown;
  textarea.addEventListener('input', autoGrow);
  input = textarea;

  container.appendChild(textarea);
  return container;
}

function getEditorEditable(): HTMLElement | null {
  const editorRoot = document.querySelector('#editor');
  return (editorRoot?.querySelector('.ProseMirror') as HTMLElement | null) ?? null;
}

function enterCodeView(editor: Editor): void {
  const editorRoot = document.querySelector('#editor') as HTMLElement | null;
  if (!editorRoot || active) return;

  const anchorHeading = nearestHeadingTextFromEditor(editor);
  let markdown = getEditorMarkdownForSync(editor, 'preserve');
  if (autoFormatEnabled()) {
    markdown = beautifyMarkdown(markdown);
  }

  const editable = getEditorEditable();
  if (editable) editable.style.display = 'none';

  root = buildCodeView(markdown);
  editorRoot.appendChild(root);
  active = true;
  autoGrow();

  if (anchorHeading) {
    focusHeadingInCodeView(anchorHeading);
  } else {
    input?.focus();
    input?.setSelectionRange(0, 0);
  }
  setToolbarActive(true);
}

function exitCodeView(editor: Editor): void {
  if (!active) return;
  const markdown = input?.value ?? '';
  const anchorHeading = headingTextAtOrAbove(markdown, input?.selectionStart ?? 0);

  root?.remove();
  root = null;
  input = null;

  const editable = getEditorEditable();
  if (editable) editable.style.display = '';

  editor.commands.setContent(markdown, { contentType: 'markdown' });
  active = false;
  setToolbarActive(false);

  if (anchorHeading) {
    const entry = buildOutlineFromEditor(editor).find(e => e.text.trim() === anchorHeading.trim());
    if (entry) scrollToHeading(editor, entry.pos);
  }
}
