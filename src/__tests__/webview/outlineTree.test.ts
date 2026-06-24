import { buildOutlineTree } from '../../webview/utils/outlineTree';
import type { OutlineEntry } from '../../webview/utils/outline';

function entry(level: number, text: string): OutlineEntry {
  return { level, text, pos: 0, sectionStart: 0, sectionEnd: 0 };
}

describe('buildOutlineTree', () => {
  test('nests deeper headings under shallower ones', () => {
    const tree = buildOutlineTree([entry(1, 'A'), entry(2, 'A.1'), entry(3, 'A.1.a')]);
    expect(tree).toHaveLength(1);
    expect(tree[0].entry.text).toBe('A');
    expect(tree[0].children).toHaveLength(1);
    expect(tree[0].children[0].entry.text).toBe('A.1');
    expect(tree[0].children[0].children[0].entry.text).toBe('A.1.a');
  });

  test('siblings at the same level are siblings, not nested', () => {
    const tree = buildOutlineTree([entry(1, 'A'), entry(2, 'A.1'), entry(2, 'A.2')]);
    expect(tree).toHaveLength(1);
    expect(tree[0].children.map(c => c.entry.text)).toEqual(['A.1', 'A.2']);
  });

  test('a shallower heading after a deeper one starts a new branch', () => {
    const tree = buildOutlineTree([entry(1, 'A'), entry(2, 'A.1'), entry(1, 'B')]);
    expect(tree.map(n => n.entry.text)).toEqual(['A', 'B']);
    expect(tree[0].children).toHaveLength(1);
    expect(tree[1].children).toHaveLength(0);
  });

  test('returns an empty array for no headings', () => {
    expect(buildOutlineTree([])).toEqual([]);
  });
});
