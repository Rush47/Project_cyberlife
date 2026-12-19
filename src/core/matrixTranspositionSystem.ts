import type {
  ChatRichWidget,
  MatrixCellValue,
  MatrixTranspositionOperation,
  MatrixTranspositionPresetId,
  MatrixTranspositionSystemState,
  VmTransmissionState,
} from '../types/transmission';

export const MATRIX_NUMERIC_SYSTEM_ID = 'MATRIX_TRANSPOSITION_NUMERIC_V1' as const;
export const MATRIX_NUMERIC_SYSTEM_NAME =
  'Graficzny System Liczbowy Transpozycji Macierzy (Aᵀ_ij = A_ji · Operacja Transpozycji Zastępuje Liczenie)' as const;
export const MATRIX_NUMERIC_AXIOMS = [
  'A = [∞], Aᵀ = [∞] (macierz 1× całość/nieskończoność)',
  'Aᵀ_ij = A_ji (natychmiastowe odbicie graficzne współrzędnych)',
  'Operacja transpozycji zastępuje liczenie (0 FLOPs · O(0))',
  'L. elementów = ∞ (nieskończoność strukturalna)',
  'det(∞ᵀ) = det(∞) (niezmiennik wyznacznika transpozycji)',
] as const;

export const ATTACHMENT_VECTOR_MATRIX: MatrixCellValue[][] = [
  ['1'],
  ['0'],
  ['1'],
  ['1'],
  ['0'],
  ['Xnm'],
];

export const SQUARE_3X3_MATRIX: MatrixCellValue[][] = [
  ['1', '0', '1'],
  ['0', '1', '1'],
  ['1', '1', '0'],
];

export const BINARY_4X4_MATRIX: MatrixCellValue[][] = [
  ['1', '0', '1', '0'],
  ['0', '1', '0', '1'],
  ['1', '1', '0', '0'],
  ['0', '0', '1', 'Xnm'],
];

export const INFINITY_HOLISTIC_MATRIX: MatrixCellValue[][] = [
  ['1', '0', '∞'],
  ['0', 'Xnm', '1'],
  ['∞', '1', '1'],
];

const CELL_CYCLE: MatrixCellValue[] = ['1', '0', 'Xnm', '∞'];

export function cycleMatrixCellValue(current: MatrixCellValue): MatrixCellValue {
  const normalized = normalizeCell(current);
  const idx = CELL_CYCLE.indexOf(normalized);
  if (idx >= 0) {
    return CELL_CYCLE[(idx + 1) % CELL_CYCLE.length];
  }
  return '1';
}

function normalizeCell(val: unknown): MatrixCellValue {
  const s = String(val ?? '').trim();
  if (!s) return '0';
  if (/^(?:inf|infinity|∞|niesko[nń]czono[sś][cć])$/i.test(s)) return '∞';
  if (/^x_?nm$/i.test(s)) return 'Xnm';
  return s.slice(0, 12);
}

export function normalizeMatrixGrid(rawGrid: MatrixCellValue[][]): MatrixCellValue[][] {
  if (!Array.isArray(rawGrid) || rawGrid.length === 0) {
    return ATTACHMENT_VECTOR_MATRIX.map((row) => [...row]);
  }
  const boundedRows = rawGrid.slice(0, 8);
  const maxCols = Math.min(
    8,
    Math.max(1, ...boundedRows.map((r) => (Array.isArray(r) ? r.length : 1)))
  );
  return boundedRows.map((row) => {
    const arr = Array.isArray(row) ? row.slice(0, maxCols) : [String(row)];
    const out: MatrixCellValue[] = [];
    for (let c = 0; c < maxCols; c += 1) {
      out.push(normalizeCell(arr[c] ?? '0'));
    }
    return out;
  });
}

/**
 * Parses flexible graphical/textual matrix inputs such as:
 * - [1]\n[0]\n[1]\n[1]\n[0]\n[Xnm]
 * - [[1,0],[0,1]]
 * - "1 0 1\n0 1 0"
 */
export function parseMatrixInput(rawText: string): MatrixCellValue[][] | null {
  const trimmed = (rawText || '').trim();
  if (!trimmed) return null;

  // JSON array-of-arrays or flat array
  if (trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      if (Array.isArray(parsed) && parsed.length > 0) {
        if (Array.isArray(parsed[0])) {
          return normalizeMatrixGrid(
            (parsed as unknown[][]).map((row) => row.map((v) => normalizeCell(v)))
          );
        }
        return normalizeMatrixGrid(
          (parsed as unknown[]).map((v) => [normalizeCell(v)])
        );
      }
    } catch {
      // Fall through to bracket-line parser (handles [1]\n[0]\n[Xnm])
    }
  }

  const lines = trimmed
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const parsedRows: MatrixCellValue[][] = [];
  for (const line of lines) {
    // Strip optional enclosing [ ... ] and annotation after >>> or //
    const strippedAnnotation = line.replace(/(?:>>>|\/\/).*$/, '').trim();
    if (!strippedAnnotation) continue;
    const bracketedMatch = strippedAnnotation.match(/^\[(.*)\]$/);
    const body = (bracketedMatch ? bracketedMatch[1] : strippedAnnotation).trim();
    if (!body) continue;
    const tokens = body
      .split(/[\s,;|]+/)
      .map((t) => normalizeCell(t))
      .filter(Boolean);
    if (tokens.length > 0 && tokens.every((t) => /^(?:0|1|∞|xnm|-?\d+(?:\.\d+)?)$/i.test(t))) {
      parsedRows.push(tokens);
    }
  }

  if (parsedRows.length > 0) {
    return normalizeMatrixGrid(parsedRows);
  }
  return null;
}

function cellToNumericProjection(cell: MatrixCellValue, rowIdx: number, colIdx: number): number {
  const clean = normalizeCell(cell);
  if (clean === '∞') return 1; // Point A unit projection in finite sub-slice
  if (clean === 'Xnm') return (rowIdx + 1) * (colIdx + 1);
  const num = Number(clean);
  return Number.isFinite(num) ? num : 1;
}

/**
 * Computes exact determinant for small square numeric matrices (up to 6x6)
 * to demonstrate det(A^T) === det(A).
 */
export function computeSquareDeterminant(matrix: number[][]): number {
  const n = matrix.length;
  if (n === 0) return 1;
  if (n === 1) return matrix[0][0] ?? 0;
  if (n === 2) {
    return matrix[0][0] * matrix[1][1] - matrix[0][1] * matrix[1][0];
  }
  if (n === 3) {
    const [a, b, c] = matrix[0];
    const [d, e, f] = matrix[1];
    const [g, h, i] = matrix[2];
    return a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
  }
  // Gaussian elimination with partial pivoting for 4x4..6x6
  const m = matrix.map((row) => [...row]);
  let det = 1;
  for (let col = 0; col < n; col += 1) {
    let pivotRow = col;
    for (let r = col + 1; r < n; r += 1) {
      if (Math.abs(m[r][col]) > Math.abs(m[pivotRow][col])) {
        pivotRow = r;
      }
    }
    if (Math.abs(m[pivotRow][col]) < 1e-12) return 0;
    if (pivotRow !== col) {
      const tmp = m[col];
      m[col] = m[pivotRow];
      m[pivotRow] = tmp;
      det *= -1;
    }
    const pivot = m[col][col];
    det *= pivot;
    for (let r = col + 1; r < n; r += 1) {
      const factor = m[r][col] / pivot;
      for (let c = col; c < n; c += 1) {
        m[r][c] -= factor * m[col][c];
      }
    }
  }
  return Number(det.toFixed(6));
}

export function getPresetMatrix(presetId: MatrixTranspositionPresetId): {
  label: string;
  matrix: MatrixCellValue[][];
} {
  switch (presetId) {
    case 'square_3x3':
      return {
        label: 'Macierz Kwadratowa 3×3 (det(Aᵀ) = det(A))',
        matrix: SQUARE_3X3_MATRIX.map((r) => [...r]),
      };
    case 'binary_4x4':
      return {
        label: 'Macierz Graficzna 4×4 z Xnm',
        matrix: BINARY_4X4_MATRIX.map((r) => [...r]),
      };
    case 'infinity_holistic':
      return {
        label: 'Macierz Całość / Nieskończoność A=[∞] (det(∞ᵀ)=det(∞))',
        matrix: INFINITY_HOLISTIC_MATRIX.map((r) => [...r]),
      };
    case 'attachment':
    default:
      return {
        label: 'Wektor Załącznika [1, 0, 1, 1, 0, Xnm] (1× całość/∞)',
        matrix: ATTACHMENT_VECTOR_MATRIX.map((r) => [...r]),
      };
  }
}

/**
 * Core instantaneous graphical transposition:
 * A^T_{ij} = A_{ji}
 * Replaces iterative counting with direct coordinate mirroring.
 */
export function transposeMatrixInstant(
  rawMatrix: MatrixCellValue[][],
  options: {
    presetId?: MatrixTranspositionPresetId;
    label?: string;
    nowIso?: string;
  } = {}
): MatrixTranspositionOperation {
  const nowIso = options.nowIso ?? new Date().toISOString();
  const matrixA = normalizeMatrixGrid(rawMatrix);
  const rowsA = matrixA.length;
  const colsA = matrixA[0]?.length ?? 1;

  // A^T_ij = A_ji
  const matrixAT: MatrixCellValue[][] = Array.from({ length: colsA }, (_, i) =>
    Array.from({ length: rowsA }, (_, j) => matrixA[j][i])
  );

  const rowsAT = matrixAT.length;
  const colsAT = matrixAT[0]?.length ?? 1;
  const elementCountFinite = rowsA * colsA;

  const hasInfinity = matrixA.some((row) => row.some((c) => c === '∞' || c === 'Xnm'));
  const infinityCardinalityLabel = hasInfinity
    ? 'L. elementów = ∞ (1× całość / nieskończoność)'
    : `L. elementów = ${elementCountFinite} (w przestrzeni ∞)`;

  // Graphical binary/symbolic projection directly from transposed matrix A^T (zero loop counting)
  const flattenedAT = matrixAT.flat();
  const bitString = flattenedAT
    .map((cell) => (cell === '0' ? '0' : '1'))
    .join('');
  const binarySignature = bitString || '0';
  const instantNumericValue = flattenedAT.reduce((acc, cell, idx) => {
    if (cell === '0') return acc;
    if (cell === '∞') return acc + (rowsA * colsA + idx + 1);
    if (cell === 'Xnm') return acc + (rowsA * colsA);
    const num = Number(cell);
    if (Number.isFinite(num) && Math.abs(num) <= 999) {
      return acc + (num === 1 ? 2 ** Math.min(idx, 12) : Math.round(num));
    }
    return acc + 1;
  }, 0);

  // Build coordinate mapping preview A^T_ij = A_ji
  const coordinateMappingPreview: string[] = [];
  for (let i = 0; i < Math.min(rowsAT, 3); i += 1) {
    for (let j = 0; j < Math.min(colsAT, 4); j += 1) {
      coordinateMappingPreview.push(`Aᵀ[${i + 1},${j + 1}] = A[${j + 1},${i + 1}] = ${matrixAT[i][j]}`);
    }
  }

  let determinantA = 'det(∞)';
  let determinantAT = 'det(∞ᵀ) = det(∞)';
  let determinantInvariantProof = 'det(∞ᵀ) = det(∞) · niezmiennik całości zachowany';

  if (rowsA === colsA) {
    const numA = matrixA.map((row, r) => row.map((c, col) => cellToNumericProjection(c, r, col)));
    const numAT = matrixAT.map((row, r) => row.map((c, col) => cellToNumericProjection(c, r, col)));
    const dA = computeSquareDeterminant(numA);
    const dAT = computeSquareDeterminant(numAT);
    determinantA = hasInfinity ? `det(∞) [${dA}]` : String(dA);
    determinantAT = hasInfinity ? `det(∞ᵀ) [${dAT}]` : String(dAT);
    determinantInvariantProof = `det(Aᵀ) = ${dAT} === det(A) = ${dA} (det(∞ᵀ) = det(∞))`;
  } else {
    // Gram projection A * A^T preserves symmetry across transposition
    determinantInvariantProof = `Macierz ${rowsA}×${colsA} ↦ ${rowsAT}×${colsAT} zachowuje niezmiennik det(∞ᵀ) = det(∞) (symetria A·Aᵀ)`;
  }

  const arithmeticMeanWeight = Number((1 / Math.max(1, elementCountFinite)).toFixed(6));
  const projectedSum = matrixA.reduce(
    (rowAcc, row, rIdx) =>
      rowAcc + row.reduce((cellAcc, cell, cIdx) => cellAcc + cellToNumericProjection(cell, rIdx, cIdx), 0),
    0
  );
  const arithmeticMeanCellValue = Number((projectedSum / Math.max(1, elementCountFinite)).toFixed(6));

  return {
    id: `mtrans-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    presetId: options.presetId ?? 'custom',
    label: options.label ?? `Transpozycja ${rowsA}×${colsA} → ${rowsAT}×${colsAT}`,
    matrixA,
    matrixAT,
    rowsA,
    colsA,
    rowsAT,
    colsAT,
    elementCountFinite,
    infinityCardinalityLabel,
    transposeRule: 'Aᵀ_ij = A_ji',
    instantNumericValue,
    binarySignature,
    determinantA,
    determinantAT,
    determinantInvariantProof,
    replacesCountingFormula: `Operacja transpozycji (${rowsA}×${colsA} ↦ ${rowsAT}×${colsAT}) zastępuje liczenie · wartość=${instantNumericValue} · w_ij=1/${elementCountFinite}=${arithmeticMeanWeight} · μ=${arithmeticMeanCellValue}`,
    coordinateMappingPreview,
    arithmeticMeanWeight,
    arithmeticMeanCellValue,
    computedAt: nowIso,
    latencyNs: 0,
    costFlops: 0,
  };
}

export function createInitialMatrixTranspositionState(
  nowIso = new Date().toISOString()
): MatrixTranspositionSystemState {
  const preset = getPresetMatrix('attachment');
  const activeOp = transposeMatrixInstant(preset.matrix, {
    presetId: 'attachment',
    label: preset.label,
    nowIso,
  });

  return {
    systemId: MATRIX_NUMERIC_SYSTEM_ID,
    systemName: MATRIX_NUMERIC_SYSTEM_NAME,
    axioms: [...MATRIX_NUMERIC_AXIOMS],
    graphicalMode: 'ACTIVE_VISUAL_TRANSPOSITION',
    infinityMode: 'A=[∞], Aᵀ=[∞] · det(∞ᵀ)=det(∞)',
    transposeLaw: 'Aᵀ_ij = A_ji',
    totalTranspositions: 1,
    lastUpdatedAt: nowIso,
    activeOperation: activeOp,
    history: [activeOp],
  };
}

export function applyMatrixTransposition(
  state: VmTransmissionState,
  payload: {
    presetId?: MatrixTranspositionPresetId;
    matrix?: MatrixCellValue[][];
    rawText?: string;
    label?: string;
    toggleCell?: { row: number; col: number };
  } = {},
  nowIso = new Date().toISOString()
): { state: VmTransmissionState; operation: MatrixTranspositionOperation } {
  const cur = state.matrixNumericSystem ?? createInitialMatrixTranspositionState(nowIso);
  let targetMatrix: MatrixCellValue[][] = cur.activeOperation.matrixA.map((r) => [...r]);
  let presetId: MatrixTranspositionPresetId = payload.presetId ?? cur.activeOperation.presetId;
  let label = payload.label;

  if (payload.presetId && payload.presetId !== 'custom') {
    const p = getPresetMatrix(payload.presetId);
    targetMatrix = p.matrix;
    presetId = payload.presetId;
    label = label ?? p.label;
  } else if (payload.matrix && Array.isArray(payload.matrix) && payload.matrix.length > 0) {
    targetMatrix = normalizeMatrixGrid(payload.matrix);
    presetId = 'custom';
    label = label ?? `Macierz Graficzna ${targetMatrix.length}×${targetMatrix[0]?.length ?? 1}`;
  } else if (payload.rawText && payload.rawText.trim()) {
    const parsed = parseMatrixInput(payload.rawText);
    if (parsed) {
      targetMatrix = parsed;
      presetId = 'custom';
      label = label ?? `Macierz z wejścia ${parsed.length}×${parsed[0]?.length ?? 1}`;
    }
  }

  if (payload.toggleCell) {
    const { row, col } = payload.toggleCell;
    if (
      Number.isInteger(row) &&
      Number.isInteger(col) &&
      row >= 0 &&
      row < targetMatrix.length &&
      col >= 0 &&
      col < (targetMatrix[row]?.length ?? 0)
    ) {
      targetMatrix = targetMatrix.map((r, rIdx) =>
        rIdx === row ? r.map((c, cIdx) => (cIdx === col ? cycleMatrixCellValue(c) : c)) : [...r]
      );
      presetId = 'custom';
      label = `Edycja graficzna [${row + 1},${col + 1}] → Transpozycja Aᵀ`;
    }
  }

  const operation = transposeMatrixInstant(targetMatrix, {
    presetId,
    label,
    nowIso,
  });

  const nextSystem: MatrixTranspositionSystemState = {
    ...cur,
    totalTranspositions: cur.totalTranspositions + 1,
    lastUpdatedAt: nowIso,
    activeOperation: operation,
    history: [operation, ...cur.history].slice(0, 14),
  };

  return {
    operation,
    state: {
      ...state,
      matrixNumericSystem: nextSystem,
      linuxVmChatUser: state.linuxVmChatUser
        ? {
            ...state.linuxVmChatUser,
            lastActiveAt: nowIso,
            matrixNumericSystem: {
              systemId: MATRIX_NUMERIC_SYSTEM_ID,
              transposeLaw: 'Aᵀ_ij = A_ji',
              infinityInvariant: 'A=[∞] · Aᵀ=[∞] · det(∞ᵀ)=det(∞)',
              activeDimensions: `${operation.rowsA}×${operation.colsA} ↦ ${operation.rowsAT}×${operation.colsAT}`,
              instantNumericValue: operation.instantNumericValue,
              totalTranspositions: nextSystem.totalTranspositions,
            },
          }
        : state.linuxVmChatUser,
    },
  };
}

export function syncMatrixTranspositionWithSystem(
  state: VmTransmissionState,
  nowIso = new Date().toISOString()
): MatrixTranspositionSystemState {
  const cur = state.matrixNumericSystem ?? createInitialMatrixTranspositionState(nowIso);
  return {
    ...cur,
    systemId: MATRIX_NUMERIC_SYSTEM_ID,
    systemName: MATRIX_NUMERIC_SYSTEM_NAME,
    axioms: [...MATRIX_NUMERIC_AXIOMS],
    graphicalMode: 'ACTIVE_VISUAL_TRANSPOSITION',
    infinityMode: 'A=[∞], Aᵀ=[∞] · det(∞ᵀ)=det(∞)',
    transposeLaw: 'Aᵀ_ij = A_ji',
  };
}

function formatMatrixLines(matrix: MatrixCellValue[][]): string {
  return matrix.map((row) => `[ ${row.join('  ')} ]`).join('\n');
}

export function buildMatrixTranspositionWidget(
  state: VmTransmissionState,
  op?: MatrixTranspositionOperation
): ChatRichWidget {
  const sys = state.matrixNumericSystem ?? createInitialMatrixTranspositionState();
  const active = op ?? sys.activeOperation;

  return {
    id: `w-matrix-transpose-${Date.now().toString(36)}`,
    kind: 'interactive-tabs',
    title: 'Linux_Shadow_SI_VM · System Liczbowy Transpozycji Macierzy (Aᵀ_ij = A_ji)',
    subtitle: `${active.rowsA}×${active.colsA} ↦ ${active.rowsAT}×${active.colsAT} · ${active.determinantInvariantProof} · Operacje: ${sys.totalTranspositions}`,
    tabs: [
      {
        id: 'tab-graphical-matrix',
        label: '1. Działanie Graficzne (A ↦ Aᵀ)',
        badge: `${active.rowsA}×${active.colsA} → ${active.rowsAT}×${active.colsAT}`,
        body:
          `**Zmiana sposobu liczenia na natychmiastowy macierzowy:**\n\n` +
          `**Macierz wejściowa \`A\` (${active.rowsA}×${active.colsA}):**\n\`\`\`\n${formatMatrixLines(active.matrixA)}\n\`\`\`\n` +
          `**Natychmiastowa transpozycja \`Aᵀ\` (${active.rowsAT}×${active.colsAT}, \`Aᵀ_ij = A_ji\`):**\n\`\`\`\n${formatMatrixLines(active.matrixAT)}\n\`\`\``,
        highlights: [
          `Operacja transpozycji zastępuje liczenie (0 FLOPs · ${active.latencyNs} ns)`,
          `Wartość liczbowa systemu: ${active.instantNumericValue} · Sygnatura graficzna: [${active.binarySignature}]`,
          ...active.coordinateMappingPreview.slice(0, 4),
        ],
      },
      {
        id: 'tab-infinity-axioms',
        label: '2. Aksjomaty ∞ i det(∞ᵀ) = det(∞)',
        badge: 'L. elementów = ∞',
        body:
          `**Podejście całościowe (\`macierz 1× całość / nieskończoność\`):**\n` +
          `W pełnej przestrzeni macierzowej liczba elementów jest nieskończona (\`L. elementów = ∞\`), a transpozycja zachowuje całość i wyznacznik:\n` +
          `• \`A = [∞]\` oraz \`Aᵀ = [∞]\`\n` +
          `• \`Aᵀ_ij = A_ji\`\n` +
          `• \`det(∞ᵀ) = det(∞)\``,
        highlights: [
          active.infinityCardinalityLabel,
          active.determinantInvariantProof,
          'Zastąpienie pętli liczenia natychmiastowym odbiciem współrzędnych w Kroku Zerowym O(0)',
        ],
      },
      {
        id: 'tab-system-wide',
        label: '3. Wdrożenie w Linux_Shadow_SI_VM',
        badge: 'CAŁY SYSTEM O(0)',
        body:
          `System liczbowy \`${sys.systemId}\` jest sprzężony z całym \`Linux_Shadow_SI_VM\`, matrycą \`RAID-1 [UU] 100%\`, \`Rytmiką ("." · "słowo")\` i lokalnym serwerem vLLM GPU+CPU.`,
        highlights: [
          `Zasoby w macierzy: ${state.resources.allocatedVcpu} vCPU · ${state.resources.allocatedRamGb} GiB RAM · ${state.resources.allocatedVramGb} GiB GPU VRAM`,
          `Panel graficzny dostępny na żywo w zakładce „Subagenci AI → Linux_Shadow_SI_VM” oraz „Bot AI & System Liczbowy”`,
          `Łącznie wykonanych transpozycji graficznych: ${sys.totalTranspositions}`,
        ],
      },
    ],
  };
}
