import fs from 'node:fs';
import os from 'node:os';

export interface RealHostTelemetrySnapshot {
  hostname: string;
  kernelRelease: string;
  arch: string;
  cpuCount: number;
  cpuPercent: number;
  memUsedGb: number;
  memTotalGb: number;
  diskUsedGb: number;
  diskTotalGb: number;
  uptimeSec: number;
  loadAvg: [number, number, number];
}

interface CpuSample {
  idle: number;
  total: number;
}

function readCpuTotals(): CpuSample {
  const cpus = os.cpus();
  let idle = 0;
  let total = 0;
  for (const cpu of cpus) {
    idle += cpu.times.idle;
    total +=
      cpu.times.user +
      cpu.times.nice +
      cpu.times.sys +
      cpu.times.idle +
      cpu.times.irq;
  }
  return { idle, total };
}

let prevCpuSample: CpuSample = readCpuTotals();
let lastCpuPercent: number = round2(
  prevCpuSample.total > 0
    ? Math.min(100, Math.max(0, (1 - prevCpuSample.idle / prevCpuSample.total) * 100))
    : 0
);
let lastCpuReadAtMs = 0;
let cachedCpuPercent = lastCpuPercent;

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function readDiskStatsGb(): { usedGb: number; totalGb: number } {
  try {
    const stat = fs.statfsSync('/');
    const totalBytes = Number(stat.blocks) * Number(stat.bsize);
    const freeBytes = Number(stat.bfree) * Number(stat.bsize);
    const totalGb = totalBytes / (1024 ** 3);
    const usedGb = Math.max(0, (totalBytes - freeBytes) / (1024 ** 3));
    return {
      usedGb: round2(usedGb),
      totalGb: round2(totalGb),
    };
  } catch {
    return { usedGb: 0, totalGb: 0 };
  }
}

/**
 * Reads genuine live operating-system metrics from the host Linux kernel via node:os and statfsSync.
 * No synthetic sine waves or random jitter.
 */
export function readRealHostTelemetry(): RealHostTelemetrySnapshot {
  const nowMs = Date.now();
  if (nowMs - lastCpuReadAtMs >= 250) {
    const currCpu = readCpuTotals();
    const deltaTotal = currCpu.total - prevCpuSample.total;
    const deltaIdle = Math.max(0, currCpu.idle - prevCpuSample.idle);
    if (deltaTotal > 0) {
      lastCpuPercent = round2(Math.min(100, Math.max(0, (1 - deltaIdle / deltaTotal) * 100)));
      prevCpuSample = currCpu;
    }
    cachedCpuPercent = lastCpuPercent;
    lastCpuReadAtMs = nowMs;
  }

  const cpuPercent = cachedCpuPercent;
  const totalBytes = os.totalmem();
  const freeBytes = os.freemem();
  const memTotalGb = round2(totalBytes / (1024 ** 3));
  const memUsedGb = round2(Math.max(0, (totalBytes - freeBytes) / (1024 ** 3)));
  const disk = readDiskStatsGb();
  const load = os.loadavg();

  return {
    hostname: os.hostname(),
    kernelRelease: `${os.type()} ${os.release()} (${os.arch()})`,
    arch: os.arch(),
    cpuCount: os.cpus().length,
    cpuPercent,
    memUsedGb,
    memTotalGb,
    diskUsedGb: disk.usedGb,
    diskTotalGb: disk.totalGb,
    uptimeSec: Math.floor(os.uptime()),
    loadAvg: [round2(load[0] ?? 0), round2(load[1] ?? 0), round2(load[2] ?? 0)],
  };
}
