/** Safe conditionals selecting one complete Dice Formula before any dice are rolled. */

type Atom = number | boolean;
interface Token { readonly type: 'number' | 'boolean' | 'name' | 'operator' | 'end'; readonly value: string | number | boolean }

export interface DiceFormulaConditionalParts {
  readonly condition: string;
  readonly whenTrue: string;
  readonly whenFalse: string;
}

export type DiceFormulaConditionalSplit =
  | { readonly kind: 'none' }
  | { readonly kind: 'invalid' }
  | { readonly kind: 'conditional'; readonly parts: DiceFormulaConditionalParts };

const MAX_CONDITION_VALUE = 1_000_000_000;

function stripWholeParentheses(source: string): string {
  let result = source.trim();
  for (;;) {
    if (!result.startsWith('(')) return result;
    let depth = 0;
    let close = -1;
    let inLabel = false;
    for (let index = 0; index < result.length; index += 1) {
      const character = result[index]!;
      if (character === '[') inLabel = true;
      else if (character === ']') inLabel = false;
      else if (!inLabel && character === '(') depth += 1;
      else if (!inLabel && character === ')') {
        depth -= 1;
        if (depth === 0) { close = index; break; }
      }
    }
    if (close !== result.length - 1) return result;
    result = result.slice(1, -1).trim();
  }
}

/** Finds a top-level ternary while ignoring parentheses, field references and dice labels. */
export function splitDiceFormulaConditional(source: string): DiceFormulaConditionalSplit {
  const text = stripWholeParentheses(source);
  let depth = 0;
  let question = -1;
  let pending = 0;
  let colon = -1;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index]!;
    if (character === '[' || character === '{') {
      const closing = character === '[' ? ']' : '}';
      const end = text.indexOf(closing, index + 1);
      if (end < 0) return { kind: 'invalid' };
      index = end;
      continue;
    }
    if (character === '(') { depth += 1; continue; }
    if (character === ')') {
      depth -= 1;
      if (depth < 0) return { kind: 'invalid' };
      continue;
    }
    if (depth !== 0) continue;
    if (character === '?') {
      if (question < 0) question = index;
      pending += 1;
    } else if (character === ':' && pending > 0) {
      pending -= 1;
      if (pending === 0) { colon = index; break; }
    }
  }

  if (question < 0) return { kind: 'none' };
  if (depth !== 0 || colon < 0 || pending !== 0) return { kind: 'invalid' };
  const condition = text.slice(0, question).trim();
  const whenTrue = text.slice(question + 1, colon).trim();
  const whenFalse = text.slice(colon + 1).trim();
  return condition && whenTrue && whenFalse
    ? { kind: 'conditional', parts: { condition, whenTrue, whenFalse } }
    : { kind: 'invalid' };
}

/** Evaluates only the bounded arithmetic/comparison/logical subset used by a ternary condition. */
export function evaluateDiceFormulaCondition(source: string): boolean | null {
  const tokens: Token[] = [];
  const pattern = /\s*(?:(\d+(?:\.\d+)?|\.\d+)|(true|false)\b|([A-Za-z_][A-Za-z0-9_]*)|(>=|<=|==|!=|&&|\|\||[,()+\-*/%<>!]))/gyi;
  let offset = 0;
  while (offset < source.length) {
    pattern.lastIndex = offset;
    const match = pattern.exec(source);
    if (!match || match.index !== offset) return null;
    if (match[1] !== undefined) tokens.push({ type: 'number', value: Number(match[1]) });
    else if (match[2] !== undefined) tokens.push({ type: 'boolean', value: match[2].toLowerCase() === 'true' });
    else if (match[3] !== undefined) tokens.push({ type: 'name', value: match[3] });
    else if (match[4] !== undefined) tokens.push({ type: 'operator', value: match[4] });
    offset = pattern.lastIndex;
    if (tokens.length > 5000) return null;
  }
  tokens.push({ type: 'end', value: '' });

  let cursor = 0;
  const peek = (): Token => tokens[cursor] ?? { type: 'end', value: '' };
  const take = (): Token => tokens[cursor++] ?? { type: 'end', value: '' };
  const operator = (): string => peek().type === 'operator' ? String(peek().value) : '';
  const consume = (expected: string): boolean => {
    if (operator() !== expected) return false;
    take();
    return true;
  };
  const bounded = (value: number): number | null => Number.isFinite(value) && Math.abs(value) <= MAX_CONDITION_VALUE ? value : null;
  const truthy = (value: Atom): boolean => typeof value === 'boolean' ? value : value !== 0;

  const primary = (): Atom | null => {
    const token = take();
    if (token.type === 'number') return bounded(Number(token.value));
    if (token.type === 'boolean') return Boolean(token.value);
    if (token.type === 'name') {
      const name = String(token.value).toLowerCase();
      if (!['floor', 'ceil', 'round', 'abs', 'min', 'max'].includes(name) || !consume('(')) return null;
      const args: Atom[] = [];
      if (operator() !== ')') {
        for (;;) {
          const argument = logicalOr();
          if (argument === null) return null;
          args.push(argument);
          if (!consume(',')) break;
        }
      }
      if (!consume(')') || args.length === 0) return null;
      if (args.some((argument) => typeof argument !== 'number')) return null;
      const numbers = args as number[];
      if (name !== 'min' && name !== 'max' && numbers.length !== 1) return null;
      const result = name === 'floor' ? Math.floor(numbers[0]!)
        : name === 'ceil' ? Math.ceil(numbers[0]!)
          : name === 'round' ? Math.round(numbers[0]!)
            : name === 'abs' ? Math.abs(numbers[0]!)
              : name === 'min' ? Math.min(...numbers) : Math.max(...numbers);
      return bounded(result);
    }
    if (token.type === 'operator' && token.value === '(') {
      const value = logicalOr();
      return value !== null && consume(')') ? value : null;
    }
    return null;
  };
  const unary = (): Atom | null => {
    const op = operator();
    if (op === '+' || op === '-' || op === '!') {
      take();
      const value = unary();
      if (value === null) return null;
      if (op === '!') return !truthy(value);
      if (typeof value !== 'number') return null;
      return bounded(op === '-' ? -value : value);
    }
    return primary();
  };
  const multiplicative = (): Atom | null => {
    let value = unary();
    while (value !== null && ['*', '/', '%'].includes(operator())) {
      const op = String(take().value);
      const right = unary();
      if (typeof value !== 'number' || typeof right !== 'number' || ((op === '/' || op === '%') && right === 0)) return null;
      value = bounded(op === '*' ? value * right : op === '/' ? value / right : value % right);
    }
    return value;
  };
  const additive = (): Atom | null => {
    let value = multiplicative();
    while (value !== null && (operator() === '+' || operator() === '-')) {
      const op = String(take().value);
      const right = multiplicative();
      if (typeof value !== 'number' || typeof right !== 'number') return null;
      value = bounded(op === '+' ? value + right : value - right);
    }
    return value;
  };
  const comparison = (): Atom | null => {
    let value = additive();
    while (value !== null && ['>', '>=', '<', '<='].includes(operator())) {
      const op = String(take().value);
      const right = additive();
      if (typeof value !== 'number' || typeof right !== 'number') return null;
      value = op === '>' ? value > right : op === '>=' ? value >= right : op === '<' ? value < right : value <= right;
    }
    return value;
  };
  const equality = (): Atom | null => {
    let value = comparison();
    while (value !== null && (operator() === '==' || operator() === '!=')) {
      const op = String(take().value);
      const right = comparison();
      if (right === null || typeof value !== typeof right) return null;
      value = op === '==' ? value === right : value !== right;
    }
    return value;
  };
  const logicalAnd = (): Atom | null => {
    let value = equality();
    while (value !== null && consume('&&')) {
      const right = equality();
      if (right === null) return null;
      value = truthy(value) && truthy(right);
    }
    return value;
  };
  const logicalOr = (): Atom | null => {
    let value = logicalAnd();
    while (value !== null && consume('||')) {
      const right = logicalAnd();
      if (right === null) return null;
      value = truthy(value) || truthy(right);
    }
    return value;
  };

  if (!source.trim()) return null;
  const result = logicalOr();
  return result !== null && peek().type === 'end' ? truthy(result) : null;
}

/** Resolves nested ternaries before the regular dice parser sees the formula. */
export function resolveConditionalDiceFormula(
  source: string,
  evaluateCondition: (condition: string) => boolean | null = evaluateDiceFormulaCondition,
  depth = 0,
): string | null {
  if (depth > 16) return null;
  const split = splitDiceFormulaConditional(source);
  if (split.kind === 'none') return source.trim();
  if (split.kind === 'invalid') return null;
  const condition = evaluateCondition(split.parts.condition);
  if (condition === null) return null;
  return resolveConditionalDiceFormula(condition ? split.parts.whenTrue : split.parts.whenFalse, evaluateCondition, depth + 1);
}

/** Validates both branches, so a currently unselected malformed branch cannot be saved. */
export function validateConditionalDiceFormula(
  source: string,
  validateBranch: (branch: string) => boolean,
  depth = 0,
): boolean {
  if (depth > 16) return false;
  const split = splitDiceFormulaConditional(source);
  if (split.kind === 'none') return validateBranch(source.trim());
  if (split.kind === 'invalid' || evaluateDiceFormulaCondition(split.parts.condition) === null) return false;
  return validateConditionalDiceFormula(split.parts.whenTrue, validateBranch, depth + 1)
    && validateConditionalDiceFormula(split.parts.whenFalse, validateBranch, depth + 1);
}
