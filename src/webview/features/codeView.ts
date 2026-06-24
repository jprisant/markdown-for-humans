/**
 * Code view: an inline, editable raw-markdown view that replaces the rendered
 * WYSIWYG editor in place. It flows in the same framed content area as the live
 * view (it carries the `markdown-editor` class) and grows with the document so
 * the editor scrolls as a whole - it is not a nested scrollable container.
 *
 * Editing happens in a transparent textarea layered over a highlighted <pre>
 * mirror (see markdownHighlight). On exit, the edited markdown is parsed back
 * into the ProseMirror document.
 *
 * Auto-format: an "Auto-format" checkbox tidies the source via the in-house
 * beautifier. Its initial state comes from the global setting
 * (markdownForHumans.codeView.autoFormat) and can be overridden per editor.
 * While enabled, the source is beautified on entry to the code view; checking
 * the box beautifies immediately.
 */
import type { Editor } from '@tiptap/core';
import { getEditorMarkdownForSync } from '../utils/markdownSerialization';
import { beautifyMarkdown } from '../../shared/markdownBeautify';
import { highlightMarkdown } from './markdownHighlight';

let active = false;
let root: HTMLElement | null = null;
let input: HTMLTextAreaElement | null = null;
let highlight: HTMLElement | null = null;

// Auto-format: per-editor override on top of the global setting default.
let autoFormatDefault = false;
let autoFormatOverride: boolean | null = null;

export function isCodeViewActive(): boolean {
  return active;
}

/** Set the default Auto-format state from the global setting. */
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

function syncHighlight(): void {
  if (!input || !highlight) return;
  // Trailing newline keeps the final line aligned between the layers.
  highlight.innerHTML = `${highlightMarkdown(input.value)}\n`;
}

function autoGrow(): void {
  if (!input) return;
  input.style.height = 'auto';
  input.style.height = `${input.scrollHeight}px`;
}

function buildAutoFormatBar(): HTMLElement {
  const bar = document.createElement('div');
  bar.className = 'mdfh-code-actions';

  const label = document.createElement('label');
  label.className = 'mdfh-autoformat';

  const checkbox = document.createElement('input');
  checkbox.type = 'checkbox';
  checkbox.checked = autoFormatEnabled();

  const text = document.createElement('span');
  text.textContent = 'Auto-format';

  checkbox.addEventListener('change', () => {
    autoFormatOverride = checkbox.checked;
    if (checkbox.checked && input) {
      input.value = beautifyMarkdown(input.value);
      syncHighlight();
      autoGrow();
    }
  });

  label.appendChild(checkbox);
  label.appendChild(text);
  bar.appendChild(label);
  return bar;
}

function buildCodeView(markdown: string): HTMLElement {
  const container = document.createElement('div');
  container.className = 'markdown-editor mdfh-code-view';

  container.appendChild(buildAutoFormatBar());

  const wrap = document.createElement('div');
  wrap.className = 'mdfh-code-wrap';

  const pre = document.createElement('pre');
  pre.className = 'mdfh-code-shared mdfh-code-highlight';
  const code = document.createElement('code');
  pre.appendChild(code);
  highlight = code;

  const textarea = document.createElement('textarea');
  textarea.className = 'mdfh-code-shared mdfh-code-input';
  textarea.spellcheck = false;
  textarea.value = markdown;
  input = textarea;

  textarea.addEventListener('input', () => {
    syncHighlight();
    autoGrow();
  });

  wrap.appendChild(pre);
  wrap.appendChild(textarea);
  container.appendChild(wrap);
  return container;
}

function getEditorEditable(): HTMLElement | null {
  const editorRoot = document.querySelector('#editor');
  return (editorRoot?.querySelector('.ProseMirror') as HTMLElement | null) ?? null;
}

function enterCodeView(editor: Editor): void {
  const editorRoot = document.querySelector('#editor') as HTMLElement | null;
  if (!editorRoot || active) return;

  let markdown = getEditorMarkdownForSync(editor, 'preserve');
  if (autoFormatEnabled()) {
    markdown = beautifyMarkdown(markdown);
  }

  const editable = getEditorEditable();
  if (editable) editable.style.display = 'none';

  root = buildCodeView(markdown);
  editorRoot.appendChild(root);
  active = true;
  syncHighlight();
  autoGrow();
  input?.focus();
  setToolbarActive(true);
}

function exitCodeView(editor: Editor): void {
  if (!active) return;
  const markdown = input?.value ?? '';

  root?.remove();
  root = null;
  input = null;
  highlight = null;

  const editable = getEditorEditable();
  if (editable) editable.style.display = '';

  editor.commands.setContent(markdown, { contentType: 'markdown' });
  active = false;
  setToolbarActive(false);
}
