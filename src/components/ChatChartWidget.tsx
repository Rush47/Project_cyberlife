import React, { memo, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { TrendingUp } from 'lucide-react';
import type { ChatRichWidget } from '../types/transmission';

export const ChatChartWidgetInner: React.FC<{
  widget: Extract<ChatRichWidget, { kind: 'chart' }>;
}> = memo(({ widget }) => {
  const [chartMode, setChartMode] = useState<'area' | 'line' | 'bar'>(
    widget.chartType === 'bar' ? 'bar' : 'area'
  );

  const chartData = useMemo(() => {
    const primary = widget.series[0];
    if (!primary) return [];
    return primary.points.map((pt, idx) => {
      const row: Record<string, string | number> = { label: pt.label };
      widget.series.forEach((s) => {
        row[s.label] = s.points[idx]?.value ?? 0;
      });
      return row;
    });
  }, [widget.series]);

  return (
    <div
      data-testid="chat-recharts-widget"
      className="border border-slate-800 bg-[#070a11] p-3.5 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-100">
            <TrendingUp className="w-3.5 h-3.5 text-cyan-400" />
            <span>{widget.title}</span>
          </div>
          <div className="text-[11px] font-mono text-slate-400">{widget.subtitle}</div>
        </div>
        <div className="flex items-center gap-1 text-[11px] font-mono">
          {(
            [
              { id: 'area', label: 'Obszar' },
              { id: 'line', label: 'Linia' },
              { id: 'bar', label: 'Słupki' },
            ] as const
          ).map((mode) => (
            <button
              key={mode.id}
              type="button"
              onClick={() => setChartMode(mode.id)}
              className={`px-2 py-0.5 border cursor-pointer transition-colors ${
                chartMode === mode.id
                  ? 'border-cyan-500 bg-cyan-500/15 text-cyan-200'
                  : 'border-slate-800 bg-[#0b101b] text-slate-400 hover:text-slate-200'
              }`}
            >
              {mode.label}
            </button>
          ))}
        </div>
      </div>

      <div className="w-full h-48 min-w-0">
        <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={160}>
          {chartMode === 'bar' ? (
            <BarChart data={chartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="label" stroke="#94a3b8" tick={{ fontSize: 10 }} />
              <YAxis stroke="#94a3b8" tick={{ fontSize: 10 }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#090d16',
                  borderColor: '#334155',
                  fontSize: '11px',
                  fontFamily: 'monospace',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '11px', fontFamily: 'monospace' }} />
              {widget.series.map((s) => (
                <Bar key={s.label} dataKey={s.label} fill={s.color} radius={[2, 2, 0, 0]} />
              ))}
            </BarChart>
          ) : chartMode === 'line' ? (
            <LineChart data={chartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="label" stroke="#94a3b8" tick={{ fontSize: 10 }} />
              <YAxis stroke="#94a3b8" tick={{ fontSize: 10 }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#090d16',
                  borderColor: '#334155',
                  fontSize: '11px',
                  fontFamily: 'monospace',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '11px', fontFamily: 'monospace' }} />
              {widget.series.map((s) => (
                <Line
                  key={s.label}
                  type="monotone"
                  dataKey={s.label}
                  stroke={s.color}
                  strokeWidth={2}
                  dot={{ r: 3 }}
                  activeDot={{ r: 5 }}
                />
              ))}
            </LineChart>
          ) : (
            <AreaChart data={chartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="label" stroke="#94a3b8" tick={{ fontSize: 10 }} />
              <YAxis stroke="#94a3b8" tick={{ fontSize: 10 }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#090d16',
                  borderColor: '#334155',
                  fontSize: '11px',
                  fontFamily: 'monospace',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '11px', fontFamily: 'monospace' }} />
              {widget.series.map((s) => (
                <Area
                  key={s.label}
                  type="monotone"
                  dataKey={s.label}
                  stroke={s.color}
                  fill={s.color}
                  fillOpacity={0.18}
                  strokeWidth={2}
                />
              ))}
            </AreaChart>
          )}
        </ResponsiveContainer>
      </div>
    </div>
  );
});
ChatChartWidgetInner.displayName = 'ChatChartWidgetInner';
export default ChatChartWidgetInner;
