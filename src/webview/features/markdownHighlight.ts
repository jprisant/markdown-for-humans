/**
 * Lightweight, dependency-free markdown syntax highlighter for the code view.
 *
 * Produces HTML where markdown tokens (headings, code spans, emphasis, links,
 * list markers, table pipes, blockquotes) are wrapped in `mdfh-tok-*` spans.
 * The source text is HTML-escaped first, so it is safe to inject as innerHTML.
 * Line count is preserved so the result can sit behind a textarea as a
 * highlight overlay.
 */
function escapeHtml(s: string): string {
  return s.replace(/[&<>]/g, c => (c === '&' ? '&amp;' : c === '<' ? '&lt;' : '&gt;'));
}

export function highlightMarkdown(markdown: string): string {
  return markdown
    .split('\n')
    .map(rawLine => {
      const line = escapeHtml(rawLine);
      if (/^```/.test(line)) return `<span class="mdfh-tok-punct">${line}</span>`;
      if (/^\s*#{1,6}\s/.test(line)) return `<span class="mdfh-tok-head">${line}</span>`;
      if (/^\s*&gt;/.test(line)) return `<span class="mdfh-tok-quote">${line}</span>`;
      let l = line;
      l = l.replace(/^(\s*)([-*+]|\d+\.)(\s)/, '$1<span class="mdfh-tok-punct">$2</span>$3');
      l = l.replace(/\|/g, '<span class="mdfh-tok-punct">|</span>');
      l = l.replace(/`([^`]+)`/g, '<span class="mdfh-tok-code">`$1`</span>');
      l = l.replace(/\*\*([^*]+)\*\*/g, '<span class="mdfh-tok-em">**$1**</span>');
      l = l.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<span class="mdfh-tok-link">[$1]($2)</span>');
      return l;
    })
    .join('\n');
}
