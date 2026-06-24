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
import { buildOutlineFromEditor } from '../utils/outline';
import { buildOutlineTree, type OutlineNode } from '../utils/outlineTree';
import { scrollToHeading } from '../utils/scrollToHeading';

type Side = 'left' | 'right';
type DefaultLevel = 'all' | 'h2' | 'h3' | 'h4';
type Width = 'default' | 'narrow' | 'medium' | 'wide';

let sidebar: HTMLElement | null = null;
let visible = false;
let side: Side = 'right';
let defaultLevel: DefaultLevel = 'all';
let width: Width = 'default';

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

function applyChrome(): void {
  if (sidebar) {
    sidebar.classList.toggle('mdfh-outline-left', side === 'left');
    sidebar.classList.toggle('mdfh-outline-right', side === 'right');
    sidebar.setAttribute('data-width', width);
  }
  document.body.classList.toggle('mdfh-has-outline-left', visible && side === 'left');
  document.body.classList.toggle('mdfh-has-outline-right', visible && side === 'right');
  document.body.setAttribute('data-outline-width', visible ? width : 'none');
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
  label.onclick = () => scrollToHeading(editor, node.entry.pos);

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
  list.innerHTML = '';
  const tree = buildOutlineTree(buildOutlineFromEditor(editor));
  if (tree.length === 0) {
    list.innerHTML = '<div class="mdfh-outline-empty">No headings yet.</div>';
    return;
  }
  tree.forEach(node => renderNode(editor, node, list));
}

function create(): HTMLElement {
  const el = document.createElement('div');
  el.className = 'mdfh-outline-sidebar';
  el.setAttribute('role', 'complementary');
  el.setAttribute('aria-label', 'Document outline');
  el.innerHTML = `
    <div class="mdfh-outline-header">
      <span class="mdfh-outline-title">Outline</span>
      <button class="mdfh-outline-close" aria-label="Close outline" title="Close">×</button>
    </div>
    <div class="mdfh-outline-list" role="list"></div>
  `;
  (el.querySelector('.mdfh-outline-close') as HTMLElement).onclick = () => hide();
  document.body.appendChild(el);
  sidebar = el;
  return el;
}

function show(editor: Editor): void {
  if (!sidebar) create();
  visible = true;
  render(editor);
  applyChrome();
  sidebar?.classList.add('visible');
}

function hide(): void {
  visible = false;
  sidebar?.classList.remove('visible');
  applyChrome();
}

/** Re-render the tree if the sidebar is open (call on document changes). */
export function refreshOutlineSidebar(editor: Editor): void {
  if (visible) render(editor);
}

export function toggleOutlineSidebar(editor: Editor): void {
  if (visible) {
    hide();
  } else {
    show(editor);
  }
}
