/**
 * A storage scope is the owner a set of objects belongs to. Listing photos are
 * scoped to a listing, profile photos to a user. Shared storage services take
 * a scope instead of hard-coding "listing", so both flows reuse the same R2
 * client, presigning, verification and deletion code.
 */
export type StorageScopeKind = 'listings' | 'profiles';

export interface StorageScope {
  kind: StorageScopeKind;
  ownerId: string;
}

export function listingScope(listingId: string): StorageScope {
  return { kind: 'listings', ownerId: listingId };
}

export function profileScope(userId: string): StorageScope {
  return { kind: 'profiles', ownerId: userId };
}

/** e.g. `listings/<uuid>/` or `profiles/<uuid>/`. */
export function storageScopePrefix(scope: StorageScope): string {
  return `${scope.kind}/${scope.ownerId}/`;
}

/** Guards against a client confirming a key that belongs to a different owner. */
export function isStorageKeyForScope(storageKey: string, scope: StorageScope): boolean {
  return storageKey.startsWith(storageScopePrefix(scope));
}
