/** Presentation only: fenced code stays inert text and is never executed. */
export function messageParts(text: string): Array<{ text: string; language?: string }> {
  const parts: Array<{ text: string; language?: string }> = [];
  const pattern = /```([^\n`]*)\n([\s\S]*?)```/g;
  let from = 0;
  for (const match of text.matchAll(pattern)) {
    if (match.index! > from) parts.push({ text: text.slice(from, match.index) });
    parts.push({ text: match[2], language: match[1].trim() || 'code' });
    from = match.index! + match[0].length;
  }
  if (from < text.length) parts.push({ text: text.slice(from) });
  return parts;
}
