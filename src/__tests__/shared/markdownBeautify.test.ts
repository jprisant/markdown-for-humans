import MarkdownIt from 'markdown-it';
import { beautifyMarkdown } from '../../shared/markdownBeautify';

const md = new MarkdownIt();
const render = (s: string): string => md.render(s);

describe('beautifyMarkdown', () => {
  test('aligns table columns to the widest cell in each column', () => {
    const input = [
      '| Layer | Question |',
      '|---|---|',
      '| North Star | What should be true? |',
      '| Flows | What must the system do? |',
    ].join('\n');
    const lines = beautifyMarkdown(input).trimEnd().split('\n');
    const widths = new Set(lines.map(l => l.length));
    expect(widths.size).toBe(1);
  });

  test('unifies unordered bullet markers to "-"', () => {
    const out = beautifyMarkdown('* one\n+ two\n- three\n');
    expect(out).toContain('- one');
    expect(out).toContain('- two');
    expect(out).toContain('- three');
    expect(out).not.toMatch(/^[*+] /m);
  });

  test('collapses runs of 3+ blank lines to a single blank line', () => {
    expect(beautifyMarkdown('a\n\n\n\n\nb\n')).toBe('a\n\nb\n');
  });

  test('normalizes multiple spaces after a heading marker to one', () => {
    expect(beautifyMarkdown('##   Heading\n')).toContain('## Heading');
  });

  test('leaves content inside fenced code blocks untouched', () => {
    const input = '```js\nconst x =  1\n*  not a bullet\n```\n';
    const out = beautifyMarkdown(input);
    expect(out).toContain('const x =  1');
    expect(out).toContain('*  not a bullet');
  });

  test('ends output with exactly one trailing newline', () => {
    expect(beautifyMarkdown('a\n\n\n')).toBe('a\n');
  });

  test('is idempotent', () => {
    const input = [
      '#  Title',
      '',
      '',
      '',
      '*  a',
      '+  b',
      '',
      '| x | yy |',
      '|-|-|',
      '| 1 | 2 |',
      '',
    ].join('\n');
    const once = beautifyMarkdown(input);
    expect(beautifyMarkdown(once)).toBe(once);
  });

  test('preserves a hard line break (two trailing spaces)', () => {
    expect(render(beautifyMarkdown('first  \nsecond\n'))).toContain('<br>');
  });

  test('is semantically inert: rendered HTML is unchanged', () => {
    const input = [
      '#  Outcome-Driven Design',
      '',
      'A line with a hard break  ',
      'and its continuation',
      '',
      '*  one',
      '*  two',
      '',
      '',
      '| Layer | Question |',
      '|---|---|',
      '| North Star | What should be true? |',
      '',
    ].join('\n');
    expect(render(beautifyMarkdown(input))).toBe(render(input));
  });

  test('normalizes mixed sibling bullet markers into one rendered list', () => {
    // Intentional non-inert behavior: '*' and '+' are separate lists in
    // CommonMark; unifying both to '-' merges them into a single <ul>.
    const out = beautifyMarkdown('* one\n+ two\n');
    expect((render(out).match(/<ul>/g) ?? []).length).toBe(1);
  });
});
