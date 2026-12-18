import type { AuthUser, Store } from '../types';

/** Returns stores visible to the given user */
export function getVisibleStores(user: AuthUser, allStores: Store[]): Store[] {
  if (user.role === 'admin' || user.role === 'director') return allStores;
  if (user.role === 'supervisor') {
    const regions = user.regionIds ?? [];
    return allStores.filter((s) => regions.includes(s.regionId));
  }
  // manager
  return allStores.filter((s) => (user.storeIds ?? []).includes(s.id));
}

/** Returns region IDs locked for this user (empty = not locked) */
export function getLockedRegionIds(user: AuthUser): string[] {
  if (user.role === 'supervisor') return user.regionIds ?? [];
  return [];
}
