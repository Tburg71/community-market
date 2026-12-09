/** Case-insensitive substring match for keyword alerts (products and skills). */
export function keywordMatchesText(keyword: string, text: string): boolean {
  return text.toLowerCase().includes(keyword.trim().toLowerCase());
}