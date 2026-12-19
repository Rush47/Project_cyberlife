import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  Camera,
  Keyboard,
  Maximize2,
  Minimize2,
  Monitor,
  Pause,
  Play,
  Power,
  RotateCw,
  Send,
  ShieldAlert,
  WifiOff,
} from 'lucide-react';
import { formatUptime, getProfileSpec, QUALITY_PROFILES } from '../core/vmEngine';
import type {
  KeyInputEvent,
  PointerInputEvent,
  StreamQualityProfile,
  Ue5CameraPreset,
  Ue5RenderMode,
  VmPowerAction,
  VmTransmissionState,
} from '../types/transmission';
import type { WsConnectionStatus } from '../hooks/useLiveTransmission';
import { UnrealEngineViewport } from './UnrealEngineViewport';

interface LiveDisplayCanvasProps {
  state: VmTransmissionState;
  wsStatus: WsConnectionStatus;
  rttMs: number | null;
  vncPassword: string;
  onPower: (action: VmPowerAction) => Promise<void>;
  onPointer: (input: PointerInputEvent) => void;
  onKey: (input: KeyInputEvent) => void;
  onQualityChange: (quality: StreamQualityProfile) => Promise<void>;
  onSwitchToNativeWs: () => Promise<void>;
  onRestoreDoubleVpn: () => Promise<void>;
  onCaptureSnapshot: (dataUrl: string, label?: string) => Promise<boolean>;
}

interface RfbClientLike {
  scaleViewport: boolean;
  resizeSession: boolean;
  disconnect: () => void;
  sendCtrlAltDel: () => void;
  addEventListener: (event: string, listener: (ev: Event) => void) => void;
}

function fitCanvasText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (maxWidth <= 12) return '';
  if (ctx.measureText(text).width <= maxWidth) return text;
  const ellipsis = '…';
  let lo = 0;
  let hi = text.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (ctx.measureText(text.slice(0, mid) + ellipsis).width <= maxWidth) {
      lo = mid;
    } else {
      hi = mid - 1;
    }
  }
  return lo > 0 ? text.slice(0, lo) + ellipsis : ellipsis;
}

function getTransportProtocolLabel(mode: VmTransmissionState['endpoint']['transportMode']): string {
  if (mode === 'ue5-pixel-streaming') return 'UE 5.6 Pixel Stream';
  if (mode === 'ws-native') return 'WS Framebuffer';
  return 'noVNC / RFB';
}

function getCompactSecurityLabel(state: VmTransmissionState): string {
  if (state.localLockdown?.active) return 'AIR-GAP · Firewall DROP';
  if (state.doubleVpn.tunnelActive) return 'Double VPN + RAID-1 [UU]';
  return 'KILL SWITCH · Zablokowany';
}

function drawVmDesktop(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  state: VmTransmissionState
): void {
  const { powerState, endpoint, metrics, windows, cursor, consoleLines, activeInputBuffer } = state;
  const spec = getProfileSpec(endpoint.quality);

  // Base framebuffer fill
  ctx.fillStyle = '#06090f';
  ctx.fillRect(0, 0, width, height);

  if (powerState === 'STOPPED') {
    ctx.fillStyle = '#0b1019';
    ctx.fillRect(width * 0.25, height * 0.36, width * 0.5, height * 0.28);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(width * 0.25, height * 0.36, width * 0.5, height * 0.28);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 18px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('BRAK SYGNAŁU WIDEO · VM ZATRZYMANA', width * 0.5, height * 0.48);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '400 13px "JetBrains Mono", monospace';
    ctx.fillText(
      `${endpoint.stationName} / ${endpoint.vmName} — użyj "Uruchom", aby wznowić transmisję`,
      width * 0.5,
      height * 0.54
    );
    ctx.textAlign = 'left';
    return;
  }

  // Top panel ambient telemetry glow
  const topGlow = ctx.createRadialGradient(width * 0.25, 0, 10, width * 0.25, 0, width * 0.6);
  topGlow.addColorStop(0, 'rgba(34, 211, 238, 0.08)');
  topGlow.addColorStop(1, 'rgba(6, 9, 15, 0)');
  ctx.fillStyle = topGlow;
  ctx.fillRect(0, 34, width, height - 34);

  // Subtle precision coordinate grid inside VM desktop
  ctx.strokeStyle = 'rgba(30, 41, 59, 0.42)';
  ctx.lineWidth = 1;
  const step = 48;
  for (let x = step; x < width; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 34);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let y = 34 + step; y < height; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // VM Wayland/XFCE Top Panel
  ctx.fillStyle = '#0c121e';
  ctx.fillRect(0, 0, width, 34);
  const accentBar = ctx.createLinearGradient(0, 33, width, 33);
  accentBar.addColorStop(0, 'rgba(34, 211, 238, 0.55)');
  accentBar.addColorStop(0.5, 'rgba(16, 185, 129, 0.4)');
  accentBar.addColorStop(1, 'rgba(30, 41, 59, 0.85)');
  ctx.fillStyle = accentBar;
  ctx.fillRect(0, 33, width, 1.5);

  ctx.fillStyle = '#22d3ee';
  ctx.fillRect(14, 11, 10, 10);

  ctx.fillStyle = '#f1f5f9';
  ctx.font = '600 12px "JetBrains Mono", monospace';
  ctx.fillText(`${endpoint.stationName} :: ${endpoint.vmName}`, 32, 21);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '400 11px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  const topRight = `IP ${endpoint.ipAddress}  |  UP ${formatUptime(metrics.uptimeSec)}  |  CPU ${metrics.cpuPercent.toFixed(1)}%  |  RAM ${metrics.memUsedGb.toFixed(1)}/${metrics.memTotalGb}G  |  #${metrics.frameSeq}`;
  ctx.fillText(topRight, width - 16, 21);
  ctx.textAlign = 'left';

  // Render authoritative VM desktop windows
  for (const win of windows) {
    const wx = Math.round(win.x * width);
    const wy = Math.round(win.y * height);
    const ww = Math.round(win.w * width);
    const wh = Math.round(win.h * height);

    // Subtle elevation shadow
    ctx.fillStyle = 'rgba(2, 6, 12, 0.65)';
    ctx.fillRect(wx + 4, wy + 5, ww, wh);

    // Window container
    ctx.fillStyle = '#0b101b';
    ctx.fillRect(wx, wy, ww, wh);
    ctx.strokeStyle = win.focused ? 'rgba(34, 211, 238, 0.85)' : '#243247';
    ctx.lineWidth = win.focused ? 1.5 : 1;
    ctx.strokeRect(wx, wy, ww, wh);

    // Window title bar
    ctx.fillStyle = win.focused ? '#121d2f' : '#0f1624';
    ctx.fillRect(wx + 1, wy + 1, ww - 2, 28);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(wx + 1, wy + 29, ww - 2, 1);

    ctx.fillStyle = win.focused ? '#e2e8f0' : '#94a3b8';
    ctx.font = '600 11px "JetBrains Mono", monospace';
    ctx.fillText(win.title, wx + 12, wy + 19);

    ctx.fillStyle = '#64748b';
    ctx.font = '400 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(win.process, wx + ww - 12, wy + 19);
    ctx.textAlign = 'left';

    // Clip window body
    ctx.save();
    ctx.beginPath();
    ctx.rect(wx + 2, wy + 31, ww - 4, wh - 33);
    ctx.clip();

    if (win.id === 'win-tty') {
      ctx.font = '400 11px "JetBrains Mono", monospace';
      const maxTextWidth = ww - 24;
      const wrappedRows: Array<{ color: string; text: string }> = [];

      for (const line of consoleLines.slice(-14)) {
        const color =
          line.stream === 'input'
            ? '#22d3ee'
            : line.stream === 'vllm'
              ? '#a5b4fc'
              : line.stream === 'stderr'
                ? '#fb7185'
                : line.stream === 'system'
                  ? '#fbbf24'
                  : '#cbd5e1';

        const paragraphs = line.text.split(/\r?\n/);
        for (const para of paragraphs) {
          const words = para.split(' ');
          let current = '';
          for (const word of words) {
            const candidate = current ? `${current} ${word}` : word;
            if (ctx.measureText(candidate).width <= maxTextWidth) {
              current = candidate;
            } else {
              if (current) {
                wrappedRows.push({ color, text: current });
              }
              if (ctx.measureText(word).width > maxTextWidth) {
                wrappedRows.push({ color, text: fitCanvasText(ctx, word, maxTextWidth) });
                current = '';
              } else {
                current = word;
              }
            }
          }
          if (current) {
            wrappedRows.push({ color, text: current });
          }
        }
      }

      const maxVisibleRows = Math.max(8, Math.floor((wh - 68) / 17));
      const visibleRows = wrappedRows.slice(-maxVisibleRows);
      let lineY = wy + 48;
      for (const row of visibleRows) {
        ctx.fillStyle = row.color;
        ctx.fillText(row.text, wx + 12, lineY);
        lineY += 17;
      }

      // Live active keyboard input prompt
      const promptY = Math.min(wy + wh - 16, lineY + 6);
      ctx.fillStyle = '#10b981';
      const promptPrefix = `root@${endpoint.vmName}:~# `;
      ctx.fillText(promptPrefix, wx + 12, promptY);
      const promptWidth = ctx.measureText(promptPrefix).width;
      const fittedInput = fitCanvasText(ctx, activeInputBuffer, Math.max(24, maxTextWidth - promptWidth - 12));
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(fittedInput, wx + 12 + promptWidth, promptY);
      const inputWidth = ctx.measureText(fittedInput).width;
      if (metrics.frameSeq % 2 === 0 || powerState === 'PAUSED') {
        ctx.fillStyle = '#06b6d4';
        ctx.fillRect(wx + 14 + promptWidth + inputWidth, promptY - 11, 7, 13);
      }
    } else if (win.id === 'win-encoder') {
      ctx.font = '500 11px "JetBrains Mono", monospace';
      const rows: Array<[string, string]> = [
        ['PROTOKÓŁ', getTransportProtocolLabel(endpoint.transportMode)],
        ['ROZDZIELCZOŚĆ', `${spec.width}×${spec.height}`],
        ['KLATKAŻ / HZ', `${metrics.fps} FPS · ${spec.refreshRateHz ?? spec.targetFps}Hz`],
        ['PRZEPŁYWNOŚĆ', `${metrics.bitrateMbps.toFixed(2)} Mbps`],
        ['UTRATA KLATEK', `${metrics.droppedFrames}`],
        ['OCHRONA', getCompactSecurityLabel(state)],
      ];
      let ry = wy + 52;
      for (const [k, v] of rows) {
        ctx.fillStyle = '#64748b';
        ctx.fillText(k, wx + 14, ry);
        const keyWidth = ctx.measureText(k).width;
        const maxValWidth = Math.max(60, ww - 28 - keyWidth - 14);
        const fittedValue = fitCanvasText(ctx, v, maxValWidth);
        ctx.fillStyle = k === 'OCHRONA' ? '#34d399' : '#e2e8f0';
        ctx.textAlign = 'right';
        ctx.fillText(fittedValue, wx + ww - 14, ry);
        ctx.textAlign = 'left';
        ry += 22;
      }
    } else if (win.id === 'win-kernel') {
      const r = state.resources;
      const bars = [
        {
          label: `CPU (${r.allocatedVcpu} vCPU)`,
          pct: metrics.cpuPercent / 100,
          text: `${metrics.cpuPercent.toFixed(1)}%`,
          color: '#06b6d4',
        },
        {
          label: 'RAM',
          pct: metrics.memUsedGb / Math.max(1, r.allocatedRamGb),
          text: `${metrics.memUsedGb.toFixed(1)} / ${r.allocatedRamGb} GiB`,
          color: '#10b981',
        },
        {
          label: 'VRAM',
          pct: r.allocatedVramGb / Math.max(1, r.hostTotalVramGb),
          text: `${r.allocatedVramGb} / ${r.hostTotalVramGb} GiB`,
          color: '#38bdf8',
        },
      ];
      let by = wy + 52;
      ctx.font = '500 11px "JetBrains Mono", monospace';
      for (const bar of bars) {
        ctx.fillStyle = '#94a3b8';
        ctx.fillText(bar.label, wx + 14, by);
        ctx.fillStyle = '#e2e8f0';
        ctx.textAlign = 'right';
        ctx.fillText(bar.text, wx + ww - 14, by);
        ctx.textAlign = 'left';

        ctx.fillStyle = '#1e293b';
        ctx.fillRect(wx + 14, by + 7, ww - 28, 7);
        ctx.fillStyle = bar.color;
        ctx.fillRect(wx + 14, by + 7, Math.max(4, Math.round((ww - 28) * Math.min(1, bar.pct))), 7);
        by += 36;
      }

      const loadFormatted = metrics.loadAvg.map((v) => Number(v || 0).toFixed(2)).join(' ');
      ctx.fillStyle = '#64748b';
      ctx.fillText(
        fitCanvasText(ctx, `ALLOC ${r.mode.toUpperCase()} · LOAD ${loadFormatted}`, ww - 28),
        wx + 14,
        by + 6
      );

      // Live dual-trace telemetry waveform inside kernel monitor window
      const hist = state.telemetryHistory.slice(-28);
      const chartTop = by + 18;
      const chartH = Math.max(0, wy + wh - chartTop - 12);
      if (hist.length >= 2 && chartH >= 22) {
        const chartX = wx + 14;
        const chartW = ww - 28;
        ctx.fillStyle = '#070b12';
        ctx.fillRect(chartX, chartTop, chartW, chartH);
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
        ctx.lineWidth = 1;
        ctx.strokeRect(chartX, chartTop, chartW, chartH);

        // CPU trace (cyan)
        ctx.beginPath();
        ctx.strokeStyle = '#22d3ee';
        ctx.lineWidth = 1.5;
        hist.forEach((sample, idx) => {
          const px = chartX + (idx / (hist.length - 1)) * chartW;
          const norm = Math.max(0.05, Math.min(0.95, (sample.cpuPercent || 0) / 100));
          const py = chartTop + chartH - norm * (chartH - 6) - 3;
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.stroke();

        // Bitrate trace (emerald)
        const maxRate = Math.max(12, ...hist.map((s) => s.bitrateMbps || 0));
        ctx.beginPath();
        ctx.strokeStyle = '#10b981';
        ctx.lineWidth = 1.2;
        hist.forEach((sample, idx) => {
          const px = chartX + (idx / (hist.length - 1)) * chartW;
          const norm = Math.max(0.05, Math.min(0.95, (sample.bitrateMbps || 0) / maxRate));
          const py = chartTop + chartH - norm * (chartH - 6) - 3;
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  // Subtle authoritative remote pointer crosshair
  const cx = Math.round(cursor.x * width);
  const cy = Math.round(cursor.y * height);
  ctx.strokeStyle = cursor.pressed ? 'rgba(245, 158, 11, 0.9)' : 'rgba(34, 211, 238, 0.65)';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(cx - 6, cy);
  ctx.lineTo(cx + 6, cy);
  ctx.moveTo(cx, cy - 6);
  ctx.lineTo(cx, cy + 6);
  ctx.stroke();

  // Paused overlay banner
  if (powerState === 'PAUSED') {
    ctx.fillStyle = 'rgba(7, 9, 14, 0.68)';
    ctx.fillRect(0, 34, width, height - 34);
    ctx.fillStyle = '#f59e0b';
    ctx.font = '600 16px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('TRANSMISJA WSTRZYMANA · KLATKA ZAMROŻONA', width * 0.5, height * 0.5);
    ctx.textAlign = 'left';
  }
}

export const LiveDisplayCanvas: React.FC<LiveDisplayCanvasProps> = ({
  state,
  wsStatus,
  rttMs,
  vncPassword,
  onPower,
  onPointer,
  onKey,
  onQualityChange,
  onSwitchToNativeWs,
  onRestoreDoubleVpn,
  onCaptureSnapshot,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const novncHostRef = useRef<HTMLDivElement | null>(null);
  const rfbRef = useRef<RfbClientLike | null>(null);
  const lastMoveSentRef = useRef(0);

  const [keyboardCapture, setKeyboardCapture] = useState(false);
  const [expandedStage, setExpandedStage] = useState(false);
  const [ue5RenderMode, setUe5RenderMode] = useState<Ue5RenderMode>('lumen-3d');
  const [ue5CameraPreset, setUe5CameraPreset] = useState<Ue5CameraPreset>('orbital');
  const [novncStatus, setNovncStatus] = useState<'idle' | 'connecting' | 'connected' | 'error'>('idle');
  const [novncError, setNovncError] = useState<string | null>(null);
  const [novncNonce, setNovncNonce] = useState(0);

  const isNovnc = state.endpoint.transportMode === 'novnc-rfb';
  const isUe5Mode = state.endpoint.transportMode === 'ue5-pixel-streaming';
  const showUe53D = isUe5Mode && ue5RenderMode !== 'vm-2d-overlay';
  const spec = getProfileSpec(state.endpoint.quality);

  // Render ws-native or 2D overlay framebuffer onto high-DPI HTML5 canvas
  useEffect(() => {
    if (isNovnc || showUe53D) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const logicalW = 1080;
    const logicalH = 607.5;
    const isMobile = window.innerWidth < 768;
    const targetW = isMobile ? logicalW : spec.width;
    const targetH = isMobile ? Math.round(logicalH) : spec.height;
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    ctx.setTransform(targetW / logicalW, 0, 0, targetH / logicalH, 0, 0);
    drawVmDesktop(ctx, logicalW, logicalH, state);
  }, [isNovnc, showUe53D, spec.height, spec.width, state]);

  // Mount real @novnc/novnc RFB client when user chooses external noVNC/RFB transport
  useEffect(() => {
    if (!isNovnc) {
      if (rfbRef.current) {
        try {
          rfbRef.current.disconnect();
        } catch {
          // ignore cleanup disconnect errors
        }
        rfbRef.current = null;
      }
      setNovncStatus('idle');
      setNovncError(null);
      return;
    }

    let cancelled = false;
    const hostEl = novncHostRef.current;
    if (!hostEl) return;

    setNovncStatus('connecting');
    setNovncError(null);

    import('@novnc/novnc')
      .then((mod) => {
        if (cancelled || !novncHostRef.current) return;
        const RFB = mod.default;
        const client = new RFB(novncHostRef.current, state.endpoint.remoteWsUrl, {
          credentials: vncPassword ? { password: vncPassword } : undefined,
        });
        client.scaleViewport = true;
        client.resizeSession = false;

        client.addEventListener('connect', () => {
          if (!cancelled) {
            setNovncStatus('connected');
            setNovncError(null);
          }
        });
        client.addEventListener('disconnect', () => {
          if (!cancelled) {
            setNovncStatus('error');
            setNovncError(
              `Nie udało się połączyć z zewnętrznym serwerem noVNC (${state.endpoint.remoteWsUrl}). Sprawdź, czy websockify nasłuchuje i czy przeglądarka ma dostęp sieciowy.`
            );
          }
        });

        rfbRef.current = client;
      })
      .catch(() => {
        if (!cancelled) {
          setNovncStatus('error');
          setNovncError('Nie udało się załadować modułu noVNC RFB.');
        }
      });

    return () => {
      cancelled = true;
      if (rfbRef.current) {
        try {
          rfbRef.current.disconnect();
        } catch {
          // ignore
        }
        rfbRef.current = null;
      }
    };
  }, [isNovnc, state.endpoint.remoteWsUrl, vncPassword, novncNonce]);

  // Global keyboard capture listener when enabled in ws-native mode
  useEffect(() => {
    if (!keyboardCapture || isNovnc) return;
    const handleKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        setKeyboardCapture(false);
        return;
      }
      if (ev.key === 'Backspace' || ev.key === 'Enter' || ev.key.length === 1) {
        ev.preventDefault();
        onKey({ key: ev.key, ctrl: ev.ctrlKey, alt: ev.altKey });
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [keyboardCapture, isNovnc, onKey]);

  const handleCanvasPointer = useCallback(
    (ev: React.MouseEvent<HTMLCanvasElement>, kind: 'move' | 'click') => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const now = Date.now();
      if (kind === 'move' && now - lastMoveSentRef.current < 80) {
        return;
      }
      lastMoveSentRef.current = now;
      const rect = canvas.getBoundingClientRect();
      const x = (ev.clientX - rect.left) / Math.max(1, rect.width);
      const y = (ev.clientY - rect.top) / Math.max(1, rect.height);
      onPointer({ x, y, kind });
    },
    [onPointer]
  );

  const handleSnapshot = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');
    await onCaptureSnapshot(dataUrl, `Klatka #${state.metrics.frameSeq}`);
  }, [onCaptureSnapshot, state.metrics.frameSeq]);

  const handleFullscreen = useCallback(() => {
    const el = stageRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {
        setExpandedStage(false);
      });
      return;
    }
    if (expandedStage) {
      setExpandedStage(false);
      return;
    }
    if (typeof el.requestFullscreen === 'function') {
      el.requestFullscreen().catch(() => {
        // Fallback theater mode when Fullscreen API is blocked by iframe policy
        setExpandedStage(true);
      });
    } else {
      setExpandedStage(true);
    }
  }, [expandedStage]);

  useEffect(() => {
    if (!expandedStage) return;
    const onEsc = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        setExpandedStage(false);
      }
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [expandedStage]);

  // Build clean SVG dual-series telemetry polyline coordinates
  const chartPaths = useMemo(() => {
    const samples = state.telemetryHistory.slice(-36);
    if (samples.length < 2) {
      return { cpu: '', bitrate: '' };
    }
    const w = 600;
    const h = 92;
    const maxBitrate = 20;
    const cpuPoints = samples.map((s, idx) => {
      const x = (idx / (samples.length - 1)) * w;
      const y = h - (Math.min(100, Math.max(0, s.cpuPercent)) / 100) * (h - 10) - 5;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });
    const brPoints = samples.map((s, idx) => {
      const x = (idx / (samples.length - 1)) * w;
      const y = h - (Math.min(maxBitrate, Math.max(0, s.bitrateMbps)) / maxBitrate) * (h - 10) - 5;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });
    return { cpu: cpuPoints.join(' '), bitrate: brPoints.join(' ') };
  }, [state.telemetryHistory]);

  const powerLabel =
    state.powerState === 'RUNNING'
      ? 'Aktywna'
      : state.powerState === 'PAUSED'
        ? 'Wstrzymana'
        : state.powerState === 'REBOOTING'
          ? 'Restart'
          : 'Zatrzymana';

  const powerColor =
    state.powerState === 'RUNNING'
      ? 'text-emerald-400'
      : state.powerState === 'PAUSED'
        ? 'text-amber-400'
        : 'text-rose-400';

  const wsBadge =
    wsStatus === 'connected'
      ? { label: 'WS Na żywo', cls: 'text-emerald-400' }
      : wsStatus === 'reconnecting'
        ? { label: 'Synchronizacja HTTP', cls: 'text-amber-400' }
        : { label: 'Łączenie...', cls: 'text-cyan-400' };

  return (
    <div className="space-y-4">
      {/* Control Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-slate-800/80 bg-[#0d1320] px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          {state.powerState === 'RUNNING' ? (
            <button
              type="button"
              onClick={() => onPower('pause')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-700/80 bg-[#131a27] text-slate-200 hover:border-amber-500/60 hover:text-amber-300 transition-colors cursor-pointer"
            >
              <Pause className="w-3.5 h-3.5" />
              Wstrzymaj
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onPower(state.powerState === 'PAUSED' ? 'resume' : 'start')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-emerald-500 text-slate-950 hover:bg-emerald-400 transition-colors cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              {state.powerState === 'PAUSED' ? 'Wznów' : 'Uruchom'}
            </button>
          )}
          <button
            type="button"
            onClick={() => onPower('reboot')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-700/80 bg-[#131a27] text-slate-200 hover:border-cyan-500/60 hover:text-cyan-300 transition-colors cursor-pointer"
          >
            <RotateCw className="w-3.5 h-3.5" />
            Restart VM
          </button>
          <button
            type="button"
            onClick={() => onPower('stop')}
            disabled={state.powerState === 'STOPPED'}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-700/80 bg-[#131a27] text-slate-300 hover:border-rose-500/60 hover:text-rose-300 disabled:opacity-40 transition-colors cursor-pointer"
          >
            <Power className="w-3.5 h-3.5" />
            Zatrzymaj
          </button>
          <span className={`ml-1 text-xs font-mono ${powerColor}`}>
            Stan VM: {powerLabel}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 max-w-full">
          {isUe5Mode && (
            <div
              role="group"
              aria-label="Tryb podglądu systemu"
              className="inline-flex max-w-full flex-wrap rounded-lg border border-slate-800 bg-[#080d16] p-0.5 gap-0.5"
            >
              <button
                type="button"
                onClick={() => setUe5RenderMode('lumen-3d')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-mono transition-colors cursor-pointer whitespace-nowrap ${
                  showUe53D
                    ? 'bg-cyan-400 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Box className="w-3.5 h-3.5" />
                Scena 3D UE 5.6
              </button>
              <button
                type="button"
                onClick={() => setUe5RenderMode('vm-2d-overlay')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-mono transition-colors cursor-pointer whitespace-nowrap ${
                  !showUe53D
                    ? 'bg-cyan-400 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" />
                Ekran VM 2D
              </button>
            </div>
          )}

          <label className="sr-only" htmlFor="quality-select">
            Profil jakości strumienia
          </label>
          <select
            id="quality-select"
            value={state.endpoint.quality}
            onChange={(e) => onQualityChange(e.target.value as StreamQualityProfile)}
            className="max-w-full px-2.5 py-1.5 rounded-lg text-xs font-mono border border-slate-700/80 bg-[#080d16] text-slate-200 focus:border-cyan-500"
          >
            {Object.values(QUALITY_PROFILES).map((q) => (
              <option key={q.id} value={q.id}>
                {q.label}
              </option>
            ))}
          </select>

          {!isNovnc && !showUe53D && (
            <button
              type="button"
              onClick={() => setKeyboardCapture((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                keyboardCapture
                  ? 'border-cyan-500 bg-cyan-500/15 text-cyan-300'
                  : 'border-slate-700/80 bg-[#131a27] text-slate-200 hover:border-slate-500'
              }`}
            >
              <Keyboard className="w-3.5 h-3.5" />
              {keyboardCapture ? 'Klawiatura: AKTYWNA (Esc)' : 'Klawiatura'}
            </button>
          )}

          {isNovnc && (
            <button
              type="button"
              onClick={() => rfbRef.current?.sendCtrlAltDel()}
              disabled={novncStatus !== 'connected'}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-700/80 bg-[#131a27] text-slate-200 hover:border-cyan-500 disabled:opacity-40 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              Ctrl+Alt+Del
            </button>
          )}

          {!isNovnc && !showUe53D && (
            <button
              type="button"
              onClick={handleSnapshot}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-700/80 bg-[#131a27] text-slate-200 hover:border-cyan-500/60 hover:text-cyan-300 transition-colors cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" />
              Zrzut ekranu
            </button>
          )}

          <button
            type="button"
            onClick={handleFullscreen}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-700/80 bg-[#131a27] text-slate-200 hover:border-cyan-500/60 hover:text-cyan-300 transition-colors cursor-pointer"
            aria-label={expandedStage ? 'Zamknij pełny ekran' : 'Pełny ekran'}
          >
            {expandedStage ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            {expandedStage ? 'Zamknij' : 'Pełny ekran'}
          </button>
        </div>
      </div>

      {/* Asymmetric Split Console: Live Viewport + Calibrated Telemetry Column */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <div
          ref={stageRef}
          className={
            expandedStage
              ? 'fixed inset-0 z-50 bg-[#050810] p-2.5 sm:p-5 flex flex-col justify-center overflow-y-auto'
              : 'xl:col-span-9 relative rounded-xl border border-slate-800/90 bg-[#050810] overflow-hidden shadow-xl min-w-0'
          }
        >
          {expandedStage && (
            <div className="mb-3 flex items-center justify-between gap-3">
              <div className="text-xs font-mono text-slate-300">
                <span className="text-cyan-400 font-semibold">{state.endpoint.vmName}</span> ·{' '}
                {showUe53D ? 'Scena 3D UE 5.6' : 'Ekran VM 2D'} · {spec.width}×{spec.height} ·{' '}
                {state.metrics.fps} FPS ({spec.refreshRateHz ?? spec.targetFps}Hz)
              </div>
              <button
                type="button"
                onClick={() => setExpandedStage(false)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono border border-slate-700 bg-[#131a27] text-slate-200 hover:border-cyan-500 hover:text-cyan-300 cursor-pointer"
              >
                <Minimize2 className="w-3.5 h-3.5" />
                Zamknij pełny ekran (Esc)
              </button>
            </div>
          )}

          <div className={expandedStage ? 'w-full max-w-[1440px] mx-auto rounded-xl border border-slate-800 overflow-hidden' : ''}>
            {!state.doubleVpn.tunnelActive && !state.localLockdown?.active ? (
              <div className="aspect-video w-full flex flex-col items-center justify-center p-8 text-center bg-[#07090e]">
                <ShieldAlert className="w-9 h-9 text-rose-400 mb-3" />
                <p className="font-display text-lg font-semibold text-rose-300">
                  TRANSMISJA ZABLOKOWANA · WYMAGANY DOUBLE VPN
                </p>
                <p className="mt-2 max-w-lg text-xs font-mono text-slate-300">
                  {state.doubleVpn.blockReason ||
                    'Klient akceptuje wyłącznie aktywne dwuskokowe połączenie Double VPN (Hop 1 -> Hop 2).'}
                </p>
                <button
                  type="button"
                  onClick={onRestoreDoubleVpn}
                  className="mt-5 px-4 py-2 rounded-lg text-xs font-medium bg-cyan-400 text-slate-950 hover:bg-cyan-300 transition-colors cursor-pointer"
                >
                  Przywróć tunel Double VPN (Hop 1 + Hop 2)
                </button>
              </div>
            ) : showUe53D ? (
              <UnrealEngineViewport
                state={state}
                renderMode={ue5RenderMode}
                cameraPreset={ue5CameraPreset}
                onRenderModeChange={setUe5RenderMode}
                onCameraPresetChange={setUe5CameraPreset}
                onCaptureDataUrl={(dataUrl) => {
                  void onCaptureSnapshot(dataUrl, `UE5 Klatka #${state.metrics.frameSeq}`);
                }}
              />
            ) : !isNovnc ? (
              <div className="relative aspect-video w-full overflow-hidden">
                <canvas
                  ref={canvasRef}
                  data-testid="live-display-canvas"
                  onMouseMove={(e) => handleCanvasPointer(e, 'move')}
                  onClick={(e) => handleCanvasPointer(e, 'click')}
                  className="w-full h-full max-w-full block cursor-crosshair select-none touch-manipulation"
                  aria-label={`Ekran transmisji na żywo ${state.endpoint.vmName}`}
                />
                <div
                  data-testid="live-display-resolution-hud"
                  className="pointer-events-none absolute bottom-2 right-2 sm:bottom-2.5 sm:right-3 rounded-md bg-[#07090e]/85 border border-slate-800 px-2 sm:px-2.5 py-0.5 sm:py-1 text-[10px] sm:text-[11px] font-mono text-slate-300 tabular-nums max-w-[calc(100%-1rem)] truncate"
                >
                  {spec.width}×{spec.height} · {state.metrics.fps} FPS · {spec.refreshRateHz ?? spec.targetFps}Hz · X:{Math.round(state.cursor.x * spec.width)} Y:
                  {Math.round(state.cursor.y * spec.height)}
                </div>
              </div>
            ) : (
              <div className="relative aspect-video w-full bg-[#05070c]">
                <div ref={novncHostRef} className="w-full h-full" />
                {novncStatus !== 'connected' && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-[#07090e]/92">
                    <WifiOff className="w-7 h-7 text-amber-400 mb-3" />
                    <p className="font-display text-base font-semibold text-slate-100">
                      {novncStatus === 'connecting'
                        ? 'Łączenie z serwerem noVNC / RFB...'
                        : 'Zewnętrzny mostek noVNC nie odpowiada'}
                    </p>
                    <p className="mt-1.5 max-w-lg text-xs font-mono text-slate-400">
                      {novncError || state.endpoint.remoteWsUrl}
                    </p>
                    <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => setNovncNonce((n) => n + 1)}
                        className="px-3.5 py-1.5 rounded-lg text-xs font-medium bg-cyan-400 text-slate-950 hover:bg-cyan-300 cursor-pointer"
                      >
                        Ponów połączenie noVNC
                      </button>
                      <button
                        type="button"
                        onClick={onSwitchToNativeWs}
                        className="px-3.5 py-1.5 rounded-lg text-xs font-medium border border-slate-700 bg-[#131a27] text-slate-200 hover:border-slate-500 cursor-pointer"
                      >
                        Przełącz na wbudowany strumień WS
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right Telemetry Column */}
        <aside className="xl:col-span-3 space-y-4">
          <div className="rounded-xl border border-slate-800/80 bg-[#0d1320] divide-y divide-slate-800/80 overflow-hidden">
            <div className="p-4">
              <div className="flex items-center justify-between gap-2 text-[11px] uppercase tracking-wider text-slate-400 font-mono">
                <span>Klatkaż i odświeżanie</span>
                <span className={`normal-case tracking-normal ${wsBadge.cls}`}>{wsBadge.label}</span>
              </div>
              <div className="mt-1 flex items-baseline flex-wrap gap-x-1.5">
                <span className="text-2xl font-mono font-semibold text-slate-100 tabular-nums">
                  {state.metrics.fps} FPS
                </span>
                <span className="text-xs font-mono text-cyan-300 tabular-nums">
                  / {spec.targetFps} FPS · {spec.refreshRateHz ?? spec.targetFps}Hz
                </span>
              </div>
              <div className="mt-1 text-xs font-mono text-slate-400 tabular-nums">
                {spec.width}×{spec.height} · Klatka #{state.metrics.frameSeq} · utracone:{' '}
                {state.metrics.droppedFrames}
              </div>
            </div>

            <div className="p-4">
              <div className="text-[11px] uppercase tracking-wider text-slate-400 font-mono">
                Przepływność łącza
              </div>
              <div className="mt-1 flex items-baseline">
                <span className="text-2xl font-mono font-semibold text-cyan-400 tabular-nums">
                  {state.metrics.bitrateMbps.toFixed(2)}
                </span>
                <span className="ml-1.5 text-xs font-mono text-slate-400">Mbps</span>
              </div>
              <div className="mt-1 text-xs font-mono text-slate-400 tabular-nums">
                RTT: {rttMs !== null ? `${rttMs} ms` : '—'} ·{' '}
                {state.localLockdown?.active
                  ? 'AIR-GAP LOKALNY'
                  : state.doubleVpn.tunnelActive
                    ? 'Double VPN OK'
                    : 'ZABLOKOWANE'}
              </div>
            </div>

            <div className="p-4">
              <div className="text-[11px] uppercase tracking-wider text-slate-400 font-mono">
                Alokacja {state.resources.mode === 'dynamic' ? 'dynamiczna' : 'ręczna'}
              </div>
              <div className="mt-1 flex items-baseline">
                <span className="text-2xl font-mono font-semibold text-emerald-400 tabular-nums">
                  {state.metrics.cpuPercent.toFixed(1)}
                </span>
                <span className="ml-1 text-xs font-mono text-slate-400">
                  % ({state.resources.allocatedVcpu} vCPU)
                </span>
              </div>
              <div className="mt-2 h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-emerald-400 transition-all duration-300"
                  style={{ width: `${Math.min(100, Math.max(4, state.metrics.cpuPercent))}%` }}
                />
              </div>
              <div className="mt-2 text-xs font-mono text-slate-400 tabular-nums">
                RAM {state.metrics.memUsedGb.toFixed(1)}/{state.resources.allocatedRamGb} GiB ·
                VRAM {state.resources.allocatedVramGb} GiB
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-800/80 bg-[#0d1320] p-4">
            <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 mb-2">
              <span className="uppercase tracking-wider">Telemetria na żywo</span>
              <span className="flex items-center gap-2.5">
                <span className="text-cyan-400">― CPU</span>
                <span className="text-emerald-400">― Mbps</span>
              </span>
            </div>
            <svg
              viewBox="0 0 600 92"
              className="w-full h-[92px] overflow-visible"
              role="img"
              aria-label="Wykres obciążenia CPU i przepływności transmisji na żywo"
            >
              <line x1="0" y1="23" x2="600" y2="23" stroke="#1e293b" strokeWidth="1" />
              <line x1="0" y1="46" x2="600" y2="46" stroke="#1e293b" strokeWidth="1" />
              <line x1="0" y1="69" x2="600" y2="69" stroke="#1e293b" strokeWidth="1" />
              {chartPaths.bitrate && (
                <polyline
                  fill="none"
                  stroke="#10b981"
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                  points={chartPaths.bitrate}
                />
              )}
              {chartPaths.cpu && (
                <polyline
                  fill="none"
                  stroke="#06b6d4"
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                  points={chartPaths.cpu}
                />
              )}
            </svg>
          </div>
        </aside>
      </div>
    </div>
  );
};
