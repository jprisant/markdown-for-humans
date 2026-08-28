/**
 * Code view: an inline, editable raw-markdown view that replaces the rendered
 * WYSIWYG editor in place. It flows in the same framed content area as the live
 * view and grows with the document so the editor scrolls as a whole - it is not
 * a nested scrollable container.
 *
 * Editing + syntax highlighting are provided by CodeMirror 6 (markdown language,
 * light/dark theme matching the editor appearance). On exit, the edited markdown
 * is parsed back into the ProseMirror document.
 *
 * Cursor continuity: toggling preserves the section the user is in (heading
 * granularity). Entering anchors the code cursor to the heading nearest the live
 * cursor; exiting scrolls the live view back to the heading nearest the code
 * cursor. The outline drives the code cursor via focusHeadingInCodeView.
 *
 * Format: a "Format markdown" checkbox tidies the source via the in-house
 * beautifier on entry, and immediately when ticked. Default comes from the
 * global setting (markdownForHumans.codeView.autoFormat), overridable per editor.
 */
import type { Editor } from '@tiptap/core';
import { EditorView } from '@codemirror/view';
import { EditorSelection } from '@codemirror/state';
import { basicSetup } from 'codemirror';
import { markdown as markdownLanguage } from '@codemirror/lang-markdown';
import { oneDark } from '@codemirror/theme-one-dark';
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { tags as t } from '@lezer/highlight';
import { getEditorMarkdownForSync } from '../utils/markdownSerialization';
import { buildOutlineFromEditor } from '../utils/outline';
import { scrollToHeading } from '../utils/scrollToHeading';
import { beautifyMarkdown } from '../../shared/markdownBeautify';

let active = false;
let root: HTMLElement | null = null;
let view: EditorView | null = null;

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

function isDarkAppearance(): boolean {
  const html = document.documentElement;
  const body = document.body;
  if (html.classList.contains('mdfh-force-dark') || body.classList.contains('mdfh-force-dark')) {
    return true;
  }
  if (html.classList.contains('mdfh-force-light') || body.classList.contains('mdfh-force-light')) {
    return false;
  }
  return body.classList.contains('vscode-dark') || body.classList.contains('vscode-high-contrast');
}

// Blend CodeMirror into the editor: transparent background, the editor font, and
// grow-to-content so the page scrolls (no nested scrollbox).
const blendTheme = EditorView.theme({
  '&': { backgroundColor: 'transparent', color: 'var(--md-foreground)', height: 'auto' },
  '&.cm-focused': { outline: 'none' },
  '.cm-scroller': {
    overflow: 'visible',
    fontFamily:
      "var(--vscode-editor-font-family, 'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace)",
    fontSize: '13px',
    lineHeight: '1.6',
  },
  '.cm-gutters': { backgroundColor: 'transparent', border: 'none', color: 'var(--md-muted)' },
  '.cm-activeLine': { backgroundColor: 'transparent' },
  '.cm-activeLineGutter': { backgroundColor: 'transparent' },
});

// Vivid markdown syntax highlighting. CodeMirror's default light style is too
// muted (markdown only got structural bold), so map the markdown tags to real
// colors. Headings are colored (not bold/scaled); bold/italic are kept but
// uncolored, matching a clean syntax theme.
const HEADING_TAGS = [
  t.heading,
  t.heading1,
  t.heading2,
  t.heading3,
  t.heading4,
  t.heading5,
  t.heading6,
];
const lightHighlight = HighlightStyle.define([
  { tag: HEADING_TAGS, color: '#0a66c2', fontWeight: 'normal' },
  { tag: t.strong, fontWeight: 'bold' },
  { tag: t.emphasis, fontStyle: 'italic' },
  { tag: [t.link, t.url], color: '#0a8a6f' },
  { tag: t.monospace, color: '#b5651d' },
  { tag: t.list, color: '#0a66c2' },
  { tag: t.quote, color: '#4a8a3a' },
]);
const darkHighlight = HighlightStyle.define([
  { tag: HEADING_TAGS, color: '#4ea1ff', fontWeight: 'normal' },
  { tag: t.strong, fontWeight: 'bold' },
  { tag: t.emphasis, fontStyle: 'italic' },
  { tag: [t.link, t.url], color: '#4ec9b0' },
  { tag: t.monospace, color: '#ce9178' },
  { tag: t.list, color: '#569cd6' },
  { tag: t.quote, color: '#6a9955' },
]);

// --- Heading <-> offset mapping (section-level cursor continuity) ---

function headingLineOffset(doc: string, text: string): number {
  const target = text.trim();
  const lines = doc.split('\n');
  let offset = 0;
  for (const line of lines) {
    const m = line.match(/^#{1,6}\s+(.*)$/);
    if (m && m[1].trim() === target) return offset;
    offset += line.length + 1;
  }
  return -1;
}

function headingTextAtOrAbove(doc: string, charIndex: number): string | null {
  const lines = doc.split('\n');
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
  if (!active || !view) return;
  const idx = headingLineOffset(view.state.doc.toString(), text);
  if (idx < 0) return;
  view.focus();
  view.dispatch({
    selection: EditorSelection.cursor(idx),
    effects: EditorView.scrollIntoView(idx, { y: 'start', yMargin: 60 }),
  });
}

// --- Format control ---

function applyBeautify(): void {
  if (!view) return;
  const formatted = beautifyMarkdown(view.state.doc.toString());
  view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: formatted } });
}

function buildFormatBar(): HTMLElement {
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
    if (checkbox.checked) applyBeautify();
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

function buildCodeView(markdownText: string): HTMLElement {
  const container = document.createElement('div');
  container.className = 'mdfh-code-view';

  container.appendChild(buildFormatBar());

  const mount = document.createElement('div');
  mount.className = 'mdfh-code-cm';
  container.appendChild(mount);

  const dark = isDarkAppearance();
  view = new EditorView({
    doc: markdownText,
    extensions: [
      basicSetup,
      markdownLanguage(),
      EditorView.lineWrapping,
      blendTheme,
      ...(dark ? [oneDark] : []),
      syntaxHighlighting(dark ? darkHighlight : lightHighlight),
    ],
    parent: mount,
  });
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
  let markdownText = getEditorMarkdownForSync(editor, 'preserve');
  if (autoFormatEnabled()) {
    markdownText = beautifyMarkdown(markdownText);
  }

  const editable = getEditorEditable();
  if (editable) editable.style.display = 'none';

  root = buildCodeView(markdownText);
  editorRoot.appendChild(root);
  active = true;

  if (anchorHeading) {
    focusHeadingInCodeView(anchorHeading);
  } else {
    view?.focus();
  }
  setToolbarActive(true);
}

function exitCodeView(editor: Editor): void {
  if (!active) return;
  const markdownText = view?.state.doc.toString() ?? '';
  const anchorHeading = headingTextAtOrAbove(markdownText, view?.state.selection.main.head ?? 0);

  view?.destroy();
  view = null;
  root?.remove();
  root = null;

  const editable = getEditorEditable();
  if (editable) editable.style.display = '';

  editor.commands.setContent(markdownText, { contentType: 'markdown' });
  active = false;
  setToolbarActive(false);

  if (anchorHeading) {
    const entry = buildOutlineFromEditor(editor).find(e => e.text.trim() === anchorHeading.trim());
    if (entry) scrollToHeading(editor, entry.pos);
  }
}
