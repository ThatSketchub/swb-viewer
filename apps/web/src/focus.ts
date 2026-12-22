/**
 * Moves the focus to the title of the page when it is on nothing, because the button that had it is
 * gone. A screen reader goes on from there. Whatever the visitor is using keeps the focus.
 */
export function focusTitle(): void {
  const { activeElement, body } = document;
  if (activeElement !== null && activeElement !== body) return;
  document.querySelector("h1")?.focus({ preventScroll: true });
}
