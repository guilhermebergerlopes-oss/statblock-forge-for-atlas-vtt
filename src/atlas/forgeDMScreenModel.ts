/** Minimal token data read from an Atlas map for the Forge DM Screen feed. */
export interface ForgeDMScreenToken {
  readonly id: string;
  readonly name: string;
  readonly imagePath: string;
  readonly assetId: string | null;
  /** Atlas' map badge number when multiple tokens share the same image on the viewed level. */
  readonly instanceNumber: number | null;
  /** Atlas-native per-token Resource values, independent between placed instances. */
  readonly resources: Readonly<Record<string, { readonly current: number; readonly max: number }>>;
}

export interface ForgeDMScreenStatblockGroup {
  readonly path: string;
  readonly tokens: readonly ForgeDMScreenToken[];
}

export interface ForgeDMScreenTokenAssetLike {
  readonly id?: string;
  readonly imagePath?: string;
  readonly name?: string;
  /** Shared Asset-level link written by Atlas' TokenStatblockLinkService. */
  readonly statblockPath?: string;
}

interface UnknownRecord {
  readonly [key: string]: unknown;
}

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Atlas exposes its Zustand store as a callable function with `getState` and
 * `subscribe` attached. Read the current state without assuming the store is a
 * plain object; rejecting function stores makes the Forge feed appear empty.
 */
export function readForgeDMScreenStoreState(store: unknown): Record<string, unknown> | null {
  if ((typeof store !== 'object' && typeof store !== 'function') || store === null || Array.isArray(store)) return null;
  let getter: unknown;
  try { getter = (store as { getState?: unknown }).getState; } catch { return null; }
  if (typeof getter !== 'function') return null;
  try {
    const state: unknown = (getter as (this: unknown) => unknown).call(store);
    return isRecord(state) ? state : null;
  } catch {
    return null;
  }
}

function text(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}



function levelIds(levels: unknown): string[] {
  if (!Array.isArray(levels)) return [];
  return levels.flatMap((level) => {
    if (!isRecord(level)) return [];
    const id = text(level.id);
    return id ? [id] : [];
  });
}

function tokenIsOnLevel(
  token: UnknownRecord,
  levelId: string,
  knownLevelIds: ReadonlySet<string>,
  firstLevelId: string,
): boolean {
  if (token.levels === 'all') return true;
  if (Array.isArray(token.levels)) {
    const assigned = token.levels.filter((id): id is string => typeof id === 'string' && knownLevelIds.has(id));
    if (assigned.length > 0) return assigned.includes(levelId);
  }
  const level = text(token.level);
  if (level && knownLevelIds.has(level)) return level === levelId;
  return levelId === firstLevelId;
}

/**
 * Mirrors Atlas' TokenRenderer badge rule: show the stored instance number only when at least two
 * scene tokens with the same image are on the currently viewed level and instance badges are on.
 * Off-map combatants count too, just as they do in Atlas' sceneTokens(levelObjects(...)) lookup.
 */
export function forgeDMScreenInstanceNumbers(
  rawTokens: unknown,
  showInstanceBadges: boolean,
  levels: unknown,
  viewedLevel: unknown,
): ReadonlyMap<string, number> {
  const numbers = new Map<string, number>();
  if (!showInstanceBadges || !isRecord(rawTokens)) return numbers;

  const ids = levelIds(levels);
  const hasMultipleLevels = ids.length > 1;
  const knownLevelIds = new Set(ids);
  const firstLevelId = ids[0] ?? '';
  const selectedLevel = hasMultipleLevels && typeof viewedLevel === 'string' && knownLevelIds.has(viewedLevel)
    ? viewedLevel
    : firstLevelId;
  const counts = new Map<string, number>();

  for (const raw of Object.values(rawTokens)) {
    if (!isRecord(raw) || (hasMultipleLevels && !tokenIsOnLevel(raw, selectedLevel, knownLevelIds, firstLevelId))) continue;
    const imagePath = typeof raw.imagePath === 'string' ? raw.imagePath : null;
    if (imagePath === null) continue;
    counts.set(imagePath, (counts.get(imagePath) ?? 0) + 1);
  }

  for (const [id, raw] of Object.entries(rawTokens)) {
    if (!isRecord(raw) || (hasMultipleLevels && !tokenIsOnLevel(raw, selectedLevel, knownLevelIds, firstLevelId))) continue;
    const imagePath = typeof raw.imagePath === 'string' ? raw.imagePath : null;
    if (imagePath === null || (counts.get(imagePath) ?? 0) < 2) continue;
    const instanceNumber = raw.instanceNumber;
    numbers.set(id, typeof instanceNumber === 'number' && Number.isFinite(instanceNumber) ? instanceNumber : 1);
  }
  return numbers;
}

function tokenResources(value: unknown): Record<string, { current: number; max: number }> {
  if (!isRecord(value)) return {};
  const resources: Record<string, { current: number; max: number }> = {};
  for (const [key, candidate] of Object.entries(value)) {
    if (!key || !isRecord(candidate)
      || typeof candidate.current !== 'number' || !Number.isFinite(candidate.current)
      || typeof candidate.max !== 'number' || !Number.isFinite(candidate.max) || candidate.max < 0) continue;
    resources[key] = {
      current: Math.max(0, Math.min(candidate.max, candidate.current)),
      max: candidate.max,
    };
  }
  return resources;
}

/**
 * Includes linked Atlas Characters and generic Tokens in the Forge feed,
 * while keeping only Forge-native v2 notes. The native Atlas feed is
 * Character-only; the Forge section also exposes linked generic Token assets.
 * The predicate is supplied by the caller to keep this model runtime-agnostic.
 */
export function groupForgeDMScreenTokens(
  rawTokens: unknown,
  canRenderPath: (path: string) => boolean,
  assets: readonly ForgeDMScreenTokenAssetLike[] = [],
  instanceNumbers: ReadonlyMap<string, number> = new Map(),
): ForgeDMScreenStatblockGroup[] {
  if (!isRecord(rawTokens)) return [];
  const groups = new Map<string, ForgeDMScreenToken[]>();

  for (const [id, raw] of Object.entries(rawTokens)) {
    if (!isRecord(raw) || (raw.kind !== 'character' && raw.kind !== 'token')) continue;
    const assetId = text(raw.assetId);
    const imagePath = text(raw.imagePath) ?? '';
    // Atlas stores a shared link on the TokenAsset and may leave a placed map
    // Token without its own statblockPath. A placed-instance link wins; when
    // absent, resolve the inherited Asset link exactly as Atlas does.
    const asset = assets.find((candidate) => assetId && candidate.id === assetId)
      ?? assets.find((candidate) => imagePath && candidate.imagePath === imagePath);
    const rawPath = text(raw.statblockPath) ?? text(asset?.statblockPath);
    if (!rawPath) continue;
    const path = rawPath.split('#', 1)[0]?.trim() ?? '';
    if (!path || !canRenderPath(path)) continue;
    const tokens = groups.get(path) ?? [];
    tokens.push({
      id,
      name: text(raw.name) ?? text(raw.statblockName) ?? text(asset?.name) ?? id,
      imagePath,
      assetId,
      instanceNumber: instanceNumbers.get(id) ?? null,
      resources: tokenResources(raw.resources),
    });
    groups.set(path, tokens);
  }

  return [...groups].map(([path, tokens]) => ({ path, tokens }));
}



export interface ForgeDMScreenFeedCandidate {
  readonly heading: string;
  readonly imagePaths: readonly string[];
}

function normalizeFeedLabel(value: string): string {
  return value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').trim().replace(/\s+/g, ' ').toLocaleLowerCase();
}

function comparableImagePath(value: string): string {
  let decoded = value.trim();
  try { decoded = decodeURIComponent(decoded); } catch { /* Keep a malformed URL as literal text. */ }
  decoded = decoded.split(/[?#]/, 1)[0] ?? decoded;
  decoded = decoded.replace(/\\/g, '/').toLocaleLowerCase();
  // Obsidian resource URLs can prepend app://, vault names and resource prefixes.
  return decoded.slice(decoded.lastIndexOf('/') + 1);
}

function feedCandidateSharesImage(candidate: ForgeDMScreenFeedCandidate, images: readonly string[]): boolean {
  const candidateImages = candidate.imagePaths.map(comparableImagePath).filter(Boolean);
  return images.some((image) => {
    const key = comparableImagePath(image);
    return key !== '' && candidateImages.includes(key);
  });
}

/**
 * Match a Forge-linked note to an Atlas DM Screen feed card without relying on
 * React keys or rendered order. Atlas exposes the statblock heading and token
 * portrait in the DOM, but does not expose the note path as a data attribute.
 *
 * Names are the primary identity. If duplicate names exist, the linked token
 * portrait disambiguates them. Returning null is deliberate when the match is
 * ambiguous: in that case Forge keeps its own card instead of hiding the wrong
 * Atlas statblock.
 */
export function matchForgeDMScreenFeedCandidate(
  names: readonly string[],
  images: readonly string[],
  candidates: readonly ForgeDMScreenFeedCandidate[],
): number | null {
  const normalizedNames = new Set(names.map(normalizeFeedLabel).filter(Boolean));
  const nameMatches = candidates.flatMap((candidate, index) =>
    normalizedNames.has(normalizeFeedLabel(candidate.heading)) ? [index] : []);
  if (nameMatches.length === 1) return nameMatches[0] ?? null;

  const imageMatches = candidates.flatMap((candidate, index) =>
    feedCandidateSharesImage(candidate, images) ? [index] : []);
  if (nameMatches.length > 1) {
    const disambiguated = nameMatches.filter((index) => imageMatches.includes(index));
    return disambiguated.length === 1 ? disambiguated[0] ?? null : null;
  }
  return imageMatches.length === 1 ? imageMatches[0] ?? null : null;
}

export type ForgeDMScreenScope = 'players' | 'all';

/** The Forge DM Screen always exposes the two useful scopes, independent of Atlas' optional switch. */
export function forgeDMScreenFallbackOptions(): ForgeDMScreenScope[] {
  return ['players', 'all'];
}

/** Unique Atlas-native statblock paths and the player-token paths used by the DM Screen. */
export interface ForgeDMScreenAtlasScopePaths {
  readonly all: ReadonlySet<string>;
  readonly players: ReadonlySet<string>;
}

export interface ForgeDMScreenPlayerTokenFacts {
  readonly id: string;
  readonly assetId: string | null;
  readonly imagePath: string;
}

export interface ForgeDMScreenPlayerTokenAsset {
  readonly id?: string;
  readonly imagePath?: string;
  readonly playerCharacter?: boolean;
}

export interface ForgeDMScreenGivenTokenMembership {
  readonly assetIds: ReadonlySet<string>;
  readonly tokenIds: ReadonlySet<string>;
}

/** Mirrors Atlas KnownPlayerTokens: library player characters plus tokens given to campaign players. */
export function isForgeDMScreenPlayerToken(
  token: ForgeDMScreenPlayerTokenFacts,
  _rawToken: unknown,
  assets: readonly ForgeDMScreenPlayerTokenAsset[] | null,
  given: ForgeDMScreenGivenTokenMembership | null,
): boolean {
  if (token.assetId && given?.assetIds.has(token.assetId)) return true;
  if (given?.tokenIds.has(token.id)) return true;
  // The Atlas sources load independently. While either is unresolved, fail open until its
  // completion callback schedules another sync; never hide a valid player character temporarily.
  if (!assets || !given) return true;
  const namedAsset = token.assetId ? assets.find((asset) => asset.id === token.assetId) : undefined;
  const asset = namedAsset ?? assets.find((candidate) => candidate.imagePath === token.imagePath);
  return asset?.playerCharacter === true;
}

/**
 * Mirrors Atlas' playerStatblockPaths: each native card is a unique statblock path, included
 * when at least one character token linked to it belongs to a player.
 */
export function forgeDMScreenAtlasScopePaths(
  rawTokens: unknown,
  isPlayerToken: (id: string, token: UnknownRecord) => boolean,
): ForgeDMScreenAtlasScopePaths {
  const all = new Set<string>();
  const players = new Set<string>();
  if (!isRecord(rawTokens)) return { all, players };

  for (const [id, raw] of Object.entries(rawTokens)) {
    if (!isRecord(raw) || raw.kind !== 'character') continue;
    const path = text(raw.statblockPath);
    if (!path) continue;
    all.add(path);
    if (isPlayerToken(id, raw)) players.add(path);
  }
  return { all, players };
}

/** Unknown note paths fail open so a future Atlas renderer change cannot hide the wrong card. */
export function forgeDMScreenAtlasPathVisible(
  path: string | null,
  scope: ForgeDMScreenScope,
  paths: ForgeDMScreenAtlasScopePaths,
): boolean {
  return scope === 'all' || path === null || paths.players.has(path);
}

/** Filter Forge Resource groups with the same player/all scope used for native Atlas cards. */
export function filterForgeDMScreenGroups(
  groups: readonly ForgeDMScreenStatblockGroup[],
  scope: ForgeDMScreenScope,
  isPlayerToken: (token: ForgeDMScreenToken) => boolean,
): ForgeDMScreenStatblockGroup[] {
  if (scope === 'all') return [...groups];
  return groups.flatMap((group) => {
    const tokens = group.tokens.filter(isPlayerToken);
    return tokens.length ? [{ ...group, tokens }] : [];
  });
}
