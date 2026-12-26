/**
 * Pure live KaTeX preview formatter and pre-submit precedence/syntax ambiguity linter
 * for learner plain-text mathematical expressions.
 */

export type MathSyntaxWarningKind = 'unbalanced-delimiter' | 'ambiguous-denominator' | 'ambiguous-exponent' | 'trailing-operator';

export interface MathSyntaxWarning { readonly kind: MathSyntaxWarningKind; readonly message: string; }

const GREEK_LATEX: Readonly<Record<string, string>> = {
  pi: String.raw`\pi`, theta: String.raw`\theta`, lambda: String.raw`\lambda`,
  sigma: String.raw`\sigma`, omega: String.raw`\omega`, mu: String.raw`\mu`,
  alpha: String.raw`\alpha`, beta: String.raw`\beta`, tau: String.raw`\tau`,
  phi: String.raw`\varphi`, inf: String.raw`\infty`, infinity: String.raw`\infty`,
};

const STANDARD_FUNCS = new Set(['sin', 'cos', 'tan', 'ln', 'log', 'arcsin', 'arccos', 'arctan']);

interface Tok { readonly kind: 'num' | 'ident' | 'op' | 'delim'; readonly val: string; }
interface NodeLatex { readonly latex: string; readonly inner?: string; readonly isNum?: boolean; readonly isParen?: boolean; }

function tokenize(input: string): Tok[] {
  const tokens: Tok[] = [];
  for (const m of input.matchAll(/\s+|(\d+(?:\.\d+)?|\.\d+)|([A-Za-z_][A-Za-z0-9_]*)|([()[\]])|(.)/g)) {
    if (m[1]) tokens.push({ kind: 'num', val: m[1] });
    else if (m[2]) tokens.push({ kind: 'ident', val: m[2] });
    else if (m[3]) tokens.push({ kind: 'delim', val: m[3] });
    else if (m[4]) tokens.push({ kind: 'op', val: m[4] });
  }
  return tokens;
}

function formatIdent(name: string): string {
  return GREEK_LATEX[name.toLowerCase()] ?? name.replace(/_([A-Za-z0-9]{2,})$/, (_, sub: string) =>
    /^[A-Za-z]{2,}$/.test(sub) ? `_{\\mathrm{${sub}}}` : `_{${sub}}`
  );
}

const unwrap = (n: NodeLatex): string => (n.isParen && n.inner !== undefined ? n.inner : n.latex);

function formatCall(rawName: string, arg: string): string {
  const fn = rawName.toLowerCase();
  if (fn === 'sqrt') return String.raw`\sqrt{${arg}}`;
  if (fn === 'cbrt') return String.raw`\sqrt[3]{${arg}}`;
  if (fn === 'exp') return `e^{${arg}}`;
  if (fn === 'abs') return String.raw`\left|${arg}\right|`;
  return STANDARD_FUNCS.has(fn) ? `\\${fn}(${arg})` : String.raw`\operatorname{${rawName}}(${arg})`;
}

function parseTokensToLatex(tokens: readonly Tok[]): string {
  let pos = 0;
  const peek = (): Tok | undefined => tokens[pos];
  const next = (): Tok | undefined => tokens[pos++];
  const atClose = (): boolean => !peek() || (peek()!.kind === 'delim' && (peek()!.val === ')' || peek()!.val === ']'));

  function parseSeq(): NodeLatex {
    let left = parseAdd();
    while (peek()?.kind === 'op' && (peek()!.val === '=' || peek()!.val === ',')) {
      const op = next()!.val;
      if (atClose()) return { latex: `${left.latex}${op === ',' ? ',' : ' ='}` };
      const right = parseAdd();
      left = { latex: op === ',' ? `${left.latex}, ${right.latex}` : `${left.latex} = ${right.latex}` };
    }
    return left;
  }

  function parseAdd(): NodeLatex {
    let left = parseMul();
    while (peek()?.kind === 'op' && (peek()!.val === '+' || peek()!.val === '-')) {
      const op = next()!.val;
      if (atClose()) return { latex: `${left.latex} ${op}` };
      left = { latex: `${left.latex} ${op} ${parseMul().latex}` };
    }
    return left;
  }

  function parseMul(): NodeLatex {
    let left = parseUnary();
    while (true) {
      const t = peek();
      if (t?.kind === 'op' && (t.val === '*' || t.val === '/')) {
        const op = next()!.val;
        if (atClose()) return { latex: `${left.latex} ${op === '*' ? String.raw`\cdot` : '/'}` };
        const right = parseUnary();
        if (op === '/') left = { latex: String.raw`\frac{${unwrap(left)}}{${unwrap(right)}}` };
        else {
          const dot = right.isNum || (!left.isNum && !left.isParen && !right.isParen);
          left = { latex: dot ? `${left.latex} ${String.raw`\cdot`} ${right.latex}` : `${left.latex}${right.latex}` };
        }
        continue;
      }
      if ((left.isNum || left.isParen) && t && (t.kind === 'ident' || (t.kind === 'delim' && t.val === '('))) {
        left = { latex: `${left.latex}${parseUnary().latex}` };
        continue;
      }
      return left;
    }
  }

  function parseUnary(): NodeLatex {
    if (peek()?.kind === 'op' && (peek()!.val === '-' || peek()!.val === '+')) {
      const op = next()!.val;
      if (!peek()) return { latex: op };
      const operand = parseUnary();
      return { latex: `${op}${operand.latex}`, isNum: operand.isNum };
    }
    return parsePow();
  }

  function parsePow(): NodeLatex {
    const base = parsePrimary();
    if (peek()?.kind === 'op' && peek()!.val === '^') {
      next();
      if (!peek()) return { latex: `${base.latex}^` };
      const exp = unwrap(parseUnary());
      return { latex: `${base.latex}^${/^[0-9A-Za-z]$/.test(exp) ? exp : `{${exp}}`}` };
    }
    return base;
  }

  function parsePrimary(): NodeLatex {
    const t = next();
    if (!t) return { latex: '' };
    if (t.kind === 'num') return { latex: t.val, isNum: true };
    if (t.kind === 'delim' && (t.val === '(' || t.val === '[')) {
      const close = t.val === '(' ? ')' : ']';
      const inner = peek()?.val === close ? '' : parseSeq().latex;
      if (peek()?.val === close) next();
      return t.val === '(' ? { latex: `(${inner})`, inner, isParen: true } : { latex: `[${inner}]` };
    }
    if (t.kind === 'ident') {
      if (peek()?.kind === 'delim' && peek()!.val === '(') {
        next();
        const arg = peek()?.val === ')' ? '' : parseSeq().latex;
        if (peek()?.val === ')') next();
        return { latex: formatCall(t.val, arg) };
      }
      return { latex: formatIdent(t.val) };
    }
    return { latex: t.val };
  }

  return parseSeq().latex.trim();
}

/**
 * Converts learner plain-text math input into clean KaTeX LaTeX for live preview.
 * Returns `null` when raw text is already maximally clear (empty, trivial numbers/words, hex/binary).
 */
export function formatInputToPreviewLatex(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/\b0[xXbB][0-9a-fA-F_]+\b/.test(trimmed) || /<<|>>/.test(trimmed)) return null;
  if (/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(trimmed)) return null;
  if (/^[A-Za-z][A-Za-z0-9]*$/.test(trimmed) && !GREEK_LATEX[trimmed.toLowerCase()]) return null;

  const tokens = tokenize(trimmed.replace(/−/g, '-').replace(/[×·]/g, '*'));
  const latex = tokens.length > 0 ? parseTokensToLatex(tokens) : '';
  return latex.length > 0 ? latex : null;
}

/**
 * Detects pre-submit syntax and operator-precedence ambiguities without revealing answers.
 */
export function lintMathInputSyntax(raw: string): readonly MathSyntaxWarning[] {
  const trimmed = raw.trim();
  if (!trimmed) return [];
  const warnings: MathSyntaxWarning[] = [];

  const stack: Array<'(' | '['> = [];
  let unmatchedClose: ')' | ']' | null = null;
  for (const ch of trimmed) {
    if (ch === '(' || ch === '[') stack.push(ch);
    else if (ch === ')' || ch === ']') {
      if (stack.length > 0 && stack[stack.length - 1] === (ch === ')' ? '(' : '[')) stack.pop();
      else if (!unmatchedClose) unmatchedClose = ch;
    }
  }
  if (stack.length > 0) {
    const open = stack[stack.length - 1];
    warnings.push({ kind: 'unbalanced-delimiter', message: `Unclosed '${open}' — add a matching '${open === '(' ? ')' : ']'}' before submitting.` });
  } else if (unmatchedClose) {
    warnings.push({ kind: 'unbalanced-delimiter', message: `Extra '${unmatchedClose}' with no matching '${unmatchedClose === ')' ? '(' : '['}'.` });
  }

  const denom = trimmed.match(/([A-Za-z0-9)\]]+)\s*\/\s*(?:(\d+(?:\.\d+)?)([A-Za-z][A-Za-z0-9]*)|([A-Za-z]{2,}))(?![A-Za-z0-9_(])/);
  if (denom) {
    const [, lhs, num, sym, letters] = denom;
    if (num && sym) {
      warnings.push({ kind: 'ambiguous-denominator', message: `Ambiguous fraction '${lhs}/${num}${sym}' — write '${lhs}/(${num}*${sym})' or '(${lhs}/${num})*${sym}' to be explicit.` });
    } else if (letters && !GREEK_LATEX[letters.toLowerCase()]) {
      warnings.push({ kind: 'ambiguous-denominator', message: `Ambiguous fraction '${lhs}/${letters}' — write '${lhs}/(${letters[0]}*${letters.slice(1)})' or '(${lhs}/${letters[0]})*${letters.slice(1)}' to be explicit.` });
    }
  }

  if (/\^\s*(?:[+-]\d+[A-Za-z]|[+-][A-Za-z]{2,}|\d+[A-Za-z]|[+-]\d+\s*\*)/.test(trimmed)) {
    warnings.push({ kind: 'ambiguous-exponent', message: "Wrap multi-character exponents in parentheses, e.g. 'e^(-2*t)'." });
  }
  if (/[+\-*/^]\s*$/.test(trimmed)) {
    warnings.push({ kind: 'trailing-operator', message: 'Expression ends with an incomplete operator.' });
  }

  return warnings;
}
