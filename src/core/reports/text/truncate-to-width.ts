const ELLIPSIS = '...';

export function truncateToWidth(
  text: string,
  maxWidth: number,
  measure: (text: string) => number,
): string {
  const line = text.trim().replace(/\s+/g, ' ');

  if (measure(line) <= maxWidth) {
    return line;
  }

  const characters = Array.from(line);

  while (characters.length > 0) {
    characters.pop();

    const candidate = `${characters.join('').trimEnd()}${ELLIPSIS}`;

    if (measure(candidate) <= maxWidth) {
      return candidate;
    }
  }

  return ELLIPSIS;
}
