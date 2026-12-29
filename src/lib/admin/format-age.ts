const MS_PER_DAY = 86_400_000;

export function formatAgeInDays(from: Date, now: Date = new Date()): string {
  const days = Math.max(
    0,
    Math.floor((now.getTime() - from.getTime()) / MS_PER_DAY),
  );
  if (days === 0) return "today";
  if (days === 1) return "1 day ago";
  return `${days} days ago`;
}

export function pluralCount(count: number, singular: string, plural?: string): string {
  const word = count === 1 ? singular : (plural ?? `${singular}s`);
  return `${count} ${word}`;
}