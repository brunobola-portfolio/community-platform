/** The small markdown subset the assistant writes, as data: no HTML is ever produced or interpreted. */

export type Inline = { type: 'text' | 'bold'; text: string } | { type: 'link'; text: string; href: string };

export interface Block {
  type: 'paragraph' | 'heading' | 'item' | 'space';
  /** "•" or "1." */
  marker?: string;
  content: Inline[];
}

const TOKENS = /(\[[^\]\n]+\]\([^)\s]+\)|\*\*[^*\n]+\*\*)/;

function parseInline(text: string): Inline[] {
  return text.split(TOKENS).filter(Boolean).map((part): Inline => {
    const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
    if (link) return { type: 'link', text: link[1].replaceAll('**', ''), href: link[2] };
    const bold = /^\*\*(.+)\*\*$/.exec(part);
    return bold ? { type: 'bold', text: bold[1] } : { type: 'text', text: part };
  });
}

function parseLine(line: string): Block {
  const text = line.trim();
  if (!text) return { type: 'space', content: [] };
  const heading = /^#{1,6}\s+(.*)$/.exec(text);
  if (heading) return { type: 'heading', content: parseInline(heading[1]) };
  const item = /^([-*•]|\d+[.)])\s+(.*)$/.exec(text);
  if (item) return { type: 'item', marker: /^\d/.test(item[1]) ? `${parseInt(item[1], 10)}.` : '•', content: parseInline(item[2]) };
  return { type: 'paragraph', content: parseInline(text) };
}

export function parseAnswer(text: string): Block[] {
  return text.trim().split(/\r?\n/).map(parseLine);
}

/** While the text is arriving, holds back a link or bold that is still half written, so no brackets flash by. */
export function withoutPartialMarkup(text: string): string {
  const start = text.lastIndexOf('\n') + 1;
  const line = text.slice(start)
    .replace(/\[[^\]]*(\](\([^)]*)?)?$/, '')
    .replace(/(^|[^*])\*$/, '$1');
  const open = (line.match(/\*\*/g)?.length ?? 0) % 2 === 1;
  return text.slice(0, start) + (open ? line.replace(/\*\*(?!.*\*\*)/, '') : line);
}

/** For reading aloud and for the screen-reader announcement. */
export function answerToSpeech(text: string): string {
  return parseAnswer(text).map((b) => b.content.map((c) => c.text).join('')).filter(Boolean).join('\n');
}
