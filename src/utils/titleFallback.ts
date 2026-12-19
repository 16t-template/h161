/**
 * Title fallback for Ghi chú, Công việc and Học hỏi: when the user leaves the title
 * empty, use the first line of the content that has readable text.
 */

const MAX_TITLE_LENGTH = 120;

/** Turns one markdown-ish line into plain text ('' if nothing readable is left). */
function cleanLine(line: string): string {
  return line
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '') // images
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1') // links -> their text
    .replace(/^\s{0,3}(#{1,6}\s+|>\s*|[-*+]\s+\[[ xX]\]\s+|[-*+]\s+|\d+[.)]\s+)/, '') // heading, quote, checkbox, list
    .replace(/(\*\*|__|~~|`)/g, '') // bold, strike, code marks
    .replace(/\s+/g, ' ')
    .trim();
}

/** First readable line of `content`, shortened to fit a title. '' when there is none. */
export function titleFromContent(content: string | undefined | null): string {
  if (!content) return '';
  for (const raw of content.split(/\r?\n/)) {
    const line = cleanLine(raw);
    if (!line || /^[-*_=]{3,}$/.test(line)) continue; // skip blanks and horizontal rules
    if (line.length <= MAX_TITLE_LENGTH) return line;
    const cut = line.slice(0, MAX_TITLE_LENGTH - 1);
    const lastSpace = cut.lastIndexOf(' ');
    return `${(lastSpace > MAX_TITLE_LENGTH / 2 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
  }
  return '';
}

/** The typed title if there is one, otherwise the first line of the content. */
export function resolveTitle(title: string | undefined | null, content: string | undefined | null): string {
  return (title || '').trim() || titleFromContent(content);
}
