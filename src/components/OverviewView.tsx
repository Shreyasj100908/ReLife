import {
  ArrowRight,
  ArrowUpRight,
  ClipboardList,
  MapPin,
  Recycle,
  Users,
} from 'lucide-react';
import { STARTER_BUNDLES } from '../data/catalog';
import { IdeaImage } from './IdeaImage';
import type { AppRoute, ProjectHistoryRecord, SavedIdeaRecord } from '../types';

interface OverviewViewProps {
  materialsCount: number;
  savedIdeas: SavedIdeaRecord[];
  history: ProjectHistoryRecord[];
  onNavigate: (route: AppRoute) => void;
  onLoadPreset: (presetId: string) => void;
}

const WORKFLOW_ITEMS: Array<{
  route: AppRoute;
  title: string;
  description: string;
  action: string;
  icon: typeof Recycle;
}> = [
  {
    route: 'sorter',
    title: '01. Sort & Recycle',
    description: 'Check bin rules, plastic resin codes #1–#7, cleaning steps, and contamination traps.',
    action: 'Open sorter',
    icon: Recycle,
  },
  {
    route: 'designer',
    title: '02. Reuse & Repair',
    description: 'Log items or upload a photo to generate practical reuse, repair, and utility plans.',
    action: 'Add materials',
    icon: ClipboardList,
  },
  {
    route: 'donate',
    title: '03. Donate Nearby',
    description: 'Locate verified charities, book drives, shelters, and e-waste drop-offs on a live map.',
    action: 'Find centers',
    icon: MapPin,
  },
  {
    route: 'community',
    title: '04. Community Board',
    description: 'Share recycling camps, post needs, or offer usable goods anonymously or with contact info.',
    action: 'Open board',
    icon: Users,
  },
];

export function OverviewView({
  materialsCount,
  savedIdeas,
  history,
  onNavigate,
  onLoadPreset,
}: OverviewViewProps) {
  const totalMassKg = (history.reduce((sum, h) => sum + (h.massDivertedGrams || 0), 0) / 1000).toFixed(2);
  const totalCo2Kg = (history.reduce((sum, h) => sum + (h.co2AvoidedGrams || 0), 0) / 1000).toFixed(2);
  const avgUtil =
    history.length > 0
      ? Math.round(history.reduce((sum, h) => sum + h.utilizationPercent, 0) / history.length)
      : 85;

  return (
    <div className="space-y-10 pb-8">
      {/* Hero split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-6 flex flex-col justify-center space-y-6 py-2">
          <div className="space-y-3">
            <p className="text-xs font-medium text-[#14532d]">
              Reduce · Reuse · Repair · Recycle
            </p>
            <h1 className="text-3xl sm:text-4xl lg:text-[2.75rem] font-bold text-[#111a16] leading-[1.12]">
              A smarter workspace for everyday recycling and reuse.
            </h1>
            <p className="text-[15px] text-[#52625a] leading-relaxed max-w-[52ch]">
              Sort household items accurately, scan photos to identify materials, discover practical repairs, locate nearby donation centers, and connect with local recycling drives.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('designer')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#14532d] text-white text-sm font-semibold hover:bg-[#114526] cursor-pointer whitespace-nowrap"
            >
              Start Waste Plan
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('sorter')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-white border border-[#e2e8e4] text-[#111a16] text-sm font-medium hover:bg-[#f1f4f2] cursor-pointer whitespace-nowrap"
            >
              Check Recycling Rules
            </button>
          </div>
        </div>

        <div className="lg:col-span-6 grid grid-cols-12 gap-4 items-stretch min-h-[300px]">
          <button
            type="button"
            onClick={() => onNavigate('ideas')}
            className="col-span-7 group text-left rounded-xl overflow-hidden border border-[#e2e8e4] bg-white flex flex-col cursor-pointer"
          >
            <div className="flex-1 min-h-[220px] overflow-hidden bg-[#edf4ef]">
              <IdeaImage
                imageKey="cable_organizer"
                className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
              />
            </div>
            <div className="px-4 py-3 flex items-center justify-between gap-2 border-t border-[#edf1ee] text-xs">
              <span className="font-semibold text-[#111a16] truncate">Repair & Cable Station</span>
              <span className="text-[#6a7a72] whitespace-nowrap">Utility build</span>
            </div>
          </button>

          <div className="col-span-5 grid grid-rows-2 gap-4">
            <button
              type="button"
              onClick={() => onNavigate('ideas')}
              className="group text-left rounded-xl overflow-hidden border border-[#e2e8e4] bg-white flex flex-col cursor-pointer"
            >
              <div className="flex-1 min-h-[100px] overflow-hidden bg-[#edf4ef]">
                <IdeaImage
                  imageKey="planter_stand"
                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                />
              </div>
              <div className="px-3 py-2 text-xs font-semibold text-[#111a16] border-t border-[#edf1ee] truncate">
                Self-Watering Reuse
              </div>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('ideas')}
              className="group text-left rounded-xl overflow-hidden border border-[#e2e8e4] bg-white flex flex-col cursor-pointer"
            >
              <div className="flex-1 min-h-[100px] overflow-hidden bg-[#edf4ef]">
                <IdeaImage
                  imageKey="desk_organizer"
                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                />
              </div>
              <div className="px-3 py-2 text-xs font-semibold text-[#111a16] border-t border-[#edf1ee] truncate">
                Modular Sorting Bin
              </div>
            </button>
          </div>
        </div>
      </section>

      {/* Clean hairline KPI strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-[#e2e8e4] rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-[#e2e8e4]">
        <div className="p-5 sm:p-6">
          <div className="text-xs font-medium text-[#6a7a72]">Active Materials</div>
          <div className="text-2xl font-bold text-[#111a16] font-mono tabular-nums mt-1">
            {materialsCount}
          </div>
          <div className="text-xs text-[#6a7a72] mt-1">Ready in workspace</div>
        </div>
        <div className="p-5 sm:p-6">
          <div className="text-xs font-medium text-[#6a7a72]">Saved Plans</div>
          <div className="text-2xl font-bold text-[#111a16] font-mono tabular-nums mt-1">
            {savedIdeas.length}
          </div>
          <div className="text-xs text-[#6a7a72] mt-1">Synced to library</div>
        </div>
        <div className="p-5 sm:p-6">
          <div className="text-xs font-medium text-[#6a7a72]">Waste Diverted</div>
          <div className="text-2xl font-bold text-[#111a16] font-mono tabular-nums mt-1">
            {totalMassKg} kg
          </div>
          <div className="text-xs text-[#6a7a72] mt-1">
            {history.length > 0 ? `${totalCo2Kg} kg CO₂e avoided` : 'Estimated from logs'}
          </div>
        </div>
        <div className="p-5 sm:p-6">
          <div className="text-xs font-medium text-[#6a7a72]">
            {history.length > 0 ? 'Avg Utilization' : 'Target Diversion'}
          </div>
          <div className="text-2xl font-bold text-[#16a34a] font-mono tabular-nums mt-1">
            {avgUtil}%
          </div>
          <div className="text-xs text-[#6a7a72] mt-1">
            {history.length} logged record{history.length === 1 ? '' : 's'}
          </div>
        </div>
      </section>

      {/* Workflow + starter bundles split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 space-y-4">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-[#111a16]">Core workflows</h2>
              <p className="text-xs text-[#6a7a72] mt-0.5">
                Pick a task to jump straight in.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {WORKFLOW_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.route}
                  type="button"
                  onClick={() => onNavigate(item.route)}
                  className="group text-left bg-white border border-[#e2e8e4] hover:border-[#14532d]/40 rounded-xl p-5 flex flex-col justify-between gap-4 cursor-pointer"
                >
                  <div className="space-y-2.5">
                    <div className="w-9 h-9 rounded-lg bg-[#edf4ef] text-[#14532d] flex items-center justify-center">
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-[#111a16]">{item.title}</h3>
                      <p className="text-xs text-[#52625a] mt-1 leading-relaxed">
                        {item.description}
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#14532d]">
                    {item.action}
                    <ArrowUpRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" aria-hidden="true" />
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-4 space-y-4">
          <div>
            <h2 className="text-lg font-semibold text-[#111a16]">Quick starter kits</h2>
            <p className="text-xs text-[#6a7a72] mt-0.5">
              Load sample waste sets for fast testing.
            </p>
          </div>

          <div className="bg-white border border-[#e2e8e4] rounded-xl divide-y divide-[#edf1ee] overflow-hidden">
            {STARTER_BUNDLES.map((bundle) => (
              <button
                key={bundle.id}
                type="button"
                onClick={() => onLoadPreset(bundle.id)}
                className="w-full text-left px-4 py-3.5 hover:bg-[#f8faf9] flex items-center justify-between gap-3 cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#111a16] truncate">
                    {bundle.name}
                  </div>
                  <div className="text-xs text-[#6a7a72] mt-0.5">
                    {bundle.items.length} items · {bundle.purpose}
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-[#6a7a72] shrink-0" aria-hidden="true" />
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
