/**
 * Code view: an inline, editable raw-markdown view that replaces the rendered
 * WYSIWYG editor in place. It flows in the same framed content area as the live
 * view (it carries the `markdown-editor` class) and grows with the document so
 * the editor scrolls as a whole - it is not a nested scrollable container.
 *
 * The view is a plain visible textarea (monospace, themed). On exit, the edited
 * markdown is parsed back into the ProseMirror document. Syntax highlighting is
 * a deliberate follow-up: an earlier transparent-textarea overlay rendered
 * blank in the webview, so this prioritizes a reliably visible editor.
 *
 * Auto-format: an "Auto-format" checkbox tidies the source via the in-house
 * beautifier. Its initial state comes from the global setting
 * (markdownForHumans.codeView.autoFormat) and can be overridden per editor.
 * While enabled, the source is beautified on entry; checking the box beautifies
 * immediately.
 */
import type { Editor } from '@tiptap/core';
import { getEditorMarkdownForSync } from '../utils/markdownSerialization';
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
  input?.focus();
  setToolbarActive(true);
}

function exitCodeView(editor: Editor): void {
  if (!active) return;
  const markdown = input?.value ?? '';

  root?.remove();
  root = null;
  input = null;

  const editable = getEditorEditable();
  if (editable) editable.style.display = '';

  editor.commands.setContent(markdown, { contentType: 'markdown' });
  active = false;
  setToolbarActive(false);
}
