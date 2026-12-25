/** Alto que ocupa el texto de una nota (12 px, ~6 px por letra), partido por palabras como lo hace el navegador. */
export function noteHeight(text: string, width: number): number {
  const perLine = Math.floor((width - 32) / 6);
  const lines = text.split('\n').reduce((total, paragraph) => {
    let used = 0;
    let count = 1;
    for (const word of paragraph.split(' ')) {
      if (used > 0 && used + 1 + word.length > perLine) {
        count += 1;
        used = word.length;
      } else used += (used > 0 ? 1 : 0) + word.length;
    }
    return total + count;
  }, 0);
  return lines * 19.5 + 20;
}
