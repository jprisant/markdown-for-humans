import type { OutlineEntry } from './outline';

export interface OutlineNode {
  entry: OutlineEntry;
  children: OutlineNode[];
}

/**
 * Convert the flat outline (heading entries in document order) into a tree,
 * nesting deeper headings under the nearest shallower one. A heading at the
 * same or shallower level than the current branch starts a new sibling/branch.
 */
export function buildOutlineTree(entries: OutlineEntry[]): OutlineNode[] {
  const roots: OutlineNode[] = [];
  const stack: OutlineNode[] = [];

  for (const entry of entries) {
    const node: OutlineNode = { entry, children: [] };
    while (stack.length > 0 && stack[stack.length - 1].entry.level >= entry.level) {
      stack.pop();
    }
    if (stack.length === 0) {
      roots.push(node);
    } else {
      stack[stack.length - 1].children.push(node);
    }
    stack.push(node);
  }

  return roots;
}
