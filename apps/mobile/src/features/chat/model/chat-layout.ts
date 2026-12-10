export function chatContentIsVisible(
  content: number,
  viewport: number,
  scrollY: number,
  obstruction: number,
  slack = 2,
): boolean {
  "worklet";
  return content <= scrollY + viewport - obstruction + slack;
}
