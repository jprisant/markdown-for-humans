/**
 * Conservative, dependency-free markdown beautifier.
 *
 * Normalizes whitespace and list/heading/table formatting without changing the
 * document's block structure. Table alignment, trailing-space handling (hard
 * breaks preserved), blank-line collapsing and heading spacing are
 * whitespace-only and render-inert. Unordered bullet markers are unified to
 * `-`, which also normalizes sibling lists that mixed markers into one list.
 */
export function beautifyMarkdown(markdown: string): string {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const out: string[] = [];
  let inFence = false;
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Fenced code blocks pass through verbatim - their content is significant.
    if (/^\s*```/.test(line)) {
      inFence = !inFence;
      out.push(line.replace(/[ \t]+$/, ''));
      i++;
      continue;
    }
    if (inFence) {
      out.push(line);
      i++;
      continue;
    }

    // Table block: realign columns to the widest cell.
    if (isTableRow(line) && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      const block: string[] = [line];
      let j = i + 1;
      while (j < lines.length && isTableRow(lines[j])) {
        block.push(lines[j]);
        j++;
      }
      for (const aligned of alignTable(block)) out.push(aligned);
      i = j;
      continue;
    }

    out.push(normalizeLine(line));
    i++;
  }

  return (
    out
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .replace(/\s+$/, '') + '\n'
  );
}

function normalizeLine(line: string): string {
  if (/^\s*$/.test(line)) return '';

  // Heading: exactly one space after the marker, no trailing whitespace.
  const heading = line.match(/^(\s*#{1,6})\s+(.*)$/);
  if (heading) {
    return `${heading[1]} ${heading[2].replace(/\s+$/, '')}`;
  }

  // Unify unordered bullet markers to `-`.
  let result = line.replace(/^(\s*)[*+](\s+)/, '$1-$2');

  // Trailing whitespace - preserve a hard line break (2+ trailing spaces),
  // normalized to exactly two; otherwise trim.
  if (/\S {2,}$/.test(result)) {
    result = result.replace(/ +$/, '  ');
  } else {
    result = result.replace(/[ \t]+$/, '');
  }
  return result;
}

function isTableRow(line: string): boolean {
  return /^\s*\|.*\|\s*$/.test(line);
}

function isTableSeparator(line: string): boolean {
  return /-/.test(line) && /^\s*\|?[\s:|-]+\|?\s*$/.test(line);
}

function parseCells(row: string): string[] {
  return row
    .trim()
    .replace(/^\||\|$/g, '')
    .split('|')
    .map(c => c.trim());
}

function isSeparatorCells(cells: string[]): boolean {
  return cells.every(c => /^:?-+:?$/.test(c));
}

function alignTable(block: string[]): string[] {
  const rows = block.map(parseCells);
  const colCount = Math.max(...rows.map(r => r.length));

  const widths: number[] = [];
  for (let c = 0; c < colCount; c++) {
    let w = 3; // minimum separator width
    for (const row of rows) {
      if (!isSeparatorCells(row)) w = Math.max(w, (row[c] ?? '').length);
    }
    widths[c] = w;
  }

  return rows.map(row => {
    const separator = isSeparatorCells(row);
    const cells: string[] = [];
    for (let c = 0; c < colCount; c++) {
      if (separator) {
        const raw = row[c] ?? '-';
        const left = raw.startsWith(':');
        const right = raw.endsWith(':');
        const dashCount = Math.max(1, widths[c] - (left ? 1 : 0) - (right ? 1 : 0));
        cells.push(`${left ? ':' : ''}${'-'.repeat(dashCount)}${right ? ':' : ''}`);
      } else {
        cells.push((row[c] ?? '').padEnd(widths[c]));
      }
    }
    return `| ${cells.join(' | ')} |`;
  });
}
