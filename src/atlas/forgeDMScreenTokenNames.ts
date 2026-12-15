interface UnknownRecord {
  readonly [key: string]: unknown;
}

export interface ForgeDMScreenTokenNameSnapshot {
  readonly tokenId: string;
  readonly name: string;
  readonly statblockName: string | null;
}

export interface ForgeDMScreenTokenNameUpdate {
  readonly id: string;
  readonly changes: { readonly name: string };
}

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Capture only per-instance name overrides, not the name inherited from the linked statblock. */
export function snapshotForgeDMScreenTokenNames(
  rawTokens: unknown,
  tokenIds: readonly string[],
): ForgeDMScreenTokenNameSnapshot[] {
  if (!isRecord(rawTokens) || tokenIds.length === 0) return [];
  const snapshots: ForgeDMScreenTokenNameSnapshot[] = [];
  for (const tokenId of new Set(tokenIds)) {
    const token = rawTokens[tokenId];
    if (!isRecord(token)) continue;
    const name = typeof token.name === 'string' && token.name.trim() !== '' ? token.name : null;
    const statblockName = typeof token.statblockName === 'string' && token.statblockName.trim() !== ''
      ? token.statblockName
      : null;
    // Atlas keeps the linked statblock's name separately from an explicit name
    // entered for this placed token. Only preserve an actual per-instance override;
    // statblockName must remain free to follow a renamed shared note.
    if (name === null || name === statblockName) continue;
    snapshots.push({ tokenId, name, statblockName });
  }
  return snapshots;
}

/** Build minimal Atlas updateTokens patches for explicit names changed by a note sync. */
export function changedForgeDMScreenTokenNameUpdates(
  rawTokens: unknown,
  snapshots: readonly ForgeDMScreenTokenNameSnapshot[],
): ForgeDMScreenTokenNameUpdate[] {
  if (!isRecord(rawTokens) || snapshots.length === 0) return [];
  const updates: ForgeDMScreenTokenNameUpdate[] = [];
  for (const snapshot of snapshots) {
    const token = rawTokens[snapshot.tokenId];
    if (!isRecord(token)) continue;
    if (token.name === snapshot.name) continue;
    const currentName = typeof token.name === 'string' && token.name.trim() !== '' ? token.name : null;
    const currentStatblockName = typeof token.statblockName === 'string' && token.statblockName.trim() !== ''
      ? token.statblockName
      : null;
    // Restore only when Atlas has copied the linked note's name back onto the
    // instance (or removed its override). A different non-empty name is a new
    // deliberate token rename and must never be overwritten by this guard.
    const wasReplacedByStatblockName = currentName === null
      || currentName === currentStatblockName
      || (snapshot.statblockName !== null && currentName === snapshot.statblockName);
    if (wasReplacedByStatblockName) {
      updates.push({ id: snapshot.tokenId, changes: { name: snapshot.name } });
    }
  }
  return updates;
}
