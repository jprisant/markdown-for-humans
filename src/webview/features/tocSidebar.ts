/**
 * Outline sidebar: a custom in-webview panel docked beside the content (left or
 * right) showing the document outline as a collapsible tree. Chosen over VS
 * Code's native outline view because the native panel goes blank when switching
 * between the custom (webview) editor and the text editor.
 *
 * Settings: side (left/right), defaultLevel (deepest level shown by default,
 * still expandable), and width (preset). The overlay mode lives in tocOverlay.
 */
import { Editor } from '@tiptap/core';
import { buildOutlineFromEditor, type OutlineEntry } from '../utils/outline';
import { buildOutlineTree, type OutlineNode } from '../utils/outlineTree';
import { scrollToHeading } from '../utils/scrollToHeading';
import { isCodeViewActive, focusHeadingInCodeView } from './codeView';

type Side = 'left' | 'right';
type DefaultLevel = 'all' | 'h2' | 'h3' | 'h4';
type Width = 'default' | 'narrow' | 'medium' | 'wide';

let sidebar: HTMLElement | null = null;
let visible = false;
let side: Side = 'right';
let defaultLevel: DefaultLevel = 'all';
let width: Width = 'default';
let lastSignature = '';

export function isOutlineSidebarVisible(): boolean {
  return visible;
}

export function setOutlineSidebarSettings(s: {
  side?: Side;
  defaultLevel?: DefaultLevel;
  width?: Width;
}): void {
  if (s.side) side = s.side;
  if (s.defaultLevel) defaultLevel = s.defaultLevel;
  if (s.width) width = s.width;
  applyChrome();
}

function maxLevel(): number {
  if (defaultLevel === 'h2') return 2;
  if (defaultLevel === 'h3') return 3;
  if (defaultLevel === 'h4') return 4;
  return 99;
}

// The toolbar is sticky and wraps on narrow panes, so its height varies. Dock
// the fixed sidebar below the toolbar's current height so it is never clipped.
function positionBelowToolbar(): void {
  if (!sidebar) return;
  const toolbar = document.querySelector('.formatting-toolbar') as HTMLElement | null;
  sidebar.style.top = `${toolbar?.offsetHeight ?? 0}px`;
}

function applyChrome(): void {
  if (sidebar) {
    sidebar.classList.toggle('mdfh-outline-left', side === 'left');
    sidebar.classList.toggle('mdfh-outline-right', side === 'right');
    sidebar.setAttribute('data-width', width);
  }
  document.body.classList.toggle('mdfh-has-outline-left', visible && side === 'left');
  document.body.classList.toggle('mdfh-has-outline-right', visible && side === 'right');
  document.body.setAttribute('data-outline-width', visible ? width : 'none');
  if (visible) positionBelowToolbar();
}

function outlineSignature(entries: OutlineEntry[]): string {
  return entries.map(e => `${e.level}${e.text}`).join('');
}

function renderNode(editor: Editor, node: OutlineNode, container: HTMLElement): void {
  const row = document.createElement('div');
  row.className = `mdfh-outline-row mdfh-outline-level-${node.entry.level}`;

  const hasChildren = node.children.length > 0;
  const collapsed = hasChildren && node.entry.level >= maxLevel();

  const toggle = document.createElement('button');
  toggle.className = 'mdfh-outline-toggle';
  toggle.textContent = hasChildren ? (collapsed ? '▸' : '▾') : '';
  toggle.style.visibility = hasChildren ? 'visible' : 'hidden';

  const label = document.createElement('button');
  label.className = 'mdfh-outline-label';
  label.textContent = node.entry.text || '(Untitled)';
  label.onclick = () => {
    if (isCodeViewActive()) {
      focusHeadingInCodeView(node.entry.text);
    } else {
      scrollToHeading(editor, node.entry.pos);
    }
  };

  row.appendChild(toggle);
  row.appendChild(label);
  container.appendChild(row);

  const childWrap = document.createElement('div');
  childWrap.className = 'mdfh-outline-children';
  if (collapsed) childWrap.style.display = 'none';
  node.children.forEach(child => renderNode(editor, child, childWrap));
  container.appendChild(childWrap);

  if (hasChildren) {
    toggle.onclick = () => {
      const isHidden = childWrap.style.display === 'none';
      childWrap.style.display = isHidden ? '' : 'none';
      toggle.textContent = isHidden ? '▾' : '▸';
    };
  }
}

function render(editor: Editor): void {
  const list = sidebar?.querySelector('.mdfh-outline-list') as HTMLElement | null;
  if (!list) return;
  const entries = buildOutlineFromEditor(editor);
  lastSignature = outlineSignature(entries);
  list.innerHTML = '';
  const tree = buildOutlineTree(entries);
  if (tree.length === 0) {
    list.innerHTML = '<div class="mdfh-outline-empty">No headings yet.</div>';
    return;
  }
  tree.forEach(node => renderNode(editor, node, list));
}

/**
 * Re-render only when the heading structure actually changed, so typing body
 * text does not reset the user's expand/collapse state on every keystroke.
 */
export function refreshOutlineSidebar(editor: Editor): void {
  if (!visible || !sidebar) return;
  if (outlineSignature(buildOutlineFromEditor(editor)) === lastSignature) return;
  render(editor);
}

function create(): HTMLElement {
  const el = document.createElement('div');
  el.className = 'mdfh-outline-sidebar';
  el.setAttribute('role', 'complementary');
  el.setAttribute('aria-label', 'Document outline');
  el.innerHTML = `
    <div class="mdfh-outline-header">
      <span class="mdfh-outline-title">Outline</span>
      <div class="mdfh-outline-actions">
        <button class="mdfh-outline-popout" title="Show as overlay instead">Overlay</button>
        <button class="mdfh-outline-close" aria-label="Close outline" title="Close">×</button>
      </div>
    </div>
    <div class="mdfh-outline-list" role="list"></div>
  `;
  (el.querySelector('.mdfh-outline-close') as HTMLElement).onclick = () => hide();
  (el.querySelector('.mdfh-outline-popout') as HTMLElement).onclick = () =>
    window.dispatchEvent(new CustomEvent('switchOutlineMode', { detail: { to: 'overlay' } }));
  document.body.appendChild(el);
  sidebar = el;
  window.addEventListener('resize', () => {
    if (visible) positionBelowToolbar();
  });
  return el;
}

function show(editor: Editor): void {
  if (!sidebar) create();
  visible = true;
  render(editor);
  applyChrome();
  sidebar?.classList.add('visible');
  positionBelowToolbar();
}

function hide(): void {
  visible = false;
  sidebar?.classList.remove('visible');
  applyChrome();
}

export function showOutlineSidebar(editor: Editor): void {
  show(editor);
}

export function hideOutlineSidebar(): void {
  hide();
}

export function toggleOutlineSidebar(editor: Editor): void {
  if (visible) {
    hide();
  } else {
    show(editor);
  }
}
