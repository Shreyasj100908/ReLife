import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CheckCircle2, Download, Printer } from 'lucide-react';
import type { ActiveReport, ProjectHistoryRecord } from '../types';

interface ImpactViewProps {
  activeReport: ActiveReport;
  history: ProjectHistoryRecord[];
  onStartNewDesign: () => void;
  isDark?: boolean;
}

export function ImpactView({
  activeReport,
  history,
  onStartNewDesign,
  isDark = false,
}: ImpactViewProps) {
  const [scope, setScope] = useState<'session' | 'lifetime'>(
    history.length > 0 ? 'lifetime' : 'session'
  );

  const lifetimeStats = useMemo(() => {
    const totalMass = history.reduce((sum, h) => sum + h.massDivertedGrams, 0);
    const totalCo2 = history.reduce((sum, h) => sum + h.co2AvoidedGrams, 0);
    const totalWater = history.reduce((sum, h) => sum + h.waterSavedLiters, 0);
    const totalReused = history.reduce((sum, h) => sum + h.reusedCount, 0);
    const avgUtil =
      history.length > 0
        ? Math.round(history.reduce((sum, h) => sum + h.utilizationPercent, 0) / history.length)
        : activeReport.utilizationPercent;

    const categoryTotals: Record<string, number> = {};
    if (history.length > 0) {
      history.forEach((h) => {
        const share = h.massDivertedGrams / Math.max(1, h.materialCategories.length);
        h.materialCategories.forEach((cat) => {
          categoryTotals[cat] = (categoryTotals[cat] || 0) + Math.round(share);
        });
      });
    } else {
      activeReport.reusedItems.forEach((item) => {
        categoryTotals[item.category] = (categoryTotals[item.category] || 0) + Math.round(item.massGrams);
      });
    }

    const barData = Object.entries(categoryTotals).map(([category, grams]) => ({
      category,
      grams,
    }));

    const trendMap: Record<string, { label: string; grams: number; count: number }> = {};
    history
      .slice()
      .reverse()
      .forEach((h, idx) => {
        const label = h.createdAtMs
          ? new Date(h.createdAtMs).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
          : `Build ${idx + 1}`;
        if (!trendMap[label]) trendMap[label] = { label, grams: 0, count: 0 };
        trendMap[label].grams += h.massDivertedGrams;
        trendMap[label].count += 1;
      });

    const trendData = Object.values(trendMap);

    return {
      totalMass: history.length > 0 ? totalMass : activeReport.massDivertedGrams,
      totalCo2: history.length > 0 ? totalCo2 : activeReport.co2AvoidedGrams,
      totalWater: history.length > 0 ? totalWater : activeReport.waterSavedLiters,
      totalReused: history.length > 0 ? totalReused : activeReport.reusedCount,
      avgUtil,
      barData,
      trendData,
    };
  }, [history, activeReport]);

  const displayedUtil = scope === 'session' ? activeReport.utilizationPercent : lifetimeStats.avgUtil;
  const donutData = [
    { name: 'Utilised', value: displayedUtil },
    { name: 'Remaining', value: Math.max(0, 100 - displayedUtil) },
  ];

  const ratingText =
    displayedUtil >= 85
      ? 'Excellent'
      : displayedUtil >= 70
      ? 'Strong'
      : displayedUtil >= 50
      ? 'Moderate'
      : 'Room to improve';

  function handleExportCsv() {
    const rows = [
      ['Project', 'Purpose', 'Difficulty', 'Utilization %', 'Mass Diverted (g)', 'CO2e Avoided (g)', 'Water Saved (L)', 'Materials'],
      ...(history.length > 0
        ? history.map((h) => [
            h.ideaTitle,
            h.purpose,
            h.difficulty,
            String(h.utilizationPercent),
            String(h.massDivertedGrams),
            String(h.co2AvoidedGrams),
            String(h.waterSavedLiters),
            h.reusedItems.join(' | '),
          ])
        : [
            [
              activeReport.ideaTitle,
              activeReport.purpose,
              activeReport.difficulty,
              String(activeReport.utilizationPercent),
              String(activeReport.massDivertedGrams),
              String(activeReport.co2AvoidedGrams),
              String(activeReport.waterSavedLiters),
              activeReport.reusedItems.map((i) => `${i.name} (${i.quantityLabel})`).join(' | '),
            ],
          ]),
    ];

    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'relife-waste-utilization-report.csv';
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#e2e8e4] pb-5">
        <div>
          <h1 className="text-2xl font-bold text-[#111a16] tracking-tight">Waste Utilization Report</h1>
          <p className="text-sm text-[#52625a] mt-1">
            Track material reuse percentage, mass diverted from landfill, and estimated environmental savings.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print">
          <div className="flex items-center gap-0.5 p-1 bg-[#f1f4f2] rounded-lg">
            <button
              type="button"
              onClick={() => setScope('session')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
                scope === 'session'
                  ? 'bg-white text-[#14532d] font-semibold shadow-xs'
                  : 'text-[#52625a] hover:text-[#111a16]'
              }`}
            >
              Active Report
            </button>
            <button
              type="button"
              onClick={() => setScope('lifetime')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap tabular-nums ${
                scope === 'lifetime'
                  ? 'bg-white text-[#14532d] font-semibold shadow-xs'
                  : 'text-[#52625a] hover:text-[#111a16]'
              }`}
            >
              Lifetime ({history.length})
            </button>
          </div>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-[#e2e8e4] text-[#111a16] rounded-lg hover:bg-[#f1f4f2] cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-[#e2e8e4] text-[#111a16] rounded-lg hover:bg-[#f1f4f2] cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
            Print
          </button>
        </div>
      </div>

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-5 bg-white border border-[#e2e8e4] rounded-xl p-6 flex flex-col items-center justify-center text-center">
          <div className="w-52 h-52 relative">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={donutData}
                  cx="50%"
                  cy="50%"
                  innerRadius={66}
                  outerRadius={88}
                  startAngle={90}
                  endAngle={-270}
                  dataKey="value"
                  stroke="none"
                >
                  <Cell fill={isDark ? '#34d399' : '#16a34a'} />
                  <Cell fill={isDark ? '#26332c' : '#edf1ee'} />
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="text-4xl font-bold text-[#111a16] font-mono tabular-nums">
                {displayedUtil}%
              </span>
              <span className="text-xs text-[#6a7a72] mt-1">Waste Utilised</span>
            </div>
          </div>

          <div className="mt-2 space-y-1">
            <div className="text-sm font-semibold text-[#111a16]">
              Utilization rating: <span className="text-[#14532d]">{ratingText}</span>
            </div>
            <p className="text-xs text-[#6a7a72]">
              {scope === 'session'
                ? `Based on ${activeReport.ideaTitle} (${activeReport.purpose})`
                : history.length > 0
                ? `Average across ${history.length} logged reuse & recycling action${history.length === 1 ? '' : 's'}`
                : 'Preview from active session items'}
            </p>
          </div>
        </div>

        <div className="lg:col-span-7 flex flex-col gap-5">
          <div className="bg-white border border-[#e2e8e4] rounded-xl p-6 flex-1 space-y-4">
            <h2 className="text-sm font-semibold text-[#111a16]">
              {scope === 'session' ? 'Reused & Recycled Items' : 'Latest Diversion Breakdown'}
            </h2>
            <ul className="divide-y divide-[#edf1ee]">
              {activeReport.reusedItems.map((item, idx) => (
                <li key={idx} className="py-2.5 flex items-center justify-between gap-4 text-sm text-[#111a16]">
                  <span className="flex items-center gap-2.5 min-w-0">
                    <CheckCircle2 className="w-4 h-4 text-[#16a34a] shrink-0" aria-hidden="true" />
                    <span className="font-medium truncate">{item.name}</span>
                    <span className="text-xs text-[#6a7a72] shrink-0">{item.quantityLabel}</span>
                  </span>
                  <span className="text-xs font-mono tabular-nums text-[#52625a] shrink-0">
                    {Math.round(item.massGrams)} g
                  </span>
                </li>
              ))}
            </ul>
            {activeReport.leftoverNote && (
              <p className="text-xs text-[#6a7a72] pt-2 border-t border-[#edf1ee]">
                {activeReport.leftoverNote}
              </p>
            )}
          </div>

          <div className="bg-[#edf4ef]/75 border border-[#dce8df] rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-xs text-[#14532d] font-medium">
              Every clean separation and reuse project keeps measurable waste out of landfill.
            </p>
            <button
              type="button"
              onClick={onStartNewDesign}
              className="px-4 py-2 rounded-lg bg-[#14532d] text-white text-xs font-semibold hover:bg-[#114526] whitespace-nowrap shrink-0 cursor-pointer no-print"
            >
              Plan Another Batch
            </button>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-2 lg:grid-cols-4 border border-[#e2e8e4] divide-y lg:divide-y-0 lg:divide-x divide-[#e2e8e4] bg-white rounded-xl overflow-hidden">
        <div className="p-5">
          <div className="text-xs font-medium text-[#6a7a72]">Mass Diverted</div>
          <div className="text-2xl font-bold text-[#111a16] font-mono tabular-nums mt-1">
            {((scope === 'session' ? activeReport.massDivertedGrams : lifetimeStats.totalMass) / 1000).toFixed(2)} kg
          </div>
          <div className="text-xs text-[#6a7a72] mt-1">Est. kept from landfill</div>
        </div>
        <div className="p-5">
          <div className="text-xs font-medium text-[#6a7a72]">CO₂e Avoided</div>
          <div className="text-2xl font-bold text-[#111a16] font-mono tabular-nums mt-1">
            {((scope === 'session' ? activeReport.co2AvoidedGrams : lifetimeStats.totalCo2) / 1000).toFixed(2)} kg
          </div>
          <div className="text-xs text-[#6a7a72] mt-1">Estimated emissions offset</div>
        </div>
        <div className="p-5">
          <div className="text-xs font-medium text-[#6a7a72]">Water Conserved</div>
          <div className="text-2xl font-bold text-[#111a16] font-mono tabular-nums mt-1">
            {Math.round(scope === 'session' ? activeReport.waterSavedLiters : lifetimeStats.totalWater)} L
          </div>
          <div className="text-xs text-[#6a7a72] mt-1">Textile & pulp footprint</div>
        </div>
        <div className="p-5">
          <div className="text-xs font-medium text-[#6a7a72]">Items Reused</div>
          <div className="text-2xl font-bold text-[#16a34a] font-mono tabular-nums mt-1">
            {scope === 'session' ? activeReport.reusedCount : lifetimeStats.totalReused}
          </div>
          <div className="text-xs text-[#6a7a72] mt-1">
            {scope === 'session' ? `of ${activeReport.totalInputCount} logged` : 'across completed builds'}
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white border border-[#e2e8e4] rounded-xl p-6 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-[#111a16]">Mass diverted by category (g)</h2>
            <p className="text-xs text-[#6a7a72]">Estimated weight distribution across logged materials.</p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={lifetimeStats.barData} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#26332c' : '#edf1ee'} />
                <XAxis dataKey="category" tick={{ fontSize: 12, fill: isDark ? '#a3b3aa' : '#52625a' }} />
                <YAxis tick={{ fontSize: 12, fill: isDark ? '#a3b3aa' : '#52625a' }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '8px',
                    border: isDark ? '1px solid #26332c' : '1px solid #e2e8e4',
                    backgroundColor: isDark ? '#141d18' : '#ffffff',
                    color: isDark ? '#e8f0eb' : '#111a16',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="grams" name="Mass (g)" fill={isDark ? '#34d399' : '#16a34a'} radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-[#e2e8e4] rounded-xl p-6 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-[#111a16]">Project reuse timeline (g)</h2>
            <p className="text-xs text-[#6a7a72]">Cumulative waste mass logged from completed ReLife builds.</p>
          </div>
          {lifetimeStats.trendData.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-center text-xs text-[#6a7a72] bg-[#f8faf9] rounded-lg border border-dashed border-[#e2e8e4] px-6">
              Complete and log projects from Reuse Plans to plot your longitudinal reuse trend.
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={lifetimeStats.trendData} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#26332c' : '#edf1ee'} />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: isDark ? '#a3b3aa' : '#52625a' }} />
                  <YAxis tick={{ fontSize: 12, fill: isDark ? '#a3b3aa' : '#52625a' }} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '8px',
                      border: isDark ? '1px solid #26332c' : '1px solid #e2e8e4',
                      backgroundColor: isDark ? '#141d18' : '#ffffff',
                      color: isDark ? '#e8f0eb' : '#111a16',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="grams"
                    name="Mass (g)"
                    stroke={isDark ? '#34d399' : '#14532d'}
                    fill={isDark ? '#182b20' : '#edf4ef'}
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </section>

      <p className="text-xs text-[#6a7a72] leading-relaxed">
        Methodology note: Mass, CO₂e, and water savings figures are educational lifecycle estimates derived from average material emission factors (PET ~2.5 kg CO₂e/kg, corrugated board ~0.9 kg CO₂e/kg, cotton textiles ~5.5 kg CO₂e/kg and ~2,400 L/kg water footprint).
      </p>
    </div>
  );
}
