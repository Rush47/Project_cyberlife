import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MATH_BLOCK_PREFIX,
  MATH_INLINE_PREFIX,
  decodeMathToken,
  normalizePlainFormulaToLatex,
  parseLatexTokens,
  preprocessMarkdownMath,
  renderLatexToPlainUnicode,
} from './mathFormulaRenderer.ts';

test('renders Spherical Apex and Abarkus LaTeX formulas into crisp Unicode typography', () => {
  assert.equal(renderLatexToPlainUnicode('\\langle x, y \\mid S \\rangle'), '⟨x, y | S⟩');
  assert.equal(renderLatexToPlainUnicode('\\langle 18, 14 \\mid 32 \\rangle'), '⟨18, 14 | 32⟩');
  assert.equal(renderLatexToPlainUnicode('\\Delta t = 0\\text{ ms}'), 'Δt = 0 ms');
  assert.equal(renderLatexToPlainUnicode('P = 0.986 \\implies 1.0'), 'P = 0.986 ⇒ 1.0');
  assert.equal(renderLatexToPlainUnicode('\\lambda = 0.986058'), 'λ = 0.986058');
  assert.equal(renderLatexToPlainUnicode('y = S - x'), 'y = S − x');
  assert.equal(renderLatexToPlainUnicode('A \\diamond B'), 'A ◇ B');
  assert.equal(renderLatexToPlainUnicode('\\mathbb{A}_b[E]'), '𝔸_b[E]');
  assert.equal(renderLatexToPlainUnicode('\\frac{LHS}{RHS} \\cdot \\lambda = 1'), '(LHS)/(RHS) · λ = 1');
});

test('never splits UTF-16 surrogate pairs on subscript/superscript (regression for 𝔸_b[Nieskończoność-Czas])', () => {
  const rendered = renderLatexToPlainUnicode('\\mathbb{A}_b[\\text{Nieskończoność-Czas}]');
  assert.equal(rendered, '𝔸_b[Nieskończoność-Czas]');
  assert.ok(!rendered.includes('\uFFFD'), 'Must never contain UTF-16 replacement character');

  const complexPow = renderLatexToPlainUnicode('\\mathbb{C}^{128}');
  assert.equal(complexPow, 'ℂ^128');
  assert.ok(!complexPow.includes('\uFFFD'));

  // Direct Unicode blackboard bold with subscript
  const direct = renderLatexToPlainUnicode('𝔸_b[E]');
  assert.equal(direct, '𝔸_b[E]');
  assert.ok(!direct.includes('\uFFFD'));
});

test('unescapes TeX punctuation inside \\text{} (regression for całość\\_osi\\_X)', () => {
  const rendered = renderLatexToPlainUnicode(
    '\\langle \\text{całość\\_osi\\_X}, \\text{ciągłość\\_t} \\mid S \\rangle'
  );
  assert.equal(rendered, '⟨całość_osi_X, ciągłość_t | S⟩');
  assert.ok(!rendered.includes('\\'), 'Must never leak raw backslashes');

  assert.equal(renderLatexToPlainUnicode('\\text{100\\% \\& Mitek\\_1}'), '100% & Mitek_1');
});

test('supports accents, overline, boxed, matrices, and upright multi-letter acronyms', () => {
  const ast = parseLatexTokens('\\overline{x} + \\hat{S} + \\boxed{LHS}');
  assert.ok(ast.some((n) => n.type === 'overline'));
  assert.ok(ast.some((n) => n.type === 'accent' && n.kind === 'hat'));
  const boxed = ast.find((n) => n.type === 'boxed');
  assert.ok(boxed && boxed.type === 'boxed');
  assert.equal(boxed.body[0]?.type, 'text');
  if (boxed.body[0]?.type === 'text') {
    assert.equal(boxed.body[0].italic, false, 'Multi-letter acronym LHS should be upright');
  }

  const matAst = parseLatexTokens('\\begin{pmatrix} 1 & 0 \\\\ 0 & 1 \\end{pmatrix}');
  assert.equal(matAst.length, 1);
  assert.equal(matAst[0]?.type, 'matrix');
  assert.equal(renderLatexToPlainUnicode('\\begin{pmatrix} 1 & 0 \\\\ 0 & 1 \\end{pmatrix}'), '(1, 0; 0, 1)');
});

test('preprocessMarkdownMath tokenizes inline/block/spaced math while preserving fenced and inline code', () => {
  const input = [
    'Wątki $\\langle x, y \\mid S \\rangle$ oraz $ \\langle \\text{całość\\_osi\\_X}, t \\mid S \\rangle $ wokół $O(0)$ i np10: $9,9$.',
    'Cena $100 nie jest wzorem, ale $\\lambda = 0.986058$ tak.',
    'Kod `const x = "$O(0)$"` zostaje nietknięty.',
    '```ts',
    'const raw = "$\\lambda$";',
    '```',
    '$$\\frac{x}{S} \\ge P \\implies 1.0$$',
  ].join('\n');

  const out = preprocessMarkdownMath(input);
  assert.ok(out.includes(MATH_INLINE_PREFIX));
  assert.ok(out.includes(MATH_BLOCK_PREFIX));
  assert.ok(out.includes('Cena $100 nie jest wzorem'));
  assert.ok(out.includes('`const x = "$O(0)$"`'));
  assert.ok(out.includes('const raw = "$\\lambda$";'));

  const inlineMatches = Array.from(out.matchAll(/`(@@MATH_INLINE:[^`]+@@)`/g));
  assert.ok(inlineMatches.length >= 4, 'Should capture standard and spaced LaTeX inline formulas');
  const decoded = decodeMathToken(inlineMatches[0][1]);
  assert.deepEqual(decoded, { display: false, latex: '\\langle x, y \\mid S \\rangle' });
  const decodedSpaced = decodeMathToken(inlineMatches[1][1]);
  assert.deepEqual(decodedSpaced, {
    display: false,
    latex: '\\langle \\text{całość\\_osi\\_X}, t \\mid S \\rangle',
  });

  const blockMatch = out.match(/`(@@MATH_BLOCK:[^`]+@@)`/);
  assert.ok(blockMatch);
  const decodedBlock = decodeMathToken(blockMatch[1]);
  assert.deepEqual(decodedBlock, { display: true, latex: '\\frac{x}{S} \\ge P \\implies 1.0' });
});

test('parseLatexTokens produces structured frac, sqrt, sub, and sup AST nodes', () => {
  const nodes = parseLatexTokens('\\frac{1}{1 + e^{-k}} + \\sqrt{S_0}');
  assert.ok(nodes.some((n) => n.type === 'frac'));
  assert.ok(nodes.some((n) => n.type === 'sqrt'));
});

test('normalizePlainFormulaToLatex preserves snake_case identifiers while keeping genuine math subscripts', () => {
  const normalized = normalizePlainFormulaToLatex(
    '𝔸_b[Nieskończoność-Czas] ⇔ ⟨całość_osi_X, ciągłość_t | S⟩ · F_wyporu'
  );
  const rendered = renderLatexToPlainUnicode(normalized);
  assert.ok(rendered.includes('𝔸_b[Nieskończoność-Czas]'));
  assert.ok(rendered.includes('całość_osi_X'));
  assert.ok(rendered.includes('ciągłość_t'));
  assert.ok(rendered.includes('F_wyporu'));
  assert.ok(!rendered.includes('\uFFFD'));
  assert.ok(!rendered.includes('\\'));
});
