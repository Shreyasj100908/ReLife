import { useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  CheckCircle2,
  Clock,
  Printer,
  Wrench,
  X,
} from 'lucide-react';
import { IdeaImage } from './IdeaImage';
import type { ProjectIdea } from '../types';

interface IdeaDetailModalProps {
  idea: ProjectIdea;
  isSaved: boolean;
  onClose: () => void;
  onSave: (idea: ProjectIdea) => void;
  onComplete: (idea: ProjectIdea) => void;
}

export function IdeaDetailModal({
  idea,
  isSaved,
  onClose,
  onSave,
  onComplete,
}: IdeaDetailModalProps) {
  const [checkedSteps, setCheckedSteps] = useState<number[]>([]);

  function toggleStep(index: number) {
    setCheckedSteps((prev) =>
      prev.includes(index) ? prev.filter((i) => i !== index) : [...prev, index]
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-[#111a16]/45 backdrop-blur-[2px] flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={idea.title}
    >
      <div className="bg-white border border-[#e2e8e4] rounded-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto shadow-2xl print-clean">
        <div className="sticky top-0 z-10 bg-white/95 backdrop-blur border-b border-[#edf1ee] px-6 py-4 flex items-center justify-between gap-4 no-print">
          <div className="text-xs font-medium text-[#6a7a72] truncate">
            Build Blueprint · {idea.purpose} · {idea.difficulty}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#e2e8e4] text-[#111a16] rounded-lg hover:bg-[#f1f4f2] cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              Print Sheet
            </button>
            <button
              onClick={onClose}
              aria-label="Close details"
              className="p-1.5 rounded-lg text-[#52625a] hover:bg-[#f1f4f2] cursor-pointer"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="p-6 sm:p-8 space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-stretch">
            <div className="md:col-span-5 rounded-xl overflow-hidden border border-[#e2e8e4] min-h-[220px] bg-[#edf4ef]">
              <IdeaImage imageKey={idea.imageKey} className="w-full h-full object-cover" />
            </div>

            <div className="md:col-span-7 flex flex-col justify-between space-y-4">
              <div>
                <div className="text-xs font-medium text-[#16a34a] mb-1">
                  {idea.isStarter ? 'Reference Blueprint' : `Match Rank · ${Math.round(idea.matchScore)}% fit`}
                </div>
                <h2 className="text-2xl sm:text-3xl font-bold text-[#111a16]">
                  {idea.title}
                </h2>
                <p className="text-sm text-[#52625a] mt-2 leading-relaxed">{idea.summary}</p>
              </div>

              <div className="grid grid-cols-3 gap-4 border-y border-[#edf1ee] py-3.5">
                <div>
                  <div className="text-xs text-[#6a7a72]">Utilization</div>
                  <div className="text-lg font-bold text-[#16a34a] font-mono tabular-nums">
                    {Math.round(idea.utilizationPercent)}%
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#6a7a72] flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" aria-hidden="true" /> Time
                  </div>
                  <div className="text-lg font-bold text-[#111a16] font-mono tabular-nums">
                    {idea.timeMinutes} min
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#6a7a72]">Mass saved</div>
                  <div className="text-lg font-bold text-[#111a16] font-mono tabular-nums">
                    {Math.round(idea.estimatedMassGrams)} g
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-3 no-print">
                <button
                  onClick={() => onSave(idea)}
                  disabled={isSaved}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#14532d] text-white text-sm font-semibold hover:bg-[#114526] disabled:opacity-60 cursor-pointer whitespace-nowrap"
                >
                  <Bookmark className="w-4 h-4" aria-hidden="true" />
                  {isSaved ? 'Saved' : 'Save Idea'}
                </button>
                <button
                  onClick={() => onComplete(idea)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#edf4ef] border border-[#d1e0d5] text-[#14532d] text-sm font-semibold hover:bg-[#dce8df] cursor-pointer whitespace-nowrap"
                >
                  <CheckCircle2 className="w-4 h-4 text-[#16a34a]" aria-hidden="true" />
                  Mark Completed
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-[#f8faf9] border border-[#e2e8e4] rounded-xl p-5 space-y-3">
              <h3 className="text-sm font-semibold text-[#111a16]">Bill of materials</h3>
              <ul className="space-y-1.5 text-sm text-[#2c3832]">
                {idea.materialsUsed.map((m, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="text-[#16a34a] mt-0.5">•</span>
                    <span>{m}</span>
                  </li>
                ))}
              </ul>
              {idea.leftoverNotes && (
                <p className="text-xs text-[#6a7a72] pt-2 border-t border-[#e2e8e4]">
                  Leftovers: {idea.leftoverNotes}
                </p>
              )}
            </div>

            <div className="bg-[#f8faf9] border border-[#e2e8e4] rounded-xl p-5 space-y-3">
              <h3 className="text-sm font-semibold text-[#111a16] flex items-center gap-2">
                <Wrench className="w-4 h-4 text-[#52625a]" aria-hidden="true" />
                Tools required
              </h3>
              <ul className="space-y-1.5 text-sm text-[#2c3832]">
                {idea.tools.map((tool, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="text-[#6a7a72] mt-0.5">•</span>
                    <span>{tool}</span>
                  </li>
                ))}
              </ul>
              <p className="text-xs text-[#6a7a72] pt-2 border-t border-[#e2e8e4] font-mono tabular-nums">
                Est. CO₂e avoided: {Math.round(idea.estimatedCo2Grams)} g · Water saved: {Math.round(idea.waterSavedLiters)} L
              </p>
            </div>
          </div>

          <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-5 space-y-2">
            <h3 className="text-sm font-semibold text-amber-900 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600" aria-hidden="true" />
              Safety tips & precautions
            </h3>
            <ul className="space-y-1.5 text-sm text-amber-900/90">
              {idea.safetyTips.map((tip, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span aria-hidden="true">•</span>
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-[#111a16]">Step-by-step instructions</h3>
              <span className="text-xs text-[#6a7a72] font-mono tabular-nums">
                {checkedSteps.length}/{idea.steps.length} done
              </span>
            </div>
            <div className="divide-y divide-[#edf1ee] border border-[#e2e8e4] rounded-xl overflow-hidden">
              {idea.steps.map((step, idx) => {
                const done = checkedSteps.includes(idx);
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => toggleStep(idx)}
                    className={`w-full text-left px-5 py-4 flex items-start gap-4 cursor-pointer ${
                      done ? 'bg-[#edf4ef]/70' : 'bg-white hover:bg-[#f8faf9]'
                    }`}
                  >
                    <span
                      className={`w-6 h-6 rounded-full border text-xs font-mono font-semibold flex items-center justify-center shrink-0 mt-0.5 ${
                        done
                          ? 'bg-[#14532d] border-[#14532d] text-white'
                          : 'border-[#c6d2c9] text-[#111a16]'
                      }`}
                    >
                      {done ? '✓' : idx + 1}
                    </span>
                    <span className={`text-sm leading-relaxed ${done ? 'line-through text-[#6a7a72]' : 'text-[#1f2c26]'}`}>
                      {step}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="bg-[#edf4ef] border border-[#d1e0d5] rounded-xl p-5 space-y-1">
            <div className="text-xs font-semibold text-[#14532d]">Engineering principle</div>
            <p className="text-sm text-[#2c3832] leading-relaxed">{idea.engineeringNote}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
