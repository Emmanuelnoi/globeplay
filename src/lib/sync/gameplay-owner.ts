/** Tiny, non-persistent bridge. Only verified, explicitly permitted runtimes set it. */
let active: { ownerId: string; generation: number } | null = null;
let generation = 0;
export function setGameplayOwner(ownerId: string | null) {
  active = ownerId ? { ownerId, generation: ++generation } : null;
}
export function captureGameplayOwner() {
  return active ? { ...active } : null;
}
export function stillGameplayOwner(ownerId: string) {
  return active?.ownerId === ownerId;
}
