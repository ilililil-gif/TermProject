/**
 * The editor saves by itself when it is left. A list page opened at that moment waits for it, so the new temporary save
 * is already there.
 */
let pending: Promise<unknown> = Promise.resolve()

export const autosaveDone = () => pending

export function trackAutosave(request: Promise<unknown>): void {
  pending = request
}
