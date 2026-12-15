import type { ForgeDMScreenAtlasResourceValue } from './forgeDMScreenResourceModel.ts';
import { FORGE_DMSCREEN_PRIVATE_RESOURCE_PREFIX } from './forgeDMScreenResourceModel.ts';

export interface ForgeDMScreenTokenResourceStore {
  readonly version: 1;
  readonly maps: Readonly<Record<string, Readonly<Record<string, Readonly<Record<string, ForgeDMScreenAtlasResourceValue>>>>>>;
}

export function emptyForgeDMScreenTokenResourceStore(): ForgeDMScreenTokenResourceStore {
  return { version: 1, maps: {} };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseResource(value: unknown): ForgeDMScreenAtlasResourceValue | null {
  if (!isRecord(value) || typeof value.current !== 'number' || !Number.isFinite(value.current)
    || typeof value.max !== 'number' || !Number.isFinite(value.max) || value.max < 0) return null;
  return {
    current: Math.max(0, Math.min(value.max, value.current)),
    max: value.max,
  };
}

export function readForgeDMScreenTokenResourceStore(value: unknown): ForgeDMScreenTokenResourceStore {
  if (!isRecord(value) || value.version !== 1 || !isRecord(value.maps)) return emptyForgeDMScreenTokenResourceStore();
  const maps: Record<string, Record<string, Record<string, ForgeDMScreenAtlasResourceValue>>> = {};
  for (const [mapPath, rawTokens] of Object.entries(value.maps)) {
    if (!mapPath || !isRecord(rawTokens)) continue;
    const tokens: Record<string, Record<string, ForgeDMScreenAtlasResourceValue>> = {};
    for (const [tokenId, rawResources] of Object.entries(rawTokens)) {
      if (!tokenId || !isRecord(rawResources)) continue;
      const resources: Record<string, ForgeDMScreenAtlasResourceValue> = {};
      for (const [key, rawResource] of Object.entries(rawResources)) {
        if (!key.startsWith(FORGE_DMSCREEN_PRIVATE_RESOURCE_PREFIX)) continue;
        const resource = parseResource(rawResource);
        if (resource) resources[key] = resource;
      }
      if (Object.keys(resources).length > 0) tokens[tokenId] = resources;
    }
    if (Object.keys(tokens).length > 0) maps[mapPath] = tokens;
  }
  return { version: 1, maps };
}

export function cloneForgeDMScreenTokenResourceStore(
  store: ForgeDMScreenTokenResourceStore,
): ForgeDMScreenTokenResourceStore {
  return readForgeDMScreenTokenResourceStore(store);
}

export function readForgeDMScreenTokenResources(
  store: ForgeDMScreenTokenResourceStore,
  mapPath: string,
  tokenId: string,
): Readonly<Record<string, ForgeDMScreenAtlasResourceValue>> {
  return { ...(store.maps[mapPath]?.[tokenId] ?? {}) };
}

export function mergeForgeDMScreenTokenResources(
  atlasValues: Readonly<Record<string, ForgeDMScreenAtlasResourceValue>>,
  forgeValues: Readonly<Record<string, ForgeDMScreenAtlasResourceValue>>,
): Record<string, ForgeDMScreenAtlasResourceValue> {
  return { ...atlasValues, ...forgeValues };
}

export function updateForgeDMScreenTokenResources(
  store: ForgeDMScreenTokenResourceStore,
  mapPath: string,
  tokenId: string,
  changes: Readonly<Record<string, ForgeDMScreenAtlasResourceValue>>,
): ForgeDMScreenTokenResourceStore {
  if (!mapPath || !tokenId) return store;
  const next = cloneForgeDMScreenTokenResourceStore(store);
  const maps = next.maps as Record<string, Record<string, Record<string, ForgeDMScreenAtlasResourceValue>>>;
  const tokens = { ...(maps[mapPath] ?? {}) };
  const resources = { ...(tokens[tokenId] ?? {}) };
  for (const [key, value] of Object.entries(changes)) {
    if (!key.startsWith(FORGE_DMSCREEN_PRIVATE_RESOURCE_PREFIX)) continue;
    const parsed = parseResource(value);
    if (parsed) resources[key] = parsed;
  }
  if (Object.keys(resources).length > 0) tokens[tokenId] = resources;
  else delete tokens[tokenId];
  if (Object.keys(tokens).length > 0) maps[mapPath] = tokens;
  else delete maps[mapPath];
  return { version: 1, maps };
}
