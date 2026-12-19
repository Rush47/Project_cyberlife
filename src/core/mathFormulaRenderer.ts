export const MATH_INLINE_PREFIX = '@@MATH_INLINE:';
export const MATH_BLOCK_PREFIX = '@@MATH_BLOCK:';
export const MATH_TOKEN_SUFFIX = '@@';

export type MathAccentKind = 'hat' | 'tilde' | 'vec' | 'dot' | 'ddot';
export type MathMatrixFence = 'paren' | 'bracket' | 'pipe' | 'brace' | 'cases' | 'none';

export type MathAstNode =
  | { type: 'text'; value: string; italic?: boolean }
  | { type: 'bold'; children: MathAstNode[] }
  | { type: 'frac'; num: MathAstNode[]; den: MathAstNode[] }
  | { type: 'sqrt'; body: MathAstNode[] }
  | { type: 'overline'; body: MathAstNode[] }
  | { type: 'underline'; body: MathAstNode[] }
  | { type: 'boxed'; body: MathAstNode[] }
  | { type: 'accent'; kind: MathAccentKind; body: MathAstNode[] }
  | { type: 'matrix'; fence: MathMatrixFence; rows: MathAstNode[][][] }
  | { type: 'sub'; base: MathAstNode; sub: MathAstNode[] }
  | { type: 'sup'; base: MathAstNode; sup: MathAstNode[] }
  | { type: 'subsup'; base: MathAstNode; sub: MathAstNode[]; sup: MathAstNode[] };

const LATEX_SYMBOL_MAP: Record<string, string> = {
  // Delimiters & brackets
  langle: '⟨',
  rangle: '⟩',
  mid: ' | ',
  vert: '|',
  Vert: '‖',
  lbrace: '{',
  rbrace: '}',
  lfloor: '⌊',
  rfloor: '⌋',
  lceil: '⌈',
  rceil: '⌉',
  colon: ':',
  // Arrows & logic
  implies: ' ⇒ ',
  Rightarrow: ' ⇒ ',
  Leftarrow: ' ⇐ ',
  iff: ' ⇔ ',
  Leftrightarrow: ' ⇔ ',
  Longrightarrow: ' ⟹ ',
  Longleftarrow: ' ⟸ ',
  Longleftrightarrow: ' ⟺ ',
  longrightarrow: ' ⟶ ',
  longleftarrow: ' ⟵ ',
  to: ' → ',
  rightarrow: ' → ',
  leftarrow: ' ← ',
  leftrightarrow: ' ↔ ',
  mapsto: ' ↦ ',
  uparrow: '↑',
  downarrow: '↓',
  Uparrow: '⇑',
  Downarrow: '⇓',
  land: ' ∧ ',
  wedge: ' ∧ ',
  lor: ' ∨ ',
  vee: ' ∨ ',
  neg: '¬',
  lnot: '¬',
  forall: '∀',
  exists: '∃',
  nexists: '∄',
  therefore: ' ∴ ',
  because: ' ∵ ',
  top: '⊤',
  bot: '⊥',
  models: ' ⊨ ',
  vdash: ' ⊢ ',
  // Relations & operators
  approx: ' ≈ ',
  equiv: ' ≡ ',
  neq: ' ≠ ',
  ne: ' ≠ ',
  le: ' ≤ ',
  leq: ' ≤ ',
  ge: ' ≥ ',
  geq: ' ≥ ',
  ll: ' ≪ ',
  gg: ' ≫ ',
  sim: ' ∼ ',
  simeq: ' ≃ ',
  cong: ' ≅ ',
  doteq: ' ≐ ',
  triangleq: ' ≜ ',
  propto: ' ∝ ',
  prec: ' ≺ ',
  succ: ' ≻ ',
  preceq: ' ≼ ',
  succeq: ' ≽ ',
  in: ' ∈ ',
  notin: ' ∉ ',
  ni: ' ∋ ',
  subset: ' ⊂ ',
  subseteq: ' ⊆ ',
  supset: ' ⊃ ',
  supseteq: ' ⊇ ',
  setminus: ' ∖ ',
  cup: ' ∪ ',
  cap: ' ∩ ',
  bigcup: '⋃',
  bigcap: '⋂',
  times: ' × ',
  cdot: ' · ',
  pm: ' ± ',
  mp: ' ∓ ',
  div: ' ÷ ',
  oplus: ' ⊕ ',
  otimes: ' ⊗ ',
  bigoplus: '⨁',
  bigotimes: '⨂',
  circ: ' ∘ ',
  bullet: ' • ',
  diamond: ' ◇ ',
  star: ' ⋆ ',
  ast: ' ∗ ',
  perp: ' ⊥ ',
  parallel: ' ∥ ',
  angle: '∠',
  triangle: '△',
  square: '□',
  dagger: '†',
  prime: '′',
  degree: '°',
  // Calculus & special
  infty: '∞',
  emptyset: '∅',
  varnothing: '∅',
  partial: '∂',
  nabla: '∇',
  hbar: 'ℏ',
  ell: 'ℓ',
  aleph: 'ℵ',
  Re: 'ℜ',
  Im: 'ℑ',
  sum: '∑',
  prod: '∏',
  int: '∫',
  iint: '∬',
  iiint: '∭',
  oint: '∮',
  dots: '…',
  ldots: '…',
  cdots: '⋯',
  vdots: '⋮',
  ddots: '⋱',
  // Greek lowercase
  alpha: 'α',
  beta: 'β',
  gamma: 'γ',
  delta: 'δ',
  epsilon: 'ε',
  varepsilon: 'ε',
  zeta: 'ζ',
  eta: 'η',
  theta: 'θ',
  vartheta: 'ϑ',
  iota: 'ι',
  kappa: 'κ',
  lambda: 'λ',
  mu: 'μ',
  nu: 'ν',
  xi: 'ξ',
  pi: 'π',
  varpi: 'ϖ',
  rho: 'ρ',
  varrho: 'ϱ',
  sigma: 'σ',
  varsigma: 'ς',
  tau: 'τ',
  upsilon: 'υ',
  phi: 'φ',
  varphi: 'φ',
  chi: 'χ',
  psi: 'ψ',
  omega: 'ω',
  // Greek uppercase
  Gamma: 'Γ',
  Delta: 'Δ',
  Theta: 'Θ',
  Lambda: 'Λ',
  Xi: 'Ξ',
  Pi: 'Π',
  Sigma: 'Σ',
  Upsilon: 'Υ',
  Phi: 'Φ',
  Psi: 'Ψ',
  Omega: 'Ω',
  // Spacing
  quad: '  ',
  qquad: '    ',
  enspace: ' ',
  thinspace: ' ',
};

const BLACKBOARD_BOLD_MAP: Record<string, string> = {
  A: '𝔸',
  B: '𝔹',
  C: 'ℂ',
  D: '𝔻',
  E: '𝔼',
  F: '𝔽',
  G: '𝔾',
  H: 'ℍ',
  I: '𝕀',
  J: '𝕁',
  K: '𝕂',
  L: '𝕃',
  M: '𝕄',
  N: 'ℕ',
  O: '𝕆',
  P: 'ℙ',
  Q: 'ℚ',
  R: 'ℝ',
  S: '𝕊',
  T: '𝕋',
  U: '𝕌',
  V: '𝕍',
  W: '𝕎',
  X: '𝕏',
  Y: '𝕐',
  Z: 'ℤ',
  '0': '𝟘',
  '1': '𝟙',
  '2': '𝟚',
};

const CALLIGRAPHIC_MAP: Record<string, string> = {
  A: '𝒜',
  B: 'ℬ',
  C: '𝒞',
  D: '𝒟',
  E: 'ℰ',
  F: 'ℱ',
  G: '𝒢',
  H: 'ℋ',
  I: 'ℐ',
  J: '𝒥',
  K: '𝒦',
  L: 'ℒ',
  M: 'ℳ',
  N: '𝒩',
  O: '𝒪',
  P: '𝒫',
  Q: '𝒬',
  R: 'ℛ',
  S: '𝒮',
  T: '𝒯',
  U: '𝒰',
  V: '𝒱',
  W: '𝒲',
  X: '𝒳',
  Y: '𝒴',
  Z: '𝒵',
};

const FRAKTUR_MAP: Record<string, string> = {
  A: '𝔄',
  B: '𝔅',
  C: 'ℭ',
  D: '𝔇',
  E: '𝔈',
  F: '𝔉',
  G: '𝔊',
  H: 'ℌ',
  I: 'ℑ',
  J: '𝔍',
  K: '𝔎',
  L: '𝔏',
  M: '𝔐',
  N: '𝔑',
  O: '𝔒',
  P: '𝔓',
  Q: '𝔔',
  R: 'ℜ',
  S: '𝔖',
  T: '𝔗',
  U: '𝔘',
  V: '𝔙',
  W: '𝔚',
  X: '𝔛',
  Y: '𝔜',
  Z: 'ℨ',
};

const MATRIX_FENCE_BY_ENV: Record<string, MathMatrixFence> = {
  pmatrix: 'paren',
  bmatrix: 'bracket',
  vmatrix: 'pipe',
  Vmatrix: 'pipe',
  Bmatrix: 'brace',
  matrix: 'none',
  smallmatrix: 'paren',
  cases: 'cases',
  aligned: 'none',
  align: 'none',
  'align*': 'none',
  gathered: 'none',
  array: 'none',
};

function readBalancedGroup(src: string, startIndex: number): { content: string; nextIndex: number } {
  let i = startIndex;
  while (i < src.length && src[i] === ' ') i += 1;
  if (i >= src.length) return { content: '', nextIndex: i };

  if (src[i] === '{') {
    let depth = 0;
    const begin = i + 1;
    for (let j = i; j < src.length; j += 1) {
      const ch = src[j];
      if (ch === '\\' && j + 1 < src.length) {
        j += 1;
        continue;
      }
      if (ch === '{') depth += 1;
      else if (ch === '}') {
        depth -= 1;
        if (depth === 0) {
          return { content: src.slice(begin, j), nextIndex: j + 1 };
        }
      }
    }
    return { content: src.slice(begin), nextIndex: src.length };
  }

  // Single command token like \lambda
  if (src[i] === '\\') {
    let j = i + 1;
    if (j < src.length && /[A-Za-z]/.test(src[j])) {
      while (j < src.length && /[A-Za-z]/.test(src[j])) j += 1;
    } else if (j < src.length) {
      j += 1;
    }
    return { content: src.slice(i, j), nextIndex: j };
  }

  // Consume a full Unicode code point (never slice a UTF-16 surrogate pair in half!)
  const cp = src.codePointAt(i);
  const step = cp !== undefined && cp > 0xffff ? 2 : 1;
  return { content: src.slice(i, i + step), nextIndex: i + step };
}

function mapStyledLetters(input: string, table: Record<string, string>): string {
  let out = '';
  for (const ch of Array.from(input)) {
    out += table[ch] ?? ch;
  }
  return out;
}

/**
 * Unescapes TeX text-mode escapes inside \text{...}, \mathrm{...}, \operatorname{...}
 * so inputs like `\text{całość\_osi\_X}` render cleanly as `całość_osi_X` with zero backslashes.
 */
function unescapeLatexText(raw: string): string {
  if (!raw || !raw.includes('\\')) return raw;
  let out = raw;
  // Unwrap nested \mathbb{X} or \mathcal{X} inside \text{...}
  out = out.replace(/\\mathbb\{([^{}]+)\}/g, (_, g: string) => mapStyledLetters(g, BLACKBOARD_BOLD_MAP));
  out = out.replace(/\\mathcal\{([^{}]+)\}/g, (_, g: string) => mapStyledLetters(g, CALLIGRAPHIC_MAP));
  out = out.replace(/\\(?:text|mathrm|textbf|textit|mathsf|mathtt)\{([^{}]+)\}/g, '$1');
  // Replace common TeX escaped punctuation and spacing
  out = out.replace(/\\([_%&#${}])/g, '$1');
  out = out.replace(/\\(?:,|;|:| )/g, ' ');
  out = out.replace(/\\!/g, '');
  out = out.replace(/\\([A-Za-z]+)/g, (full, cmd: string) => {
    if (cmd in LATEX_SYMBOL_MAP) return LATEX_SYMBOL_MAP[cmd];
    return full;
  });
  return out;
}

function splitTopLevel(src: string, delimiter: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (ch === '{') {
      depth += 1;
      continue;
    }
    if (ch === '}') {
      depth = Math.max(0, depth - 1);
      continue;
    }
    if (depth === 0 && src.startsWith(delimiter, i)) {
      parts.push(src.slice(start, i));
      i += delimiter.length - 1;
      start = i + 1;
      continue;
    }
    if (ch === '\\' && i + 1 < src.length && delimiter !== '\\\\') {
      i += 1;
    }
  }
  parts.push(src.slice(start));
  return parts;
}

export function parseLatexTokens(rawLatex: string): MathAstNode[] {
  const src = rawLatex.trim();
  const nodes: MathAstNode[] = [];
  let i = 0;

  const pushText = (value: string, italic = false) => {
    if (!value) return;
    const prev = nodes[nodes.length - 1];
    if (prev && prev.type === 'text' && Boolean(prev.italic) === italic) {
      prev.value += value;
    } else {
      nodes.push({ type: 'text', value, italic });
    }
  };

  while (i < src.length) {
    const ch = src[i];

    // LaTeX commands
    if (ch === '\\') {
      const rest = src.slice(i + 1);
      const cmdMatch = rest.match(/^([A-Za-z]+)/);
      if (cmdMatch) {
        const cmd = cmdMatch[1];
        i += 1 + cmd.length;
        // TeX control-word terminator: consume spaces unless followed by a spaced operator (=, +, -, <, >)
        let sp = i;
        while (sp < src.length && src[sp] === ' ') sp += 1;
        if (sp > i && !/^[=+\-<>]/.test(src[sp] ?? '')) {
          i = sp;
        }

        // Layout/sizing directives to ignore cleanly
        if (
          cmd === 'left' ||
          cmd === 'right' ||
          cmd === 'big' ||
          cmd === 'Big' ||
          cmd === 'bigg' ||
          cmd === 'Bigg' ||
          cmd === 'bigl' ||
          cmd === 'bigr' ||
          cmd === 'Bigl' ||
          cmd === 'Bigr' ||
          cmd === 'displaystyle' ||
          cmd === 'textstyle' ||
          cmd === 'scriptstyle' ||
          cmd === 'limits' ||
          cmd === 'nolimits'
        ) {
          if (i < src.length && src[i] === '.') {
            i += 1;
          }
          continue;
        }

        // Environments: \begin{pmatrix|bmatrix|cases|aligned|...} ... \end{...}
        if (cmd === 'begin') {
          const envGroup = readBalancedGroup(src, i);
          const envName = envGroup.content.trim();
          const endMarker = `\\end{${envName}}`;
          const endIdx = src.indexOf(endMarker, envGroup.nextIndex);
          if (endIdx !== -1) {
            let body = src.slice(envGroup.nextIndex, endIdx).trim();
            // Strip optional array column alignment spec like {cc}
            if (envName === 'array' && body.startsWith('{')) {
              const spec = readBalancedGroup(body, 0);
              body = body.slice(spec.nextIndex).trim();
            }
            const rawRows = splitTopLevel(body, '\\\\')
              .map((r) => r.trim())
              .filter((r) => r.length > 0);
            const rows = rawRows.map((row) =>
              splitTopLevel(row, '&').map((cell) => parseLatexTokens(cell.trim()))
            );
            nodes.push({
              type: 'matrix',
              fence: MATRIX_FENCE_BY_ENV[envName] ?? 'none',
              rows,
            });
            i = endIdx + endMarker.length;
            continue;
          }
          i = envGroup.nextIndex;
          continue;
        }

        if (cmd === 'frac' || cmd === 'dfrac' || cmd === 'tfrac' || cmd === 'cfrac') {
          const numGroup = readBalancedGroup(src, i);
          const denGroup = readBalancedGroup(src, numGroup.nextIndex);
          i = denGroup.nextIndex;
          nodes.push({
            type: 'frac',
            num: parseLatexTokens(numGroup.content),
            den: parseLatexTokens(denGroup.content),
          });
          continue;
        }

        if (cmd === 'sqrt') {
          let rootIdx = '';
          while (i < src.length && src[i] === ' ') i += 1;
          if (src[i] === '[') {
            const endBracket = src.indexOf(']', i + 1);
            if (endBracket !== -1) {
              rootIdx = src.slice(i + 1, endBracket).trim();
              i = endBracket + 1;
            }
          }
          const bodyGroup = readBalancedGroup(src, i);
          i = bodyGroup.nextIndex;
          if (rootIdx) {
            nodes.push({
              type: 'sup',
              base: { type: 'text', value: '' },
              sup: parseLatexTokens(rootIdx),
            });
          }
          nodes.push({
            type: 'sqrt',
            body: parseLatexTokens(bodyGroup.content),
          });
          continue;
        }

        if (cmd === 'overline' || cmd === 'bar') {
          const group = readBalancedGroup(src, i);
          i = group.nextIndex;
          nodes.push({ type: 'overline', body: parseLatexTokens(group.content) });
          continue;
        }

        if (cmd === 'underline') {
          const group = readBalancedGroup(src, i);
          i = group.nextIndex;
          nodes.push({ type: 'underline', body: parseLatexTokens(group.content) });
          continue;
        }

        if (cmd === 'boxed') {
          const group = readBalancedGroup(src, i);
          i = group.nextIndex;
          nodes.push({ type: 'boxed', body: parseLatexTokens(group.content) });
          continue;
        }

        if (
          cmd === 'hat' ||
          cmd === 'widehat' ||
          cmd === 'tilde' ||
          cmd === 'widetilde' ||
          cmd === 'vec' ||
          cmd === 'dot' ||
          cmd === 'ddot'
        ) {
          const group = readBalancedGroup(src, i);
          i = group.nextIndex;
          const accentKind: MathAccentKind =
            cmd === 'hat' || cmd === 'widehat'
              ? 'hat'
              : cmd === 'tilde' || cmd === 'widetilde'
                ? 'tilde'
                : cmd === 'vec'
                  ? 'vec'
                  : cmd === 'ddot'
                    ? 'ddot'
                    : 'dot';
          nodes.push({ type: 'accent', kind: accentKind, body: parseLatexTokens(group.content) });
          continue;
        }

        if (cmd === 'color') {
          // Consume color name argument; continue rendering following content
          const colorGroup = readBalancedGroup(src, i);
          i = colorGroup.nextIndex;
          continue;
        }

        if (cmd === 'textcolor') {
          const colorGroup = readBalancedGroup(src, i);
          const bodyGroup = readBalancedGroup(src, colorGroup.nextIndex);
          i = bodyGroup.nextIndex;
          for (const n of parseLatexTokens(bodyGroup.content)) nodes.push(n);
          continue;
        }

        if (
          cmd === 'text' ||
          cmd === 'mathrm' ||
          cmd === 'operatorname' ||
          cmd === 'mathsf' ||
          cmd === 'mathtt' ||
          cmd === 'textrm'
        ) {
          const group = readBalancedGroup(src, i);
          i = group.nextIndex;
          pushText(unescapeLatexText(group.content), false);
          continue;
        }

        if (cmd === 'textit' || cmd === 'mathit') {
          const group = readBalancedGroup(src, i);
          i = group.nextIndex;
          pushText(unescapeLatexText(group.content), true);
          continue;
        }

        if (cmd === 'mathbf' || cmd === 'textbf' || cmd === 'boldsymbol' || cmd === 'bm') {
          const group = readBalancedGroup(src, i);
          i = group.nextIndex;
          nodes.push({
            type: 'bold',
            children:
              cmd === 'textbf'
                ? [{ type: 'text', value: unescapeLatexText(group.content), italic: false }]
                : parseLatexTokens(group.content),
          });
          continue;
        }

        if (cmd === 'mathbb') {
          const group = readBalancedGroup(src, i);
          i = group.nextIndex;
          pushText(mapStyledLetters(group.content, BLACKBOARD_BOLD_MAP), false);
          continue;
        }

        if (cmd === 'mathcal' || cmd === 'mathscr') {
          const group = readBalancedGroup(src, i);
          i = group.nextIndex;
          pushText(mapStyledLetters(group.content, CALLIGRAPHIC_MAP), false);
          continue;
        }

        if (cmd === 'mathfrak') {
          const group = readBalancedGroup(src, i);
          i = group.nextIndex;
          pushText(mapStyledLetters(group.content, FRAKTUR_MAP), false);
          continue;
        }

        if (cmd in LATEX_SYMBOL_MAP) {
          const sym = LATEX_SYMBOL_MAP[cmd];
          // Trim trailing space right before closing delimiters (e.g. `S \rangle` -> `S⟩`)
          if (/^[⟩)\]}⌋⌉]$/.test(sym)) {
            const prev = nodes[nodes.length - 1];
            if (prev && prev.type === 'text' && prev.value.endsWith(' ')) {
              prev.value = prev.value.replace(/ +$/, '');
            }
          }
          pushText(sym, false);
          continue;
        }

        // Standard named math functions: sin, cos, log, exp, lim, max, min, det, mod
        if (
          /^(sin|cos|tan|cot|sec|csc|arcsin|arccos|arctan|sinh|cosh|tanh|log|ln|exp|lim|limsup|liminf|max|min|sup|inf|det|mod|pmod|gcd|deg|dim|ker|arg|Pr|sgn|tr)$/.test(
            cmd
          )
        ) {
          pushText(cmd, false);
          continue;
        }

        pushText(cmd, false);
        continue;
      }

      // Escaped single-char command (\, \; \: \! \  \{ \} \| \% \_ \& \# \$)
      const next = src[i + 1] ?? '';
      i += 2;
      if (next === ',' || next === ';' || next === ':' || next === ' ') {
        pushText(' ', false);
      } else if (next === '!') {
        // negative thin space -> omit
      } else if (next === '|') {
        pushText('‖', false);
      } else if (next === '\\') {
        pushText(' ; ', false);
      } else {
        pushText(next, false);
      }
      continue;
    }

    if (ch === '{') {
      const group = readBalancedGroup(src, i);
      i = group.nextIndex;
      const inner = parseLatexTokens(group.content);
      for (const n of inner) nodes.push(n);
      continue;
    }

    if (ch === '_' || ch === '^') {
      const isSub = ch === '_';
      const group = readBalancedGroup(src, i + 1);
      i = group.nextIndex;
      const scriptNodes = parseLatexTokens(group.content);

      const prev = nodes[nodes.length - 1];
      if (!prev) {
        nodes.push(
          isSub
            ? { type: 'sub', base: { type: 'text', value: '' }, sub: scriptNodes }
            : { type: 'sup', base: { type: 'text', value: '' }, sup: scriptNodes }
        );
        continue;
      }

      // Combine sub+sup on the same base
      if (prev.type === 'sub' && !isSub) {
        nodes[nodes.length - 1] = {
          type: 'subsup',
          base: prev.base,
          sub: prev.sub,
          sup: scriptNodes,
        };
        continue;
      }
      if (prev.type === 'sup' && isSub) {
        nodes[nodes.length - 1] = {
          type: 'subsup',
          base: prev.base,
          sub: scriptNodes,
          sup: prev.sup,
        };
        continue;
      }

      // CRITICAL: Split by Unicode code points (Array.from), NEVER UTF-16 `.length`/`.slice(-1)`!
      // Mathematical symbols like `𝔸` (U+1D538) are surrogate pairs of length 2 in JS UTF-16.
      if (prev.type === 'text') {
        const chars = Array.from(prev.value);
        if (chars.length > 1) {
          const lastGlyph = chars[chars.length - 1];
          prev.value = chars.slice(0, -1).join('');
          const baseNode: MathAstNode = { type: 'text', value: lastGlyph, italic: prev.italic };
          nodes.push(
            isSub
              ? { type: 'sub', base: baseNode, sub: scriptNodes }
              : { type: 'sup', base: baseNode, sup: scriptNodes }
          );
          continue;
        }
      }

      nodes[nodes.length - 1] = isSub
        ? { type: 'sub', base: prev, sub: scriptNodes }
        : { type: 'sup', base: prev, sup: scriptNodes };
      continue;
    }

    if (ch === '-') {
      const prev = nodes[nodes.length - 1];
      const nextCh = src[i + 1] ?? '';
      const isCompoundHyphen =
        prev?.type === 'text' &&
        !prev.italic &&
        /[\p{L}]{2,}$/u.test(prev.value) &&
        /[\p{L}]/u.test(nextCh);
      pushText(isCompoundHyphen ? '-' : '−', false);
      i += 1;
      continue;
    }

    if (ch === '~') {
      pushText(' ', false);
      i += 1;
      continue;
    }

    // Collapse multiple spaces inside math mode
    if (/\s/.test(ch)) {
      while (i < src.length && /\s/.test(src[i])) i += 1;
      const prev = nodes[nodes.length - 1];
      if (prev && prev.type === 'text' && !prev.value.endsWith(' ')) {
        pushText(' ', false);
      }
      continue;
    }

    // Contiguous Latin letters: single variable -> italic (x, y, S, t), multi-letter identifiers -> upright (LHS, RHS, DKA, ACSC)
    if (/[A-Za-z]/.test(ch)) {
      let end = i + 1;
      while (end < src.length && /[A-Za-z]/.test(src[end])) end += 1;
      const word = src.slice(i, end);
      const isSingleVar = word.length === 1;
      pushText(word, isSingleVar);
      i = end;
      continue;
    }

    // Consume full Unicode code point cleanly (preserves 𝔸, λ, ⟨, ⟩, Polish diacritics, etc.)
    const cp = src.codePointAt(i);
    const step = cp !== undefined && cp > 0xffff ? 2 : 1;
    pushText(src.slice(i, i + step), false);
    i += step;
  }

  return nodes;
}

const ACCENT_COMBINING: Record<MathAccentKind, string> = {
  hat: '\u0302',
  tilde: '\u0303',
  vec: '\u20D7',
  dot: '\u0307',
  ddot: '\u0308',
};

export function renderMathAstToUnicode(nodes: MathAstNode[]): string {
  return nodes
    .map((n) => {
      switch (n.type) {
        case 'text':
          return n.value;
        case 'bold':
          return renderMathAstToUnicode(n.children);
        case 'frac':
          return `(${renderMathAstToUnicode(n.num)})/(${renderMathAstToUnicode(n.den)})`;
        case 'sqrt':
          return `√(${renderMathAstToUnicode(n.body)})`;
        case 'overline':
          return `${renderMathAstToUnicode(n.body)}\u0304`;
        case 'underline':
          return renderMathAstToUnicode(n.body);
        case 'boxed':
          return `[${renderMathAstToUnicode(n.body)}]`;
        case 'accent': {
          const inner = renderMathAstToUnicode(n.body);
          return `${inner}${ACCENT_COMBINING[n.kind]}`;
        }
        case 'matrix': {
          const body = n.rows
            .map((r) => r.map((c) => renderMathAstToUnicode(c)).join(', '))
            .join('; ');
          if (n.fence === 'bracket') return `[${body}]`;
          if (n.fence === 'pipe') return `|${body}|`;
          if (n.fence === 'brace' || n.fence === 'cases') return `{${body}}`;
          if (n.fence === 'paren') return `(${body})`;
          return body;
        }
        case 'sub':
          return `${renderMathAstToUnicode([n.base])}_${renderMathAstToUnicode(n.sub)}`;
        case 'sup':
          return `${renderMathAstToUnicode([n.base])}^${renderMathAstToUnicode(n.sup)}`;
        case 'subsup':
          return `${renderMathAstToUnicode([n.base])}_${renderMathAstToUnicode(n.sub)}^${renderMathAstToUnicode(n.sup)}`;
      }
    })
    .join('')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function normalizePlainFormulaToLatex(raw: string): string {
  if (!raw) return raw;
  // Already contains explicit LaTeX commands -> pass through directly
  if (/\\[A-Za-z]+/.test(raw)) return raw;
  // Preserve braced subscripts like S_{ext,1}, convert single-letter_word (F_wyporu, t_max) into braced subscript,
  // and escape underscores inside multi-letter snake_case words (całość_osi_X, Intensywność_Działania, Mitek_1).
  return raw.replace(
    /([\p{L}\p{N}]+)_(\{[^{}]+\}|[\p{L}\p{N}]+(?:_[\p{L}\p{N}]+)*)/gu,
    (full, base: string, tail: string) => {
      if (tail.startsWith('{')) return full;
      const baseChars = Array.from(base);
      if (baseChars.length >= 2) {
        return `${base}\\_${tail.replace(/_/g, '\\_')}`;
      }
      if (tail.includes('_')) {
        return `${base}_{\\text{${tail.replace(/_/g, '\\_')}}}`;
      }
      if (Array.from(tail).length > 1) {
        return `${base}_{\\text{${tail}}}`;
      }
      return `${base}_${tail}`;
    }
  );
}

export function renderLatexToPlainUnicode(latex: string): string {
  return renderMathAstToUnicode(parseLatexTokens(latex));
}

function hasStrongMathSignal(expr: string): boolean {
  return /[\\_^=⟨⟩|λΔΩΣΠΦΨαβγδεθμνξπρστφχψω∞𝔸𝔹ℂ𝔻𝔼ℕℙℚℝ𝕊ℤ∑∏∫≤≥≠≈≡⇒⇔→←↔±×·◇]/.test(expr);
}

function isLikelyMathInline(expr: string, hadBoundarySpace = false): boolean {
  const trimmed = expr.trim();
  if (!trimmed || trimmed.length > 280) return false;
  if (trimmed.includes('\n')) return false;
  // Avoid matching plain currency amounts like "$100" or "$49.99" without math operators
  if (/^\d[\d.,]*\s*(?:USD|EUR|PLN|GBP|k|M|B)?$/i.test(trimmed)) {
    // Allow comma-separated NP-10 pairs like $9,9$ (no spaces, single digits)
    return !hadBoundarySpace && /^\d,\d(?:,\d)*$/.test(trimmed);
  }
  // If bounded by spaces ($ ... $), require clear mathematical syntax so prose between two currency markers is never captured
  if (hadBoundarySpace) {
    return hasStrongMathSignal(trimmed);
  }
  return true;
}

function encodeMathToken(prefix: string, latex: string): string {
  return `\`${prefix}${encodeURIComponent(latex.trim())}${MATH_TOKEN_SUFFIX}\``;
}

export function decodeMathToken(
  rawCode: string
): { display: boolean; latex: string } | null {
  if (rawCode.startsWith(MATH_BLOCK_PREFIX) && rawCode.endsWith(MATH_TOKEN_SUFFIX)) {
    const encoded = rawCode.slice(MATH_BLOCK_PREFIX.length, -MATH_TOKEN_SUFFIX.length);
    try {
      return { display: true, latex: decodeURIComponent(encoded) };
    } catch {
      return { display: true, latex: encoded };
    }
  }
  if (rawCode.startsWith(MATH_INLINE_PREFIX) && rawCode.endsWith(MATH_TOKEN_SUFFIX)) {
    const encoded = rawCode.slice(MATH_INLINE_PREFIX.length, -MATH_TOKEN_SUFFIX.length);
    try {
      return { display: false, latex: decodeURIComponent(encoded) };
    } catch {
      return { display: false, latex: encoded };
    }
  }
  return null;
}

/**
 * Safely transforms LaTeX math delimiters ($$...$$, \[...\], $...$, \(...\))
 * outside fenced and inline code blocks into protected inline-code tokens
 * that RichMarkdownRenderer renders as crisp mathematical typography.
 */
export function preprocessMarkdownMath(markdown: string): string {
  if (!markdown || (!markdown.includes('$') && !markdown.includes('\\(') && !markdown.includes('\\['))) {
    return markdown;
  }

  let out = '';
  let i = 0;
  const len = markdown.length;

  while (i < len) {
    // 1. Preserve fenced code blocks ```...``` or ~~~...~~~
    if (
      (markdown.startsWith('```', i) || markdown.startsWith('~~~', i)) &&
      (i === 0 || markdown[i - 1] === '\n')
    ) {
      const fence = markdown.slice(i, i + 3);
      const closeIdx = markdown.indexOf(`\n${fence}`, i + 3);
      if (closeIdx === -1) {
        out += markdown.slice(i);
        break;
      }
      const endOfLine = markdown.indexOf('\n', closeIdx + 4);
      const blockEnd = endOfLine === -1 ? len : endOfLine + 1;
      out += markdown.slice(i, blockEnd);
      i = blockEnd;
      continue;
    }

    // 2. Preserve inline code spans `...`
    if (markdown[i] === '`') {
      let tickCount = 0;
      while (i + tickCount < len && markdown[i + tickCount] === '`') tickCount += 1;
      const delim = '`'.repeat(tickCount);
      const closeIdx = markdown.indexOf(delim, i + tickCount);
      if (closeIdx === -1) {
        out += markdown.slice(i);
        break;
      }
      out += markdown.slice(i, closeIdx + tickCount);
      i = closeIdx + tickCount;
      continue;
    }

    // 3. Display math $$...$$
    if (markdown[i] === '$' && markdown[i + 1] === '$' && (i === 0 || markdown[i - 1] !== '\\')) {
      const closeIdx = markdown.indexOf('$$', i + 2);
      if (closeIdx !== -1) {
        const expr = markdown.slice(i + 2, closeIdx).trim();
        if (expr) {
          out += `\n\n${encodeMathToken(MATH_BLOCK_PREFIX, expr)}\n\n`;
          i = closeIdx + 2;
          continue;
        }
      }
    }

    // 4. Display math \[...\]
    if (markdown[i] === '\\' && markdown[i + 1] === '[') {
      const closeIdx = markdown.indexOf('\\]', i + 2);
      if (closeIdx !== -1) {
        const expr = markdown.slice(i + 2, closeIdx).trim();
        if (expr) {
          out += `\n\n${encodeMathToken(MATH_BLOCK_PREFIX, expr)}\n\n`;
          i = closeIdx + 2;
          continue;
        }
      }
    }

    // 5. Inline math \(...\)
    if (markdown[i] === '\\' && markdown[i + 1] === '(') {
      const closeIdx = markdown.indexOf('\\)', i + 2);
      if (closeIdx !== -1) {
        const expr = markdown.slice(i + 2, closeIdx).trim();
        if (expr && !expr.includes('\n')) {
          out += encodeMathToken(MATH_INLINE_PREFIX, expr);
          i = closeIdx + 2;
          continue;
        }
      }
    }

    // 6. Inline math $...$ (including single-space padded `$ \langle x, y \mid S \rangle $` when math syntax is present)
    if (
      markdown[i] === '$' &&
      markdown[i + 1] !== '$' &&
      (i === 0 || markdown[i - 1] !== '\\') &&
      markdown[i + 1] !== '\n'
    ) {
      // Skip currency literals like "$100 " or "$49.99," (not closed by "$" right after the number)
      const afterDollar = markdown.slice(i + 1);
      if (/^\s*\d[\d.,]*(?:\s|[,.;:!?](?:\s|$)|$)/.test(afterDollar)) {
        out += markdown[i];
        i += 1;
        continue;
      }

      const startsWithSpace = markdown[i + 1] === ' ';
      let closeIdx = -1;
      for (let j = i + 1; j < len; j += 1) {
        if (markdown[j] === '\n') break;
        if (markdown[j] === '\\') {
          j += 1;
          continue;
        }
        if (markdown[j] === '$') {
          const endsWithSpace = markdown[j - 1] === ' ';
          const candidate = markdown.slice(i + 1, j);
          if (isLikelyMathInline(candidate, startsWithSpace || endsWithSpace)) {
            closeIdx = j;
            break;
          }
          break;
        }
      }
      if (closeIdx !== -1) {
        const expr = markdown.slice(i + 1, closeIdx);
        out += encodeMathToken(MATH_INLINE_PREFIX, expr);
        i = closeIdx + 1;
        continue;
      }
    }

    out += markdown[i];
    i += 1;
  }

  return out;
}
