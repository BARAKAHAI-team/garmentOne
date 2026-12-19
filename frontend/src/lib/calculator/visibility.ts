import type {
  PublicComponentDef,
  PublicFieldDef,
  PublicGarmentDefinition,
  VisibilityAstNode,
} from './types';

function cmpPair(op: '<' | '<=' | '>' | '>=' | '==' | '!=', a: number, b: number): boolean {
  switch (op) {
    case '<':
      return a < b;
    case '<=':
      return a <= b;
    case '>':
      return a > b;
    case '>=':
      return a >= b;
    case '==':
      return a === b;
    case '!=':
      return a !== b;
  }
}

export function evaluateVisibilityAst(
  node: VisibilityAstNode,
  scope: Record<string, number>
): number {
  switch (node.type) {
    case 'num':
      return node.value;
    case 'var':
      return scope[node.name] ?? 0;
    case 'neg':
      return -evaluateVisibilityAst(node.arg, scope);
    case 'bin': {
      const a = evaluateVisibilityAst(node.left, scope);
      const b = evaluateVisibilityAst(node.right, scope);
      switch (node.op) {
        case '+':
          return a + b;
        case '-':
          return a - b;
        case '*':
          return a * b;
        case '/':
          return b === 0 ? 0 : a / b;
        case '%':
          return b === 0 ? 0 : ((a % b) + b) % b;
        case '^':
          return a ** b;
      }
    }
    case 'cmp': {
      const steps = node.ops ?? [{ op: node.op, right: node.right }];
      let left = evaluateVisibilityAst(node.left, scope);
      for (const s of steps) {
        const right = evaluateVisibilityAst(s.right, scope);
        if (!cmpPair(s.op, left, right)) return 0;
        left = right;
      }
      return 1;
    }
    case 'call': {
      const args = node.args.map((a) => evaluateVisibilityAst(a, scope));
      switch (node.fn) {
        case 'AND':
          return args.every((v) => v !== 0) ? 1 : 0;
        case 'OR':
          return args.some((v) => v !== 0) ? 1 : 0;
        case 'NOT':
          return args[0] ? 0 : 1;
        case 'MIN':
          return Math.min(...args);
        case 'MAX':
          return Math.max(...args);
        case 'ABS':
          return Math.abs(args[0] ?? 0);
      }
    }
  }
}

export function isComponentVisible(
  comp: PublicComponentDef,
  numericScope: Record<string, number>
): boolean {
  if (!comp.visible_if) return true;
  return Boolean(evaluateVisibilityAst(comp.visible_if, numericScope));
}

export function getUsedFabrics(
  def: PublicGarmentDefinition,
  assignments: Record<string, string>,
  numericScope?: Record<string, number>
): Set<string> {
  const used = new Set<string>(['main']);
  for (const c of def.components) {
    if (numericScope && !isComponentVisible(c, numericScope)) continue;
    if (!c.assignable) continue;
    for (const p of c.pieces) {
      const target = assignments[`${c.key}.${p.key}`];
      if (target) used.add(target);
    }
  }
  return used;
}

export function getEffectiveAssignments(
  def: PublicGarmentDefinition,
  assignments: Record<string, string>,
  addedFabrics: string[],
  numericScope: Record<string, number>
): Record<string, string> {
  const allowed = new Set<string>(addedFabrics);
  const out: Record<string, string> = {};
  for (const c of def.components) {
    if (!c.assignable || !isComponentVisible(c, numericScope)) continue;
    for (const p of c.pieces) {
      const pieceKey = `${c.key}.${p.key}`;
      const target = assignments[pieceKey];
      if (target && target !== 'main' && allowed.has(target)) {
        out[pieceKey] = target;
      }
    }
  }
  return out;
}

export function isFieldVisible(
  field: PublicFieldDef,
  numericScope: Record<string, number>,
  usedFabrics: Set<string>
): boolean {
  if (field.visible_if && !evaluateVisibilityAst(field.visible_if, numericScope)) {
    return false;
  }
  if (field.visible_when_fabric_used && !usedFabrics.has(field.visible_when_fabric_used)) {
    return false;
  }
  return true;
}
