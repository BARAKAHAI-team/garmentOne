import { roundHalfUpFloat } from './money';
import type { VisibilityAstNode } from './types';

export const MAX_EXPR_LEN = 300;

export class EngineError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'EngineError';
  }
}

type TokenType = 'num' | 'ident' | 'op' | 'cmp' | 'lparen' | 'rparen' | 'comma';

interface Token {
  type: TokenType;
  value: string;
}

type CmpOp = '<' | '<=' | '>' | '>=' | '==' | '!=';
type BinOp = '+' | '-' | '*' | '/' | '%' | '^';

export type ExprAst =
  | { kind: 'num'; value: number }
  | { kind: 'var'; name: string }
  | { kind: 'unary'; op: '+' | '-'; arg: ExprAst }
  | { kind: 'bin'; op: BinOp; left: ExprAst; right: ExprAst }
  | { kind: 'cmp'; left: ExprAst; ops: Array<{ op: CmpOp; right: ExprAst }> }
  | { kind: 'call'; fn: string; args: ExprAst[] };

const ALLOWED_FUNCS = new Set([
  'IF',
  'MIN',
  'MAX',
  'ABS',
  'SUM',
  'ROUND',
  'CEIL',
  'FLOOR',
  'SQRT',
  'AND',
  'OR',
  'NOT',
]);

const VISIBILITY_FUNCS = new Set(['AND', 'OR', 'NOT', 'MIN', 'MAX', 'ABS']);

function tokenize(expr: string): Token[] {
  if (expr.length > MAX_EXPR_LEN) {
    throw new EngineError(`Formula is longer than ${MAX_EXPR_LEN} characters`);
  }

  const tokens: Token[] = [];
  let i = 0;

  while (i < expr.length) {
    const ch = expr[i];
    if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r') {
      i += 1;
      continue;
    }

    // Two-character comparison operators first
    const two = expr.slice(i, i + 2);
    if (two === '<>') {
      tokens.push({ type: 'cmp', value: '!=' });
      i += 2;
      continue;
    }
    if (two === '==' || two === '!=' || two === '<=' || two === '>=') {
      tokens.push({ type: 'cmp', value: two });
      i += 2;
      continue;
    }
    if (two === '**') {
      tokens.push({ type: 'op', value: '^' });
      i += 2;
      continue;
    }

    if (ch === '=' || ch === '<' || ch === '>') {
      tokens.push({ type: 'cmp', value: ch === '=' ? '==' : ch });
      i += 1;
      continue;
    }

    if (ch === '(') {
      tokens.push({ type: 'lparen', value: '(' });
      i += 1;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'rparen', value: ')' });
      i += 1;
      continue;
    }
    if (ch === ',') {
      tokens.push({ type: 'comma', value: ',' });
      i += 1;
      continue;
    }

    // Number literal, with optional trailing `%` converted into `(<n>/100)` semantics
    if (/\d/.test(ch)) {
      const match = expr.slice(i).match(/^\d+(?:\.\d+)?/);
      if (!match) {
        throw new EngineError(`Cannot read formula '${expr}'`);
      }
      const numStr = match[0];
      i += numStr.length;

      // Reject malformed identifier immediately following number without operator (except whitespace or `%`)
      let j = i;
      while (j < expr.length && (expr[j] === ' ' || expr[j] === '\t')) j += 1;
      if (expr[j] === '%') {
        // Check if `%` here means percentage literal (e.g. `3%`) vs modulo (`3 % 2`)
        // After skipping `%` + whitespace, if nothing or binary operator/rparen/comma/cmp follows, treat `3%` as `(3/100)`
        let k = j + 1;
        while (k < expr.length && (expr[k] === ' ' || expr[k] === '\t')) k += 1;
        const nextCh = expr[k];
        if (
          k >= expr.length ||
          nextCh === ')' ||
          nextCh === ',' ||
          nextCh === '+' ||
          nextCh === '-' ||
          nextCh === '*' ||
          nextCh === '/' ||
          nextCh === '^' ||
          nextCh === '<' ||
          nextCh === '>' ||
          nextCh === '=' ||
          nextCh === '!'
        ) {
          tokens.push({ type: 'lparen', value: '(' });
          tokens.push({ type: 'num', value: numStr });
          tokens.push({ type: 'op', value: '/' });
          tokens.push({ type: 'num', value: '100' });
          tokens.push({ type: 'rparen', value: ')' });
          i = j + 1;
          continue;
        }
      }

      tokens.push({ type: 'num', value: numStr });
      continue;
    }

    if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '%' || ch === '^') {
      tokens.push({ type: 'op', value: ch });
      i += 1;
      continue;
    }

    if (/[a-zA-Z_]/.test(ch)) {
      const match = expr.slice(i).match(/^[a-zA-Z_][a-zA-Z0-9_]*/);
      if (!match) {
        throw new EngineError(`Cannot read formula '${expr}'`);
      }
      tokens.push({ type: 'ident', value: match[0] });
      i += match[0].length;
      continue;
    }

    // Disallow attribute dots, quotes, brackets, braces, semicolons, etc.
    throw new EngineError(`Unsupported syntax '${ch}' in formulas ('${expr}')`);
  }

  return tokens;
}

class Parser {
  private pos = 0;

  constructor(
    private readonly tokens: Token[],
    private readonly expr: string
  ) {}

  private peek(): Token | undefined {
    return this.tokens[this.pos];
  }

  private consume(): Token {
    const tok = this.tokens[this.pos];
    if (!tok) throw new EngineError(`Cannot read formula '${this.expr}'`);
    this.pos += 1;
    return tok;
  }

  parseAll(): ExprAst {
    if (this.tokens.length === 0) {
      throw new EngineError(`Cannot read formula '${this.expr}'`);
    }
    const ast = this.parseComparison();
    if (this.pos < this.tokens.length) {
      throw new EngineError(`Cannot read formula '${this.expr}'`);
    }
    return ast;
  }

  private parseComparison(): ExprAst {
    const left = this.parseAddSub();
    const ops: Array<{ op: CmpOp; right: ExprAst }> = [];

    while (this.peek()?.type === 'cmp') {
      const op = this.consume().value as CmpOp;
      const right = this.parseAddSub();
      ops.push({ op, right });
    }

    if (ops.length === 0) return left;
    return { kind: 'cmp', left, ops };
  }

  private parseAddSub(): ExprAst {
    let node = this.parseMulDiv();
    while (this.peek()?.type === 'op' && (this.peek()!.value === '+' || this.peek()!.value === '-')) {
      const op = this.consume().value as '+' | '-';
      const right = this.parseMulDiv();
      node = { kind: 'bin', op, left: node, right };
    }
    return node;
  }

  private parseMulDiv(): ExprAst {
    let node = this.parseUnary();
    while (
      this.peek()?.type === 'op' &&
      (this.peek()!.value === '*' || this.peek()!.value === '/' || this.peek()!.value === '%')
    ) {
      const op = this.consume().value as '*' | '/' | '%';
      const right = this.parseUnary();
      node = { kind: 'bin', op, left: node, right };
    }
    return node;
  }

  private parseUnary(): ExprAst {
    if (this.peek()?.type === 'op' && (this.peek()!.value === '+' || this.peek()!.value === '-')) {
      const op = this.consume().value as '+' | '-';
      const arg = this.parseUnary();
      return { kind: 'unary', op, arg };
    }
    return this.parsePow();
  }

  private parsePow(): ExprAst {
    const base = this.parsePrimary();
    if (this.peek()?.type === 'op' && this.peek()!.value === '^') {
      this.consume();
      const exponent = this.parseUnary();
      return { kind: 'bin', op: '^', left: base, right: exponent };
    }
    return base;
  }

  private parsePrimary(): ExprAst {
    const tok = this.peek();
    if (!tok) throw new EngineError(`Cannot read formula '${this.expr}'`);

    if (tok.type === 'num') {
      this.consume();
      const val = Number.parseFloat(tok.value);
      if (!Number.isFinite(val)) throw new EngineError(`Invalid number in '${this.expr}'`);
      return { kind: 'num', value: val };
    }

    if (tok.type === 'ident') {
      this.consume();
      if (this.peek()?.type === 'lparen') {
        const fnUpper = tok.value.toUpperCase();
        if (!ALLOWED_FUNCS.has(fnUpper)) {
          throw new EngineError(`Function not allowed in '${this.expr}'`);
        }
        this.consume(); // consume '('
        const args: ExprAst[] = [];
        if (this.peek()?.type !== 'rparen') {
          args.push(this.parseComparison());
          while (this.peek()?.type === 'comma') {
            this.consume();
            args.push(this.parseComparison());
          }
        }
        if (this.peek()?.type !== 'rparen') {
          throw new EngineError(`Cannot read formula '${this.expr}'`);
        }
        this.consume();
        return { kind: 'call', fn: fnUpper, args };
      }
      return { kind: 'var', name: tok.value };
    }

    if (tok.type === 'lparen') {
      this.consume();
      const inner = this.parseComparison();
      if (this.peek()?.type !== 'rparen') {
        throw new EngineError(`Cannot read formula '${this.expr}'`);
      }
      this.consume();
      return inner;
    }

    throw new EngineError(`Cannot read formula '${this.expr}'`);
  }
}

export function parseExpr(expr: string): ExprAst {
  const tokens = tokenize(expr);
  return new Parser(tokens, expr).parseAll();
}

export function namesIn(expr: string): Set<string> {
  const ast = parseExpr(expr);
  const out = new Set<string>();
  const walk = (node: ExprAst) => {
    switch (node.kind) {
      case 'num':
        return;
      case 'var':
        out.add(node.name);
        return;
      case 'unary':
        walk(node.arg);
        return;
      case 'bin':
        walk(node.left);
        walk(node.right);
        return;
      case 'cmp':
        walk(node.left);
        for (const item of node.ops) walk(item.right);
        return;
      case 'call':
        for (const arg of node.args) walk(arg);
    }
  };
  walk(ast);
  return out;
}

function cmpPair(op: CmpOp, a: number, b: number): boolean {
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

export function evaluateExpr(expr: string, scope: Record<string, number>, where = ''): number {
  const ast = parseExpr(expr);

  const ev = (node: ExprAst): number => {
    switch (node.kind) {
      case 'num':
        return node.value;
      case 'var': {
        if (!Object.prototype.hasOwnProperty.call(scope, node.name)) {
          throw new EngineError(`${where}: unknown name '${node.name}'`);
        }
        return scope[node.name];
      }
      case 'unary': {
        const v = ev(node.arg);
        return node.op === '-' ? -v : v;
      }
      case 'bin': {
        const a = ev(node.left);
        const b = ev(node.right);
        switch (node.op) {
          case '+':
            return a + b;
          case '-':
            return a - b;
          case '*':
            return a * b;
          case '/':
            if (b === 0) throw new EngineError(`${where}: division by zero`);
            return a / b;
          case '%':
            if (b === 0) throw new EngineError(`${where}: division by zero`);
            return ((a % b) + b) % b;
          case '^':
            if (Math.abs(b) > 10 || Math.abs(a) > 1e6) {
              throw new EngineError(`${where}: exponent out of range`);
            }
            return a ** b;
        }
        break;
      }
      case 'cmp': {
        let left = ev(node.left);
        for (const step of node.ops) {
          const right = ev(step.right);
          if (!cmpPair(step.op, left, right)) return 0;
          left = right;
        }
        return 1;
      }
      case 'call': {
        if (node.fn === 'IF') {
          if (node.args.length !== 3) {
            throw new EngineError(`${where}: IF needs three arguments`);
          }
          return ev(node.args[0]) ? ev(node.args[1]) : ev(node.args[2]);
        }
        const args = node.args.map(ev);
        switch (node.fn) {
          case 'MIN':
            if (args.length === 0) throw new EngineError(`${where}: MIN needs arguments`);
            return Math.min(...args);
          case 'MAX':
            if (args.length === 0) throw new EngineError(`${where}: MAX needs arguments`);
            return Math.max(...args);
          case 'ABS':
            if (args.length !== 1) throw new EngineError(`${where}: ABS needs one argument`);
            return Math.abs(args[0]);
          case 'SUM':
            return args.reduce((acc, v) => acc + v, 0);
          case 'ROUND':
            if (args.length < 1 || args.length > 2) {
              throw new EngineError(`${where}: ROUND needs 1 or 2 arguments`);
            }
            return roundHalfUpFloat(args[0], Math.trunc(args[1] ?? 0));
          case 'CEIL':
            if (args.length !== 1) throw new EngineError(`${where}: CEIL needs one argument`);
            return Math.ceil(args[0]);
          case 'FLOOR':
            if (args.length !== 1) throw new EngineError(`${where}: FLOOR needs one argument`);
            return Math.floor(args[0]);
          case 'SQRT':
            if (args.length !== 1 || args[0] < 0) {
              throw new EngineError(`${where}: invalid SQRT argument`);
            }
            return Math.sqrt(args[0]);
          case 'AND':
            return args.every((v) => v !== 0) ? 1 : 0;
          case 'OR':
            return args.some((v) => v !== 0) ? 1 : 0;
          case 'NOT':
            if (args.length !== 1) throw new EngineError(`${where}: NOT needs one argument`);
            return args[0] ? 0 : 1;
          default:
            throw new EngineError(`${where}: unsupported function '${node.fn}'`);
        }
      }
    }
  };

  return ev(ast);
}

/**
 * §5.3: Converts a field's `visible_if` formula text into a small public JSON AST.
 * Supported nodes: number, variable, unary minus, binary arithmetic, comparisons,
 * and calls to AND / OR / NOT / MIN / MAX / ABS.
 */
export function visibilityAst(expr: string): VisibilityAstNode {
  const ast = parseExpr(expr);

  const convert = (node: ExprAst): VisibilityAstNode => {
    switch (node.kind) {
      case 'num':
        return { type: 'num', value: node.value };
      case 'var':
        return { type: 'var', name: node.name };
      case 'unary':
        if (node.op === '+') return convert(node.arg);
        return { type: 'neg', arg: convert(node.arg) };
      case 'bin':
        return {
          type: 'bin',
          op: node.op,
          left: convert(node.left),
          right: convert(node.right),
        };
      case 'cmp': {
        const first = node.ops[0];
        const base: VisibilityAstNode = {
          type: 'cmp',
          op: first.op,
          left: convert(node.left),
          right: convert(first.right),
        };
        if (node.ops.length > 1) {
          base.ops = node.ops.map((step) => ({ op: step.op, right: convert(step.right) }));
        }
        return base;
      }
      case 'call': {
        if (!VISIBILITY_FUNCS.has(node.fn)) {
          throw new EngineError(`Function '${node.fn}' is not allowed in visible_if ('${expr}')`);
        }
        return {
          type: 'call',
          fn: node.fn as 'AND' | 'OR' | 'NOT' | 'MIN' | 'MAX' | 'ABS',
          args: node.args.map(convert),
        };
      }
    }
  };

  return convert(ast);
}
