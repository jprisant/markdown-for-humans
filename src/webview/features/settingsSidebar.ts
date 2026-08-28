/**
 * Settings sidebar: an in-editor panel (opened from the toolbar gear) listing
 * the extension's display/behavior settings as live controls. Changing a
 * control dispatches `updateSetting`; the extension writes the VS Code setting,
 * which re-applies live through the existing settingsUpdate flow. A link opens
 * VS Code's full settings UI for the long tail.
 *
 * The panel renders from the latest settings snapshot (fed by applyEditorSettings)
 * when opened; control changes drive the editor, not a re-render, so the user's
 * interaction is never disrupted mid-edit.
 */
type ControlType = 'select' | 'checkbox' | 'number';

interface ControlDef {
  key: string; // full VS Code setting key
  msgKey: string; // field name in the settings snapshot
  label: string;
  type: ControlType;
  group: string;
  options?: Array<{ value: string; label: string }>;
  min?: number;
  max?: number;
}

const CONTROLS: ControlDef[] = [
  {
    key: 'markdownForHumans.display.documentWidth',
    msgKey: 'documentWidth',
    label: 'Document width',
    type: 'select',
    group: 'Display',
    options: [
      { value: 'standard', label: 'Standard' },
      { value: 'wide', label: 'Wide' },
      { value: 'full', label: '100%' },
    ],
  },
  {
    key: 'markdownForHumans.display.editorTheme',
    msgKey: 'editorTheme',
    label: 'Editor theme',
    type: 'select',
    group: 'Display',
    options: [
      { value: 'vscode', label: 'Follow VS Code' },
      { value: 'defaultLight', label: 'Always light' },
      { value: 'defaultDark', label: 'Always dark' },
    ],
  },
  {
    key: 'markdownForHumans.zoom',
    msgKey: 'zoom',
    label: 'Zoom (%)',
    type: 'number',
    group: 'Display',
    min: 50,
    max: 200,
  },
  {
    key: 'markdownForHumans.paragraph.spacingBefore',
    msgKey: 'paragraphSpacingBefore',
    label: 'Paragraph spacing before (pt)',
    type: 'number',
    group: 'Display',
    min: 0,
    max: 72,
  },
  {
    key: 'markdownForHumans.paragraph.spacingAfter',
    msgKey: 'paragraphSpacingAfter',
    label: 'Paragraph spacing after (pt)',
    type: 'number',
    group: 'Display',
    min: 0,
    max: 72,
  },
  {
    key: 'markdownForHumans.codeView.autoFormat',
    msgKey: 'codeViewAutoFormat',
    label: 'Auto-format code view',
    type: 'checkbox',
    group: 'Behavior',
  },
  {
    key: 'markdownForHumans.blankLines.mode',
    msgKey: 'blankLineMode',
    label: 'Blank lines',
    type: 'select',
    group: 'Behavior',
    options: [
      { value: 'preserve', label: 'Preserve' },
      { value: 'strip', label: 'Strip' },
    ],
  },
  {
    key: 'markdownForHumans.imagePreview.hover.enabled',
    msgKey: 'showImageHoverOverlay',
    label: 'Image hover overlay',
    type: 'checkbox',
    group: 'Behavior',
  },
  {
    key: 'markdownForHumans.outline.display',
    msgKey: 'outlineDisplay',
    label: 'Outline display',
    type: 'select',
    group: 'Outline',
    options: [
      { value: 'overlay', label: 'Overlay' },
      { value: 'sidebar', label: 'Sidebar' },
    ],
  },
  {
    key: 'markdownForHumans.outline.sidebar.side',
    msgKey: 'outlineSide',
    label: 'Sidebar side',
    type: 'select',
    group: 'Outline',
    options: [
      { value: 'left', label: 'Left' },
      { value: 'right', label: 'Right' },
    ],
  },
  {
    key: 'markdownForHumans.outline.sidebar.defaultLevel',
    msgKey: 'outlineDefaultLevel',
    label: 'Default level',
    type: 'select',
    group: 'Outline',
    options: [
      { value: 'all', label: 'All' },
      { value: 'h2', label: 'H2' },
      { value: 'h3', label: 'H3' },
      { value: 'h4', label: 'H4' },
    ],
  },
  {
    key: 'markdownForHumans.outline.sidebar.width',
    msgKey: 'outlineWidth',
    label: 'Sidebar width',
    type: 'select',
    group: 'Outline',
    options: [
      { value: 'default', label: 'Default' },
      { value: 'narrow', label: 'Narrow' },
      { value: 'medium', label: 'Medium' },
      { value: 'wide', label: 'Wide' },
    ],
  },
];

let panel: HTMLElement | null = null;
let visible = false;
let values: Record<string, unknown> = {};

export function isSettingsSidebarVisible(): boolean {
  return visible;
}

/** Feed the latest settings values (called from applyEditorSettings). */
export function setSettingsSnapshot(snapshot: Record<string, unknown>): void {
  values = { ...values, ...snapshot };
}

function positionBelowToolbar(): void {
  if (!panel) return;
  const toolbar = document.querySelector('.formatting-toolbar') as HTMLElement | null;
  panel.style.top = `${toolbar?.offsetHeight ?? 0}px`;
}

function emitChange(def: ControlDef, value: unknown): void {
  window.dispatchEvent(new CustomEvent('updateSetting', { detail: { key: def.key, value } }));
}

function buildControl(def: ControlDef): HTMLElement {
  const row = document.createElement('label');
  row.className = 'mdfh-settings-row';

  const labelEl = document.createElement('span');
  labelEl.className = 'mdfh-settings-label';
  labelEl.textContent = def.label;

  let control: HTMLElement;
  if (def.type === 'checkbox') {
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = Boolean(values[def.msgKey]);
    cb.addEventListener('change', () => emitChange(def, cb.checked));
    control = cb;
  } else if (def.type === 'number') {
    const num = document.createElement('input');
    num.type = 'number';
    num.className = 'mdfh-settings-input';
    if (def.min !== undefined) num.min = String(def.min);
    if (def.max !== undefined) num.max = String(def.max);
    num.value = String(values[def.msgKey] ?? '');
    num.addEventListener('change', () => emitChange(def, Number(num.value)));
    control = num;
  } else {
    const sel = document.createElement('select');
    sel.className = 'mdfh-settings-input';
    (def.options ?? []).forEach(opt => {
      const o = document.createElement('option');
      o.value = opt.value;
      o.textContent = opt.label;
      sel.appendChild(o);
    });
    sel.value = String(values[def.msgKey] ?? '');
    sel.addEventListener('change', () => emitChange(def, sel.value));
    control = sel;
  }
  control.classList.add('mdfh-settings-control');

  row.appendChild(labelEl);
  row.appendChild(control);
  return row;
}

function renderBody(body: HTMLElement): void {
  body.innerHTML = '';
  const groups = [...new Set(CONTROLS.map(c => c.group))];
  for (const group of groups) {
    const heading = document.createElement('div');
    heading.className = 'mdfh-settings-group';
    heading.textContent = group;
    body.appendChild(heading);
    CONTROLS.filter(c => c.group === group).forEach(def => body.appendChild(buildControl(def)));
  }

  const link = document.createElement('button');
  link.className = 'mdfh-settings-fulllink';
  link.textContent = 'Open VS Code settings';
  link.onclick = () => window.dispatchEvent(new CustomEvent('openExtensionSettings'));
  body.appendChild(link);
}

function create(): HTMLElement {
  const el = document.createElement('div');
  el.className = 'mdfh-settings-sidebar';
  el.setAttribute('role', 'complementary');
  el.setAttribute('aria-label', 'Markdown for Humans settings');
  el.innerHTML = `
    <div class="mdfh-settings-header">
      <span class="mdfh-settings-title">Settings</span>
      <button class="mdfh-settings-close" aria-label="Close settings" title="Close">×</button>
    </div>
    <div class="mdfh-settings-body"></div>
  `;
  (el.querySelector('.mdfh-settings-close') as HTMLElement).onclick = () => hide();
  document.body.appendChild(el);
  panel = el;
  window.addEventListener('resize', () => {
    if (visible) positionBelowToolbar();
  });
  return el;
}

function show(): void {
  if (!panel) create();
  visible = true;
  const body = panel?.querySelector('.mdfh-settings-body') as HTMLElement | null;
  if (body) renderBody(body);
  panel?.classList.add('visible');
  document.body.classList.add('mdfh-has-settings');
  positionBelowToolbar();
}

function hide(): void {
  visible = false;
  panel?.classList.remove('visible');
  document.body.classList.remove('mdfh-has-settings');
}

export function toggleSettingsSidebar(): void {
  if (visible) {
    hide();
  } else {
    show();
  }
}
