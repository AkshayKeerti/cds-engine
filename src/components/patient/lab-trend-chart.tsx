'use client';

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
  ReferenceArea,
  Label,
} from 'recharts';
import { AlertTriangle } from 'lucide-react';
import { NOW_HOUR } from '@/hooks/use-simulation';

interface LabPoint {
  labType: string;
  value: number;
  unit: string;
  timestamp: string;
}

interface Props {
  labs: LabPoint[];
  baselineCreatinine: number;
  currentHour: number;
  fluidBalance?: number;
}

const TIMELINE_HOURS = [0, 8, 12, 16, 18, 24, 32, 40];
const X_TICKS = [0, 8, 16, 24, 32, 40];
const Y_AXIS_WIDTH = 32;
const CHART_RIGHT_MARGIN = 8;

const xAxisProps = {
  dataKey: 'hour' as const,
  type: 'number' as const,
  domain: [0, 40] as [number, number],
  ticks: X_TICKS,
  tickFormatter: (v: number) => `H${v}`,
  tick: { fontSize: 10, fill: '#94a3b8' },
  axisLine: { stroke: '#e2e8f0' },
  tickLine: false,
};

export function LabTrendChart({ labs, baselineCreatinine, currentHour, fluidBalance }: Props) {
  // Build chart data from labs — group by timestamp order
  const timestamps = [...new Set(labs.map((l) => l.timestamp))].sort();

  // Map timestamps to scenario hours based on index
  const hourForIndex = (i: number) => {
    if (i < TIMELINE_HOURS.length) return TIMELINE_HOURS[i];
    return i * 8;
  };

  const chartData = timestamps.map((ts, i) => {
    const hour = hourForIndex(i);
    const point: Record<string, number | string | null> = { hour, hourLabel: `H${hour}` };
    const labsAtTime = labs.filter((l) => l.timestamp === ts);
    for (const lab of labsAtTime) {
      point[lab.labType] = lab.value;
      // Split into recorded vs predicted for certain labs
      if (hour <= NOW_HOUR) {
        point[`${lab.labType}_recorded`] = lab.value;
        point[`${lab.labType}_predicted`] = hour === NOW_HOUR ? lab.value : null;
      } else {
        point[`${lab.labType}_recorded`] = null;
        point[`${lab.labType}_predicted`] = lab.value;
      }
    }
    return point;
  });

  const hasCreatinine = labs.some((l) => l.labType === 'creatinine');
  const hasKegfr = labs.some((l) => l.labType === 'kegfr');
  const hasUrineOutput = labs.some((l) => l.labType === 'urine_output');
  const hasPotassium = labs.some((l) => l.labType === 'potassium');
  // Fallbacks for patients without new lab types
  const hasGfr = !hasKegfr && labs.some((l) => l.labType === 'gfr');
  const hasBun = !hasUrineOutput && labs.some((l) => l.labType === 'bun');

  const tooltipStyle = {
    backgroundColor: '#fff',
    border: '1px solid #e2e8f0',
    borderRadius: '6px',
    boxShadow: '0 1px 3px rgba(0,0,0,0.08)',
    fontSize: '12px',
  };

  // Find the max recorded hour for the NOW line position
  const maxDataHour = chartData.length > 0 ? (chartData[chartData.length - 1].hour as number) : 0;
  const showPredictive = maxDataHour > NOW_HOUR;

  // Predictive zone shading — shared across all charts
  const predictiveZone = showPredictive ? (
    <ReferenceArea x1={NOW_HOUR} x2={40} fill="#991b1b" fillOpacity={0.025} />
  ) : null;

  // NOW vertical reference line — shared across all charts
  const nowLine = showPredictive ? (
    <ReferenceLine x={NOW_HOUR} stroke="#1e293b" strokeDasharray="8 4" strokeWidth={2}>
      <Label value="NOW" position="top" fill="#1e293b" fontSize={10} fontWeight="bold" />
    </ReferenceLine>
  ) : null;

  return (
    <div className="bg-white border border-border rounded-lg">
      <div className="px-4 py-2.5 border-b border-border">
        <h3 className="text-xs font-semibold text-foreground uppercase tracking-wider">Lab Trends</h3>
      </div>

      {/* Master Timeline Bar — aligned with chart plot area */}
      <div className="pt-3 pb-0" style={{ paddingLeft: `calc(1rem + ${Y_AXIS_WIDTH}px)`, paddingRight: `calc(1rem + ${CHART_RIGHT_MARGIN}px)` }}>
        <div className="flex items-center h-6 rounded-full overflow-hidden border border-border relative">
          <div
            className="h-full bg-blue-500/20 flex items-center justify-center"
            style={{ width: `${(NOW_HOUR / 40) * 100}%` }}
          >
            <span className="text-[9px] font-semibold text-blue-700 uppercase tracking-wider">Recorded Data</span>
          </div>
          <div
            className="h-full flex items-center justify-center"
            style={{
              width: `${((40 - NOW_HOUR) / 40) * 100}%`,
              background: 'repeating-linear-gradient(135deg, transparent, transparent 3px, rgba(220,38,38,0.08) 3px, rgba(220,38,38,0.08) 6px)',
              backgroundColor: 'rgba(220,38,38,0.05)',
            }}
          >
            <span className="text-[9px] font-semibold text-red-600 uppercase tracking-wider">Predictive Window</span>
          </div>
          {/* NOW anchor tick at the boundary */}
          <div
            className="absolute top-0 bottom-0 w-0.5 bg-slate-800"
            style={{ left: `${(NOW_HOUR / 40) * 100}%` }}
          />
        </div>
        {/* NOW pill — anchored at the boundary, connects down to chart reference lines */}
        <div className="relative h-4" style={{ marginLeft: `${(NOW_HOUR / 40) * 100}%`, transform: 'translateX(-50%)' }}>
          <div className="inline-flex flex-col items-center">
            <div className="inline-flex items-center bg-slate-800 text-white text-[8px] font-bold px-1.5 py-0.5 rounded-full leading-none">
              NOW
            </div>
            <div className="w-0.5 h-1.5 bg-slate-800" />
          </div>
        </div>
      </div>

      <div className="p-4 pt-0">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Creatinine Chart */}
          {hasCreatinine && (
            <ChartPanel
              label="Creatinine"
              unit="mg/dL"
              warningText={fluidBalance && fluidBalance > 3.0 ? `Risk of Dilutional Masking (+${fluidBalance.toFixed(1)}L Fluid)` : undefined}
            >
              <ResponsiveContainer width="100%" height={180}>
                <LineChart data={chartData} margin={{ right: CHART_RIGHT_MARGIN }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis {...xAxisProps} />
                  <YAxis domain={[0, 4.0]} tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} width={Y_AXIS_WIDTH} />
                  <Tooltip contentStyle={tooltipStyle} labelFormatter={(v) => `H${v}`} />
                  {predictiveZone}
                  {/* AKI Threshold */}
                  <ReferenceLine y={2.0} stroke="#dc2626" strokeDasharray="6 3" strokeWidth={1}>
                    <Label value="AKI Threshold" position="right" fill="#dc2626" fontSize={9} />
                  </ReferenceLine>
                  {/* Baseline */}
                  <ReferenceLine y={baselineCreatinine} stroke="#16a34a" strokeDasharray="4 4" strokeWidth={1} />
                  {nowLine}
                  {/* Recorded line (solid blue) */}
                  <Line
                    type="monotone"
                    dataKey="creatinine_recorded"
                    stroke="#2563eb"
                    strokeWidth={2.5}
                    dot={{ r: 3, fill: '#2563eb', stroke: '#fff', strokeWidth: 2 }}
                    activeDot={{ r: 5 }}
                    connectNulls={false}
                  />
                  {/* Predicted line (dotted red) */}
                  <Line
                    type="monotone"
                    dataKey="creatinine_predicted"
                    stroke="#dc2626"
                    strokeWidth={2.5}
                    strokeDasharray="6 4"
                    dot={(props: any) => {
                      const { cx, cy, payload } = props;
                      if (!cx || !cy || payload.creatinine_predicted === null) return <g />;
                      // Disaster marker at H32
                      if (payload.hour === 32) {
                        return (
                          <g>
                            <circle cx={cx} cy={cy} r={8} fill="#dc2626" fillOpacity={0.15} stroke="#dc2626" strokeWidth={2} />
                            <circle cx={cx} cy={cy} r={3} fill="#dc2626" />
                          </g>
                        );
                      }
                      // Dilutional masking marker at NOW
                      if (payload.hour === NOW_HOUR) {
                        return (
                          <g>
                            <circle cx={cx} cy={cy} r={3} fill="#d97706" stroke="#fff" strokeWidth={2} />
                          </g>
                        );
                      }
                      return <circle cx={cx} cy={cy} r={3} fill="#dc2626" stroke="#fff" strokeWidth={2} />;
                    }}
                    connectNulls={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </ChartPanel>
          )}

          {/* Kinetic eGFR Chart */}
          {hasKegfr && (
            <ChartPanel label="Kinetic eGFR (KeGFR)" unit="mL/min">
              <ResponsiveContainer width="100%" height={180}>
                <LineChart data={chartData} margin={{ right: CHART_RIGHT_MARGIN }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis {...xAxisProps} />
                  <YAxis domain={[0, 160]} tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} width={Y_AXIS_WIDTH} />
                  <Tooltip contentStyle={tooltipStyle} labelFormatter={(v) => `H${v}`} />
                  {predictiveZone}
                  {/* ARC Danger Zone */}
                  <ReferenceArea y1={130} y2={160} fill="#f97316" fillOpacity={0.08} stroke="#f97316" strokeDasharray="3 3" strokeOpacity={0.3}>
                    <Label value="ARC / Hyperfiltration Risk" position="insideTopRight" fill="#f97316" fontSize={9} />
                  </ReferenceArea>
                  {nowLine}
                  {/* Recorded line (solid teal) */}
                  <Line
                    type="monotone"
                    dataKey="kegfr_recorded"
                    stroke="#0d9488"
                    strokeWidth={2.5}
                    dot={{ r: 3, fill: '#0d9488', stroke: '#fff', strokeWidth: 2 }}
                    activeDot={{ r: 5 }}
                    connectNulls={false}
                  />
                  {/* Predicted line (dotted) */}
                  <Line
                    type="monotone"
                    dataKey="kegfr_predicted"
                    stroke="#0d9488"
                    strokeWidth={2.5}
                    strokeDasharray="6 4"
                    dot={{ r: 3, fill: '#0d9488', stroke: '#fff', strokeWidth: 2 }}
                    connectNulls={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </ChartPanel>
          )}

          {/* Fallback: traditional GFR if no KeGFR data */}
          {hasGfr && (
            <ChartPanel label="GFR" unit="mL/min">
              <ResponsiveContainer width="100%" height={180}>
                <LineChart data={chartData} margin={{ right: CHART_RIGHT_MARGIN }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis {...xAxisProps} />
                  <YAxis domain={[0, 120]} tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} width={Y_AXIS_WIDTH} />
                  <Tooltip contentStyle={tooltipStyle} labelFormatter={(v) => `H${v}`} />
                  {predictiveZone}
                  <ReferenceLine y={60} stroke="#d97706" strokeDasharray="4 4" strokeWidth={1} />
                  <ReferenceLine y={30} stroke="#dc2626" strokeDasharray="4 4" strokeWidth={1} />
                  {nowLine}
                  <Line type="monotone" dataKey="gfr_recorded" stroke="#2563eb" strokeWidth={2.5} dot={{ r: 3, fill: '#2563eb', stroke: '#fff', strokeWidth: 2 }} connectNulls={false} />
                  <Line type="monotone" dataKey="gfr_predicted" stroke="#2563eb" strokeWidth={2.5} strokeDasharray="6 4" dot={{ r: 3, fill: '#2563eb', stroke: '#fff', strokeWidth: 2 }} connectNulls={false} />
                </LineChart>
              </ResponsiveContainer>
            </ChartPanel>
          )}

          {/* Potassium Chart */}
          {hasPotassium && (
            <ChartPanel label="Potassium" unit="mEq/L">
              <ResponsiveContainer width="100%" height={180}>
                <LineChart data={chartData} margin={{ right: CHART_RIGHT_MARGIN }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis {...xAxisProps} />
                  <YAxis domain={[3, 7]} tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} width={Y_AXIS_WIDTH} />
                  <Tooltip contentStyle={tooltipStyle} labelFormatter={(v) => `H${v}`} />
                  {predictiveZone}
                  <ReferenceLine y={5.0} stroke="#d97706" strokeDasharray="4 4" strokeWidth={1} />
                  <ReferenceLine y={5.5} stroke="#dc2626" strokeDasharray="4 4" strokeWidth={1} />
                  {nowLine}
                  <Line type="monotone" dataKey="potassium_recorded" stroke="#7c3aed" strokeWidth={2.5} dot={{ r: 3, fill: '#7c3aed', stroke: '#fff', strokeWidth: 2 }} connectNulls={false} />
                  <Line type="monotone" dataKey="potassium_predicted" stroke="#7c3aed" strokeWidth={2.5} strokeDasharray="6 4" dot={{ r: 3, fill: '#7c3aed', stroke: '#fff', strokeWidth: 2 }} connectNulls={false} />
                </LineChart>
              </ResponsiveContainer>
            </ChartPanel>
          )}

          {/* Hourly Urine Output Chart (replaces BUN) */}
          {hasUrineOutput && (
            <ChartPanel label="Hourly Urine Output" unit="mL/kg/hr">
              <ResponsiveContainer width="100%" height={180}>
                <LineChart data={chartData} margin={{ right: CHART_RIGHT_MARGIN }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis {...xAxisProps} />
                  <YAxis domain={[0, 1.5]} tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} width={Y_AXIS_WIDTH} />
                  <Tooltip contentStyle={tooltipStyle} labelFormatter={(v) => `H${v}`} />
                  {predictiveZone}
                  {/* Critical Oliguria threshold */}
                  <ReferenceLine y={0.5} stroke="#dc2626" strokeDasharray="6 3" strokeWidth={1}>
                    <Label value="Critical Oliguria" position="right" fill="#dc2626" fontSize={9} />
                  </ReferenceLine>
                  {nowLine}
                  {/* Recorded only — no predicted line needed, disaster is happening now */}
                  <Line
                    type="monotone"
                    dataKey="urine_output_recorded"
                    stroke="#1e3a5f"
                    strokeWidth={2.5}
                    dot={{ r: 3, fill: '#1e3a5f', stroke: '#fff', strokeWidth: 2 }}
                    activeDot={{ r: 5 }}
                    connectNulls={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </ChartPanel>
          )}

          {/* Fallback: BUN if no urine output data */}
          {hasBun && (
            <ChartPanel label="BUN" unit="mg/dL">
              <ResponsiveContainer width="100%" height={180}>
                <LineChart data={chartData} margin={{ right: CHART_RIGHT_MARGIN }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis {...xAxisProps} />
                  <YAxis domain={[0, 'auto']} tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} width={Y_AXIS_WIDTH} />
                  <Tooltip contentStyle={tooltipStyle} labelFormatter={(v) => `H${v}`} />
                  {predictiveZone}
                  <ReferenceLine y={20} stroke="#16a34a" strokeDasharray="4 4" strokeWidth={1} />
                  {nowLine}
                  <Line type="monotone" dataKey="bun_recorded" stroke="#0891b2" strokeWidth={2.5} dot={{ r: 3, fill: '#0891b2', stroke: '#fff', strokeWidth: 2 }} connectNulls={false} />
                  <Line type="monotone" dataKey="bun_predicted" stroke="#0891b2" strokeWidth={2.5} strokeDasharray="6 4" dot={{ r: 3, fill: '#0891b2', stroke: '#fff', strokeWidth: 2 }} connectNulls={false} />
                </LineChart>
              </ResponsiveContainer>
            </ChartPanel>
          )}
        </div>
      </div>
    </div>
  );
}

function ChartPanel({ label, unit, warningText, children }: { label: string; unit: string; warningText?: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="flex items-center gap-1.5 mb-1">
        <span className="text-xs font-medium text-foreground">{label}</span>
        <span className="text-[10px] text-muted-foreground">{unit}</span>
        {warningText && (
          <span className="inline-flex items-center gap-1 text-[9px] text-amber-600 bg-amber-50 border border-amber-200 rounded px-1.5 py-0.5 ml-1">
            <AlertTriangle className="w-3 h-3" />
            {warningText}
          </span>
        )}
      </div>
      {children}
    </div>
  );
}
