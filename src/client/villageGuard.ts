// Tiny shared bridge: App need not eagerly import the game or its database.
let blocked = false;
let updatePending = false;
const listeners = new Set<() => void>();
export const villageUpdateBlocked = () => blocked;
export const appUpdatePending = () => updatePending;
export function setAppUpdatePending(value: boolean) {
  updatePending = value;
}
export function setVillageUpdateBlocked(value: boolean) {
  if (blocked === value) return;
  blocked = value;
  for (const listener of listeners) listener();
}
export function subscribeVillageGuard(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
