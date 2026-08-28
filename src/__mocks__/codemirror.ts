/**
 * Test mock for CodeMirror 6 (the `codemirror` meta-package and all
 * `@codemirror/*` modules map here). The code view is exercised only in the
 * real webview; unit tests just need the imports to resolve without parsing
 * CodeMirror's ESM. Stubs cover the surface codeView.ts uses.
 */
export const basicSetup: unknown[] = [];
export const oneDark: unknown[] = [];

export function markdown(): unknown[] {
  return [];
}

export const EditorSelection = {
  cursor: (_pos: number) => ({}),
};

export const HighlightStyle = {
  define: (_specs: unknown): unknown[] => [],
};

export function syntaxHighlighting(_style: unknown): unknown[] {
  return [];
}

export const tags: Record<string, unknown> = new Proxy({}, { get: () => ({}) });

export class EditorView {
  static theme(_spec: unknown): unknown[] {
    return [];
  }
  static lineWrapping: unknown[] = [];
  static scrollIntoView(_pos: number, _opts?: unknown): unknown {
    return {};
  }

  state = {
    doc: { toString: () => '', length: 0 },
    selection: { main: { head: 0 } },
  };

  constructor(_config?: unknown) {}
  focus(): void {}
  dispatch(_tr?: unknown): void {}
  destroy(): void {}
}
