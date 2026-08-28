import { highlightMarkdown } from '../../webview/features/markdownHighlight';

describe('highlightMarkdown', () => {
  test('escapes HTML special characters', () => {
    expect(highlightMarkdown('a < b & c > d')).toContain('a &lt; b &amp; c &gt; d');
  });

  test('marks heading lines with a heading token class', () => {
    const out = highlightMarkdown('## Title');
    expect(out).toContain('mdfh-tok-head');
    expect(out).toContain('## Title');
  });

  test('marks inline code spans', () => {
    expect(highlightMarkdown('use `code` here')).toContain('mdfh-tok-code');
  });

  test('marks blockquote lines', () => {
    expect(highlightMarkdown('> quote')).toContain('mdfh-tok-quote');
  });

  test('marks bold spans', () => {
    expect(highlightMarkdown('a **bold** b')).toContain('mdfh-tok-em');
  });

  test('preserves the number of lines', () => {
    expect(highlightMarkdown('a\nb\nc').split('\n')).toHaveLength(3);
  });

  test('does not introduce raw angle brackets from the source', () => {
    // The literal markdown "<script>" must be escaped, not emitted as a tag.
    expect(highlightMarkdown('<script>')).not.toContain('<script>');
  });
});
