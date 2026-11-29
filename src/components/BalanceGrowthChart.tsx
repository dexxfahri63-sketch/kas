import { useMemo } from 'react';
import { TrendingDown, TrendingUp } from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BalanceHistoryPoint, Transaction } from '../types/kas';
import { buildBalanceHistorySeries, formatDateId, formatRupiah } from '../utils/kasLogic';
import { WordRevealTitle } from './WordRevealTitle';

interface BalanceGrowthChartProps {
  transactions: Transaction[];
  hasWatermark?: boolean;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload?: BalanceHistoryPoint }>;
}

function BalanceChartTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload;
  if (!point) return null;

  const isPositive = point.delta >= 0;

  return (
    <div className="max-w-[260px] rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-900 shadow-lg">
      <p className="font-mono-tabular text-[11px] font-semibold text-slate-500">
        {formatDateId(point.date)}
      </p>
      <p className="mt-0.5 font-medium leading-snug">{point.description}</p>
      <div className="mt-2 flex items-center justify-between gap-4 border-t border-slate-100 pt-1.5">
        <span
          className={`font-mono-tabular font-semibold ${
            isPositive ? 'text-emerald-700' : 'text-red-600'
          }`}
        >
          {isPositive ? '+' : ''}
          {formatRupiah(point.delta)}
        </span>
        <span className="font-mono-tabular font-bold text-slate-900">
          Saldo: {formatRupiah(point.balance)}
        </span>
      </div>
    </div>
  );
}

function formatAxisRupiah(value: number): string {
  if (Math.abs(value) >= 1000000) {
    return `${(value / 1000000).toFixed(1)}jt`;
  }
  if (Math.abs(value) >= 1000) {
    return `${Math.round(value / 1000)}rb`;
  }
  return String(value);
}

export function BalanceGrowthChart({
  transactions,
  hasWatermark = false,
}: BalanceGrowthChartProps) {
  const series = useMemo(() => buildBalanceHistorySeries(transactions), [transactions]);

  const cardSurfaceClass = hasWatermark
    ? 'border-slate-200/90 bg-white/90 shadow-[0_1px_3px_rgba(15,23,42,0.04)]'
    : 'border-slate-200/90 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.04)]';

  if (series.length === 0) {
    return (
      <div
        data-testid="recharts-balance-chart"
        className={`print-card flex h-full min-h-[260px] flex-col items-center justify-center rounded-2xl border p-6 text-center text-slate-900 ${cardSurfaceClass}`}
      >
        <p className="text-sm font-semibold">
          Belum ada data transaksi untuk grafik pertumbuhan saldo.
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Grafik akan terbentuk otomatis setelah pemasukan atau pengeluaran dicatat.
        </p>
      </div>
    );
  }

  const firstPoint = series[0];
  const latestPoint = series[series.length - 1];
  const isOverallUp = latestPoint.balance >= firstPoint.balance;
  const gridColor = '#E2E8F0';
  const tickColor = '#64748B';
  const lineStroke = '#059669';

  return (
    <div
      data-testid="balance-growth-chart"
      className={`print-card flex h-full flex-col justify-between rounded-2xl border p-5 text-slate-900 ${cardSurfaceClass}`}
    >
      {/* Header + Latest Balance Summary */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <WordRevealTitle as="h2" text="Grafik Pertumbuhan Saldo Kas" className="text-sm font-bold text-slate-900" />
            <span
              className={`inline-flex items-center gap-1 text-xs font-semibold ${
                isOverallUp ? 'text-emerald-700' : 'text-red-600'
              }`}
            >
              {isOverallUp ? (
                <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <TrendingDown className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{series.length} titik</span>
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            <span className="font-mono-tabular font-semibold text-slate-700">
              {formatDateId(latestPoint.date)}
            </span>
            {' · '}
            <span className="truncate">{latestPoint.description}</span>
          </p>
        </div>

        <div className="text-left sm:text-right shrink-0">
          <p className="font-mono-tabular text-base font-bold text-emerald-800">
            {formatRupiah(latestPoint.balance)}
          </p>
          <p
            className={`font-mono-tabular text-[11px] font-semibold ${
              latestPoint.delta >= 0 ? 'text-emerald-600' : 'text-red-600'
            }`}
          >
            {latestPoint.delta >= 0 ? '+' : ''}
            {formatRupiah(latestPoint.delta)}
          </p>
        </div>
      </div>

      {/* Recharts Line Chart */}
      <div
        data-testid="recharts-balance-chart"
        className="mt-3 h-[230px] w-full min-w-0"
        role="region"
        aria-label="Grafik garis pertumbuhan saldo kas kelas dari waktu ke waktu"
      >
        <ResponsiveContainer width="100%" height={230} minWidth={0}>
          <LineChart data={series} margin={{ top: 10, right: 12, left: 0, bottom: 4 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fill: tickColor, fontSize: 11, fontWeight: 500, fontFamily: 'Plus Jakarta Sans, sans-serif' }}
              axisLine={{ stroke: gridColor }}
              tickLine={false}
              minTickGap={24}
            />
            <YAxis
              tickFormatter={formatAxisRupiah}
              tick={{ fill: tickColor, fontSize: 11, fontWeight: 500, fontFamily: 'Plus Jakarta Sans, sans-serif' }}
              axisLine={false}
              tickLine={false}
              width={48}
            />
            <ReferenceLine y={0} stroke={gridColor} strokeDasharray="2 2" />
            <Tooltip
              content={<BalanceChartTooltip />}
              cursor={{ stroke: '#34D399', strokeWidth: 1, strokeDasharray: '3 3' }}
            />
            <Line
              type="monotone"
              dataKey="balance"
              name="Saldo Kas"
              stroke={lineStroke}
              strokeWidth={2.5}
              isAnimationActive={false}
              dot={(props) => {
                const { cx, cy, payload, index } = props;
                if (typeof cx !== 'number' || typeof cy !== 'number') {
                  return <g key={`empty-${index}`} />;
                }
                const delta = (payload as BalanceHistoryPoint | undefined)?.delta ?? 0;
                const fill = delta >= 0 ? '#059669' : '#DC2626';
                return (
                  <circle
                    key={(payload as BalanceHistoryPoint | undefined)?.id || `dot-${index}`}
                    cx={cx}
                    cy={cy}
                    r={4}
                    fill={fill}
                    stroke="#ffffff"
                    strokeWidth={2}
                  />
                );
              }}
              activeDot={{
                r: 6,
                fill: '#047857',
                stroke: '#ffffff',
                strokeWidth: 2,
              }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
