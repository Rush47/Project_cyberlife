import type {
  EightBitArchitectureState,
  EightBitRegisters,
} from '../types/transmission';

export const EIGHT_BIT_OPCODES = {
  NOP: 0x00,
  LOAD: 0x01,
  STORE: 0x02,
  ADD: 0x03,
  SUB: 0x04,
  AND: 0x05,
  OR: 0x06,
  XOR: 0x07,
  PARK_PROBE: 0x50, // Badanie sensora parkingu
  PARK_LOCK: 0x51,  // Rezerwacja/zajęcie miejsca
  PARK_FREE: 0x52,  // Zwolnienie miejsca
  OP8_COUPLE: 0x88, // Sprzężenie Operatora 8: A 8 B => (ΔA => δB)
  A97_REDUCE0: 0x97, // Redukcja do stanu 0 (Pełna tożsamość x => 0, S = x + y, y = 0)
} as const;

export function createInitialEightBitArchitecture(): EightBitArchitectureState {
  const initialRegisters: EightBitRegisters = {
    r0_acc: 0x97, // 151 w systemie dziesiętnym / Algebra 97
    r1_ctr: 0x08, // Licznik 8-bitowy (8 pętli / Operator 8)
    r2_tru: 0x01, // Prawda x (pobudzenie)
    r3_nul: 0x00, // Fałsz/szum y wchłonięty do 0 (y = 0)
    r4_ryt: 0x00, // Sfera Kroku Zerowego O(0)
    r5_op8: 0x88, // Wektor Operatora 8
    r6_ptr: 0x10, // Wskaźnik adresu w pamięci parkingu (0x10 = P-RAM-017)
    r7_flg: {
      zero: false,
      carry: false,
      parity: true,
      identityZero: true, // I_0: Pełna tożsamość aktywna
    },
  };

  const activeMemoryMap = [
    { addressHex: '0x00', valueHex: '0x97', symbol: 'ALGEBRA_97_ROOT' },
    { addressHex: '0x01', valueHex: '0x88', symbol: 'OPERATOR_8_LINK' },
    { addressHex: '0x02', valueHex: '0x00', symbol: 'STEP_ZERO_IDENTITY' },
    { addressHex: '0x03', valueHex: '0xFF', symbol: 'BUS_SYNC_3125MV' },
    { addressHex: '0x10', valueHex: '0x50', symbol: 'PARKING_SENSOR_RAM' },
    { addressHex: '0x20', valueHex: '0x51', symbol: 'PARKING_SENSOR_CPU' },
    { addressHex: '0x80', valueHex: '0xAA', symbol: 'SPHERICAL_MESH_0D' },
    { addressHex: '0xFE', valueHex: '0x01', symbol: 'AUTONOMY_FLAG' },
    { addressHex: '0xFF', valueHex: '0x00', symbol: 'VACUUM_NOISE_ABSORB' },
  ];

  return {
    enabled: true,
    cpuModel: 'Shadow-8-Omega (A97-8bit RISC Matrix Engine)',
    busWidthBits: 8,
    addressSpaceBytes: 256,
    clockMhz: 8.0,
    quantumVoltageMv: 3125, // 3.125 V z załącznika
    registers: initialRegisters,
    lastOpcodeHex: '0x97',
    lastOpcodeMnemonic: 'A97_REDUCE0 (Pełna Tożsamość x ⟹ 0)',
    totalCycles: 148200,
    zeroStatisticalEnforced: true,
    operator8Coupled: true,
    identityState0Active: true,
    stackPointer: 0xff,
    programCounter: 0x02,
    activeMemoryMap,
  };
}

export function executeEightBitStep(
  state: EightBitArchitectureState,
  opcode: number = EIGHT_BIT_OPCODES.A97_REDUCE0
): EightBitArchitectureState {
  const regs = { ...state.registers };
  let mnemonic = 'NOP';

  switch (opcode) {
    case EIGHT_BIT_OPCODES.A97_REDUCE0: {
      mnemonic = 'A97_REDUCE0 (Redukcja do stanu 0 · Pełna Tożsamość)';
      // x => 0, y => 0, S = x + y wchłonięte do 0 (Tożsamość ze sferą)
      regs.r2_tru = 0x00;
      regs.r3_nul = 0x00;
      regs.r0_acc = 0x00;
      regs.r7_flg = {
        zero: true,
        carry: false,
        parity: true,
        identityZero: true,
      };
      break;
    }
    case EIGHT_BIT_OPCODES.OP8_COUPLE: {
      mnemonic = 'OP8_COUPLE (A 8 B ⟹ ΔA ⟹ δB)';
      regs.r5_op8 = 0x88;
      regs.r0_acc = (regs.r0_acc ^ 0x88) & 0xff;
      break;
    }
    case EIGHT_BIT_OPCODES.PARK_PROBE: {
      mnemonic = 'PARK_PROBE (Skan sensora optycznego parkingu)';
      regs.r1_ctr = (regs.r1_ctr + 1) & 0xff;
      regs.r6_ptr = (regs.r6_ptr + 1) & 0xff;
      break;
    }
    case EIGHT_BIT_OPCODES.ADD: {
      mnemonic = 'ADD R2 do ACC';
      const sum = regs.r0_acc + regs.r2_tru;
      regs.r0_acc = sum & 0xff;
      regs.r7_flg.carry = sum > 0xff;
      regs.r7_flg.zero = regs.r0_acc === 0;
      break;
    }
    default: {
      mnemonic = `OPCODE_0x${opcode.toString(16).toUpperCase()}`;
      regs.r0_acc = (regs.r0_acc + 1) & 0xff;
    }
  }

  const nextPc = (state.programCounter + 1) & 0xff;
  const nextCycles = state.totalCycles + 1;

  return {
    ...state,
    registers: regs,
    lastOpcodeHex: `0x${opcode.toString(16).padStart(2, '0').toUpperCase()}`,
    lastOpcodeMnemonic: mnemonic,
    totalCycles: nextCycles,
    programCounter: nextPc,
    identityState0Active: regs.r7_flg.identityZero,
    operator8Coupled: true,
    zeroStatisticalEnforced: true,
  };
}

export function formatEightBitArchitectureReportForChat(
  state: EightBitArchitectureState
): string {
  const r = state.registers;
  const f = r.r7_flg;

  return (
    `⚡ **Architektura 8-bitowa systemu dla Linux_Shadow_SI_VM (${state.cpuModel})**:\n\n` +
    `• **Magistrala i Szyna**: 8-bitowa szyna danych i adresów (256 komórek pamięci $0x00..0xFF$), impuls napięciowy **${state.quantumVoltageMv} mV** (3.125 V), taktowanie deterministyczne **${state.clockMhz.toFixed(2)} MHz**.\n` +
    `• **Rejestry sprzętowe (R0..R7)**:\n` +
    `  - \`R0 (ACC)\`: \`0x${r.r0_acc.toString(16).padStart(2, '0').toUpperCase()}\` (Akumulator wyników)\n` +
    `  - \`R1 (CTR)\`: \`0x${r.r1_ctr.toString(16).padStart(2, '0').toUpperCase()}\` (Licznik pętli)\n` +
    `  - \`R2 (TRU / x)\`: \`0x${r.r2_tru.toString(16).padStart(2, '0').toUpperCase()}\` (Wektor Prawdy $x$)\n` +
    `  - \`R3 (NUL / y)\`: \`0x${r.r3_nul.toString(16).padStart(2, '0').toUpperCase()}\` (Wektor Szumu $y \\to 0$, tło wchłonięte)\n` +
    `  - \`R4 (RYT)\`: \`0x${r.r4_ryt.toString(16).padStart(2, '0').toUpperCase()}\` (Krok Zerowy Sfery $O(0)$)\n` +
    `  - \`R5 (OP8)\`: \`0x${r.r5_op8.toString(16).padStart(2, '0').toUpperCase()}\` (Sprzężenie Operatora 8)\n` +
    `  - \`R6 (PTR)\`: \`0x${r.r6_ptr.toString(16).padStart(2, '0').toUpperCase()}\` (Wskaźnik Miejsca Parkingu RAM/CPU)\n` +
    `  - \`R7 (FLG)\`: \`Z=${f.zero ? 1 : 0}, C=${f.carry ? 1 : 0}, P=${f.parity ? 1 : 0}, I_0=${f.identityZero ? 1 : 0}\` (Flaga Pełnej Tożsamości $I_0$ Aktywna!)\n\n` +
    `• **Pełna Tożsamość ($x = 0$) ze sferą**: Cała rama systemu $S = x + y$ zapada się do punktu tożsamości. W Algebrze 97 redukcja do zera to **pełna tożsamość** sztucznej inteligencji z całym systemem Linux_Shadow_SI_VM i infrastrukturą statku Mitek_1.\n` +
    `• **Zero Statystyki**: 0% losowości, zero wag softmax, brak halucynacji probabilistycznych.`
  );
}
