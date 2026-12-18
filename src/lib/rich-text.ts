/**
 * A small parser for the text Redmine stores in descriptions and comments.
 *
 * Redmine servers use Textile (the old default) or Markdown/CommonMark (the
 * default since Redmine 6), and the REST API returns only the source text, not
 * which formatter the server uses. So this detects the format from each text
 * and covers what people actually write in both: headings, emphasis, code,
 * lists, quotes, tables, links, images, and Redmine's own references such as
 * #123, attachment:file.png and [[Wiki page]]. Anything it doesn't understand
 * comes through as plain text, so nothing is ever lost.
 */

export type TextFormat = 'markdown' | 'textile';

export type Inline =
  | { type: 'text'; text: string }
  | { type: 'strong' | 'em' | 'strike'; children: Inline[] }
  | { type: 'code'; text: string }
  | { type: 'link'; href: string; children: Inline[] }
  | { type: 'issue'; id: number; text: string }
  | { type: 'attachment'; name: string; text: string }
  | { type: 'image'; src: string; alt: string }
  | { type: 'break' };

export type ListItem = { depth: number; ordered: boolean; children: Inline[] };

export type Block =
  | { type: 'paragraph'; children: Inline[] }
  | { type: 'heading'; level: number; children: Inline[] }
  | { type: 'code'; text: string }
  | { type: 'quote'; children: Block[] }
  | { type: 'list'; items: ListItem[] }
  | { type: 'table'; rows: { header: boolean; cells: Inline[][] }[] }
  | { type: 'rule' };

// Format detection -----------------------------------------------------------

const TEXTILE_SIGNS: RegExp[] = [
  /^h[1-6]\.\s/m,
  /^bq\.\s/m,
  /^p[<>=]*\.\s/m,
  /"[^"\n]+":(?:https?:\/\/|\/)/,
  /^\|_\./m,
  /<pre>/,
  /(^|\s)@[^@\s][^@\n]*@(?=\s|$|[.,;:!?])/m,
  /!(?:[<>=]*)[^\s!]+\.(?:png|jpe?g|gif|webp|svg)(?:\([^)]*\))?!/i,
  /^#{1,2}\s/m, // "# item" is a numbered list in Textile…
];

const MARKDOWN_SIGNS: RegExp[] = [
  /^```/m,
  /\]\((?:https?:\/\/|\/|[^)\s]+\.\w+)/,
  /^#{1,6}\s+\S.*$\n?(?!#)/m, // …and a heading in Markdown, so it counts for both.
  /\*\*[^*\n]+\*\*/,
  /^\s*[-+]\s+\S/m,
  /~~[^~\n]+~~/,
  /`[^`\n]+`/,
  /^\s*\d+[.)]\s+\S/m,
  /^\|?\s*:?-{3,}:?\s*\|/m,
];

/** Guesses the formatter from the text itself. Ties go to Markdown. */
export function detectFormat(text: string): TextFormat {
  const score = (signs: RegExp[]) => signs.filter((re) => re.test(text)).length;
  return score(TEXTILE_SIGNS) > score(MARKDOWN_SIGNS) ? 'textile' : 'markdown';
}

// Blocks ---------------------------------------------------------------------

const FENCE = /^\s*(```|~~~)/;
const RULE = /^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/;
const MD_HEADING = /^(#{1,6})\s+(.*?)\s*#*\s*$/;
const TEXTILE_HEADING = /^h([1-6])[<>=()]*\.\s+(.*)$/;
const QUOTE = /^\s*>\s?(.*)$/;
const TEXTILE_QUOTE = /^bq[<>=()]*\.\s+(.*)$/;
const TABLE_ROW = /^\s*\|.*\|\s*$/;
const TABLE_DIVIDER = /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/;
const MACRO_LINE = /^\s*(\{\{\w+(\(.*\))?\s*$|\}\}\s*$|\{\{[^}]*\}\}\s*$)/;

function listMatch(line: string, format: TextFormat) {
  if (format === 'textile') {
    const m = /^([*#]+)\s+(.*)$/.exec(line);
    if (m) return { depth: m[1].length - 1, ordered: m[1].endsWith('#'), text: m[2] };
    return undefined;
  }
  const m = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/.exec(line);
  if (!m) return undefined;
  return {
    depth: Math.min(4, Math.floor(m[1].replace(/\t/g, '  ').length / 2)),
    ordered: /\d/.test(m[2]),
    text: m[3],
  };
}

/** Textile cell markup before ". ": "_" (header), alignment, and column/row spans. */
const TEXTILE_CELL = /^(_)?[<>=^~]*(?:[\\/]\d+)*[<>=^~]*\.\s/;

function splitCells(row: string, format: TextFormat) {
  const inner = row.trim().replace(/^\|/, '').replace(/\|$/, '');
  return inner.split('|').map((raw) => {
    const text = raw.trim();
    const m = format === 'textile' ? TEXTILE_CELL.exec(text) : null;
    return m ? { text: text.slice(m[0].length), header: !!m[1] } : { text, header: false };
  });
}

/** Parses source text into blocks. Never throws. */
export function parseRichText(source: string, format: TextFormat = detectFormat(source)): Block[] {
  try {
    return parseBlocks(source.replace(/\r\n?/g, '\n').split('\n'), format);
  } catch {
    return [{ type: 'paragraph', children: [{ type: 'text', text: source }] }];
  }
}

function parseBlocks(lines: string[], format: TextFormat): Block[] {
  const blocks: Block[] = [];
  let paragraph: string[] = [];

  const flush = () => {
    if (paragraph.length) {
      blocks.push({ type: 'paragraph', children: parseLines(paragraph, format) });
      paragraph = [];
    }
  };

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];

    if (!line.trim()) {
      flush();
      i++;
      continue;
    }

    // Redmine macros ({{toc}}, {{collapse(…) … }}): drop the markers, keep the content.
    if (MACRO_LINE.test(line)) {
      flush();
      i++;
      continue;
    }

    // Fenced code (Markdown) and <pre> blocks (both formats).
    if (FENCE.test(line)) {
      flush();
      const fence = FENCE.exec(line)![1];
      const code: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith(fence)) code.push(lines[i++]);
      i++;
      blocks.push({ type: 'code', text: code.join('\n') });
      continue;
    }
    if (/^\s*<pre[^>]*>/.test(line)) {
      flush();
      const code: string[] = [];
      let current = line.replace(/^\s*<pre[^>]*>\s*(<code[^>]*>)?/, '');
      while (true) {
        const end = current.search(/(<\/code>)?\s*<\/pre>/);
        if (end >= 0) {
          code.push(current.slice(0, end));
          i++;
          break;
        }
        code.push(current);
        i++;
        if (i >= lines.length) break;
        current = lines[i];
      }
      blocks.push({ type: 'code', text: decodeEntities(code.join('\n').replace(/^\n+|\n+$/g, '')) });
      continue;
    }

    const heading =
      format === 'textile' ? TEXTILE_HEADING.exec(line) : MD_HEADING.exec(line);
    if (heading) {
      flush();
      blocks.push({
        type: 'heading',
        level: format === 'textile' ? Number(heading[1]) : heading[1].length,
        children: parseInline(heading[2], format),
      });
      i++;
      continue;
    }

    // Setext headings ("Title" over "===" or "---"), Markdown only.
    if (
      format === 'markdown' &&
      paragraph.length === 1 &&
      /^\s*(=+|-+)\s*$/.test(line) &&
      !listMatch(paragraph[0], format)
    ) {
      const level = line.trim().startsWith('=') ? 1 : 2;
      blocks.push({ type: 'heading', level, children: parseInline(paragraph[0], format) });
      paragraph = [];
      i++;
      continue;
    }

    if (RULE.test(line) && !(format === 'textile' && /^\s*\*/.test(line))) {
      flush();
      blocks.push({ type: 'rule' });
      i++;
      continue;
    }

    const textileQuote = format === 'textile' ? TEXTILE_QUOTE.exec(line) : null;
    if (textileQuote) {
      flush();
      const quoted = [textileQuote[1]];
      i++;
      while (i < lines.length && lines[i].trim()) quoted.push(lines[i++]);
      blocks.push({ type: 'quote', children: parseBlocks(quoted, format) });
      continue;
    }

    if (QUOTE.test(line)) {
      flush();
      const quoted: string[] = [];
      while (i < lines.length && QUOTE.test(lines[i])) quoted.push(QUOTE.exec(lines[i++])![1]);
      blocks.push({ type: 'quote', children: parseBlocks(quoted, format) });
      continue;
    }

    if (TABLE_ROW.test(line)) {
      flush();
      const rows: { header: boolean; cells: Inline[][] }[] = [];
      let sawDivider = false;
      while (i < lines.length && TABLE_ROW.test(lines[i])) {
        const row = lines[i++];
        if (format === 'markdown' && TABLE_DIVIDER.test(row)) {
          // The row above a Markdown divider is the header.
          if (rows.length === 1 && !sawDivider) rows[0].header = true;
          sawDivider = true;
          continue;
        }
        const cells = splitCells(row, format);
        rows.push({
          header: cells.length > 0 && cells.every((c) => c.header),
          cells: cells.map((c) => parseInline(c.text, format)),
        });
      }
      blocks.push({ type: 'table', rows });
      continue;
    }

    const item = listMatch(line, format);
    if (item) {
      flush();
      const items: ListItem[] = [];
      while (i < lines.length) {
        const next = listMatch(lines[i], format);
        if (next) {
          items.push({
            depth: next.depth,
            ordered: next.ordered,
            children: parseInline(next.text, format),
          });
          i++;
        } else if (
          lines[i].trim() &&
          items.length &&
          /^\s{2,}\S/.test(lines[i]) &&
          !FENCE.test(lines[i])
        ) {
          // An indented continuation line belongs to the item above.
          const last = items[items.length - 1];
          last.children.push({ type: 'break' }, ...parseInline(lines[i].trim(), format));
          i++;
        } else {
          break;
        }
      }
      blocks.push({ type: 'list', items });
      continue;
    }

    // Textile paragraph markers ("p. ", "p>. ") are styling only.
    paragraph.push(format === 'textile' ? line.replace(/^p[<>=()]*\.\s+/, '') : line);
    i++;
  }
  flush();
  return blocks;
}

/** Joins paragraph lines with hard breaks: Redmine renders single newlines as line breaks. */
function parseLines(lines: string[], format: TextFormat): Inline[] {
  const out: Inline[] = [];
  lines.forEach((line, index) => {
    if (index > 0) out.push({ type: 'break' });
    // Markdown's trailing-backslash / double-space breaks need no marker here.
    out.push(...parseInline(line.replace(/\\$/, '').replace(/\s+$/, ''), format));
  });
  return out;
}

// Inline ---------------------------------------------------------------------

type Rule = {
  re: RegExp;
  /** Builds nodes from a match; `prefix` is matched leading context that stays as text. */
  build: (m: RegExpExecArray, format: TextFormat) => { prefix?: string; nodes: Inline[] };
};

const URL_TAIL = String.raw`[^\s<>"]*[^\s<>".,;:!?)\]'*_]`;

const COMMON_RULES: Rule[] = [
  // Escaped Redmine references (!#123) stay literal.
  {
    re: /!(#\d+|attachment:\S+|\[\[)/,
    build: (m) => ({ nodes: [{ type: 'text', text: m[1] }] }),
  },
  {
    re: /\[\[([^\]|\n]+)(?:\|([^\]\n]+))?\]\]/,
    build: (m) => ({ nodes: [{ type: 'text', text: (m[2] ?? m[1]).trim() }] }),
  },
  {
    re: /\battachment:(?:"([^"\n]+)"|(\S+[^\s.,;:!?)]))/,
    build: (m) => {
      const name = m[1] ?? m[2];
      return { nodes: [{ type: 'attachment', name, text: name }] };
    },
  },
  {
    re: new RegExp(String.raw`<(https?:\/\/[^>\s]+|mailto:[^>\s]+)>`),
    build: (m) => ({ nodes: [link(m[1], [{ type: 'text', text: m[1].replace(/^mailto:/, '') }])] }),
  },
  {
    re: new RegExp(String.raw`(^|[^\w/])(https?:\/\/${URL_TAIL})`),
    build: (m) => ({ prefix: m[1], nodes: [link(m[2], [{ type: 'text', text: m[2] }])] }),
  },
  {
    re: /(^|[^\w&/#])#(\d+)(?:#note-\d+)?(?![\w-])/,
    build: (m) => ({
      prefix: m[1],
      nodes: [{ type: 'issue', id: Number(m[2]), text: m[0].slice(m[1].length) }],
    }),
  },
];

const MARKDOWN_RULES: Rule[] = [
  { re: /(`+)([^`]|[^`][\s\S]*?[^`])\1(?!`)/, build: (m) => ({ nodes: [{ type: 'code', text: m[2].trim() }] }) },
  {
    re: /!\[([^\]\n]*)\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/,
    build: (m) => ({ nodes: [{ type: 'image', alt: m[1], src: m[2] }] }),
  },
  {
    re: /\[([^\]\n]+)\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/,
    build: (m, f) => ({ nodes: [link(m[2], parseInline(m[1], f))] }),
  },
  ...COMMON_RULES,
  {
    re: /(\*\*|__)(?=\S)([\s\S]*?\S)\1/,
    build: (m, f) => ({ nodes: [{ type: 'strong', children: parseInline(m[2], f) }] }),
  },
  {
    re: /~~(?=\S)([\s\S]*?\S)~~/,
    build: (m, f) => ({ nodes: [{ type: 'strike', children: parseInline(m[1], f) }] }),
  },
  {
    re: /(^|[^\w*])\*(?=[^\s*])([^*\n]*?[^\s*])\*(?![\w*])/,
    build: (m, f) => ({ prefix: m[1], nodes: [{ type: 'em', children: parseInline(m[2], f) }] }),
  },
  {
    re: /(^|[^\w_])_(?=[^\s_])([^_\n]*?[^\s_])_(?![\w_])/,
    build: (m, f) => ({ prefix: m[1], nodes: [{ type: 'em', children: parseInline(m[2], f) }] }),
  },
];

const TEXTILE_RULES: Rule[] = [
  {
    re: /<code>([\s\S]*?)<\/code>/,
    build: (m) => ({ nodes: [{ type: 'code', text: decodeEntities(m[1]) }] }),
  },
  {
    re: /(^|[^\w@])@(?=\S)([^@\n]*?\S)@(?![\w@])/,
    build: (m) => ({ prefix: m[1], nodes: [{ type: 'code', text: m[2] }] }),
  },
  {
    // !image.png!, !>image.png!, !image.png(title)!, !image.png!:link
    re: /!([<>=]*)([^\s!()]+?)(?:\(([^)]*)\))?!(?::(\S+))?/,
    build: (m) => ({ nodes: [{ type: 'image', src: m[2], alt: m[3] ?? '' }] }),
  },
  {
    re: new RegExp(String.raw`"([^"\n]+)":((?:https?:\/\/|\/|mailto:|#)${URL_TAIL}|\S+\.\w{2,}(?:\/${URL_TAIL})?)`),
    build: (m, f) => ({ nodes: [link(m[2], parseInline(m[1], f))] }),
  },
  ...COMMON_RULES,
  {
    re: /(^|[^\w*])(\*\*?)(?=\S)([^*\n]*?\S)\2(?![\w*])/,
    build: (m, f) => ({ prefix: m[1], nodes: [{ type: 'strong', children: parseInline(m[3], f) }] }),
  },
  {
    re: /(^|[^\w_])(__?)(?=\S)([^_\n]*?\S)\2(?![\w_])/,
    build: (m, f) => ({ prefix: m[1], nodes: [{ type: 'em', children: parseInline(m[3], f) }] }),
  },
  {
    re: /(^|[^\w+])\+(?=\S)([^+\n]*?\S)\+(?![\w+])/,
    build: (m, f) => ({ prefix: m[1], nodes: [{ type: 'em', children: parseInline(m[2], f) }] }),
  },
  {
    re: /(^|[\s(])-(?=[^\s-])([^\n]*?[^\s-])-(?=$|[\s.,;:!?)])/,
    build: (m, f) => ({ prefix: m[1], nodes: [{ type: 'strike', children: parseInline(m[2], f) }] }),
  },
];

function link(href: string, children: Inline[]): Inline {
  return { type: 'link', href, children };
}

/** Parses one line of inline markup. Never throws. */
export function parseInline(text: string, format: TextFormat): Inline[] {
  const rules = format === 'textile' ? TEXTILE_RULES : MARKDOWN_RULES;
  const out: Inline[] = [];
  let rest = text;
  let guard = 0;

  while (rest && guard++ < 500) {
    // The earliest match wins; rules listed first win ties.
    let best: { rule: Rule; m: RegExpExecArray } | undefined;
    for (const rule of rules) {
      const m = rule.re.exec(rest);
      if (m && (!best || m.index < best.m.index)) best = { rule, m };
    }
    if (!best) break;
    const { prefix = '', nodes } = best.rule.build(best.m, format);
    pushText(out, rest.slice(0, best.m.index) + prefix);
    out.push(...nodes);
    rest = rest.slice(best.m.index + best.m[0].length);
  }
  pushText(out, rest);
  return out;
}

function pushText(out: Inline[], text: string) {
  if (!text) return;
  const decoded = decodeEntities(text);
  const last = out[out.length - 1];
  if (last?.type === 'text') last.text += decoded;
  else out.push({ type: 'text', text: decoded });
}

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: '\u00a0',
};

function decodeEntities(text: string) {
  return text.replace(/&(#x?[\da-f]+|\w+);/gi, (whole, name: string) => {
    if (name[0] === '#') {
      const code = name[1].toLowerCase() === 'x' ? parseInt(name.slice(2), 16) : Number(name.slice(1));
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : whole;
    }
    return ENTITIES[name.toLowerCase()] ?? whole;
  });
}

/** Plain text of inline nodes, for accessibility labels and previews. */
export function inlineText(nodes: Inline[]): string {
  return nodes
    .map((n) =>
      n.type === 'text' || n.type === 'code' || n.type === 'issue' || n.type === 'attachment'
        ? n.text
        : n.type === 'break'
          ? '\n'
          : n.type === 'image'
            ? n.alt
            : inlineText(n.children),
    )
    .join('');
}
