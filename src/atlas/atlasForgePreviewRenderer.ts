import { Component, Notice, TFile, type App } from 'obsidian';
import type StatblockForgePlugin from '../../main';
import { createForgeLayout, headerFieldForPart, parseForgeLayout, type ForgeTemplate, type JsonRecord } from '../templates/forgeTemplate.ts';
import { parseTemplateFileText } from '../templates/forgeFileFormat.ts';
import { applyPinnedTemplateImages, pinnedTemplateImageValue } from '../templates/imageFieldModel.ts';
import { readForgeTemplateLink, readForgeTemplateLinkForNote, resolveForgeTemplateLink } from './forgeTemplateLinkResolver.ts';
import { readMarkdownFrontmatter } from '../statblocks/markdownFrontmatter.ts';
import { loadStatblockSource } from '../statblocks/statblockDataSources.ts';
import { forgeRestDataWithResources } from '../statblocks/forgeResourceValues.ts';
import { projectForgeStatblockDataForLegacyNote } from './atlasTemplateAdapter.ts';
import { FORGE_STATBLOCK_IMAGE_FRAMES_KEY, readStatblockImageFrames, withStatblockImageFrame, type StatblockImageFrame, type StatblockImageFrames } from '../statblocks/statblockImageFraming.ts';
import { VaultImagePickerModal } from '../views/StatblockFilePickers.ts';
import { openImageSocketActionsMenu } from '../render/imageSocketActionsMenu.ts';
import { renderStatblock, type StatblockExternalDataRuntime } from '../render/statblockPreviewRenderer.ts';
import { resolveVaultImageResource } from '../render/vaultImageResolver.ts';
import { attachForgeStatblockDiceRolling } from '../render/statblockDiceLinks.ts';
import { normalizeForgeLanguage } from '../i18n/localization.ts';
import { FORGE_STATBLOCK_SHEET_WIDTH_KEY, resolveForgeSheetWidth } from '../templates/sheetWidth.ts';

import type { AtlasDiceTokenRollContextLike } from './atlasDiceRuntime.ts';
import type { AtlasCollectionResourceDefinition } from './atlasResourceCatalog.ts';
import { FORGE_RESOURCE_VALUES_KEY } from '../statblocks/forgeResourceValues.ts';
import {
  projectForgeDMScreenTokenResources,
  splitForgeDMScreenResourceChanges,
  type ForgeDMScreenAtlasResourceValue,
  type ForgeDMScreenResourceProjection,
} from './forgeDMScreenResourceModel.ts';
import { forgePickerDetail, forgePickerScalar, type ForgeStatblockPickerEntry } from './forgeStatblockPickerModel.ts';

interface ForgePreviewRenderContext {
  readonly renderId: string;
  readonly atlasViewId?: string;
  readonly atlasOriginContext?: AtlasDiceTokenRollContextLike;
  readonly container: HTMLElement;
  readonly instanceId: string;
  readonly sceneId: string;
  readonly variant: 'full' | 'preview' | 'feed';
  readonly token?: { readonly tokenId: string; readonly name: string; readonly imagePath: string };
  readonly tokenResources?: {
    readonly definitions: readonly AtlasCollectionResourceDefinition[];
    readonly values: Readonly<Record<string, ForgeDMScreenAtlasResourceValue>>;
    readonly onChange: (values: Readonly<Record<string, ForgeDMScreenAtlasResourceValue>>) => Promise<void>;
  };
  /** Wrap shared note writes so Atlas instance-level token names remain untouched. */
  readonly withPreservedTokenNames?: (operation: () => Promise<void>) => Promise<void>;
  /** The Link Statblock dialog previews the statblock as it will appear for the selected Token. */
  readonly preferTokenImage?: boolean;
  readonly signal: AbortSignal;
}

interface ForgePreviewRenderHandle {
  update?(context: ForgePreviewRenderContext): void | Promise<void>;
  updateTokenResources?(values: Readonly<Record<string, ForgeDMScreenAtlasResourceValue>>): void | Promise<void>;
  updateTokenContext?(context: ForgePreviewRenderContext): void | Promise<void>;
  dispose(): void;
}

interface ForgePreviewRenderer {
  render(sourceId: string, context: ForgePreviewRenderContext): Promise<ForgePreviewRenderHandle | null>;
}

interface ForgeResolvedSource {
  note: TFile;
  templateFile: TFile;
  template: ForgeTemplate;
  layout: ReturnType<typeof createForgeLayout>;
  data: JsonRecord;
  basename: string;
  sheetWidth: number;
  imageFrames: StatblockImageFrames;
}

async function resolveForgeSource(app: App, plugin: StatblockForgePlugin, sourceId: string): Promise<ForgeResolvedSource | null> {
  const note = app.vault.getAbstractFileByPath(sourceId);
  if (!(note instanceof TFile) || note.extension.toLowerCase() !== 'md') return null;
  const link = await readForgeTemplateLinkForNote(app, note);
  if (!link) return null;
  const templateResolution = await resolveForgeTemplateLink(app, link);
  if (templateResolution.status !== 'linked') return null;

  const templateFile = templateResolution.file;
  const parsed = parseTemplateFileText(await app.vault.cachedRead(templateFile), templateFile.extension);
  if (parsed.fileFormat !== 'forge') return null;
  let layout = parsed.layout;
  if (!layout) {
    const sidecarPath = `${plugin.settings.templateFolder}/.statblock-forge/layouts/${parsed.template.id}.json`;
    const sidecar = app.vault.getAbstractFileByPath(sidecarPath);
    layout = sidecar instanceof TFile
      ? parseForgeLayout(await app.vault.cachedRead(sidecar), parsed.template)
      : createForgeLayout(parsed.template);
  }

  const source = await loadStatblockSource(app, note, parsed.template);
  applyPinnedTemplateImages(parsed.template, layout, source.binding.data);
  return {
    note,
    templateFile,
    template: parsed.template,
    layout,
    data: forgeRestDataWithResources(source.binding.data, source.raw),
    basename: source.basename,
    sheetWidth: resolveForgeSheetWidth(source.raw[FORGE_STATBLOCK_SHEET_WIDTH_KEY], layout.sheetWidth),
    imageFrames: readStatblockImageFrames(source.raw),
  };
}

/**
 * Read the Forge-native notes which Atlas lists in its Link Statblock dialog.
 * The Atlas list renders frontmatter `name` (or the file basename), then its
 * conventional size/type/rating details; mirror that metadata so the DOM
 * bridge can add Forge badges without relying on React internals or row order.
 */
export async function readForgeStatblockPickerEntries(
  app: App,
  plugin: StatblockForgePlugin,
): Promise<ForgeStatblockPickerEntry[]> {
  const files = app.vault.getMarkdownFiles();
  // Read the YAML directly. A closed note may not yet exist in MetadataCache,
  // so the picker must not silently omit an otherwise valid Forge statblock.
  const entries = (await Promise.all(files.map(async (file): Promise<ForgeStatblockPickerEntry | null> => {
    const link = await readForgeTemplateLinkForNote(app, file);
    if (link?.version !== 2) return null;
    let fields: JsonRecord = {};
    try { fields = { ...await readMarkdownFrontmatter(app, file) }; } catch { /* The link resolver already tried the cache fallback. */ }
    return {
      path: file.path,
      name: forgePickerScalar(fields.name) ?? file.basename,
      detail: forgePickerDetail({ path: file.path, fields }),
    };
  }))).filter((entry): entry is ForgeStatblockPickerEntry => entry !== null);
  return entries.sort((left, right) => left.name.localeCompare(right.name));
}

function createForgePreviewRenderer(app: App, plugin: StatblockForgePlugin): ForgePreviewRenderer {
  const resolveDefinition = async (sourceId: string): Promise<ForgeResolvedSource | null> => resolveForgeSource(app, plugin, sourceId);
  const renderer: ForgePreviewRenderer = {
    async render(sourceId, context) {
      let disposed = false;
      let markdownComponent: Component | null = null;
      let renderedCard: HTMLElement | null = null;
      let diceCleanup: (() => void) | null = null;
      let drawSequence = 0;
      let saveQueue: Promise<void> = Promise.resolve();
      let activeResolved: ForgeResolvedSource | null = null;
      let activeSharedData: JsonRecord | null = null;
      let activeData: JsonRecord | null = null;
      let activeResourceProjection: ForgeDMScreenResourceProjection | null = null;
      let activeExternalRuntime: StatblockExternalDataRuntime | null = null;
      let activeUsesTokenImageFallback = false;

      let activeContext = context;
      const clear = (): void => {
        diceCleanup?.();
        diceCleanup = null;
        markdownComponent?.unload();
        markdownComponent = null;
        renderedCard?.remove();
        renderedCard = null;
        activeContext.container.replaceChildren();
        delete activeContext.container.dataset.forgeSheetWidth;
        activeContext.container.style.removeProperty('--statblock-forge-sheet-width');
        const previewWindow = activeContext.container.closest<HTMLElement>('.statblock-forge__atlas-preview-window');
        previewWindow?.classList.remove('statblock-forge__atlas-width-preview');
        previewWindow?.style.removeProperty('--statblock-forge-sheet-width');
      };

      const updateProjectionFromTokenResources = (
        values: Readonly<Record<string, ForgeDMScreenAtlasResourceValue>>,
      ): boolean => {
        if (!activeResolved || !activeSharedData || !activeData || !activeExternalRuntime || !activeResourceProjection) return false;
        const definitions = activeContext.tokenResources?.definitions ?? [];
        const nextProjection = projectForgeDMScreenTokenResources(
          activeResolved.template,
          activeSharedData,
          definitions,
          values,
        );
        const externalValues: Record<string, unknown> = {};
        for (const binding of nextProjection.bindings) {
          if (binding.storage === 'resource-values') {
            externalValues[FORGE_RESOURCE_VALUES_KEY] = nextProjection.data[FORGE_RESOURCE_VALUES_KEY] ?? {};
          } else {
            externalValues[binding.fieldKey] = nextProjection.data[binding.fieldKey];
          }
        }
        activeExternalRuntime.setExternalValues(externalValues);
        activeResourceProjection = { ...nextProjection, data: activeData };
        return true;
      };

      const refreshDiceRollBinding = (): void => {
        if (!renderedCard || !activeResolved) return;
        diceCleanup?.();
        diceCleanup = attachForgeStatblockDiceRolling(renderedCard, {
          app,
          template: activeResolved.template,
          statblockPath: activeResolved.note.path,
          statblockName: activeResolved.basename,
          language: normalizeForgeLanguage(plugin.settings.language),
          ...(activeContext.atlasViewId ? { atlasRollContext: {
            viewId: activeContext.atlasViewId,
            ...(activeContext.token ? { tokenId: activeContext.token.tokenId, tokenImagePath: activeContext.token.imagePath } : {}),
            ...(activeContext.atlasOriginContext ? { originContext: activeContext.atlasOriginContext } : {}),
          } } : {}),
        });
      };

      const draw = async (): Promise<void> => {
        const sequence = ++drawSequence;
        const renderContext = activeContext;
        let nextMarkdownComponent: Component | null = null;
        let nextRenderedCard: HTMLElement | null = null;
        let nextDiceCleanup: (() => void) | null = null;
        // Atlas' Ctrl-hover window is a height-constrained flex column. Mark
        // only its preview render container so Forge can make the card/body
        // participate in that constraint and expose a real scroll viewport.
        // The Atlas-owned class and data attributes are left untouched.
        renderContext.container.classList.toggle(
          'statblock-forge__atlas-preview-mount',
          renderContext.variant === 'preview',
        );
        const resolved = await resolveDefinition(sourceId);
        if (disposed || renderContext.signal.aborted || sequence !== drawSequence) return;
        if (!resolved) {
          const message = plugin.settings.language === 'pt-BR'
            ? 'Não foi possível carregar esta ficha do Statblock Forge.'
            : 'This Statblock Forge sheet could not be loaded.';
          if (!renderedCard) renderContext.container.textContent = message;
          return;
        }

        const sharedData: JsonRecord = { ...resolved.data };
        const resourceProjection = renderContext.tokenResources
          ? projectForgeDMScreenTokenResources(
            resolved.template,
            sharedData,
            renderContext.tokenResources.definitions,
            renderContext.tokenResources.values,
          )
          : null;
        const data = resourceProjection?.data ?? { ...resolved.data };
        // Atlas hover previews keep explicit Forge art; the link dialog can preview the selected Token's art.
        const imageField = headerFieldForPart(resolved.template.fields, 'image');
        const usesTokenImageFallback = Boolean(imageField && renderContext.token?.imagePath
          && (renderContext.preferTokenImage === true || !data[imageField.key]));
        if (imageField && renderContext.token?.imagePath && usesTokenImageFallback) {
          data[imageField.key] = renderContext.token.imagePath;
        }

        const enqueueSave = (operation: () => Promise<void>): Promise<void> => {
          const save = saveQueue.catch(() => undefined).then(operation);
          saveQueue = save.then(() => undefined, () => undefined);
          return save;
        };
        const showSaveError = (error: unknown): void => {
          const detail = error instanceof Error ? error.message : String(error);
          new Notice(plugin.settings.language === 'pt-BR'
            ? `Falha ao salvar a ficha: ${detail}`
            : `Could not save the statblock: ${detail}`, 7000);
        };
        const persistFieldValues = (values: Record<string, unknown>): Promise<void> => {
          // Capture the selected token and its projection when the edit happens.
          // A queued save must never drift to another token if the user changes
          // the instance selector before the previous write has completed.
          const projectionAtChange = activeResourceProjection ?? resourceProjection;
          const persistTokenResourcesAtChange = activeContext.tokenResources?.onChange;
          const withPreservedTokenNamesAtChange = activeContext.withPreservedTokenNames;
          const tokenIdAtChange = activeContext.token?.tokenId ?? null;
          const resourceChanges = projectionAtChange
            ? splitForgeDMScreenResourceChanges(values, projectionAtChange.bindings, projectionAtChange.values)
            : { tokenValues: {}, statblockValues: { ...values } };
          const sharedValues = resourceChanges.statblockValues;
          const sharedDataAtChange = activeSharedData ?? sharedData;

          return enqueueSave(async () => {
            if (Object.keys(resourceChanges.tokenValues).length > 0) {
              if (!persistTokenResourcesAtChange) {
                throw new Error('Não foi possível salvar os Resources individuais deste token.');
              }
              await persistTokenResourcesAtChange(resourceChanges.tokenValues);
              // Only update the active projection when the same token is still
              // selected. The next token has its own current value snapshot.
              if (tokenIdAtChange && activeContext.token?.tokenId === tokenIdAtChange && activeResourceProjection) {
                activeResourceProjection = {
                  ...activeResourceProjection,
                  values: { ...activeResourceProjection.values, ...resourceChanges.tokenValues },
                };
              }
            }

            if (Object.keys(sharedValues).length > 0) {
              const sourceFile = app.vault.getAbstractFileByPath(resolved.note.path);
              if (!(sourceFile instanceof TFile)) throw new Error('A nota deste statblock não está disponível no Vault.');
              const projected = projectForgeStatblockDataForLegacyNote(
                resolved.template,
                { ...sharedDataAtChange, ...sharedValues },
              ).data;
              plugin.markForgeDMScreenLocalSourceWrite(sourceFile.path);
              const writeFrontmatter = async (): Promise<void> => {
                await app.fileManager.processFrontMatter(sourceFile, (frontmatter) => {
                  for (const [fieldKey, value] of Object.entries(sharedValues)) {
                    if (value === undefined) delete frontmatter[fieldKey];
                    else frontmatter[fieldKey] = projected[fieldKey];
                  }
                });
              };
              if (withPreservedTokenNamesAtChange) await withPreservedTokenNamesAtChange(writeFrontmatter);
              else await writeFrontmatter();
              // Keep the note-backed snapshot in sync, but do not write the
              // queued values back into the live renderer data: it may already
              // represent a different token after an instance switch.
              if (activeSharedData === sharedDataAtChange || sharedDataAtChange === sharedData) {
                for (const [fieldKey, value] of Object.entries(sharedValues)) {
                  if (value === undefined) delete sharedDataAtChange[fieldKey];
                  else sharedDataAtChange[fieldKey] = projected[fieldKey];
                }
              }
            }
          }).catch((error: unknown) => {
            showSaveError(error);
            throw error;
          });
        };
        const persistFieldValue = (fieldKey: string, value: unknown): Promise<void> =>
          persistFieldValues({ [fieldKey]: value });
        let imageFrames = { ...resolved.imageFrames };
        let nextExternalRuntime: StatblockExternalDataRuntime | null = null;
        const persistImageFrames = (nextFrames: StatblockImageFrames): Promise<void> => {
          const withPreservedTokenNamesAtChange = activeContext.withPreservedTokenNames;
          return enqueueSave(async () => {
            const sourceFile = app.vault.getAbstractFileByPath(resolved.note.path);
            if (!(sourceFile instanceof TFile)) throw new Error('A nota deste statblock não está disponível no Vault.');
            plugin.markForgeDMScreenLocalSourceWrite(sourceFile.path);
            const writeFrontmatter = async (): Promise<void> => {
              await app.fileManager.processFrontMatter(sourceFile, (frontmatter) => {
                frontmatter[FORGE_STATBLOCK_IMAGE_FRAMES_KEY] = nextFrames;
              });
            };
            if (withPreservedTokenNamesAtChange) await withPreservedTokenNamesAtChange(writeFrontmatter);
            else await writeFrontmatter();
          });
        };
        const redrawPreservingScroll = async (): Promise<void> => {
          const oldBody = renderedCard?.querySelector<HTMLElement>('.statblock-forge__preview-body');
          const scrollTop = oldBody?.scrollTop ?? 0;
          await draw();
          const newBody = renderedCard?.querySelector<HTMLElement>('.statblock-forge__preview-body');
          if (newBody) newBody.scrollTop = scrollTop;
        };
        const openImageActions = (fieldKey: string, socket: HTMLButtonElement): void => {
          const pinned = pinnedTemplateImageValue(resolved.template, resolved.layout, fieldKey);
          const language = normalizeForgeLanguage(plugin.settings.language);
          const portuguese = language === 'pt-BR';
          const actions = pinned === null ? [
            {
              id: 'choose-image',
              label: portuguese ? 'Escolher do Vault…' : 'Choose from Vault…',
              icon: 'image' as const,
              run: () => {
                new VaultImagePickerModal(app, (file) => {
                  void (async () => {
                    data[fieldKey] = file.path;
                    await persistFieldValue(fieldKey, file.path);
                    await redrawPreservingScroll();
                  })().catch(() => undefined);
                }, language).open();
              },
            },
            {
              id: 'clear-image',
              label: portuguese ? 'Remover imagem' : 'Remove image',
              icon: 'clear' as const,
              disabled: !(typeof data[fieldKey] === 'string' && String(data[fieldKey]).trim()),
              run: () => {
                void (async () => {
                  data[fieldKey] = null;
                  await persistFieldValue(fieldKey, null);
                  await redrawPreservingScroll();
                })().catch(() => undefined);
              },
            },
          ] : [];
          openImageSocketActionsMenu(socket, {
            label: pinned !== null
              ? (portuguese ? 'Imagem fixada pelo template' : 'Image pinned by template')
              : (portuguese ? 'Ações da imagem' : 'Image actions'),
            actions,
            ...(pinned !== null ? { hint: portuguese
              ? 'Esta imagem é controlada pelo template e não pode ser substituída ou removida neste statblock.'
              : 'This image is controlled by the template and cannot be replaced or removed in this statblock.' } : {}),
          });
        };

        nextMarkdownComponent = new Component();
        nextMarkdownComponent.load();
        nextRenderedCard = renderStatblock({
          app,
          markdownComponent: nextMarkdownComponent,
          sourcePath: resolved.note.path,
          template: resolved.template,
          layout: resolved.layout,
          data,
          language: normalizeForgeLanguage(plugin.settings.language),
          hideTotalHiddenBlocks: true,
          foldSectionsIntoFooter: true,
          interactiveCounters: true,
          onFieldValueChange: (fieldKey, value) => persistFieldValue(fieldKey, value),
          onFieldValuesChange: (values) => persistFieldValues(values),
          getLiveFieldData: () => data,
          onNumericRuntimeReady: (runtime) => { nextExternalRuntime = runtime; },
          onAbilityCounterMaxChange: (fieldKey) => {
            void persistFieldValue(fieldKey, data[fieldKey]).catch(() => undefined);
          },
          onImageFieldAction: openImageActions,
          imageFrames,
          onImageFrameChange: (blockId: string, frame: StatblockImageFrame) => {
            imageFrames = withStatblockImageFrame(imageFrames, blockId, frame);
            void persistImageFrames({ ...imageFrames }).catch(showSaveError);
          },
          resolveImage: (path) => resolveVaultImageResource(app, path, resolved.note.path),
        });
        nextRenderedCard.classList.add('statblock-forge__final-card');
        nextRenderedCard.dataset.forgeRenderTarget = 'atlas-direct-preview';
        nextRenderedCard.setCssProps({ ['--statblock-forge-sheet-width']: `${resolved.sheetWidth}px` });
        if (renderContext.variant === 'preview') {
          // Ctrl-hover renders at the exact Template width. The outer viewport
          // may scroll, but the statblock itself is never magnified or shrunk.
          const previewWidthCss = `${resolved.sheetWidth}px`;
          renderContext.container.dataset.forgeSheetWidth = String(resolved.sheetWidth);
          renderContext.container.style.setProperty('--statblock-forge-sheet-width', previewWidthCss);
          // Atlas caps its native hover surface to a generic preview width.
          // Widen this Forge-owned window to fit the Template width plus its
          // surface padding, while respecting the available viewport width.
          const previewWindow = renderContext.container.closest<HTMLElement>('.statblock-forge__atlas-preview-window');
          previewWindow?.classList.add('statblock-forge__atlas-width-preview');
          previewWindow?.style.setProperty('--statblock-forge-sheet-width', previewWidthCss);
        }
        if (disposed || renderContext.signal.aborted || sequence !== drawSequence) {
          nextRenderedCard.remove();
          nextMarkdownComponent.unload();
          return;
        }
        nextDiceCleanup = attachForgeStatblockDiceRolling(nextRenderedCard, {
          app,
          template: resolved.template,
          statblockPath: resolved.note.path,
          statblockName: resolved.basename,
          language: normalizeForgeLanguage(plugin.settings.language),
          ...(renderContext.atlasViewId ? { atlasRollContext: { viewId: renderContext.atlasViewId, ...(renderContext.token ? { tokenId: renderContext.token.tokenId, tokenImagePath: renderContext.token.imagePath } : {}), ...(renderContext.atlasOriginContext ? { originContext: renderContext.atlasOriginContext } : {}) } } : {}),
        });

        // Build the replacement off-DOM and swap it in one operation. Clearing
        // the live feed before async template resolution caused a visible blank
        // frame every time a Resource or shared Field changed.
        const previousMarkdownComponent = markdownComponent;
        const previousDiceCleanup = diceCleanup;
        renderContext.container.replaceChildren(nextRenderedCard);
        markdownComponent = nextMarkdownComponent;
        renderedCard = nextRenderedCard;
        diceCleanup = nextDiceCleanup;
        activeResolved = resolved;
        activeSharedData = sharedData;
        activeData = data;
        activeResourceProjection = resourceProjection ? { ...resourceProjection, data } : null;
        activeExternalRuntime = nextExternalRuntime;
        activeUsesTokenImageFallback = usesTokenImageFallback;
        previousDiceCleanup?.();
        previousMarkdownComponent?.unload();
      };

      await draw();
      return {
        update: async (nextContext) => {
          if (disposed || nextContext.signal.aborted) return;
          activeContext = nextContext;
          await draw();
        },
        updateTokenResources: async (values) => {
          if (disposed) return;
          activeContext = activeContext.tokenResources
            ? { ...activeContext, tokenResources: { ...activeContext.tokenResources, values } }
            : activeContext;
          if (!updateProjectionFromTokenResources(values)) await draw();
        },
        updateTokenContext: async (nextContext) => {
          if (disposed || nextContext.signal.aborted) return;
          const previousTokenId = activeContext.token?.tokenId;
          activeContext = nextContext;
          const tokenChanged = previousTokenId !== nextContext.token?.tokenId;
          if (tokenChanged && activeUsesTokenImageFallback) {
            await draw();
            return;
          }
          if (nextContext.tokenResources) updateProjectionFromTokenResources(nextContext.tokenResources.values);
          refreshDiceRollBinding();
        },
        dispose: () => {
          if (disposed) return;
          disposed = true;
          clear();
        },
      };
    },
  };
  return renderer;
}

export interface ForgeAtlasPreviewRenderOptions {
  readonly sourcePath: string;
  readonly container: HTMLElement;
  readonly instanceId: string;
  readonly sceneId: string;
  readonly viewId?: string;
  readonly originContext?: AtlasDiceTokenRollContextLike;
  readonly renderId: string;
  readonly token?: { readonly tokenId: string; readonly name: string; readonly imagePath: string };
  readonly tokenResources?: {
    readonly definitions: readonly AtlasCollectionResourceDefinition[];
    readonly values: Readonly<Record<string, ForgeDMScreenAtlasResourceValue>>;
    readonly onChange: (values: Readonly<Record<string, ForgeDMScreenAtlasResourceValue>>) => Promise<void>;
  };
  /** Keep Atlas' per-token custom names unchanged when the linked note is edited. */
  readonly withPreservedTokenNames?: (operation: () => Promise<void>) => Promise<void>;
  /** The Link Statblock dialog previews the statblock as it will appear for the selected Token. */
  readonly preferTokenImage?: boolean;
  readonly signal: AbortSignal;
  /** Render surface: the full statblock hover/selection preview. */
  readonly variant?: 'preview' | 'feed';
}

export interface ForgeAtlasPreviewRenderSession {
  updateToken(token: { readonly tokenId: string; readonly name: string; readonly imagePath: string } | undefined): Promise<void>;
  updateTokenResources(values: Readonly<Record<string, ForgeDMScreenAtlasResourceValue>>): Promise<void>;
  updateTokenContext(
    token: { readonly tokenId: string; readonly name: string; readonly imagePath: string },
    values: Readonly<Record<string, ForgeDMScreenAtlasResourceValue>>,
    onChange: (values: Readonly<Record<string, ForgeDMScreenAtlasResourceValue>>) => Promise<void>,
    originContext?: AtlasDiceTokenRollContextLike,
  ): Promise<void>;
  dispose(): void;
}

/** Renders a Forge-native v2 statblock directly into an Atlas-owned preview window. */
export async function renderForgeStatblockPreview(
  app: App,
  plugin: StatblockForgePlugin,
  options: ForgeAtlasPreviewRenderOptions,
): Promise<ForgeAtlasPreviewRenderSession | null> {
  const renderer = createForgePreviewRenderer(app, plugin);
  if (options.signal.aborted) return null;

  let activeContext: ForgePreviewRenderContext = {
    renderId: options.renderId,
    container: options.container,
    instanceId: options.instanceId,
    sceneId: options.sceneId,
    ...(options.viewId ? { atlasViewId: options.viewId } : {}),
    ...(options.originContext ? { atlasOriginContext: options.originContext } : {}),
    variant: options.variant ?? 'preview',
    ...(options.token ? { token: options.token } : {}),
    ...(options.tokenResources ? { tokenResources: options.tokenResources } : {}),
    ...(options.withPreservedTokenNames ? { withPreservedTokenNames: options.withPreservedTokenNames } : {}),
    ...(options.preferTokenImage ? { preferTokenImage: true } : {}),
    signal: options.signal,
  };
  const handle = await renderer.render(options.sourcePath, activeContext);
  if (!handle) return null;
  if (options.signal.aborted) {
    handle.dispose();
    return null;
  }

  const updateContext = async (next: ForgePreviewRenderContext): Promise<void> => {
    if (options.signal.aborted || !handle.update) return;
    activeContext = next;
    await handle.update(activeContext);
  };

  return {
    updateToken: async (token) => {
      const nextContext = { ...activeContext, ...(token ? { token } : { token: undefined }) };
      activeContext = nextContext;
      if (handle.updateTokenContext) await handle.updateTokenContext(nextContext);
      else await updateContext(nextContext);
    },
    updateTokenResources: async (values) => {
      if (!activeContext.tokenResources) return;
      const nextContext = {
        ...activeContext,
        tokenResources: { ...activeContext.tokenResources, values },
      };
      activeContext = nextContext;
      if (handle.updateTokenResources) await handle.updateTokenResources(values);
      else await updateContext(nextContext);
    },
    updateTokenContext: async (token, values, onChange, originContext) => {
      const nextContext = {
        ...activeContext,
        token,
        ...(originContext ? { atlasOriginContext: originContext } : {}),
        ...(activeContext.tokenResources
          ? { tokenResources: { ...activeContext.tokenResources, values, onChange } }
          : {}),
      };
      activeContext = nextContext;
      if (handle.updateTokenContext) await handle.updateTokenContext(nextContext);
      else await updateContext(nextContext);
    },
    dispose: () => handle.dispose(),
  };
}

/** True only for Forge-native v2 notes; Atlas-published v1 notes keep native rendering. */
export function isForgeNativeV2Statblock(app: App, sourcePath: string): boolean {
  const file = app.vault.getAbstractFileByPath(sourcePath.split('#', 1)[0]!);
  if (!(file instanceof TFile)) return false;
  const link = readForgeTemplateLink(app, file);
  return link?.version === 2 && !link.atlasTemplateId;
}

/** Async variant for renderer entry points; it works before MetadataCache has indexed the note. */
export async function isForgeNativeV2StatblockFromSource(app: App, sourcePath: string): Promise<boolean> {
  const file = app.vault.getAbstractFileByPath(sourcePath.split('#', 1)[0]!);
  if (!(file instanceof TFile) || file.extension.toLowerCase() !== 'md') return false;
  const link = await readForgeTemplateLinkForNote(app, file);
  return link?.version === 2 && !link.atlasTemplateId;
}
