import { Modal, type App } from 'obsidian';
import type { ForgeOffMapDiceRollResult } from '../statblocks/atlasOffMapDiceRoller.ts';
import { resolvePostRollVisualClassificationForDie } from '../statblocks/postRollRules.ts';

function node<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

/** Forge-owned full result (local engine) or Post-Roll companion summary (Atlas engine). */
export class ForgeDiceRollResultModal extends Modal {
  constructor(
    app: App,
    private readonly result: ForgeOffMapDiceRollResult,
    private readonly language: 'en' | 'pt-BR',
    private readonly footerMessage?: string,
    private readonly summaryOnly = false,
  ) {
    super(app);
  }

  onOpen(): void {
    const pt = this.language === 'pt-BR';
    const label = (en: string, br: string): string => pt ? br : en;
    this.modalEl.classList.add('statblock-forge__dice-roll-modal');
    this.contentEl.replaceChildren();
    this.contentEl.classList.add('statblock-forge__dice-roll-content');
    this.setTitle(this.summaryOnly ? label('Post-Roll result', 'Resultado pós-rolagem') : label('Dice roll', 'Rolagem de dados'));

    type VisualOutcome = 'success' | 'critical-success' | 'failure' | 'critical-failure';
    type VisualStatus = 'matched' | 'consumed' | 'protected' | 'modified' | 'filtered';
    const visualOutcomeByDie = new Map<number, VisualOutcome>();
    const visualStatusesByDie = new Map<number, Set<VisualStatus>>();
    const visualClassificationByDie = new Map<number, { label: string; color: string; priority: number }>();
    const visualClassifications = new Map<string, { label: string; color: string; priority: number; outcomes?: readonly string[] }>();
    const statusesFor = (dieIndex: number): Set<VisualStatus> => {
      let statuses = visualStatusesByDie.get(dieIndex);
      if (!statuses) { statuses = new Set<VisualStatus>(); visualStatusesByDie.set(dieIndex, statuses); }
      return statuses;
    };
    const classificationClassName = (kind: VisualOutcome | undefined): string => {
      if (kind === 'critical-failure') return 'is-postroll-critical-failure';
      if (kind === 'critical-success') return 'is-postroll-critical-success';
      if (kind === 'failure') return 'is-postroll-failure';
      if (kind === 'success') return 'is-postroll-success';
      return '';
    };
    const outcomeLabels: Record<VisualOutcome, string> = {
      success: label('Success', 'Sucesso'),
      'critical-success': label('Critical success', 'Sucesso crítico'),
      failure: label('Failure', 'Falha'),
      'critical-failure': label('Critical failure', 'Falha crítica'),
    };
    const statusLabels: Record<VisualStatus, string> = {
      matched: label('Matched / grouped', 'Correspondente / agrupado'),
      consumed: label('Consumed', 'Consumido'),
      protected: label('Protected', 'Protegido'),
      modified: label('Modified', 'Modificado'),
      filtered: label('Filtered out', 'Excluído pelo filtro'),
    };
    for (const rule of this.result.postRoll?.rules ?? []) {
      for (const index of rule.selectedDiceIndices ?? []) statusesFor(index).add('matched');
      const classification = rule.visualClassification;
      if (classification && typeof classification.label === 'string' && classification.label.trim()
        && typeof classification.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(classification.color)) {
        const classifiedIndices = classification.outcomes?.length
          ? (rule.dieTrace ?? []).filter((trace) => classification.outcomes?.includes(trace.outcome)).map((trace) => trace.dieIndex)
          : [...(rule.selectedDiceIndices ?? [])];
        if (classifiedIndices.length) visualClassifications.set(rule.id, {
          label: classification.label.trim(), color: classification.color, priority: classification.priority ?? 0,
          ...(classification.outcomes?.length ? { outcomes: [...classification.outcomes] } : {}),
        });
      }
      for (const index of rule.consumedDiceIndices ?? []) statusesFor(index).add('consumed');
      for (const trace of rule.dieTrace ?? []) {
        const die = this.result.rolls[trace.dieIndex];
        const statuses = statusesFor(trace.dieIndex);
        if (trace.consumed) statuses.add('consumed');
        if (trace.classificationProtected) statuses.add('protected');
        if (/changed from|converted |replaced /i.test(trace.reason)) statuses.add('modified');
        if (['matched', 'grouped', 'selected'].includes(trace.outcome)) statuses.add('matched');
        if (['filtered-out', 'group-excluded', 'group-condition-excluded', 'group-source-excluded', 'group-expression-excluded'].includes(trace.outcome)) statuses.add('filtered');

        if (['success', 'critical-success', 'failure', 'critical-failure'].includes(trace.outcome)) {
          let kind = trace.outcome as VisualOutcome;
          // Explicit Critical Outcomes classifications take precedence over generic success-count traces.
          if (rule.type === 'critical-outcomes' || !visualOutcomeByDie.has(trace.dieIndex)) {
            visualOutcomeByDie.set(trace.dieIndex, kind);
          }
        }
      }
    }
    // Resolve custom colors after collecting every rule. Higher explicit priority wins;
    // equal priorities retain the first matching rule in Template order.
    const presentationRules = this.result.postRoll?.rules ?? [];
    for (let dieIndex = 0; dieIndex < this.result.rolls.length; dieIndex += 1) {
      const classification = resolvePostRollVisualClassificationForDie(presentationRules, dieIndex);
      if (classification) visualClassificationByDie.set(dieIndex, {
        label: classification.label.trim(), color: classification.color, priority: classification.priority ?? 0,
      });
    }
    // A later positive match means a previous rule's filter exclusion is not the final state.
    for (const statuses of visualStatusesByDie.values()) if (statuses.has('matched')) statuses.delete('filtered');
    const classesForDie = (dieIndex: number): string[] => {
      const classes: string[] = [];
      const classification = classificationClassName(visualOutcomeByDie.get(dieIndex));
      if (classification) classes.push(classification);
      if (visualClassificationByDie.has(dieIndex)) classes.push('is-postroll-custom-classification');
      const statuses = visualStatusesByDie.get(dieIndex);
      if (statuses?.has('matched')) classes.push('is-postroll-matched');
      if (statuses?.has('consumed')) classes.push('is-postroll-consumed');
      if (statuses?.has('protected')) classes.push('is-postroll-protected');
      if (statuses?.has('modified')) classes.push('is-postroll-modified');
      if (statuses?.has('filtered')) classes.push('is-postroll-filtered');
      return classes;
    };
    const applyVisualClassificationStyle = (element: HTMLElement, dieIndex: number): void => {
      const classification = visualClassificationByDie.get(dieIndex);
      if (classification) element.style.setProperty('--forge-postroll-classification-color', classification.color);
    };

    const source = this.result.source;
    const heading = node('div', 'statblock-forge__dice-roll-source');
    heading.append(node('strong', '', source.tokenName || source.statblockPath));
    if (source.abilityName) heading.append(node('span', '', source.abilityName));
    this.contentEl.append(heading);

    if (!this.summaryOnly) {
      const setLine = node('p', 'statblock-forge__dice-roll-set', `${label('Dice Set', 'Conjunto de dados')}: ${this.result.diceSet.name}`);
      this.contentEl.append(setLine);
      const formula = node('code', 'statblock-forge__dice-roll-formula', this.result.formula);
      this.contentEl.append(formula);
    }

    const dice = node('div', 'statblock-forge__dice-roll-dice');
    for (const die of this.summaryOnly ? [] : this.result.rolls) {
      const classes = [
        'statblock-forge__dice-roll-die',
        ...(die.dropped ? ['is-dropped'] : []),
        ...(die.rerolled ? ['is-rerolled'] : []),
        ...(die.exploded ? ['is-exploded'] : []),
        ...(die.advantage ? ['is-bonus'] : []),
        ...(die.negative ? ['is-negative'] : []),
        ...(die.success ? ['is-success'] : []),
        ...(die.failure ? ['is-failure'] : []),
        ...classesForDie(this.result.rolls.indexOf(die)),
      ];
      const chip = node('div', classes.join(' '));
      if (die.colour) chip.style.setProperty('--forge-die-colour', die.colour);
      applyVisualClassificationStyle(chip, this.result.rolls.indexOf(die));
      chip.append(node('span', 'statblock-forge__dice-roll-die-value', `${die.negative ? '−' : ''}${die.value}`));
      const detail = die.name || die.label || die.die;
      chip.append(node('small', 'statblock-forge__dice-roll-die-label', detail));
      const dieIndex = this.result.rolls.indexOf(die);
      const visualDetails = [
        visualClassificationByDie.get(dieIndex)?.label ?? (visualOutcomeByDie.has(dieIndex) ? outcomeLabels[visualOutcomeByDie.get(dieIndex)!] : ''),
        ...[...(visualStatusesByDie.get(dieIndex) ?? [])].map((status) => statusLabels[status]),
      ].filter(Boolean);
      chip.title = [
        die.dropped ? label('Not kept', 'Não mantido') : '',
        die.rerolled ? label('Rerolled', 'Re-rolado') : '',
        die.exploded ? label('Explosion', 'Explosão') : '',
        ...visualDetails,
      ].filter(Boolean).join(' · ');
      dice.append(chip);
    }
    if (!this.summaryOnly && this.result.rolls.length) this.contentEl.append(dice);

    if (!this.summaryOnly) {
      const total = node('div', `statblock-forge__dice-roll-total${this.result.crit ? ` is-${this.result.crit}-crit` : ''}`);
      total.append(node('span', 'statblock-forge__dice-roll-total-label', label('Total', 'Total')));
      total.append(node('strong', '', String(this.result.total)));
      this.contentEl.append(total);
    }

    if (this.result.postRoll) {
      const postRoll = this.result.postRoll;
      const postRollPanel = node('section', 'statblock-forge__dice-roll-postroll');
      const postRollHeading = node('div', 'statblock-forge__dice-roll-postroll-heading');
      postRollHeading.append(
        node('span', 'statblock-forge__dice-roll-postroll-label', label('Post-Roll successes', 'Sucessos pós-rolagem')),
        node('strong', 'statblock-forge__dice-roll-postroll-successes', String(postRoll.successes)),
      );
      if (postRoll.netSuccesses !== postRoll.successes) {
        postRollHeading.append(node('small', 'statblock-forge__dice-roll-postroll-net', `${label('Net result', 'Resultado líquido')}: ${postRoll.netSuccesses}`));
      }
      postRollPanel.append(postRollHeading);
      const poolMeta = [
        `${label('Dice', 'Dados')}: ${postRoll.diceCount}`,
        ...(postRoll.consumedDice !== undefined ? [`${label('Consumed', 'Consumidos')}: ${postRoll.consumedDice}`] : []),
        ...(postRoll.remainingDice !== undefined ? [`${label('Remaining', 'Restantes')}: ${postRoll.remainingDice}`] : []),
      ].join(' · ');
      postRollPanel.append(node('small', 'statblock-forge__dice-roll-postroll-net', poolMeta));

      const colorLegend = node('details', 'statblock-forge__dice-roll-color-legend');
      colorLegend.append(node('summary', '', label('Color legend', 'Legenda de cores')));
      const legendItems: Array<[string, string, string]> = [
        ['is-success', label('Success', 'Sucesso'), 'success'],
        ['is-critical-success', label('Critical success', 'Sucesso crítico'), 'critical-success'],
        ['is-failure', label('Failure', 'Falha'), 'failure'],
        ['is-critical-failure', label('Critical failure', 'Falha crítica'), 'critical-failure'],
        ['is-matched', label('Matched / grouped', 'Correspondente / agrupado'), 'matched'],
        ['is-consumed', label('Consumed', 'Consumido'), 'consumed'],
        ['is-protected', label('Protected', 'Protegido'), 'protected'],
        ['is-modified', label('Modified', 'Modificado'), 'modified'],
        ['is-filtered', label('Filtered out', 'Excluído pelo filtro'), 'filtered'],
      ];
      const legendList = node('div', 'statblock-forge__dice-roll-color-legend-items');
      for (const [className, text] of legendItems) legendList.append(node('span', `statblock-forge__dice-roll-color-legend-item ${className}`, text));
      for (const [ruleId, classification] of visualClassifications) {
        const item = node('span', 'statblock-forge__dice-roll-color-legend-item is-custom', classification.label);
        item.style.setProperty('--forge-postroll-classification-color', classification.color);
        item.title = ruleId;
        legendList.append(item);
      }
      colorLegend.append(legendList);
      postRollPanel.append(colorLegend);

      const criticalRules = postRoll.rules.filter((rule) => rule.type === 'critical-outcomes');
      const criticalSuccesses = criticalRules.reduce((sum, rule) => sum + (rule.criticalSuccessDice ?? 0), 0);
      const criticalFailures = criticalRules.reduce((sum, rule) => sum + (rule.criticalFailureDice ?? 0), 0);
      const outcomeBadges = node('div', 'statblock-forge__dice-roll-postroll-outcomes');
      for (const classification of visualClassifications.values()) {
        const badge = node('span', 'statblock-forge__dice-roll-postroll-badge is-custom', classification.label);
        badge.style.setProperty('--forge-postroll-classification-color', classification.color);
        outcomeBadges.append(badge);
      }
      const hasCustomCriticalSuccess = [...visualClassifications.values()].some((item) => item.outcomes?.includes('critical-success'));
      const hasCustomCriticalFailure = [...visualClassifications.values()].some((item) => item.outcomes?.includes('critical-failure'));
      if (criticalSuccesses > 0 && !hasCustomCriticalSuccess) outcomeBadges.append(node('span', 'statblock-forge__dice-roll-postroll-badge is-success', label('Critical success detected', 'Sucesso crítico identificado')));
      if (criticalFailures > 0 && !hasCustomCriticalFailure) outcomeBadges.append(node('span', 'statblock-forge__dice-roll-postroll-badge is-failure', label('Critical failure detected', 'Falha crítica identificada')));
      if (outcomeBadges.childElementCount) postRollPanel.append(outcomeBadges);

      const rulesSection = node('section', 'statblock-forge__dice-roll-postroll-rules');
      rulesSection.append(node('strong', 'statblock-forge__dice-roll-postroll-rules-title', `${label('Rules', 'Regras')} · ${postRoll.rules.length}`));
      const ruleList = node('div', 'statblock-forge__dice-roll-postroll-rule-list');
      const ruleLabels: Record<string, string> = {
        'success-count': label('Success counting', 'Contagem de sucessos'),
        'cancel-successes': label('Success/failure cancellation', 'Cancelamento de sucessos/falhas'),
        'matching-sets': label('Matching sets', 'Conjuntos correspondentes'),
        'sum-combination': label('Sum combinations', 'Combinações de soma'),
        'total-threshold': label('Total threshold / raises', 'Limite total / aumentos'),
        'highest-lowest': label('Highest / lowest die', 'Maior / menor dado'),
        sequence: label('Sequences', 'Sequências'),
        'critical-outcomes': label('Critical outcomes', 'Resultados críticos'),
        'result-modifier': label('Result modifier', 'Modificador de resultado'),
      };
      for (const rule of postRoll.rules) {
        const ruleDisclosure = node('details', 'statblock-forge__dice-roll-postroll-rule');
        const ruleSummary = node('summary', 'statblock-forge__dice-roll-postroll-rule-summary');
        ruleSummary.append(
          node('strong', '', ruleLabels[rule.type] ?? rule.type),
          node('span', 'statblock-forge__dice-roll-postroll-rule-value', `${rule.successes >= 0 ? '+' : ''}${rule.successes}${(rule.selectedDiceIndices?.length ?? 0) > 0 ? ` · ${rule.selectedDiceIndices!.length} ${label('selected', 'selecionados')}` : ''}${(rule.consumedDiceIndices?.length ?? 0) > 0 ? ` · ${rule.consumedDiceIndices!.length} ${label('consumed', 'consumidos')}` : ''}${rule.cancelled ? ` · ${label('Cancelled', 'Cancelada')}` : ''}`),
        );
        ruleDisclosure.append(ruleSummary);
        const ruleBody = node('div', 'statblock-forge__dice-roll-postroll-rule-body');
        ruleBody.append(node('p', '', rule.detail));
        if (rule.groupName) ruleBody.append(node('small', '', `${label('Group', 'Grupo')}: ${rule.groupName}`));
        const counts: Array<[string, number | undefined]> = [
          ['Critical successes', rule.criticalSuccessDice], ['Normal successes', rule.normalSuccessDice],
          ['Normal failures', rule.failureDice], ['Critical failures', rule.criticalFailureDice],
        ];
        const metrics = node('div', 'statblock-forge__dice-roll-postroll-metrics');
        for (const [metric, count] of counts) {
          if (Number.isSafeInteger(count) && Number(count) > 0) metrics.append(node('span', '', `${label(metric, ({ 'Critical successes': 'Sucessos críticos', 'Normal successes': 'Sucessos normais', 'Normal failures': 'Falhas normais', 'Critical failures': 'Falhas críticas' } as Record<string, string>)[metric] ?? metric)}: ${count}`));
        }
        if (metrics.childElementCount) ruleBody.append(metrics);
        const selectedIndices = rule.selectedDiceIndices ?? [];
        const renderSelectedDie = (index: number): HTMLElement | null => {
          const die = this.result.rolls[index];
          if (!die) return null;
          const item = node('span', classesForDie(index).join(' '), `${die.die}: ${die.value}${die.label ? ` · ${die.label}` : ''}`);
          applyVisualClassificationStyle(item, index);
          return item;
        };
        const logicalGroups = (rule.groups ?? []).filter((group) => Array.isArray(group) && group.length > 0);
        if (logicalGroups.length) {
          const groupsPanel = node('div', 'statblock-forge__dice-roll-postroll-groups');
          groupsPanel.append(node('small', '', label('Matched groups', 'Conjuntos correspondentes')));
          const groupedIndices = new Set<number>();
          logicalGroups.forEach((group, groupIndex) => {
            const groupItems = group.filter((index) => Number.isSafeInteger(index) && index >= 0 && index < this.result.rolls.length);
            if (!groupItems.length) return;
            const groupPanel = node('div', 'statblock-forge__dice-roll-postroll-group');
            groupPanel.append(node('small', 'statblock-forge__dice-roll-postroll-group-label', `${label('Group', 'Grupo')} ${groupIndex + 1}`));
            const groupDice = node('div', 'statblock-forge__dice-roll-postroll-group-dice');
            for (const index of groupItems) {
              groupedIndices.add(index);
              const item = renderSelectedDie(index);
              if (item) groupDice.append(item);
            }
            if (groupDice.childElementCount) { groupPanel.append(groupDice); groupsPanel.append(groupPanel); }
          });
          const ungroupedSelection = selectedIndices.filter((index) => !groupedIndices.has(index));
          if (ungroupedSelection.length) {
            const otherGroup = node('div', 'statblock-forge__dice-roll-postroll-group is-ungrouped');
            otherGroup.append(node('small', 'statblock-forge__dice-roll-postroll-group-label', label('Other selected dice', 'Outros dados selecionados')));
            const otherDice = node('div', 'statblock-forge__dice-roll-postroll-group-dice');
            for (const index of ungroupedSelection) { const item = renderSelectedDie(index); if (item) otherDice.append(item); }
            if (otherDice.childElementCount) { otherGroup.append(otherDice); groupsPanel.append(otherGroup); }
          }
          if (groupsPanel.childElementCount > 1) ruleBody.append(groupsPanel);
        } else if (selectedIndices.length) {
          const selectedDice = node('div', 'statblock-forge__dice-roll-postroll-dice');
          selectedDice.append(node('small', '', label('Matched dice', 'Dados correspondentes')));
          for (const index of selectedIndices) { const item = renderSelectedDie(index); if (item) selectedDice.append(item); }
          ruleBody.append(selectedDice);
        }
        const trace = rule.dieTrace ?? [];
        if (trace.length) {
          const tracePanel = node('div', 'statblock-forge__dice-roll-postroll-dice');
          tracePanel.append(node('small', '', label('Die decisions', 'Decisões por dado')));
          for (const item of trace) {
            const die = this.result.rolls[item.dieIndex];
            if (!die) continue;
            const decision = node('span', classesForDie(item.dieIndex).join(' '), `${die.die}: ${die.value} · ${item.outcome}${item.consumed ? ` · ${label('consumed', 'consumido')}` : ''}`);
            applyVisualClassificationStyle(decision, item.dieIndex);
            decision.title = item.reason;
            tracePanel.append(decision);
          }
          if (tracePanel.childElementCount > 1) ruleBody.append(tracePanel);
        }
        for (const modification of rule.modifications ?? []) {
          ruleBody.append(node('small', 'statblock-forge__dice-roll-postroll-change', modification.detail || `${modification.before} → ${modification.after}`));
        }
        ruleDisclosure.append(ruleBody);
        ruleList.append(ruleDisclosure);
      }
      if (postRoll.rules.length) rulesSection.append(ruleList);
      postRollPanel.append(rulesSection);
      this.contentEl.append(postRollPanel);
    }

    if (!this.summaryOnly && this.result.crit) {
      this.contentEl.append(node('div', `statblock-forge__dice-roll-crit is-${this.result.crit}`, this.result.crit === 'high'
        ? label('Critical success', 'Sucesso crítico')
        : label('Critical failure', 'Falha crítica')));
    }
    if (!this.summaryOnly && this.result.advantage) {
      this.contentEl.append(node('p', 'statblock-forge__dice-roll-advantage', this.result.advantage === 'advantage'
        ? label('Rolled with advantage', 'Rolagem com vantagem')
        : label('Rolled with disadvantage', 'Rolagem com desvantagem')));
    }
    if (!this.summaryOnly && (this.result.modifiers !== 0 || this.result.namedModifiers?.length)) {
      const modifier = node('div', 'statblock-forge__dice-roll-modifiers');
      modifier.append(node('span', '', label('Modifiers', 'Modificadores')));
      modifier.append(node('strong', '', `${this.result.modifiers > 0 ? '+' : ''}${this.result.modifiers}`));
      for (const item of this.result.namedModifiers ?? []) {
        modifier.append(node('small', '', `${item.value > 0 ? '+' : ''}${item.value} ${item.label}`));
      }
      this.contentEl.append(modifier);
    }

    const footer = node('div', 'statblock-forge__dice-roll-footer');
    footer.append(node('small', '', this.footerMessage ?? label(
      'Rolled locally by Statblock Forge · not added to Atlas map history',
      'Rolagem local do Statblock Forge · não adicionada ao histórico do mapa Atlas',
    )));
    const close = node('button', 'mod-cta', label('Close', 'Fechar'));
    close.type = 'button';
    close.addEventListener('click', () => this.close());
    footer.append(close);
    this.contentEl.append(footer);
  }

  onClose(): void {
    this.modalEl.classList.remove('statblock-forge__dice-roll-modal');
    this.contentEl.classList.remove('statblock-forge__dice-roll-content');
    this.contentEl.replaceChildren();
  }
}
