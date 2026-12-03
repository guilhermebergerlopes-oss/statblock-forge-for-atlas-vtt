/** Minimal token art reference used when a statblock has no explicit Token art value. */
export interface LinkedAtlasTokenArtCandidate {
  readonly imagePath?: string | null;
  readonly resolvedStatblockPath?: string | null;
}

/**
 * Chooses Token art for a statblock without changing its persisted Field value.
 * A selected linked Token is the most useful contextual choice; otherwise the
 * first linked Token with usable artwork provides a stable fallback.
 */
export function linkedAtlasTokenImagePathForStatblock(
  statblockPath: string,
  selectedTokens: readonly LinkedAtlasTokenArtCandidate[],
  tokens: readonly LinkedAtlasTokenArtCandidate[],
): string | null {
  const target = statblockPath.trim();
  if (!target) return null;

  const findMatch = (candidates: readonly LinkedAtlasTokenArtCandidate[]): string | null => {
    for (const candidate of candidates) {
      if (candidate.resolvedStatblockPath !== target) continue;
      const imagePath = typeof candidate.imagePath === 'string' ? candidate.imagePath.trim() : '';
      if (imagePath) return imagePath;
    }
    return null;
  };

  return findMatch(selectedTokens) ?? findMatch(tokens);
}
