import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Plus,
  Recycle,
  Search,
  Wrench,
} from 'lucide-react';
import {
  CURATED_SORT_ITEMS,
  MATERIAL_MATRIX,
  RESIN_CODES,
  WASTE_HIERARCHY,
} from '../data/catalog';
import type { MaterialItem, WasteAction, WasteLookupResult } from '../types';

interface SorterViewProps {
  onAddMaterial: (item: Omit<MaterialItem, 'id'>) => void;
  onLogQuickDiversion: (item: WasteLookupResult) => void;
}

function actionLabel(action: WasteAction) {
  switch (action) {
    case 'Reuse':
      return { color: 'text-[#14532d]', label: 'Reuse First' };
    case 'Repair':
      return { color: 'text-[#0c4a6e]', label: 'Repair & Extend' };
    case 'Recycle':
      return { color: 'text-[#1d4ed8]', label: 'Recycle Clean' };
    case 'Compost':
      return { color: 'text-[#3f6212]', label: 'Compost / Organics' };
    case 'Special Disposal':
      return { color: 'text-[#991b1b]', label: 'Special Drop-Off' };
  }
}

export function SorterView({ onAddMaterial, onLogQuickDiversion }: SorterViewProps) {
  const [tab, setTab] = useState<'lookup' | 'resin' | 'handbook'>('lookup');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedAction, setSelectedAction] = useState<'All' | WasteAction>('All');
  const [aiResult, setAiResult] = useState<WasteLookupResult | null>(null);
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [expandedItem, setExpandedItem] = useState<string | null>(CURATED_SORT_ITEMS[0].itemName);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return CURATED_SORT_ITEMS.filter((item) => {
      if (selectedAction !== 'All' && item.bestAction !== selectedAction) return false;
      if (!q) return true;
      return (
        item.itemName.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.resinOrCode.toLowerCase().includes(q) ||
        item.binStream.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q)
      );
    });
  }, [searchQuery, selectedAction]);

  async function handleAiLookup(e: React.FormEvent) {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;

    const lower = q.toLowerCase();
    const exactMatch = CURATED_SORT_ITEMS.find(
      (item) =>
        item.itemName.toLowerCase() === lower ||
        item.itemName.toLowerCase().includes(lower) ||
        lower.includes(item.itemName.toLowerCase().split('(')[0].trim())
    );
    if (exactMatch && lower.length >= 3) {
      setLookupError(null);
      setAiResult(exactMatch);
      setExpandedItem(exactMatch.itemName);
      return;
    }

    setIsLookingUp(true);
    setLookupError(null);
    setAiResult(null);

    try {
      const response = await fetch('/api/waste-lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: q }),
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload?.error || 'Could not retrieve sorting guidance.');
      }
      setAiResult(payload as WasteLookupResult);
    } catch (err) {
      setLookupError(err instanceof Error ? err.message : 'Unable to check that item right now.');
    } finally {
      setIsLookingUp(false);
    }
  }

  function renderResultDetail(item: WasteLookupResult, featured = false) {
    const meta = actionLabel(item.bestAction);
    return (
      <div
        className={`rounded-xl p-5 space-y-4 ${
          featured
            ? 'bg-[#edf4ef]/75 border border-[#dce8df]'
            : 'bg-white border border-[#e2e8e4]'
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-medium flex flex-wrap items-center gap-x-1.5">
              <span className={`font-semibold ${meta.color}`}>{meta.label}</span>
              <span aria-hidden="true" className="text-[#b8c4bc]">·</span>
              <span className="text-[#6a7a72] font-mono">{item.resinOrCode}</span>
              <span aria-hidden="true" className="text-[#b8c4bc]">·</span>
              <span className="text-[#52625a]">{item.recyclability}</span>
            </div>
            <h3 className="text-lg font-bold text-[#111a16]">{item.itemName}</h3>
            <p className="text-sm text-[#43534b] max-w-2xl leading-relaxed">{item.summary}</p>
          </div>

          <div className="text-left sm:text-right shrink-0">
            <div className="text-[11px] text-[#6a7a72]">Destination stream</div>
            <div className="text-sm font-semibold text-[#111a16] mt-0.5">{item.binStream}</div>
            <div className="text-xs text-[#6a7a72] font-mono tabular-nums mt-0.5">
              Breakdown: {item.decompositionYears}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white border border-[#e2e8e4] rounded-lg p-4 space-y-2">
            <div className="text-xs font-semibold text-[#111a16] flex items-center gap-1.5">
              <Recycle className="w-3.5 h-3.5 text-[#16a34a]" aria-hidden="true" />
              Preparation & sorting checklist
            </div>
            <ul className="space-y-1 text-xs text-[#43534b]">
              {item.prepSteps.map((step, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="text-[#16a34a] mt-0.5">•</span>
                  <span>{step}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="bg-white border border-[#e2e8e4] rounded-lg p-4 space-y-3">
            <div className="space-y-1">
              <div className="text-xs font-semibold text-[#111a16] flex items-center gap-1.5">
                <Wrench className="w-3.5 h-3.5 text-[#14532d]" aria-hidden="true" />
                Practical reuse option
              </div>
              <p className="text-xs text-[#43534b] leading-relaxed">{item.reuseAlternative}</p>
            </div>
            <div className="pt-2 border-t border-[#edf1ee] text-xs text-[#6a7a72]">
              Drop-off tip: {item.localDropOffTip}
            </div>
          </div>
        </div>

        <div className="bg-amber-50/70 border border-amber-200/80 rounded-lg px-4 py-2.5 flex items-start gap-2.5 text-xs text-amber-900">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" aria-hidden="true" />
          <span>{item.contaminationWarning}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={() =>
              onAddMaterial({
                name: item.itemName,
                category: item.category,
                quantity: 1,
                unit: 'items',
                condition: 'Clean',
                estimatedWeightGrams: item.estimatedWeightGrams || 40,
              })
            }
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#14532d] text-white text-xs font-semibold hover:bg-[#114526] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Add to Materials
          </button>
          <button
            type="button"
            onClick={() => onLogQuickDiversion(item)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white border border-[#e2e8e4] text-[#111a16] text-xs font-semibold hover:bg-[#f1f4f2] cursor-pointer"
          >
            <CheckCircle2 className="w-3.5 h-3.5 text-[#16a34a]" aria-hidden="true" />
            Log as {item.bestAction === 'Special Disposal' ? 'Properly Disposed' : `${item.bestAction}d`}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#e2e8e4] pb-5">
        <div>
          <h1 className="text-2xl font-bold text-[#111a16] tracking-tight">Waste Sorter</h1>
          <p className="text-sm text-[#52625a] mt-1">
            Look up any item to decide whether to reuse, repair, recycle, compost, or drop off safely.
          </p>
        </div>

        <div className="flex items-center gap-0.5 p-1 bg-[#f1f4f2] rounded-lg shrink-0">
          {(
            [
              { id: 'lookup', label: 'Item Sorter' },
              { id: 'resin', label: 'Resin Codes' },
              { id: 'handbook', label: 'Handbook' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
                tab === t.id
                  ? 'bg-white text-[#14532d] font-semibold shadow-xs'
                  : 'text-[#52625a] hover:text-[#111a16]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'lookup' && (
        <div className="space-y-6">
          <form onSubmit={handleAiLookup} className="bg-white border border-[#e2e8e4] rounded-xl p-5 space-y-3.5">
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#6a7a72] absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search any item (e.g. receipt paper, foil chip bag, medicine blister pack, old phone)..."
                  className="w-full pl-10 pr-4 py-2.5 text-sm bg-[#f8faf9] border border-[#e2e8e4] rounded-lg text-[#111a16] placeholder:text-[#6a7a72] focus:outline-none focus:ring-2 focus:ring-[#14532d]/20 focus:border-[#14532d]"
                />
              </div>
              <button
                type="submit"
                disabled={isLookingUp || !searchQuery.trim()}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#14532d] text-white text-xs font-semibold hover:bg-[#114526] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isLookingUp ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    Checking...
                  </>
                ) : (
                  'Check Recycling Rule'
                )}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(['All', 'Reuse', 'Repair', 'Recycle', 'Compost', 'Special Disposal'] as const).map((act) => (
                <button
                  type="button"
                  key={act}
                  onClick={() => setSelectedAction(act)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer whitespace-nowrap ${
                    selectedAction === act
                      ? 'bg-[#edf4ef] border-[#14532d]/30 text-[#14532d] font-semibold'
                      : 'bg-[#f8faf9] border-[#e2e8e4] text-[#52625a] hover:text-[#111a16]'
                  }`}
                >
                  {act}
                </button>
              ))}
            </div>
          </form>

          {lookupError && (
            <div className="p-4 rounded-xl bg-[#fef2f2] border border-[#fecaca] text-xs text-[#991b1b]">
              {lookupError}
            </div>
          )}

          {aiResult && (
            <div className="space-y-2">
              <div className="text-xs font-medium text-[#16a34a]">
                Lookup result for “{searchQuery}”
              </div>
              {renderResultDetail(aiResult, true)}
            </div>
          )}

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[#111a16] tabular-nums">
                Reference guide ({filteredItems.length})
              </h2>
              <span className="text-xs text-[#6a7a72]">Click any row to view prep steps</span>
            </div>

            <div className="bg-white border border-[#e2e8e4] rounded-xl divide-y divide-[#edf1ee] overflow-hidden">
              {filteredItems.map((item) => {
                const isOpen = expandedItem === item.itemName;
                const meta = actionLabel(item.bestAction);
                return (
                  <div key={item.itemName}>
                    <button
                      type="button"
                      onClick={() => setExpandedItem(isOpen ? null : item.itemName)}
                      className="w-full px-5 py-3.5 flex flex-wrap items-center justify-between gap-4 text-left hover:bg-[#f8faf9] cursor-pointer"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-semibold text-[#111a16]">{item.itemName}</div>
                        <div className="text-xs text-[#6a7a72] mt-0.5 flex flex-wrap items-center gap-x-1.5">
                          <span>{item.category}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">{item.resinOrCode}</span>
                          <span aria-hidden="true">·</span>
                          <span>{item.binStream}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-4 shrink-0">
                        <span className={`text-xs font-semibold ${meta.color}`}>{item.bestAction}</span>
                        <span className="text-xs text-[#6a7a72] w-10 text-right">{isOpen ? 'Hide' : 'Open'}</span>
                      </div>
                    </button>
                    {isOpen && (
                      <div className="border-t border-[#edf1ee] p-4 bg-[#f8faf9]">
                        {renderResultDetail(item)}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {tab === 'resin' && (
        <div className="space-y-5">
          <div className="bg-[#edf4ef]/75 border border-[#dce8df] rounded-xl p-5 space-y-1">
            <h2 className="text-sm font-semibold text-[#14532d]">Resin Identification Codes (#1–#7)</h2>
            <p className="text-xs text-[#43534b] leading-relaxed">
              The triangular number on plastic packaging identifies the polymer—not a guarantee that curbside recycling accepts it. Always rinse residue and confirm local rules.
            </p>
          </div>

          <div className="bg-white border border-[#e2e8e4] rounded-xl overflow-x-auto">
            <table className="w-full text-left text-sm min-w-[760px]">
              <thead className="bg-[#f8faf9] border-b border-[#e2e8e4] text-xs font-semibold text-[#52625a]">
                <tr>
                  <th className="py-3 px-5">Code</th>
                  <th className="py-3 px-4">Polymer</th>
                  <th className="py-3 px-4">Recyclability</th>
                  <th className="py-3 px-4">Common Items</th>
                  <th className="py-3 px-5">Safety & Reuse Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#edf1ee] text-xs">
                {RESIN_CODES.map((r) => (
                  <tr key={r.code} className="hover:bg-[#f8faf9]">
                    <td className="py-3.5 px-5 font-mono font-bold text-[#14532d] text-sm">{r.code}</td>
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-[#111a16]">{r.name}</div>
                      <div className="text-[#6a7a72]">{r.fullName}</div>
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-[#16a34a]">{r.recyclability}</td>
                    <td className="py-3.5 px-4 text-[#43534b]">{r.commonItems}</td>
                    <td className="py-3.5 px-5 text-[#52625a] max-w-[300px] leading-relaxed">{r.engineeringAndSafety}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'handbook' && (
        <div className="space-y-6">
          <section className="space-y-3">
            <h2 className="text-base font-semibold text-[#111a16]">Waste Decision Hierarchy</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {WASTE_HIERARCHY.map((step) => (
                <div key={step.tier} className="bg-white border border-[#e2e8e4] rounded-xl p-5 space-y-1">
                  <div className="text-sm font-semibold text-[#111a16]">{step.tier}</div>
                  <p className="text-xs text-[#52625a] leading-relaxed">{step.description}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="text-base font-semibold text-[#111a16]">Material properties & joining matrix</h2>
            <div className="bg-white border border-[#e2e8e4] rounded-xl overflow-x-auto">
              <table className="w-full text-left text-sm min-w-[780px]">
                <thead className="bg-[#f8faf9] border-b border-[#e2e8e4] text-xs font-semibold text-[#52625a]">
                  <tr>
                    <th className="py-3 px-5">Material</th>
                    <th className="py-3 px-4">Typical Source</th>
                    <th className="py-3 px-4">Safe Cut Tool</th>
                    <th className="py-3 px-4">Adhesive</th>
                    <th className="py-3 px-4">Moisture</th>
                    <th className="py-3 px-4">CO₂e Factor</th>
                    <th className="py-3 px-5">Engineering Tip</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#edf1ee] text-xs">
                  {MATERIAL_MATRIX.map((row) => (
                    <tr key={row.material} className="hover:bg-[#f8faf9]">
                      <td className="py-3.5 px-5 font-semibold text-[#111a16]">{row.material}</td>
                      <td className="py-3.5 px-4 text-[#6a7a72]">{row.typicalSource}</td>
                      <td className="py-3.5 px-4 text-[#43534b]">{row.safeCutTool}</td>
                      <td className="py-3.5 px-4 text-[#43534b]">{row.bestAdhesive}</td>
                      <td className="py-3.5 px-4 text-[#6a7a72]">{row.moistureRating}</td>
                      <td className="py-3.5 px-4 font-mono tabular-nums font-semibold text-[#16a34a]">{row.co2Factor}</td>
                      <td className="py-3.5 px-5 text-[#52625a] max-w-[240px]">{row.engineeringNote}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="bg-[#edf4ef]/75 border border-[#dce8df] rounded-xl p-6 space-y-2">
            <h2 className="text-sm font-semibold text-[#14532d]">Baseline handling & lab safety checklist</h2>
            <ul className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-2 text-xs text-[#43534b] pt-1">
              <li>• Rinse and drain containers so food residue never contaminates dry recycling bales.</li>
              <li>• Tape lithium and 9V battery terminals before placing in e-waste drop-off boxes.</li>
              <li>• Never place ceramic mugs, drinking glasses, or plastic bags into standard blue bins.</li>
              <li>• Restrict all student DIY lighting and e-waste reuse builds strictly to ≤12V DC.</li>
              <li>• Cut away from your body on a stable mat using a steel ruler guide and eye protection.</li>
              <li>• Ensure ventilation when using adhesives, solvents, or hot glue guns.</li>
            </ul>
          </section>
        </div>
      )}
    </div>
  );
}
