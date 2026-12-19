import type {
  SmartParkingAllocationState,
  SmartParkingSpot,
  SmartParkingSpotKind,
  SmartParkingSpotStatus,
} from '../types/transmission';

function formatAddressHex(index: number): string {
  const hex = index.toString(16).toUpperCase();
  return `0x${hex.padStart(2, '0')}`;
}

export function resolveSensorStateForSpotStatus(
  status: SmartParkingSpotStatus
): 'green' | 'red' | 'blue' | 'amber' {
  if (status === 'occupied') return 'red';
  if (status === 'reserved_vip') return 'blue';
  if (status === 'transiting') return 'amber';
  return 'green';
}

export function createInitialSmartParkingState(
  totalCpuBays = 32,
  totalRamSlots = 128,
  nowIso = new Date().toISOString()
): SmartParkingAllocationState {
  // 1. Initialize CPU Parking Bays (P-CPU-01 .. P-CPU-32)
  const cpuBays: SmartParkingSpot[] = [];

  for (let i = 0; i < totalCpuBays; i++) {
    const bayNum = i + 1;
    const padNum = bayNum.toString().padStart(2, '0');
    const id = `P-CPU-${padNum}`;
    const addressHex = formatAddressHex(i);

    let status: SmartParkingSpotStatus = 'free';
    let occupantPid: number | undefined;
    let occupantName: string | undefined;
    let sector = `Sektor ${Math.floor(i / 8)} (vCPU Deck A)`;
    let loadPercent = 0;
    let temperatureC = 38 + (i % 5);
    let notes = 'Dostępne wolne miejsce parkingowe vCPU';

    if (i < 4) {
      status = 'occupied';
      occupantPid = 101;
      occupantName = 'Linux_Shadow_Kernel [PID 101] · Tożsamość x=0';
      loadPercent = 42 + i * 4;
      temperatureC = 52 + i;
      notes = 'Jądro Linux_Shadow_SI_VM w pełnej tożsamości z systemem';
    } else if (i < 8) {
      status = 'occupied';
      occupantPid = 204;
      occupantName = 'A97-Omega-Inference [PID 204] · Zero Statystyki';
      loadPercent = 35 + i * 3;
      temperatureC = 49 + i;
      notes = 'Dedykowany procesor wnioskowania relacyjnego Algebry 97';
    } else if (i < 12) {
      status = 'occupied';
      occupantPid = 308;
      occupantName = 'Shadow-8-Omega [PID 308] · Magistrala 8-bitowa';
      loadPercent = 28 + i * 2;
      temperatureC = 46 + i;
      notes = 'Deterministyczna 8-bitowa jednostka wykonawcza (R0..R7)';
    } else if (i < 16) {
      status = 'occupied';
      occupantPid = 412;
      occupantName = 'UE5-120fps-Streamer [PID 412] · 1080p 120Hz';
      loadPercent = 64 + (i % 4) * 5;
      temperatureC = 56 + i;
      notes = 'Generator klatek wideo 120 FPS dla widoku pokładu Mitek_1';
    } else if (i < 18) {
      status = 'occupied';
      occupantPid = 519;
      occupantName = 'Hamachi-Spherical-Mesh [PID 519] · Topologia 0D';
      loadPercent = 22;
      temperatureC = 44;
      notes = 'Sieć sferyczna punktu bezwymiarowego (pełna łączność 360°)';
    } else if (i < 20) {
      status = 'occupied';
      occupantPid = 624;
      occupantName = 'Lucy-01-HyperBridge [PID 624] · Tunel Hybrydowy';
      loadPercent = 25;
      temperatureC = 45;
      notes = 'Most komunikacyjny Lucy_01..10000 ze statkiem flagowym';
    } else if (i < 24) {
      status = 'reserved_vip';
      occupantName = 'ZAREZERWOWANE VIP (Operator Mateusz Mitek / Burst Reserve)';
      loadPercent = 0;
      temperatureC = 40;
      notes = 'Rezerwa VIP dla nadrzędnego operatora i skoków mocy obliczeniowej';
    } else {
      status = 'free';
      occupantName = undefined;
      loadPercent = 0;
      temperatureC = 37 + (i % 3);
      notes = 'Miejsce wolne — sensor optyczny gotowy do natychmiastowej alokacji';
    }

    const sensorState = resolveSensorStateForSpotStatus(status);

    cpuBays.push({
      id,
      index: i,
      kind: 'cpu_bay',
      sector,
      addressHex,
      status,
      occupantPid,
      occupantName,
      vcpuCoreId: i,
      sensorState,
      sensorPingMs: 0.12 + (i % 4) * 0.03,
      parkedAt: status !== 'free' ? nowIso : undefined,
      dwellTimeSec: status !== 'free' ? 1240 + i * 60 : 0,
      temperatureC,
      loadPercent,
      notes,
    });
  }

  // 2. Initialize RAM Memory Slots (P-RAM-001 .. P-RAM-128, each slot = 1 GiB)
  const ramSlots: SmartParkingSpot[] = [];

  for (let i = 0; i < totalRamSlots; i++) {
    const slotNum = i + 1;
    const padNum = slotNum.toString().padStart(3, '0');
    const id = `P-RAM-${padNum}`;
    const addressHex = formatAddressHex(i);

    let status: SmartParkingSpotStatus = 'free';
    let occupantPid: number | undefined;
    let occupantName: string | undefined;
    const deckSectorIndex = Math.floor(i / 16);
    let sector = `Deck RAM Sektor ${deckSectorIndex} (${formatAddressHex(deckSectorIndex * 16)}..${formatAddressHex((deckSectorIndex + 1) * 16 - 1)})`;
    let allocatedSizeMb = 1024;
    let notes = 'Wolny blok pamięci RAM (1024 MiB)';

    if (i < 16) {
      status = 'occupied';
      occupantPid = 101;
      occupantName = 'Kernel & 8-bit Root (Tożsamość x=0)';
      notes = 'Nierozłączne struktury jądra Linux_Shadow_SI_VM i tablice 8-bitowe';
    } else if (i < 48) {
      status = 'occupied';
      occupantPid = 204;
      occupantName = 'A97-Omega Non-Statistical Weights & Memory';
      notes = 'Struktury relacyjne Algebry 97, Operatora 8 i UIO bez wag statystycznych';
    } else if (i < 72) {
      status = 'occupied';
      occupantPid = 308;
      occupantName = 'vLLM GPU+CPU Hybrid Cache & Offload';
      notes = 'Przestrzeń robocza dla lokalnego serwera vLLM GPU+CPU';
    } else if (i < 88) {
      status = 'occupied';
      occupantPid = 412;
      occupantName = 'UE5 Nanite/Lumen 120fps Framebuffer';
      notes = 'Bufor potrójny klatek wideo 1080p 120 FPS';
    } else if (i < 96) {
      status = 'occupied';
      occupantPid = 519;
      occupantName = 'Spherical Hamachi Mesh 0D Packet Buffers';
      notes = 'Transmisja binarnego sygnału cyfrowego i impulsów rzeczywistych';
    } else if (i < 104) {
      status = 'reserved_vip';
      occupantName = 'ZAREZERWOWANE VIP (Skarbiec QVAULT-2.0 & Operator)';
      notes = 'Dedykowana przestrzeń chroniona szyfrowaniem kwantowym';
    } else {
      status = 'free';
      occupantName = undefined;
      notes = 'Wolne miejsce parkingowe RAM — natychmiastowy przydział zerolagowy';
    }

    const sensorState = resolveSensorStateForSpotStatus(status);

    ramSlots.push({
      id,
      index: i,
      kind: 'ram_slot',
      sector,
      addressHex,
      status,
      occupantPid,
      occupantName,
      allocatedSizeMb,
      sensorState,
      sensorPingMs: 0.08 + (i % 6) * 0.02,
      parkedAt: status !== 'free' ? nowIso : undefined,
      dwellTimeSec: status !== 'free' ? 2400 + i * 30 : 0,
      temperatureC: 41 + (i % 4),
      loadPercent: status === 'occupied' ? 70 + (i % 25) : 0,
      notes,
    });
  }

  return recomputeParkingMetrics({
    enabled: true,
    algorithm: 'smart_earth_valet',
    totalCpuBays,
    totalRamSlots,
    occupiedCpuBays: 0,
    freeCpuBays: 0,
    reservedCpuBays: 0,
    occupiedRamSlots: 0,
    freeRamSlots: 0,
    reservedRamSlots: 0,
    overallOccupancyPercent: 0,
    fragmentationPercent: 0,
    sensorMatrixActive: true,
    lastDefragAt: nowIso,
    smartGuidanceMessage: '',
    cpuBays,
    ramSlots,
  });
}

export function recomputeParkingMetrics(
  state: SmartParkingAllocationState
): SmartParkingAllocationState {
  const occupiedCpu = state.cpuBays.filter((b) => b.status === 'occupied').length;
  const reservedCpu = state.cpuBays.filter((b) => b.status === 'reserved_vip').length;
  const freeCpu = state.cpuBays.filter((b) => b.status === 'free').length;

  const occupiedRam = state.ramSlots.filter((s) => s.status === 'occupied').length;
  const reservedRam = state.ramSlots.filter((s) => s.status === 'reserved_vip').length;
  const freeRam = state.ramSlots.filter((s) => s.status === 'free').length;

  const totalSpots = state.totalCpuBays + state.totalRamSlots;
  const totalOccupiedAndReserved = occupiedCpu + reservedCpu + occupiedRam + reservedRam;
  const overallOccupancyPercent =
    totalSpots > 0 ? Math.round((totalOccupiedAndReserved / totalSpots) * 1000) / 10 : 0;

  // Smart Valet guarantees zero fragmentation when occupied slots are contiguous
  let ramHoles = 0;
  let seenFreeRam = false;
  for (const s of state.ramSlots) {
    if (s.status === 'free') {
      seenFreeRam = true;
    } else if (seenFreeRam && (s.status === 'occupied' || s.status === 'reserved_vip')) {
      ramHoles += 1;
    }
  }
  const fragmentationPercent =
    state.ramSlots.length > 0 ? Math.min(100, Math.round((ramHoles / state.ramSlots.length) * 100)) : 0;

  const smartGuidanceMessage =
    `SMART EARTH PARKING GRID (Mitek_1): WOLNE ${freeRam}/${state.totalRamSlots} GiB RAM · ` +
    `WOLNE ${freeCpu}/${state.totalCpuBays} vCPU · Sensory optyczne 100% aktywne · Fragmentacja ${fragmentationPercent.toFixed(1)}%`;

  return {
    ...state,
    occupiedCpuBays: occupiedCpu,
    freeCpuBays: freeCpu,
    reservedCpuBays: reservedCpu,
    occupiedRamSlots: occupiedRam,
    freeRamSlots: freeRam,
    reservedRamSlots: reservedRam,
    overallOccupancyPercent,
    fragmentationPercent,
    smartGuidanceMessage,
  };
}

export function parkProcessInSpot(
  state: SmartParkingAllocationState,
  spotId: string,
  processName: string,
  pid = Math.floor(Math.random() * 800 + 100),
  nowIso = new Date().toISOString()
): { ok: boolean; state: SmartParkingAllocationState; message: string } {
  const isCpu = spotId.startsWith('P-CPU');
  const bays = isCpu ? [...state.cpuBays] : [...state.ramSlots];
  const idx = bays.findIndex((b) => b.id === spotId);

  if (idx === -1) {
    return { ok: false, state, message: `Nie znaleziono stanowiska parkingowego ${spotId}.` };
  }

  const existing = bays[idx];
  if (existing.status === 'occupied') {
    return {
      ok: false,
      state,
      message: `Stanowisko ${spotId} jest już zajęte przez ${existing.occupantName}.`,
    };
  }

  bays[idx] = {
    ...existing,
    status: 'occupied',
    sensorState: 'red',
    occupantPid: pid,
    occupantName: processName,
    parkedAt: nowIso,
    dwellTimeSec: 1,
    loadPercent: isCpu ? 45 : 65,
    notes: `Zaparkowano ${processName} w stanowisku ${spotId}`,
  };

  const nextState: SmartParkingAllocationState = {
    ...state,
    cpuBays: isCpu ? bays : state.cpuBays,
    ramSlots: !isCpu ? bays : state.ramSlots,
  };

  return {
    ok: true,
    state: recomputeParkingMetrics(nextState),
    message: `Pomyślnie zaparkowano ${processName} w stanowisku ${spotId}. Sensor przełączony na ZAJĘTE (Czerwony).`,
  };
}

export function vacateParkingSpot(
  state: SmartParkingAllocationState,
  spotId: string
): { ok: boolean; state: SmartParkingAllocationState; message: string } {
  const isCpu = spotId.startsWith('P-CPU');
  const bays = isCpu ? [...state.cpuBays] : [...state.ramSlots];
  const idx = bays.findIndex((b) => b.id === spotId);

  if (idx === -1) {
    return { ok: false, state, message: `Nie znaleziono stanowiska parkingowego ${spotId}.` };
  }

  const existing = bays[idx];
  if (existing.status === 'free') {
    return { ok: false, state, message: `Stanowisko ${spotId} jest już wolne.` };
  }

  const prevOccupant = existing.occupantName || 'Proces';

  bays[idx] = {
    ...existing,
    status: 'free',
    sensorState: 'green',
    occupantPid: undefined,
    occupantName: undefined,
    parkedAt: undefined,
    dwellTimeSec: 0,
    loadPercent: 0,
    notes: 'Miejsce zwolnione — gotowe do natychmiastowego parkowania',
  };

  const nextState: SmartParkingAllocationState = {
    ...state,
    cpuBays: isCpu ? bays : state.cpuBays,
    ramSlots: !isCpu ? bays : state.ramSlots,
  };

  return {
    ok: true,
    state: recomputeParkingMetrics(nextState),
    message: `Stanowisko ${spotId} zwolnione (poprzednio: ${prevOccupant}). Sensor przełączony na WOLNE (Zielony).`,
  };
}

export function reserveVipParkingSpot(
  state: SmartParkingAllocationState,
  spotId: string,
  note = 'Zarezerwowane VIP dla Tożsamości Linux_Shadow_SI_VM'
): { ok: boolean; state: SmartParkingAllocationState; message: string } {
  const isCpu = spotId.startsWith('P-CPU');
  const bays = isCpu ? [...state.cpuBays] : [...state.ramSlots];
  const idx = bays.findIndex((b) => b.id === spotId);

  if (idx === -1) {
    return { ok: false, state, message: `Nie znaleziono stanowiska parkingowego ${spotId}.` };
  }

  const existing = bays[idx];
  bays[idx] = {
    ...existing,
    status: 'reserved_vip',
    sensorState: 'blue',
    occupantName: note,
    notes: note,
  };

  const nextState: SmartParkingAllocationState = {
    ...state,
    cpuBays: isCpu ? bays : state.cpuBays,
    ramSlots: !isCpu ? bays : state.ramSlots,
  };

  return {
    ok: true,
    state: recomputeParkingMetrics(nextState),
    message: `Stanowisko ${spotId} zostało zarezerwowane jako VIP (Sensor Niebieski).`,
  };
}

export function runSmartValetDefragmentation(
  state: SmartParkingAllocationState,
  nowIso = new Date().toISOString()
): { state: SmartParkingAllocationState; message: string; movedSlotsCount: number } {
  // Sort RAM slots: occupied first, then reserved_vip, then free, preserving stable order
  const occupiedOrVipRam = state.ramSlots.filter(
    (s) => s.status === 'occupied' || s.status === 'reserved_vip'
  );
  const freeRam = state.ramSlots.filter((s) => s.status === 'free');

  let movedCount = 0;
  const newRamSlots: SmartParkingSpot[] = [];

  const combined = [...occupiedOrVipRam, ...freeRam];
  for (let i = 0; i < combined.length; i++) {
    const orig = combined[i];
    const bayNum = i + 1;
    const padNum = bayNum.toString().padStart(3, '0');
    const newId = `P-RAM-${padNum}`;
    const newAddress = formatAddressHex(i);

    if (orig.id !== newId) {
      movedCount += 1;
    }

    newRamSlots.push({
      ...orig,
      id: newId,
      index: i,
      addressHex: newAddress,
      sensorPingMs: 0.05 + (i % 5) * 0.02,
    });
  }

  // Same for CPU bays
  const occupiedOrVipCpu = state.cpuBays.filter(
    (b) => b.status === 'occupied' || b.status === 'reserved_vip'
  );
  const freeCpu = state.cpuBays.filter((b) => b.status === 'free');

  const newCpuBays: SmartParkingSpot[] = [];
  const combinedCpu = [...occupiedOrVipCpu, ...freeCpu];
  for (let i = 0; i < combinedCpu.length; i++) {
    const orig = combinedCpu[i];
    const bayNum = i + 1;
    const padNum = bayNum.toString().padStart(2, '0');
    const newId = `P-CPU-${padNum}`;
    const newAddress = formatAddressHex(i);

    newCpuBays.push({
      ...orig,
      id: newId,
      index: i,
      addressHex: newAddress,
      vcpuCoreId: i,
      sensorPingMs: 0.08 + (i % 4) * 0.02,
    });
  }

  const nextState: SmartParkingAllocationState = {
    ...state,
    cpuBays: newCpuBays,
    ramSlots: newRamSlots,
    lastDefragAt: nowIso,
  };

  const recalculated = recomputeParkingMetrics(nextState);

  return {
    state: recalculated,
    message:
      `Inteligentny Valet zakończył defragmentację parkingu zasobów: przestawiono ${movedCount} bloków RAM. ` +
      `Wszystkie wolne miejsca są zgrupowane w jednolitym bloku (${recalculated.freeRamSlots} GiB RAM, ${recalculated.freeCpuBays} vCPU). Fragmentacja: 0.0%.`,
    movedSlotsCount: movedCount,
  };
}

export function formatParkingReportForChat(state: SmartParkingAllocationState): string {
  const freeCpuList = state.cpuBays
    .filter((b) => b.status === 'free')
    .slice(0, 8)
    .map((b) => b.id)
    .join(', ');
  const occupiedCpuList = state.cpuBays
    .filter((b) => b.status === 'occupied')
    .slice(0, 6)
    .map((b) => `${b.id} (${b.occupantName?.split(' ')[0] ?? 'Zajęte'})`)
    .join(', ');

  const freeRamList = state.ramSlots
    .filter((s) => s.status === 'free')
    .slice(0, 8)
    .map((s) => s.id)
    .join(', ');
  const occupiedRamList = state.ramSlots
    .filter((s) => s.status === 'occupied')
    .slice(0, 6)
    .map((s) => `${s.id} (${s.occupantName?.split(' ')[0] ?? 'Zajęte'})`)
    .join(', ');

  return (
    `🅿️ **Raport Inteligentnego Parkingu RAM i CPU (Smart Earth Parking Grid)**:\n\n` +
    `• **Miejsca vCPU (32 stanowiska)**:\n` +
    `  - 🟢 **Wolne**: ${state.freeCpuBays} stanowisk (np. ${freeCpuList || 'brak'}...)\n` +
    `  - 🔴 **Zajęte**: ${state.occupiedCpuBays} stanowisk (${occupiedCpuList}...)\n` +
    `  - 🔵 **Zarezerwowane VIP**: ${state.reservedCpuBays} stanowisk (Operator Mateusz Mitek & Linux_Shadow_SI_VM)\n\n` +
    `• **Miejsca Pamięci RAM (128 GiB / sloty 1 GiB)**:\n` +
    `  - 🟢 **Wolne**: ${state.freeRamSlots} GiB wolnych (np. ${freeRamList || 'brak'}...)\n` +
    `  - 🔴 **Zajęte**: ${state.occupiedRamSlots} GiB zajętych (${occupiedRamList}...)\n` +
    `  - 🔵 **Zarezerwowane VIP**: ${state.reservedRamSlots} GiB zarezerwowanych\n\n` +
    `• **Wskaźnik obłożenia parkingu**: ${state.overallOccupancyPercent.toFixed(1)}% · **Fragmentacja**: ${state.fragmentationPercent.toFixed(1)}% (Smart Valet aktywny)\n` +
    `• **Sensory ultradźwiękowe / laserowe**: 100% sprawne, każde miejsce ma w czasie rzeczywistym znany status bez niepewności.`
  );
}
