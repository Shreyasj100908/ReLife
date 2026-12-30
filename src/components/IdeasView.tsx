import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  Check,
  CheckCircle2,
  Clock,
  Lightbulb,
  Plus,
  Recycle,
  RefreshCw,
} from 'lucide-react';
import { IdeaImage } from './IdeaImage';
import type {
  AddOneMoreHint,
  DifficultyLevel,
  IdeaActionType,
  ItemDisposition,
  ProjectIdea,
  WasteAction,
} from '../types';

interface IdeasViewProps {
  ideas: ProjectIdea[];
  dispositionPlan: ItemDisposition[];
  hints: AddOneMoreHint[];
  hasGenerated: boolean;
  availableTools: string[];
  savedTitles: Set<string>;
  onSelectIdea: (idea: ProjectIdea) => void;
  onSaveIdea: (idea: ProjectIdea) => void;
  onAddHintItem: (hint: AddOneMoreHint) => void;
  onLogDispositionReport: () => void;
  onTryAgain: () => void;
}

function actionColorClass(action: WasteAction) {
  switch (action) {
    case 'Reuse':
      return 'text-[#14532d]';
    case 'Repair':
      return 'text-[#0c4a6e]';
    case 'Recycle':
      return 'text-[#1d4ed8]';
    case 'Compost':
      return 'text-[#3f6212]';
    case 'Special Disposal':
      return 'text-[#991b1b]';
  }
}

export function IdeasView({
  ideas,
  dispositionPlan,
  hints,
  hasGenerated,
  availableTools,
  savedTitles,
  onSelectIdea,
  onSaveIdea,
  onAddHintItem,
  onLogDispositionReport,
  onTryAgain,
}: IdeasViewProps) {
  const [actionFilter, setActionFilter] = useState<'All' | IdeaActionType>('All');
  const [difficultyFilter, setDifficultyFilter] = useState<'All' | DifficultyLevel>('All');
  const [timeFilter, setTimeFilter] = useState<number>(0);
  const [matchToolsOnly, setMatchToolsOnly] = useState(false);
  const [sortBy, setSortBy] = useState<'rank' | 'utilization' | 'time'>('rank');
  const [addedHintNames, setAddedHintNames] = useState<string[]>([]);

  const filteredIdeas = useMemo(() => {
    const normalizedUserTools = availableTools.map((t) => t.toLowerCase());

    const result = ideas.filter((idea) => {
      if (actionFilter !== 'All' && (idea.actionType || 'Upcycle') !== actionFilter) return false;
      if (difficultyFilter !== 'All' && idea.difficulty !== difficultyFilter) return false;
      if (timeFilter > 0 && idea.timeMinutes > timeFilter) return false;
      if (matchToolsOnly && normalizedUserTools.length > 0) {
        const missing = idea.tools.some((reqTool) => {
          const req = reqTool.toLowerCase();
          return !normalizedUserTools.some(
            (u) =>
              u.includes(req.split('/')[0].trim()) ||
              req.includes(u.split('/')[0].trim())
          );
        });
        if (missing) return false;
      }
      return true;
    });

    return [...result].sort((a, b) => {
      if (sortBy === 'utilization') return b.utilizationPercent - a.utilizationPercent;
      if (sortBy === 'time') return a.timeMinutes - b.timeMinutes;
      return b.matchScore - a.matchScore;
    });
  }, [ideas, actionFilter, difficultyFilter, timeFilter, matchToolsOnly, availableTools, sortBy]);

  function handleAddHint(hint: AddOneMoreHint) {
    onAddHintItem(hint);
    setAddedHintNames((prev) => [...prev, hint.itemName]);
  }

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#e2e8e4] pb-5">
        <div>
          <h1 className="text-2xl font-bold text-[#111a16] tracking-tight">
            {hasGenerated ? 'Your reuse & recycling plan' : 'Reuse & recycling plans'}
          </h1>
          <p className="text-sm text-[#52625a] mt-1">
            Review sorting rules for every item, then compare ranked reuse, repair, and functional build options.
          </p>
        </div>
        <button
          type="button"
          onClick={onTryAgain}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-[#e2e8e4] text-[#111a16] text-xs font-semibold hover:bg-[#f1f4f2] cursor-pointer whitespace-nowrap shrink-0"
        >
          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
          Edit Materials
        </button>
      </div>

      {dispositionPlan.length > 0 && (
        <section className="bg-white border border-[#e2e8e4] rounded-xl overflow-hidden">
          <div className="px-6 py-4 bg-[#edf4ef]/70 border-b border-[#e2e8e4] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Recycle className="w-4 h-4 text-[#14532d] shrink-0" aria-hidden="true" />
              <div>
                <h2 className="text-sm font-semibold text-[#111a16]">
                  Material-by-material sorting plan
                </h2>
                <p className="text-xs text-[#52625a]">
                  Recommended bin streams, codes, prep checklists, and contamination notes.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onLogDispositionReport}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#14532d] text-white text-xs font-semibold hover:bg-[#114526] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              Log Recycling Report
            </button>
          </div>

          <div className="divide-y divide-[#edf1ee]">
            {dispositionPlan.map((entry, idx) => (
              <div key={`${entry.itemName}-${idx}`} className="px-6 py-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                <div className="lg:col-span-4 space-y-1">
                  <div className="text-xs flex flex-wrap items-center gap-x-1.5">
                    <span className={`font-semibold ${actionColorClass(entry.recommendedAction)}`}>
                      {entry.recommendedAction}
                    </span>
                    <span aria-hidden="true" className="text-[#b8c4bc]">·</span>
                    <span className="font-mono text-[#6a7a72]">{entry.resinOrCode}</span>
                  </div>
                  <div className="text-sm font-semibold text-[#111a16]">{entry.itemName}</div>
                  <div className="text-xs text-[#52625a]">
                    Bin: <span className="text-[#111a16] font-medium">{entry.binStream}</span>
                  </div>
                  <div className="text-xs text-[#6a7a72] font-mono tabular-nums">
                    Breakdown: {entry.decompositionYears}
                  </div>
                </div>

                <div className="lg:col-span-5 space-y-1">
                  <div className="text-xs font-medium text-[#111a16]">Prep checklist</div>
                  <ul className="space-y-1 text-xs text-[#43534b]">
                    {entry.prepChecklist.map((step, sIdx) => (
                      <li key={sIdx} className="flex items-start gap-2">
                        <span className="text-[#16a34a] mt-0.5">•</span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="lg:col-span-3 bg-amber-50/70 border border-amber-200/80 rounded-lg p-3 text-xs text-amber-900 flex items-start gap-2">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-700" aria-hidden="true" />
                  <span>{entry.contaminationNote}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-[#111a16] tracking-tight">
            Ranked reuse, repair & utility actions
          </h2>
          <span className="text-xs text-[#6a7a72] font-mono tabular-nums">
            {filteredIdeas.length} of {ideas.length} shown
          </span>
        </div>

        <div className="bg-white border border-[#e2e8e4] rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-0.5 p-0.5 bg-[#f1f4f2] rounded-lg">
              {(['All', 'Reuse', 'Repair', 'Utility', 'Upcycle'] as const).map((kind) => (
                <button
                  key={kind}
                  type="button"
                  onClick={() => setActionFilter(kind)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
                    actionFilter === kind
                      ? 'bg-white text-[#14532d] font-semibold shadow-xs'
                      : 'text-[#52625a] hover:text-[#111a16]'
                  }`}
                >
                  {kind}
                </button>
              ))}
            </div>

            <select
              aria-label="Filter by difficulty"
              value={difficultyFilter}
              onChange={(e) => setDifficultyFilter(e.target.value as 'All' | DifficultyLevel)}
              className="px-3 py-1.5 text-xs font-medium bg-[#f8faf9] border border-[#e2e8e4] rounded-lg text-[#111a16]"
            >
              <option value="All">All levels</option>
              <option value="Beginner">Beginner</option>
              <option value="Intermediate">Intermediate</option>
              <option value="Engineering">Engineering</option>
            </select>

            <select
              aria-label="Filter by maximum time"
              value={timeFilter}
              onChange={(e) => setTimeFilter(Number(e.target.value))}
              className="px-3 py-1.5 text-xs font-medium bg-[#f8faf9] border border-[#e2e8e4] rounded-lg text-[#111a16]"
            >
              <option value={0}>Any duration</option>
              <option value={30}>≤ 30 min</option>
              <option value={60}>≤ 60 min</option>
              <option value={90}>≤ 90 min</option>
            </select>

            <button
              type="button"
              onClick={() => setMatchToolsOnly((v) => !v)}
              disabled={availableTools.length === 0}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed ${
                matchToolsOnly
                  ? 'bg-[#edf4ef] border-[#14532d]/30 text-[#14532d] font-semibold'
                  : 'bg-[#f8faf9] border-[#e2e8e4] text-[#52625a] hover:text-[#111a16]'
              }`}
            >
              {matchToolsOnly && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
              Match tools{availableTools.length > 0 ? ` (${availableTools.length})` : ''}
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="text-[#6a7a72]">Sort</span>
            <select
              aria-label="Sort ideas"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'rank' | 'utilization' | 'time')}
              className="px-3 py-1.5 text-xs font-medium bg-[#f8faf9] border border-[#e2e8e4] rounded-lg text-[#111a16]"
            >
              <option value="rank">Best Match</option>
              <option value="utilization">Utilization %</option>
              <option value="time">Fastest Action</option>
            </select>
          </div>
        </div>
      </div>

      {filteredIdeas.length === 0 ? (
        <div className="bg-white border border-[#e2e8e4] rounded-xl p-12 text-center space-y-3">
          <h3 className="text-sm font-semibold text-[#111a16]">No plans match those filters</h3>
          <p className="text-xs text-[#6a7a72]">
            Reset the action type, duration, or tool match filter to view all suggestions.
          </p>
          <button
            type="button"
            onClick={() => {
              setActionFilter('All');
              setDifficultyFilter('All');
              setTimeFilter(0);
              setMatchToolsOnly(false);
            }}
            className="px-4 py-2 rounded-lg bg-[#14532d] text-white text-xs font-semibold hover:bg-[#114526] cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredIdeas.map((idea, index) => {
            const isSaved = savedTitles.has(idea.title.toLowerCase());
            return (
              <article
                key={idea.id}
                className="bg-white border border-[#e2e8e4] rounded-xl overflow-hidden flex flex-col hover:border-[#b8c4bc]"
              >
                <button
                  type="button"
                  onClick={() => onSelectIdea(idea)}
                  className="text-left block w-full aspect-[4/3] overflow-hidden bg-[#edf4ef] cursor-pointer"
                >
                  <IdeaImage
                    imageKey={idea.imageKey}
                    className="w-full h-full object-cover hover:scale-[1.03] transition-transform duration-300"
                  />
                </button>

                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs text-[#6a7a72]">
                      <span className="font-mono tabular-nums font-semibold text-[#16a34a]">
                        #{index + 1} · {idea.actionType || 'Utility'} · {Math.round(idea.matchScore)}%
                      </span>
                      <span className="font-mono tabular-nums">
                        {Math.round(idea.utilizationPercent)}% utilised
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onSelectIdea(idea)}
                      className="text-left text-base font-semibold text-[#111a16] hover:text-[#14532d] cursor-pointer leading-snug"
                    >
                      {idea.title}
                    </button>

                    <p className="text-xs text-[#52625a] leading-relaxed line-clamp-2">
                      {idea.summary}
                    </p>

                    <div className="text-xs text-[#6a7a72] pt-1 flex flex-wrap items-center gap-x-1.5">
                      <span>{idea.difficulty}</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                        <Clock className="w-3 h-3" aria-hidden="true" />
                        {idea.timeMinutes} min
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{Math.round(idea.estimatedMassGrams)} g</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-3 border-t border-[#edf1ee]">
                    <button
                      type="button"
                      onClick={() => onSelectIdea(idea)}
                      className="flex-1 py-2 px-3 rounded-lg bg-[#14532d] text-white text-xs font-semibold hover:bg-[#114526] cursor-pointer whitespace-nowrap"
                    >
                      View Guide
                    </button>
                    <button
                      type="button"
                      onClick={() => onSaveIdea(idea)}
                      disabled={isSaved}
                      aria-label={isSaved ? 'Saved' : `Save ${idea.title}`}
                      className="py-2 px-3 rounded-lg bg-[#f8faf9] border border-[#e2e8e4] text-[#111a16] text-xs font-medium hover:bg-[#f1f4f2] disabled:opacity-60 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    >
                      <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
                      {isSaved ? 'Saved' : 'Save'}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {hints.length > 0 && (
        <section className="bg-[#edf4ef]/70 border border-[#dce8df] rounded-xl p-6 space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-lg bg-white border border-[#e2e8e4] text-[#14532d] flex items-center justify-center shrink-0">
              <Lightbulb className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[#111a16]">Add one more item hints</h2>
              <p className="text-xs text-[#52625a] mt-0.5">
                Pair one extra everyday item to unlock stronger repairs, cleaner composting, or higher utilization.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {hints.map((hint, idx) => {
              const added = addedHintNames.includes(hint.itemName);
              return (
                <div key={idx} className="bg-white border border-[#e2e8e4] rounded-xl p-4 flex flex-col justify-between gap-3">
                  <div className="space-y-1">
                    <div className="text-xs font-mono tabular-nums text-[#16a34a] font-semibold">
                      +{Math.round(hint.utilizationBoost)}% utilization potential
                    </div>
                    <h3 className="text-sm font-semibold text-[#111a16]">
                      {hint.quantity} {hint.unit} · {hint.itemName}
                    </h3>
                    <p className="text-xs text-[#52625a]">
                      Unlocks: <span className="font-medium text-[#111a16]">{hint.unlocksProject}</span>
                    </p>
                    <p className="text-xs text-[#6a7a72] leading-relaxed">{hint.benefit}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleAddHint(hint)}
                    disabled={added}
                    className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[#f8faf9] border border-[#e2e8e4] text-xs font-semibold text-[#14532d] hover:bg-[#edf4ef] disabled:opacity-60 cursor-pointer"
                  >
                    {added ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#16a34a]" aria-hidden="true" />
                        Added to inventory
                      </>
                    ) : (
                      <>
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        Add & keep planning
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
