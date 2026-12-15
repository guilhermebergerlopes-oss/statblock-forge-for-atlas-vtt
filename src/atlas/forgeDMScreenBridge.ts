import { TFile, type App, type WorkspaceLeaf } from 'obsidian';
import type StatblockForgePlugin from '../../main';
import { getAtlasMapViewContexts, inspectAtlasRuntime, type AtlasMapRuntimeContext } from './atlasRuntime.ts';
import { isForgeNativeV2Statblock } from './atlasForgePreviewRenderer.ts';
import { atlasResourceDefinitionsForMap, type AtlasResourceAssetServiceLike } from './atlasResourceTokenSync.ts';
import type { AtlasCollectionResourceDefinition } from './atlasResourceCatalog.ts';
import { atlasCanWriteTokenResources } from './atlasResourceWriteAccess.ts';
import { forgeDMScreenPrivateResourceKey, FORGE_DMSCREEN_PRIVATE_RESOURCE_PREFIX, type ForgeDMScreenAtlasResourceValue } from './forgeDMScreenResourceModel.ts';
import {
  filterForgeDMScreenGroups,
  forgeDMScreenInstanceNumbers,
  groupForgeDMScreenTokens,
  readForgeDMScreenScope,
  matchForgeDMScreenFeedCandidate,
  readForgeDMScreenStoreState,
  type ForgeDMScreenFeedCandidate,
  type ForgeDMScreenStatblockGroup,
  type ForgeDMScreenToken,
} from './forgeDMScreenModel.ts';

interface UnknownRecord { [key: string]: unknown }
interface AtlasDMScreenStoreLike {
  getState(): unknown;
  subscribe?(listener: () => void): (() => void) | void;
}
interface AtlasDMScreenTokenAssetLike {
  id?: string;
  imagePath?: string;
  name?: string;
  statblockPath?: string;
  playerCharacter?: boolean;
}
type ForgeDMScreenResourceChangeHandler = (
  changes: Readonly<Record<string, ForgeDMScreenAtlasResourceValue>>,
) => Promise<void>;

interface ForgeDMScreenResourceRow {
  readonly element: HTMLDivElement;
  readonly name: HTMLSpanElement;
  readonly decrease: HTMLButtonElement;
  readonly current: HTMLInputElement;
  readonly maximum: HTMLSpanElement;
  readonly increase: HTMLButtonElement;
  definition: AtlasCollectionResourceDefinition;
  value: ForgeDMScreenAtlasResourceValue;
  tokenName: string;
  language: string;
  onChange: ForgeDMScreenResourceChangeHandler;
  isEditing: boolean;
}

interface ForgeDMScreenTokenPanel {
  readonly element: HTMLElement;
  readonly heading: HTMLHeadingElement;
  readonly headingLabel: HTMLSpanElement;
  readonly instanceBadge: HTMLSpanElement;
  readonly resources: HTMLDivElement;
  readonly rows: Map<string, ForgeDMScreenResourceRow>;
}

interface ForgeDMScreenFeedRegion {
  readonly root: HTMLElement;
  readonly scopeHost: HTMLDivElement;
  readonly cards: HTMLDivElement;
  readonly empty: HTMLParagraphElement;
}

interface ForgeDMScreenCard {
  readonly wrapper: HTMLDivElement;
  readonly resourceSummary: HTMLDivElement;
  resourceDefinitions: readonly AtlasCollectionResourceDefinition[];
  readonly tokenPanels: Map<string, ForgeDMScreenTokenPanel>;
  readonly tokenValues: Map<string, Record<string, ForgeDMScreenAtlasResourceValue>>;
  disposed: boolean;
  mountTarget: HTMLElement | null;
  hiddenNativeFeedItem: HTMLElement | null;
  hiddenNativeFeedItemWasHidden: boolean;
}

const DM_SCREEN_RESOURCES_LAYOUT_CLASS = 'statblock-forge__dm-screen-content--resources-above-note';
const DM_SCREEN_WITH_ATLAS_STATBLOCKS_CLASS = 'statblock-forge__dm-screen-content--with-atlas-statblocks';
const DM_SCREEN_FORGE_ONLY_CLASS = 'statblock-forge__dm-screen-content--forge-only';

function isRecord(value: unknown): value is UnknownRecord {
  // Atlas exposes its Zustand store as a callable function with getState/subscribe
  // methods attached. Treat functions as records too, or the DM Screen bridge
  // cannot read the map state and silently concludes that no Forge links exist.
  return (typeof value === 'object' || typeof value === 'function')
    && value !== null
    && !Array.isArray(value);
}

function readMember(value: unknown, key: string): unknown {
  if (!isRecord(value)) return undefined;
  try { return value[key]; } catch { return undefined; }
}

function callMember(value: unknown, method: string): unknown {
  const candidate = readMember(value, method);
  if (typeof candidate !== 'function') return undefined;
  try { return (candidate as (this: unknown) => unknown).call(value); } catch { return undefined; }
}

function storeState(context: AtlasMapRuntimeContext): UnknownRecord | null {
  return readForgeDMScreenStoreState(context.store);
}

interface TokenAssetIndexState {
  assets: AtlasDMScreenTokenAssetLike[] | null;
  loading: Promise<void> | null;
}

const tokenAssetIndexes = new WeakMap<object, TokenAssetIndexState>();

/**
 * Atlas' `loadedTokenAssets()` is intentionally read-only and returns an empty
 * list before AssetService has loaded its index. `getTokenAssets()` performs
 * that lazy load; call it once so Asset-level statblockPath links can be found
 * even when no other Atlas UI has opened the token library yet.
 */
function tokenAssets(context: AtlasMapRuntimeContext, onLoaded: () => void): AtlasDMScreenTokenAssetLike[] | null {
  const service = context.assetService;
  if (!isRecord(service)) return null;
  const cached = tokenAssetIndexes.get(service);
  const loaded = callMember(service, 'loadedTokenAssets');
  if (Array.isArray(loaded) && loaded.length > 0) {
    const assets = loaded.filter((asset): asset is AtlasDMScreenTokenAssetLike => isRecord(asset));
    tokenAssetIndexes.set(service, { assets, loading: null });
    return assets;
  }
  if (cached?.assets) return cached.assets;

  let state = cached;
  if (!state) {
    state = { assets: null, loading: null };
    tokenAssetIndexes.set(service, state);
  }
  if (!state.loading) {
    const getTokenAssets = readMember(service, 'getTokenAssets');
    if (typeof getTokenAssets === 'function') {
      state.loading = Promise.resolve()
        .then(() => (getTokenAssets as (this: unknown) => unknown).call(service))
        .then((result) => {
          state!.assets = Array.isArray(result)
            ? result.filter((asset): asset is AtlasDMScreenTokenAssetLike => isRecord(asset))
            : [];
        })
        .catch((error: unknown) => {
          console.error('[Statblock Forge] Could not load Atlas token assets for the DM Screen:', error);
          state!.assets = [];
        })
        .finally(() => {
          state!.loading = null;
          onLoaded();
        });
    }
  }
  return Array.isArray(loaded)
    ? loaded.filter((asset): asset is AtlasDMScreenTokenAssetLike => isRecord(asset))
    : null;
}

function playerTokenPredicate(
  rawTokens: unknown,
  assets: readonly AtlasDMScreenTokenAssetLike[] | null,
): (token: ForgeDMScreenToken) => boolean {
  const tokenRecord = isRecord(rawTokens) ? rawTokens : {};
  return (token) => {
    const raw = readMember(tokenRecord, token.id);
    if (readMember(raw, 'playerCharacter') === true || readMember(raw, 'isPlayerCharacter') === true) return true;
    if (!assets) return true; // Fail open if Atlas has not exposed its player-token index yet.
    const asset = assets.find((candidate) =>
      (token.assetId && candidate.id === token.assetId)
      || (token.imagePath && candidate.imagePath === token.imagePath));
    // Campaign-given player tokens may not be present in the local asset index; keep unknowns visible.
    return asset ? asset.playerCharacter === true : true;
  };
}

function tokenResourceValuesForInstance(
  plugin: StatblockForgePlugin,
  mapPath: string | null,
  token: ForgeDMScreenToken,
): Record<string, ForgeDMScreenAtlasResourceValue> {
  const stored = mapPath ? plugin.getForgeDMScreenTokenResources(mapPath, token.id) : {};
  return { ...token.resources, ...stored };
}

function createCard(doc: Document): ForgeDMScreenCard {
  const wrapper = doc.createElement('article');
  wrapper.className = 'statblock-forge__dm-screen-card';
  const resourceSummary = doc.createElement('div');
  resourceSummary.className = 'statblock-forge__dm-screen-resources';
  resourceSummary.hidden = true;
  resourceSummary.setAttribute('role', 'group');
  wrapper.append(resourceSummary);
  wrapper.hidden = true;
  return {
    wrapper,
    resourceSummary,
    resourceDefinitions: [],
    tokenPanels: new Map(),
    tokenValues: new Map(),
    disposed: false,
    mountTarget: null,
    hiddenNativeFeedItem: null,
    hiddenNativeFeedItemWasHidden: false,
  };
}

function restoreNativeFeedItem(card: ForgeDMScreenCard): void {
  const item = card.hiddenNativeFeedItem;
  if (item) {
    item.hidden = card.hiddenNativeFeedItemWasHidden;
    delete item.dataset.forgeReplacedByForge;
  }
  card.hiddenNativeFeedItem = null;
  card.hiddenNativeFeedItemWasHidden = false;
}

/**
 * Resource summaries live in a Forge-owned feed outside Atlas' React subtree.
 * The matching native statblock feed item is hidden while its token Resources
 * are represented by the compact per-instance controls.
 */
function attachCard(card: ForgeDMScreenCard, target: HTMLElement, nativeItem: HTMLElement | null): void {
  if (card.hiddenNativeFeedItem !== nativeItem) {
    restoreNativeFeedItem(card);
    if (nativeItem) {
      card.hiddenNativeFeedItemWasHidden = nativeItem.hidden;
      nativeItem.hidden = true;
      nativeItem.dataset.forgeReplacedByForge = 'true';
      card.hiddenNativeFeedItem = nativeItem;
    }
  } else if (nativeItem && !nativeItem.hidden) {
    // Atlas may replace its React feed item while preserving the feed list.
    nativeItem.hidden = true;
    nativeItem.dataset.forgeReplacedByForge = 'true';
  }
  card.mountTarget = target;
  if (card.wrapper.parentElement !== target) target.append(card.wrapper);
}

function detachCard(card: ForgeDMScreenCard): void {
  card.wrapper.remove();
  card.mountTarget = null;
  restoreNativeFeedItem(card);
}

function disposeCard(card: ForgeDMScreenCard): void {
  card.disposed = true;
  card.tokenPanels.clear();
  card.tokenValues.clear();
  detachCard(card);
}

function setTextIfChanged(element: HTMLElement, value: string): void {
  if (element.textContent !== value) element.textContent = value;
}

function setAttributeIfChanged(element: HTMLElement, name: string, value: string): void {
  if (element.getAttribute(name) !== value) element.setAttribute(name, value);
}

function setHiddenIfChanged(element: HTMLElement, hidden: boolean): void {
  if (element.hidden !== hidden) element.hidden = hidden;
}

/** Reorders keyed children only when their current order actually differs. */
function reconcileChildOrder(parent: HTMLElement, desired: readonly HTMLElement[]): void {
  for (let index = 0; index < desired.length; index += 1) {
    const element = desired[index];
    const current = parent.children[index] ?? null;
    if (current !== element) parent.insertBefore(element, current);
  }
}

function forgeDMScreenTokenLabel(token: ForgeDMScreenToken): string {
  return token.instanceNumber === null ? token.name : `${token.name} (${token.instanceNumber})`;
}

function renderForgeDMScreenResourceRow(row: ForgeDMScreenResourceRow): void {
  const { definition, value, language, tokenName } = row;
  const currentLabel = language === 'pt-BR'
    ? `Valor atual de ${definition.name} para ${tokenName}`
    : `Current ${definition.name} for ${tokenName}`;
  const decreaseLabel = language === 'pt-BR'
    ? `Diminuir ${definition.name} de ${tokenName}`
    : `Decrease ${definition.name} for ${tokenName}`;
  const increaseLabel = language === 'pt-BR'
    ? `Aumentar ${definition.name} de ${tokenName}`
    : `Increase ${definition.name} for ${tokenName}`;

  setTextIfChanged(row.name, definition.name);
  setTextIfChanged(row.maximum, `/ ${value.max}`);
  setAttributeIfChanged(row.current, 'aria-label', currentLabel);
  setAttributeIfChanged(row.decrease, 'aria-label', decreaseLabel);
  setAttributeIfChanged(row.increase, 'aria-label', increaseLabel);
  if (row.current.max !== String(value.max)) row.current.max = String(value.max);
  if (!row.isEditing && row.current.value !== String(value.current)) {
    row.current.value = String(value.current);
  }
  const decreaseDisabled = value.current <= 0;
  const increaseDisabled = value.current >= value.max;
  if (row.decrease.disabled !== decreaseDisabled) row.decrease.disabled = decreaseDisabled;
  if (row.increase.disabled !== increaseDisabled) row.increase.disabled = increaseDisabled;
}

function createForgeDMScreenResourceRow(
  doc: Document,
  token: ForgeDMScreenToken,
  definition: AtlasCollectionResourceDefinition,
  value: ForgeDMScreenAtlasResourceValue,
  language: string,
  onChange: ForgeDMScreenResourceChangeHandler,
): ForgeDMScreenResourceRow {
  const item = doc.createElement('div');
  item.className = 'statblock-forge__dm-screen-resource';
  item.dataset.resourceKey = definition.key;
  item.setCssProps({ ['--statblock-forge-resource-color']: definition.color });

  const name = doc.createElement('span');
  name.className = 'statblock-forge__dm-screen-resource-name';

  const controls = doc.createElement('div');
  controls.className = 'statblock-forge__dm-screen-resource-controls';

  const decrease = doc.createElement('button');
  decrease.type = 'button';
  decrease.className = 'statblock-forge__dm-screen-resource-step';
  decrease.textContent = '−';

  const current = doc.createElement('input');
  current.className = 'statblock-forge__dm-screen-resource-current';
  current.type = 'number';
  current.inputMode = 'numeric';
  current.min = '0';
  current.step = '1';

  const maximum = doc.createElement('span');
  maximum.className = 'statblock-forge__dm-screen-resource-max';

  const increase = doc.createElement('button');
  increase.type = 'button';
  increase.className = 'statblock-forge__dm-screen-resource-step';
  increase.textContent = '+';

  const row: ForgeDMScreenResourceRow = {
    element: item,
    name,
    decrease,
    current,
    maximum,
    increase,
    definition,
    value,
    tokenName: forgeDMScreenTokenLabel(token),
    language,
    onChange,
    isEditing: false,
  };

  const commit = (nextValue: number): void => {
    const nextCurrent = Math.max(0, Math.min(row.value.max, Math.trunc(nextValue)));
    if (!Number.isFinite(nextCurrent) || nextCurrent === row.value.current) {
      renderForgeDMScreenResourceRow(row);
      return;
    }
    const next = { current: nextCurrent, max: row.value.max };
    row.value = next;
    renderForgeDMScreenResourceRow(row);
    const privateKey = forgeDMScreenPrivateResourceKey(row.definition.field);
    void row.onChange({
      [privateKey]: next,
      [row.definition.key]: next,
    }).catch((error: unknown) => {
      console.error('[Statblock Forge] Could not update a GM Screen Resource:', error);
      renderForgeDMScreenResourceRow(row);
    });
  };

  decrease.addEventListener('click', () => commit(row.value.current - 1));
  increase.addEventListener('click', () => commit(row.value.current + 1));
  current.addEventListener('focus', () => { row.isEditing = true; });
  current.addEventListener('change', () => {
    const raw = current.value.trim();
    if (!raw) {
      renderForgeDMScreenResourceRow(row);
      return;
    }
    const parsed = Number(raw);
    if (Number.isFinite(parsed)) commit(parsed);
    else renderForgeDMScreenResourceRow(row);
  });
  current.addEventListener('blur', () => {
    row.isEditing = false;
    renderForgeDMScreenResourceRow(row);
  });
  current.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    current.blur();
  });

  controls.append(decrease, current, maximum, increase);
  item.append(name, controls);
  renderForgeDMScreenResourceRow(row);
  return row;
}

function updateForgeDMScreenResourceRow(
  row: ForgeDMScreenResourceRow,
  token: ForgeDMScreenToken,
  definition: AtlasCollectionResourceDefinition,
  value: ForgeDMScreenAtlasResourceValue,
  language: string,
  onChange: ForgeDMScreenResourceChangeHandler,
): void {
  const presentationChanged = row.definition.name !== definition.name
    || row.value.current !== value.current
    || row.value.max !== value.max
    || row.tokenName !== forgeDMScreenTokenLabel(token)
    || row.language !== language;

  if (row.definition.color !== definition.color) {
    row.element.setCssProps({ ['--statblock-forge-resource-color']: definition.color });
  }
  row.definition = definition;
  row.value = value;
  row.tokenName = forgeDMScreenTokenLabel(token);
  row.language = language;
  row.onChange = onChange;

  // Store notifications include every token. Keep each row's references fresh,
  // but do not touch its DOM unless the values shown by that row actually changed.
  if (presentationChanged) renderForgeDMScreenResourceRow(row);
}

function updateTokenResourceSummary(
  card: ForgeDMScreenCard,
  token: ForgeDMScreenToken,
  values: Readonly<Record<string, ForgeDMScreenAtlasResourceValue>>,
  language: string,
  onChange: ForgeDMScreenResourceChangeHandler,
): void {
  const entries = card.resourceDefinitions.flatMap((definition) => {
    const privateKey = forgeDMScreenPrivateResourceKey(definition.field);
    const value = values[privateKey] ?? values[definition.key];
    return value ? [{ definition, value }] : [];
  });
  let panel = card.tokenPanels.get(token.id);
  if (entries.length === 0) {
    panel?.element.remove();
    card.tokenPanels.delete(token.id);
    setHiddenIfChanged(card.resourceSummary, card.tokenPanels.size === 0);
    return;
  }

  const doc = card.resourceSummary.ownerDocument;
  if (!panel) {
    const element = doc.createElement('section');
    element.className = 'statblock-forge__dm-screen-token-resources';
    element.dataset.tokenId = token.id;
    const heading = doc.createElement('h4');
    heading.className = 'statblock-forge__dm-screen-token-heading';
    const headingLabel = doc.createElement('span');
    headingLabel.className = 'statblock-forge__dm-screen-token-name';
    const instanceBadge = doc.createElement('span');
    instanceBadge.className = 'statblock-forge__dm-screen-instance-number';
    instanceBadge.hidden = true;
    instanceBadge.setAttribute('aria-hidden', 'true');
    heading.append(headingLabel, instanceBadge);
    const resources = doc.createElement('div');
    resources.className = 'statblock-forge__dm-screen-resource-list';
    element.append(heading, resources);
    panel = { element, heading, headingLabel, instanceBadge, resources, rows: new Map() };
    card.tokenPanels.set(token.id, panel);
  }

  setTextIfChanged(panel.headingLabel, token.name);
  setHiddenIfChanged(panel.instanceBadge, token.instanceNumber === null);
  setAttributeIfChanged(panel.instanceBadge, 'aria-hidden', String(token.instanceNumber === null));
  if (token.instanceNumber !== null) {
    setTextIfChanged(panel.instanceBadge, String(token.instanceNumber));
    const badgeLabel = language === 'pt-BR'
      ? `Número da instância ${token.instanceNumber}`
      : `Instance number ${token.instanceNumber}`;
    setAttributeIfChanged(panel.instanceBadge, 'aria-label', badgeLabel);
    setAttributeIfChanged(panel.instanceBadge, 'title', badgeLabel);
  }
  const activeResourceKeys = new Set<string>();
  const orderedRows: ForgeDMScreenResourceRow[] = [];
  for (const { definition, value } of entries) {
    activeResourceKeys.add(definition.key);
    let row = panel.rows.get(definition.key);
    if (!row) {
      row = createForgeDMScreenResourceRow(doc, token, definition, value, language, onChange);
      panel.rows.set(definition.key, row);
    } else {
      updateForgeDMScreenResourceRow(row, token, definition, value, language, onChange);
    }
    orderedRows.push(row);
  }

  for (const [resourceKey, row] of panel.rows) {
    if (activeResourceKeys.has(resourceKey)) continue;
    row.element.remove();
    panel.rows.delete(resourceKey);
  }
  reconcileChildOrder(panel.resources, orderedRows.map((row) => row.element));
  if (panel.element.parentElement !== card.resourceSummary) card.resourceSummary.append(panel.element);
  setHiddenIfChanged(card.resourceSummary, card.tokenPanels.size === 0);
}

function removeStaleTokenResourcePanels(card: ForgeDMScreenCard, activeTokenIds: ReadonlySet<string>): void {
  for (const [tokenId, panel] of card.tokenPanels) {
    if (activeTokenIds.has(tokenId)) continue;
    panel.element.remove();
    card.tokenPanels.delete(tokenId);
    card.tokenValues.delete(tokenId);
  }
  setHiddenIfChanged(card.resourceSummary, card.tokenPanels.size === 0);
}

async function persistAtlasTokenResources(
  plugin: StatblockForgePlugin,
  context: AtlasMapRuntimeContext,
  mapPath: string | null,
  tokenId: string,
  changes: Readonly<Record<string, ForgeDMScreenAtlasResourceValue>>,
): Promise<void> {
  const forgeOnlyChanges: Record<string, ForgeDMScreenAtlasResourceValue> = {};
  const atlasChanges: Record<string, ForgeDMScreenAtlasResourceValue> = {};
  for (const [key, value] of Object.entries(changes)) {
    if (key.startsWith(FORGE_DMSCREEN_PRIVATE_RESOURCE_PREFIX)) forgeOnlyChanges[key] = value;
    else atlasChanges[key] = value;
  }
  const state = storeState(context);
  const accessState = state ? {
    mapPath: readMapPath(state),
    mapLoaded: readMember(state, 'mapLoaded') === true,
    isMapLoading: readMember(state, 'isMapLoading') === true,
    isPlayerView: readMember(state, 'isPlayerView') === true,
  } : null;
  if (!state || !mapPath || !accessState || !atlasCanWriteTokenResources(accessState, mapPath)) {
    throw new Error('O mapa do Atlas não está mais disponível para salvar os Resources deste token.');
  }
  const objects = readMember(state, 'objects');
  const tokens = readMember(objects, 'tokens');
  const token = readMember(tokens, tokenId);
  if (!isRecord(token)) throw new Error('O token selecionado não está mais disponível no mapa.');
  if (Object.keys(forgeOnlyChanges).length > 0) {
    if (!mapPath) throw new Error('O mapa do Atlas não está mais disponível para salvar os Resources deste token.');
    await plugin.updateForgeDMScreenTokenResources(mapPath, tokenId, forgeOnlyChanges);
  }
  if (Object.keys(atlasChanges).length === 0) return;

  const existingResources = readMember(token, 'resources');
  const nextResources: Record<string, { current: number; max: number }> = isRecord(existingResources)
    ? Object.fromEntries(Object.entries(existingResources).flatMap(([key, value]) => isRecord(value)
      && typeof value.current === 'number' && Number.isFinite(value.current)
      && typeof value.max === 'number' && Number.isFinite(value.max)
      ? [[key, { current: value.current, max: value.max }]] : []))
    : {};

  for (const [resourceKey, next] of Object.entries(atlasChanges)) {
    if (!resourceKey || !Number.isFinite(next.current) || !Number.isFinite(next.max) || next.max < 0) continue;
    const previous = nextResources[resourceKey];
    const maximum = Number.isFinite(next.max) ? next.max : previous?.max ?? 0;
    nextResources[resourceKey] = {
      current: Math.max(0, Math.min(maximum, next.current)),
      max: maximum,
    };
  }
  if (Object.keys(atlasChanges).length === 0) return;
  const updateTokens = readMember(state, 'updateTokens');
  if (typeof updateTokens !== 'function') throw new Error('O Atlas não disponibilizou updateTokens para salvar Resources.');
  // updateTokens is a partial patch. Never resend token identity/name fields
  // with a Resource write: Atlas owns per-instance names independently, and
  // reapplying a stale name here can replace a custom name with the linked note's.
  const tokenChanges: UnknownRecord = { resources: nextResources };
  const update = (): void => {
    (updateTokens as (this: unknown, entries: unknown[]) => void).call(state, [
      { id: tokenId, changes: tokenChanges },
    ]);
  };
  // Match Atlas' own Resource synchronization: per-token Resource writes should
  // not create a second undo-history entry for a value already tracked by Atlas.
  const temporal = readMember(context.store, 'temporal');
  const history = callMember(temporal, 'getState');
  const untracked = readMember(history, 'untracked');
  if (typeof untracked === 'function') {
    (untracked as (this: unknown, operation: () => void) => void).call(history, update);
  } else {
    update();
  }
  return;
}

function tokenResourceChangeHandler(
  card: ForgeDMScreenCard,
  plugin: StatblockForgePlugin,
  context: AtlasMapRuntimeContext,
  mapPath: string | null,
  token: ForgeDMScreenToken,
): (changes: Readonly<Record<string, ForgeDMScreenAtlasResourceValue>>) => Promise<void> {
  return async (changes) => {
    const previousValues = card.tokenValues.get(token.id) ?? tokenResourceValuesForInstance(plugin, mapPath, token);
    const nextValues = { ...previousValues, ...changes };
    card.tokenValues.set(token.id, nextValues);
    // The resource row is updated optimistically; the next Atlas store event
    // will reconcile it with the persisted per-token value.
    updateTokenResourceSummary(
      card,
      token,
      nextValues,
      plugin.settings.language,
      tokenResourceChangeHandler(card, plugin, context, mapPath, token),
    );
    try {
      await persistAtlasTokenResources(plugin, context, mapPath, token.id, changes);
    } catch (error) {
      card.tokenValues.set(token.id, previousValues);
      updateTokenResourceSummary(
        card,
        token,
        previousValues,
        plugin.settings.language,
        tokenResourceChangeHandler(card, plugin, context, mapPath, token),
      );
      throw error;
    }
  };
}

function screenSectionFor(view: unknown): { grid: HTMLElement; feedHost: HTMLElement } | null {
  const container = readMember(view, 'containerEl');
  if (!isHTMLElement(container)) return null;
  const section = container.querySelector<HTMLElement>('.atlas-dm-statblocks-section');
  const grid = section?.querySelector<HTMLElement>('.atlas-dm-statblocks-grid');
  // The feed is mounted beside Atlas' React-rendered panes. Atlas still owns
  // this parent, so the region holder and MutationObserver below preserve and
  // reattach the same Forge DOM nodes if React reconciles the sibling away.
  const feedHost = section?.parentElement;
  return section && grid && feedHost ? { grid, feedHost } : null;
}


function forgeFeedNames(app: App, path: string, group: ForgeDMScreenStatblockGroup): string[] {
  const file = app.vault.getAbstractFileByPath(path);
  const names = new Set<string>();
  if (file instanceof TFile) {
    const frontmatter = app.metadataCache.getFileCache(file)?.frontmatter;
    const frontmatterName = frontmatter?.name;
    if (typeof frontmatterName === 'string' && frontmatterName.trim()) names.add(frontmatterName.trim());
    names.add(file.basename);
  }
  for (const token of group.tokens) {
    if (token.name.trim()) names.add(token.name.trim());
  }
  return [...names];
}

function readReactFiberPath(item: HTMLElement, app: App): string | null {
  // StatblockFeeds keys each native feed item with the StatblockFeedMenu key,
  // whose path prop is the exact vault note path. Reading that path avoids
  // relying on localized heading text or image URLs when replacing the Atlas
  // card with the Forge renderer. React's fiber fields are private, so this is
  // deliberately guarded and the visible heading/image matcher remains fallback.
  const fiberProperty = Object.getOwnPropertyNames(item).find((key) =>
    key.startsWith('__reactFiber$') || key.startsWith('_reactInternals'));
  if (!fiberProperty) return null;

  let fiber: unknown = readMember(item, fiberProperty);
  const queue: unknown[] = [fiber];
  const visited = new Set<unknown>();
  let inspected = 0;
  while (queue.length > 0 && inspected < 80) {
    const current = queue.shift();
    if (!isRecord(current) || visited.has(current)) continue;
    visited.add(current);
    inspected += 1;

    for (const propsKey of ['memoizedProps', 'pendingProps']) {
      const props = readMember(current, propsKey);
      const path = readMember(props, 'path');
      if (typeof path === 'string' && path.trim()) {
        const file = app.vault.getAbstractFileByPath(path.trim());
        if (file instanceof TFile) return file.path;
      }
    }

    const child = readMember(current, 'child');
    const sibling = readMember(current, 'sibling');
    if (child) queue.push(child);
    if (sibling) queue.push(sibling);
  }
  return null;
}

function findNativeFeedMount(
  app: App,
  feeds: HTMLElement | null,
  group: ForgeDMScreenStatblockGroup,
  reservedItems: ReadonlySet<HTMLElement>,
): { readonly item: HTMLElement; readonly target: HTMLElement; readonly nativeSheet: HTMLElement | null } | null {
  if (!feeds) return null;
  const items = Array.from(feeds.children).filter((child): child is HTMLElement =>
    isHTMLElement(child) && child.classList.contains('atlas-dm-statblock-feed-item') && !reservedItems.has(child));
  if (items.length === 0) return null;

  const candidateData: ForgeDMScreenFeedCandidate[] = items.map((item) => ({
    heading: item.querySelector<HTMLElement>('.atlas-sb-header .atlas-sb-heading')?.textContent?.trim() ?? '',
    imagePaths: Array.from(item.querySelectorAll<HTMLImageElement>('.atlas-sb-header img'))
      .flatMap((image) => [image.currentSrc, image.src].filter((value): value is string => Boolean(value))),
  }));
  const imagePaths = group.tokens.map((token) => token.imagePath).filter(Boolean);
  const exactPathMatch = items.findIndex((item) => readReactFiberPath(item, app) === group.path);
  const match = exactPathMatch >= 0
    ? exactPathMatch
    : matchForgeDMScreenFeedCandidate(forgeFeedNames(app, group.path, group), imagePaths, candidateData);
  if (match === null) return null;

  const item = items[match];
  if (!item) return null;
  const target = item.querySelector<HTMLElement>(':scope > .atlas-dm-statblock-menu') ?? item;
  const nativeSheet = target.querySelector<HTMLElement>('.atlas-linked-statblock, .atlas-fantasy-statblock')
    ?? item.querySelector<HTMLElement>('.atlas-linked-statblock, .atlas-fantasy-statblock');
  return { item, target, nativeSheet: nativeSheet ?? null };
}

function isHTMLElement(value: unknown): value is HTMLElement {
  return typeof value === 'object' && value !== null
    && (value as { nodeType?: unknown }).nodeType === 1
    && typeof (value as { querySelector?: unknown }).querySelector === 'function';
}

function hasVisibleAtlasDMScreenStatblocks(nativeFeeds: HTMLElement | null): boolean {
  if (!nativeFeeds) return false;
  return Array.from(nativeFeeds.children).some((child) =>
    isHTMLElement(child)
    && child.classList.contains('atlas-dm-statblock-feed-item')
    && !child.hidden);
}

function clearDMScreenLayoutClasses(host: HTMLElement | null): void {
  host?.classList.remove(
    DM_SCREEN_RESOURCES_LAYOUT_CLASS,
    DM_SCREEN_WITH_ATLAS_STATBLOCKS_CLASS,
    DM_SCREEN_FORGE_ONLY_CLASS,
  );
}

function ensureFeedRegion(
  host: HTMLElement,
  language: string,
  existing: ForgeDMScreenFeedRegion | null,
): ForgeDMScreenFeedRegion {
  let root = existing?.root ?? host.querySelector<HTMLElement>(':scope > .statblock-forge__dm-screen-feed');
  if (!root) {
    const doc = host.ownerDocument;
    root = doc.createElement('section');
    root.className = 'statblock-forge__dm-screen-feed';
    root.dataset.forgeDmScreenFeed = 'true';
    root.hidden = true;
    const heading = doc.createElement('h3');
    heading.className = 'statblock-forge__dm-screen-heading';
    const scopeHost = doc.createElement('div');
    scopeHost.className = 'statblock-forge__dm-screen-scope-host';
    setHiddenIfChanged(scopeHost, true);
    const cards = doc.createElement('div');
    cards.className = 'statblock-forge__dm-screen-cards';
    const empty = doc.createElement('p');
    empty.className = 'statblock-forge__dm-screen-empty';
    empty.hidden = true;
    root.append(heading, scopeHost, cards, empty);
    host.append(root);
  } else if (root.parentElement !== host) {
    // Atlas owns the parent React subtree and may detach this injected sibling
    // during a store render. Reattach the same Forge node instead of rebuilding it.
    host.append(root);
  }
  const scopeHost = root.querySelector<HTMLDivElement>('.statblock-forge__dm-screen-scope-host');
  const cards = root.querySelector<HTMLDivElement>('.statblock-forge__dm-screen-cards');
  if (!scopeHost || !cards) throw new Error('The Forge DM Screen feed has incomplete controls.');
  let empty = root.querySelector<HTMLParagraphElement>('.statblock-forge__dm-screen-empty');
  if (!empty) {
    empty = root.ownerDocument.createElement('p');
    empty.className = 'statblock-forge__dm-screen-empty';
    empty.hidden = true;
    root.append(empty);
  }
  const heading = root.querySelector<HTMLElement>('.statblock-forge__dm-screen-heading');
  if (heading) {
    let label = heading.querySelector<HTMLSpanElement>('.statblock-forge__dm-screen-heading-label');
    if (!label) {
      label = root.ownerDocument.createElement('span');
      label.className = 'statblock-forge__dm-screen-heading-label';
      heading.append(label);
    }
    setTextIfChanged(label, language === 'pt-BR' ? 'Resources dos Tokens' : 'Token Resources');

    let badge = heading.querySelector<HTMLSpanElement>('.statblock-forge__dm-screen-brand');
    if (!badge) {
      badge = root.ownerDocument.createElement('span');
      badge.className = 'statblock-forge__dm-screen-brand';
      heading.append(badge);
    }
    setTextIfChanged(badge, 'FORGE');
    reconcileChildOrder(heading, [label, badge]);
  }
  return { root, scopeHost, cards, empty };
}

function hideEmptyFeedRegion(
  feed: ReturnType<typeof ensureFeedRegion>,
  cardsByPath: Map<string, ForgeDMScreenCard>,
): void {
  for (const card of cardsByPath.values()) disposeCard(card);
  cardsByPath.clear();
  feed.cards.replaceChildren();
  feed.scopeHost.hidden = true;
  feed.empty.textContent = '';
  feed.empty.hidden = true;
  feed.root.hidden = true;
  clearDMScreenLayoutClasses(feed.root.parentElement);
}

function updateFallbackScopeControl(
  host: HTMLDivElement,
  options: readonly ForgeDMScreenScope[],
  selected: ForgeDMScreenScope,
  language: string,
  onChange: (scope: ForgeDMScreenScope) => void,
): void {
  host.hidden = options.length < 2;
  const labels: Record<ForgeDMScreenScope, string> = language === 'pt-BR'
    ? { fight: 'Esta luta', players: 'Personagens jogadores', all: 'Todos' }
    : { fight: 'This fight', players: 'Player characters', all: 'All' };
  const signature = options.join('|');
  let control = host.querySelector<HTMLDivElement>('.atlas-segmented.atlas-dm-statblock-scope');
  if (!control || host.dataset.scopeOptions !== signature) {
    control?.remove();
    control = host.ownerDocument.createElement('div');
    control.className = 'atlas-segmented atlas-dm-statblock-scope';
    control.setAttribute('role', 'radiogroup');
    control.setAttribute('aria-label', language === 'pt-BR' ? 'Escopo dos tokens' : 'Token scope');
    for (const option of options) {
      const button = host.ownerDocument.createElement('button');
      button.type = 'button';
      button.className = 'atlas-segmented__option';
      button.setAttribute('role', 'radio');
      button.textContent = labels[option];
      button.addEventListener('click', () => onChange(option));
      control.append(button);
    }
    control.addEventListener('keydown', (event) => {
      if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return;
      const buttons = [...control!.querySelectorAll<HTMLButtonElement>('[role="radio"]')];
      const current = buttons.indexOf(event.target as HTMLButtonElement);
      if (current < 0 || buttons.length < 2) return;
      event.preventDefault();
      const next = event.key === 'Home' ? 0
        : event.key === 'End' ? buttons.length - 1
          : (current + (event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 1) + buttons.length) % buttons.length;
      buttons[next]?.focus();
      buttons[next]?.click();
    });
    host.append(control);
    host.dataset.scopeOptions = signature;
  }
  control.setAttribute('aria-label', language === 'pt-BR' ? 'Escopo dos tokens' : 'Token scope');
  const buttons = [...control.querySelectorAll<HTMLButtonElement>('[role="radio"]')];
  options.forEach((option, index) => {
    const button = buttons[index];
    if (!button) return;
    const active = option === selected;
    button.textContent = labels[option];
    button.classList.toggle('atlas-active', active);
    button.setAttribute('aria-checked', String(active));
    button.tabIndex = active ? 0 : -1;
  });
}

function readMapPath(state: UnknownRecord): string | null {
  const path = readMember(state, 'mapPath');
  return typeof path === 'string' && path.trim() ? path : null;
}

function syncScreen(
  app: App,
  plugin: StatblockForgePlugin,
  context: AtlasMapRuntimeContext,
  cardsByPath: Map<string, ForgeDMScreenCard>,
  feedRegionRef: { current: ForgeDMScreenFeedRegion | null },
  fallbackScope: ForgeDMScreenScope,
  setFallbackScope: (scope: ForgeDMScreenScope) => void,
  onTokenAssetsLoaded: () => void,
  getResourceDefinitions: (mapPath: string | null) => readonly AtlasCollectionResourceDefinition[],
  schedule: () => void,
): void {
  const section = screenSectionFor(context.view);
  if (!section) {
    for (const card of cardsByPath.values()) disposeCard(card);
    cardsByPath.clear();
    return;
  }

  const language = plugin.settings.language;
  const feed = ensureFeedRegion(section.feedHost, language, feedRegionRef.current);
  feedRegionRef.current = feed;
  const state = storeState(context);
  const objects = state ? readMember(state, 'objects') : null;
  const rawTokens = readMember(objects, 'tokens');
  const assets = tokenAssets(context, onTokenAssetsLoaded);
  const tokenSettings = readMember(state, 'tokenSettings');
  const instanceNumbers = forgeDMScreenInstanceNumbers(
    rawTokens,
    readMember(tokenSettings, 'showInstanceBadges') !== false,
    readMember(state, 'levels'),
    readMember(state, 'viewedLevel'),
  );
  const allGroups = groupForgeDMScreenTokens(
    rawTokens,
    (path) => isForgeNativeV2Statblock(app, path),
    assets ?? [],
    instanceNumbers,
  );
  if (!state || allGroups.length === 0) {
    hideEmptyFeedRegion(feed, cardsByPath);
    return;
  }

  const nativeScope = section.grid.querySelector(':scope > .atlas-dm-statblock-scope');
  const initiative = readMember(state, 'initiative');
  const initiativeEntries = isRecord(initiative) ? readMember(initiative, 'entries') : undefined;
  const isPlayerToken = playerTokenPredicate(rawTokens, assets);
  const fightGroups = filterForgeDMScreenGroups(allGroups, 'fight', initiativeEntries, isPlayerToken);
  const playerGroups = filterForgeDMScreenGroups(allGroups, 'players', initiativeEntries, isPlayerToken);
  const fallbackOptions: ForgeDMScreenScope[] = [
    ...(fightGroups.length > 0 && fightGroups.length < allGroups.length ? ['fight' as const] : []),
    ...(playerGroups.length > 0 && playerGroups.length < allGroups.length ? ['players' as const] : []),
    'all',
  ];
  const fallbackSelected = fallbackOptions.includes(fallbackScope)
    ? fallbackScope
    : fallbackOptions.includes('fight') ? 'fight' : 'all';
  if (!nativeScope && fallbackSelected !== fallbackScope) setFallbackScope(fallbackSelected);
  const scope = nativeScope ? readForgeDMScreenScope(nativeScope) : fallbackSelected;
  const groups = filterForgeDMScreenGroups(allGroups, scope, initiativeEntries, isPlayerToken);
  const visibleGroupsByPath = new Map(groups.map((group) => [group.path, group]));

  const { scopeHost, cards, empty, root } = feed;
  if (empty.textContent) empty.textContent = '';
  if (!empty.hidden) empty.hidden = true;
  if (nativeScope) setHiddenIfChanged(scopeHost, true);
  else updateFallbackScopeControl(scopeHost, fallbackOptions, fallbackSelected, language, setFallbackScope);

  const mapPath = readMapPath(state);
  const resourceDefinitions = getResourceDefinitions(mapPath);
  const nativeFeeds = section.grid.querySelector<HTMLElement>('.atlas-dm-statblock-feeds');
  const nextPaths = new Set(allGroups.map((group) => group.path));
  let visibleCount = 0;
  const reservedNativeItems = new Set<HTMLElement>();

  for (const [path, card] of cardsByPath) {
    if (nextPaths.has(path)) continue;
    disposeCard(card);
    cardsByPath.delete(path);
  }

  // The Forge GM Screen feed shows only compact, editable per-token Resource summaries;
  // the matching Atlas statblock remains hidden for every linked Forge group.
  for (const group of allGroups) {
    let card = cardsByPath.get(group.path);
    if (!card) {
      card = createCard(section.grid.ownerDocument);
      cardsByPath.set(group.path, card);
    }
    card.wrapper.dataset.forgeStatblockPath = group.path;
    card.resourceDefinitions = resourceDefinitions;

    // Hide the native statblock for this Forge-linked group. Its replacement
    // is a list of per-token Resource summaries, never another rendered sheet.
    const nativeMount = findNativeFeedMount(app, nativeFeeds, group, reservedNativeItems);
    if (nativeMount) reservedNativeItems.add(nativeMount.item);
    attachCard(card, cards, nativeMount?.item ?? card.hiddenNativeFeedItem);

    const visibleGroup = visibleGroupsByPath.get(group.path);
    const visibleTokens = visibleGroup?.tokens ?? [];
    const activeTokenIds = new Set(visibleTokens.map((token) => token.id));
    for (const token of visibleTokens) {
      const tokenValues = tokenResourceValuesForInstance(plugin, mapPath, token);
      card.tokenValues.set(token.id, tokenValues);
      updateTokenResourceSummary(
        card,
        token,
        tokenValues,
        language,
        tokenResourceChangeHandler(card, plugin, context, mapPath, token),
      );
    }
    const orderedPanels = visibleTokens.flatMap((token) => {
      const panel = card.tokenPanels.get(token.id);
      return panel ? [panel.element] : [];
    });
    reconcileChildOrder(card.resourceSummary, orderedPanels);
    removeStaleTokenResourcePanels(card, activeTokenIds);
    if (card.wrapper.hidden !== card.resourceSummary.hidden) card.wrapper.hidden = card.resourceSummary.hidden;
    if (!card.wrapper.hidden) visibleCount += 1;
  }

  const hasAtlasStatblocks = hasVisibleAtlasDMScreenStatblocks(nativeFeeds);
  const hasResources = visibleCount > 0;
  if (root.hidden !== !hasResources) root.hidden = !hasResources;
  const layoutHost = root.parentElement;
  layoutHost?.classList.toggle(DM_SCREEN_RESOURCES_LAYOUT_CLASS, hasResources);
  layoutHost?.classList.toggle(DM_SCREEN_WITH_ATLAS_STATBLOCKS_CLASS, hasResources && hasAtlasStatblocks);
  layoutHost?.classList.toggle(DM_SCREEN_FORGE_ONLY_CLASS, hasResources && !hasAtlasStatblocks);
  if (!hasResources) {
    setHiddenIfChanged(scopeHost, true);
  }
}

function installForMap(
  app: App,
  plugin: StatblockForgePlugin,
  context: AtlasMapRuntimeContext,
): { refreshSources(): void; cleanup(): void } {
  const cards = new Map<string, ForgeDMScreenCard>();
  const feedRegionRef: { current: ForgeDMScreenFeedRegion | null } = { current: null };
  const disposers: Array<() => void> = [];
  const view = readMember(context.view, 'containerEl');
  const doc = isHTMLElement(view) ? view.ownerDocument : document;
  const ownerWindow = doc.defaultView;
  let disposed = false;
  let frame: number | null = null;
  let fallbackScope: ForgeDMScreenScope = 'all';
  let resourceDefinitionsMapPath: string | null = null;
  let resourceDefinitions: readonly AtlasCollectionResourceDefinition[] = [];
  let loadingResourceDefinitionsMapPath: string | null = null;
  let schedule: () => void = () => undefined;

  const syncNow = (): void => {
    if (disposed) return;
    syncScreen(
      app,
      plugin,
      context,
      cards,
      feedRegionRef,
      fallbackScope,
      (scope) => {
        fallbackScope = scope;
        schedule();
      },
      schedule,
      getResourceDefinitions,
      schedule,
    );
  };

  const getResourceDefinitions = (mapPath: string | null): readonly AtlasCollectionResourceDefinition[] => {
    if (!mapPath) return [];
    if (resourceDefinitionsMapPath === mapPath) return resourceDefinitions;
    if (loadingResourceDefinitionsMapPath !== mapPath) {
      loadingResourceDefinitionsMapPath = mapPath;
      const assetService = isRecord(context.assetService)
        ? context.assetService as AtlasResourceAssetServiceLike : {};
      void atlasResourceDefinitionsForMap(app, mapPath, assetService).then((definitions) => {
        if (disposed || loadingResourceDefinitionsMapPath !== mapPath) return;
        resourceDefinitionsMapPath = mapPath;
        resourceDefinitions = definitions;
        loadingResourceDefinitionsMapPath = null;
        schedule();
      }).catch((error: unknown) => {
        if (loadingResourceDefinitionsMapPath === mapPath) loadingResourceDefinitionsMapPath = null;
        console.error('[Statblock Forge] Could not load Atlas Resource definitions for the GM Screen:', error);
      });
    }
    return [];
  };

  schedule = (): void => {
    if (disposed || frame !== null) return;
    const raf = ownerWindow?.requestAnimationFrame?.bind(ownerWindow);
    if (raf) {
      frame = raf(() => {
        frame = null;
        syncNow();
      });
    } else {
      syncNow();
    }
  };

  const store = context.store as AtlasDMScreenStoreLike | null;
  if (typeof store?.subscribe === 'function') {
    try {
      const unsubscribe = store.subscribe(schedule);
      if (typeof unsubscribe === 'function') disposers.push(unsubscribe);
    } catch { /* A store with an incompatible subscribe shape is still read on DOM changes. */ }
  }

  const viewContainer = isHTMLElement(view) ? view : null;
  const MutationObserverConstructor = ownerWindow?.MutationObserver;
  if (viewContainer && MutationObserverConstructor) {
    const observer = new MutationObserverConstructor((records) => {
      const section = screenSectionFor(context.view);
      const feedRoot = feedRegionRef.current?.root ?? null;
      const feedDetachedOrMoved = Boolean(
        feedRoot
        && section
        && (!feedRoot.isConnected || feedRoot.parentElement !== section.feedHost),
      );

      if (feedDetachedOrMoved) {
        // React may remove the externally injected Forge feed while reconciling
        // its own children. Restore the same node before the browser paints.
        if (frame !== null) ownerWindow?.cancelAnimationFrame?.(frame);
        frame = null;
        syncNow();
        return;
      }

      const relevant = records.some((record) => {
        const target = record.target.nodeType === 1 ? record.target as Element : record.target.parentElement;
        if (target?.closest('.statblock-forge__dm-screen-feed')) return false;
        if (record.type === 'childList' && feedRoot) {
          const changedNodes = [...record.addedNodes, ...record.removedNodes];
          if (changedNodes.length > 0 && changedNodes.every((node) => node === feedRoot)) return false;
        }
        if (record.type === 'attributes' && target?.classList.contains('atlas-dm-statblock-feed-item')) return false;
        return true;
      });
      if (relevant) schedule();
    });
    observer.observe(viewContainer, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'aria-checked', 'data-page'] });
    disposers.push(() => observer.disconnect());
  }

  const refreshSources = (): void => {
    if (disposed) return;
    resourceDefinitionsMapPath = null;
    resourceDefinitions = [];
    loadingResourceDefinitionsMapPath = null;
    schedule();
  };

  const cleanup = (): void => {
    if (disposed) return;
    disposed = true;
    if (frame !== null) ownerWindow?.cancelAnimationFrame?.(frame);
    frame = null;
    for (const stop of disposers.splice(0)) stop();
    for (const card of cards.values()) disposeCard(card);
    cards.clear();
    feedRegionRef.current?.root.remove();
    feedRegionRef.current = null;
    const section = screenSectionFor(context.view);
    section?.feedHost.querySelector(':scope > .statblock-forge__dm-screen-feed')?.remove();
    clearDMScreenLayoutClasses(section?.feedHost ?? null);
  };
  schedule();
  return { refreshSources, cleanup };
}

/** Replaces Forge-linked statblocks in Atlas GM Screens with editable per-token Resource summaries. */
export function startForgeAtlasDMScreenBridge(app: App, plugin: StatblockForgePlugin): () => void {
  let disposed = false;
  const installed = new Map<WorkspaceLeaf, {
    store: unknown;
    refreshSources: () => void;
    cleanup: () => void;
  }>();
  const releaseRefs: Array<() => void> = [];

  const reconcile = (refreshSources = false): void => {
    if (disposed) return;
    try {
      const runtime = inspectAtlasRuntime(app);
      const contexts = runtime.runtimeSupported ? getAtlasMapViewContexts(app) : [];
      const activeLeaves = new Set(contexts.map((context) => context.leaf));
      for (const context of contexts) {
        const previous = installed.get(context.leaf);
        if (previous?.store === context.store) {
          if (refreshSources) previous.refreshSources();
          continue;
        }
        previous?.cleanup();
        installed.set(context.leaf, { store: context.store, ...installForMap(app, plugin, context) });
      }
      for (const [leaf, entry] of installed) {
        if (activeLeaves.has(leaf)) continue;
        entry.cleanup();
        installed.delete(leaf);
      }
    } catch (error) {
      // A DM Screen layout/runtime mismatch must never disable Forge's token-link
      // controls or the independent Ctrl-hover preview bridge.
      console.error('[Statblock Forge] Could not synchronize the Atlas DM Screen feed:', error);
    }
  };

  const workspaceRefs = [
    app.workspace.on('layout-change', reconcile),
    app.workspace.on('active-leaf-change', reconcile),
    app.workspace.on('file-open', reconcile),
  ];
  const metadataRef = app.metadataCache.on('changed', (file) => {
    const path = readMember(file, 'path');
    if (typeof path === 'string' && plugin.consumeForgeDMScreenLocalSourceWrite(path, 'metadata')) return;
    reconcile(true);
  });
  const vaultRefs = [
    app.vault.on('rename', () => reconcile(true)),
    app.vault.on('delete', () => reconcile(true)),
    app.vault.on('modify', (file) => {
      const path = readMember(file, 'path');
      if (typeof path === 'string' && plugin.consumeForgeDMScreenLocalSourceWrite(path, 'vault')) return;
      reconcile(true);
    }),
    app.vault.on('create', () => reconcile(true)),
  ];
  releaseRefs.push(() => { for (const ref of workspaceRefs) app.workspace.offref(ref); });
  releaseRefs.push(() => app.metadataCache.offref(metadataRef));
  releaseRefs.push(() => { for (const ref of vaultRefs) app.vault.offref(ref); });
  app.workspace.onLayoutReady(reconcile);
  reconcile();

  return () => {
    if (disposed) return;
    disposed = true;
    for (const entry of installed.values()) entry.cleanup();
    installed.clear();
    for (const release of releaseRefs.splice(0)) release();
  };
}
