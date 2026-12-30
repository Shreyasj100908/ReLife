import { useState } from 'react';
import { CheckCircle2, Clock, Trash2 } from 'lucide-react';
import { IdeaImage } from './IdeaImage';
import type {
  IdeaStatus,
  ProjectHistoryRecord,
  ProjectIdea,
  SavedIdeaRecord,
} from '../types';

interface SavedViewProps {
  userSignedIn: boolean;
  savedIdeas: SavedIdeaRecord[];
  history: ProjectHistoryRecord[];
  onSignIn: () => void;
  onUpdateStatus: (record: SavedIdeaRecord, nextStatus: IdeaStatus) => void;
  onUpdateNotes: (id: string, notes: string) => void;
  onDeleteSaved: (id: string) => void;
  onDeleteHistory: (id: string) => void;
  onOpenIdea: (idea: ProjectIdea) => void;
}

export function SavedView({
  userSignedIn,
  savedIdeas,
  history,
  onSignIn,
  onUpdateStatus,
  onUpdateNotes,
  onDeleteSaved,
  onDeleteHistory,
  onOpenIdea,
}: SavedViewProps) {
  const [tab, setTab] = useState<'saved' | 'history'>('saved');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');

  if (!userSignedIn) {
    return (
      <div className="py-12">
        <div className="max-w-lg mx-auto bg-white border border-[#e2e8e4] rounded-xl p-10 text-center space-y-4">
          <h1 className="text-xl font-bold text-[#111a16]">Save ideas & track build history</h1>
          <p className="text-sm text-[#52625a] leading-relaxed">
            Sign in with Google to bookmark ranked reuse plans, record build notes, and sync completed waste utilization logs across devices.
          </p>
          <button
            type="button"
            onClick={onSignIn}
            className="px-5 py-2.5 rounded-lg bg-[#14532d] text-white text-xs font-semibold hover:bg-[#114526] cursor-pointer"
          >
            Sign in with Google
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#e2e8e4] pb-5">
        <div>
          <h1 className="text-2xl font-bold text-[#111a16] tracking-tight">Saved Library</h1>
          <p className="text-sm text-[#52625a] mt-1">
            Review bookmarked plans, track progress notes, and inspect your completed build history.
          </p>
        </div>

        <div className="flex items-center gap-0.5 p-1 bg-[#f1f4f2] rounded-lg shrink-0">
          <button
            type="button"
            onClick={() => setTab('saved')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap tabular-nums ${
              tab === 'saved'
                ? 'bg-white text-[#14532d] font-semibold shadow-xs'
                : 'text-[#52625a] hover:text-[#111a16]'
            }`}
          >
            Saved Ideas ({savedIdeas.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap tabular-nums ${
              tab === 'history'
                ? 'bg-white text-[#14532d] font-semibold shadow-xs'
                : 'text-[#52625a] hover:text-[#111a16]'
            }`}
          >
            Project History ({history.length})
          </button>
        </div>
      </div>

      {tab === 'saved' && (
        savedIdeas.length === 0 ? (
          <div className="bg-white border border-[#e2e8e4] rounded-xl p-12 text-center text-sm text-[#6a7a72]">
            No saved plans yet. Open any card in Reuse Plans and select Save to keep it here.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {savedIdeas.map((rec) => {
              const isLocked = rec.status === 'completed';
              return (
                <article
                  key={rec.id}
                  className="bg-white border border-[#e2e8e4] rounded-xl overflow-hidden flex flex-col"
                >
                  <div className="grid grid-cols-12">
                    <div className="col-span-4 min-h-[136px] bg-[#edf4ef]">
                      <IdeaImage imageKey={rec.imageKey} className="w-full h-full object-cover" />
                    </div>
                    <div className="col-span-8 p-5 space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className={`font-semibold ${rec.status === 'completed' ? 'text-[#16a34a]' : 'text-[#52625a]'}`}>
                          {rec.status === 'completed' ? 'Completed' : rec.status === 'in_progress' ? 'In Progress' : 'Saved'}
                        </span>
                        <span className="font-mono tabular-nums text-[#6a7a72]">{rec.utilizationPercent}% utilised</span>
                      </div>
                      <h2 className="text-sm font-semibold text-[#111a16] leading-snug">{rec.title}</h2>
                      <p className="text-xs text-[#52625a] line-clamp-2">{rec.summary}</p>
                      <div className="text-xs text-[#6a7a72] flex items-center gap-1.5 pt-0.5">
                        <span>{rec.difficulty}</span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                          <Clock className="w-3 h-3" aria-hidden="true" />
                          {rec.timeMinutes} min
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="px-5 py-3.5 border-t border-[#edf1ee] space-y-3 bg-[#f8faf9]/60 mt-auto">
                    {editingNoteId === rec.id ? (
                      <div className="space-y-2">
                        <textarea
                          rows={2}
                          value={noteDraft}
                          onChange={(e) => setNoteDraft(e.target.value)}
                          maxLength={500}
                          placeholder="Add build notes or measurements..."
                          className="w-full px-3 py-2 text-xs bg-white border border-[#e2e8e4] rounded-lg focus:outline-none focus:border-[#14532d]"
                        />
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              onUpdateNotes(rec.id, noteDraft);
                              setEditingNoteId(null);
                            }}
                            className="px-3 py-1 text-xs font-semibold bg-[#14532d] text-white rounded-md cursor-pointer"
                          >
                            Save note
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingNoteId(null)}
                            className="px-3 py-1 text-xs text-[#52625a] hover:text-[#111a16] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-start justify-between gap-2 text-xs text-[#52625a]">
                        <span>{rec.userNotes ? rec.userNotes : 'No build notes yet.'}</span>
                        {!isLocked && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingNoteId(rec.id);
                              setNoteDraft(rec.userNotes || '');
                            }}
                            className="text-[#14532d] font-medium hover:underline shrink-0 cursor-pointer"
                          >
                            Edit note
                          </button>
                        )}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#edf1ee]">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            onOpenIdea({
                              id: rec.id,
                              title: rec.title,
                              summary: rec.summary,
                              purpose: rec.purpose,
                              imageKey: rec.imageKey,
                              difficulty: rec.difficulty,
                              timeMinutes: rec.timeMinutes,
                              matchScore: 90,
                              utilizationPercent: rec.utilizationPercent,
                              estimatedMassGrams: rec.estimatedMassGrams,
                              estimatedCo2Grams: rec.estimatedCo2Grams,
                              waterSavedLiters: Math.round(rec.estimatedMassGrams * 0.4),
                              whyItRanksHigh: 'Saved in your ReLife library.',
                              materialsUsed: rec.materials,
                              leftoverNotes: '',
                              tools: rec.tools,
                              safetyTips: rec.safetyTips,
                              steps: rec.steps,
                              engineeringNote: rec.engineeringNote,
                            })
                          }
                          className="px-3 py-1.5 text-xs font-medium bg-white border border-[#e2e8e4] rounded-lg text-[#111a16] hover:bg-[#f1f4f2] cursor-pointer"
                        >
                          Open Guide
                        </button>
                        {!isLocked && rec.status === 'saved' && (
                          <button
                            type="button"
                            onClick={() => onUpdateStatus(rec, 'in_progress')}
                            className="px-3 py-1.5 text-xs font-medium bg-[#edf4ef] rounded-lg text-[#14532d] hover:bg-[#dce8df] cursor-pointer"
                          >
                            Start Build
                          </button>
                        )}
                        {!isLocked && (
                          <button
                            type="button"
                            onClick={() => onUpdateStatus(rec, 'completed')}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-[#14532d] text-white rounded-lg hover:bg-[#114526] cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                            Complete
                          </button>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => onDeleteSaved(rec.id)}
                        aria-label={`Delete ${rec.title}`}
                        className="p-1.5 text-[#6a7a72] hover:text-[#b91c1c] rounded-md hover:bg-[#fef2f2] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )
      )}

      {tab === 'history' && (
        history.length === 0 ? (
          <div className="bg-white border border-[#e2e8e4] rounded-xl p-12 text-center text-sm text-[#6a7a72]">
            No completed builds logged yet. Mark a plan completed to record its waste diversion metrics.
          </div>
        ) : (
          <div className="bg-white border border-[#e2e8e4] rounded-xl overflow-x-auto">
            <table className="w-full text-left text-sm min-w-[700px]">
              <thead className="bg-[#f8faf9] border-b border-[#e2e8e4] text-xs font-semibold text-[#52625a]">
                <tr>
                  <th className="py-3 px-5">Project</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Materials Reused</th>
                  <th className="py-3 px-4 text-right">Utilization</th>
                  <th className="py-3 px-4 text-right">Mass Saved</th>
                  <th className="py-3 px-4 text-right">CO₂e Avoided</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#edf1ee]">
                {history.map((item) => (
                  <tr key={item.id} className="hover:bg-[#f8faf9]">
                    <td className="py-3.5 px-5 font-semibold text-[#111a16]">
                      <div>{item.ideaTitle}</div>
                      <div className="text-xs font-normal text-[#6a7a72]">{item.purpose} · {item.difficulty}</div>
                    </td>
                    <td className="py-3.5 px-4 text-xs font-mono tabular-nums text-[#6a7a72]">
                      {item.createdAtMs ? new Date(item.createdAtMs).toLocaleDateString() : 'Today'}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#52625a] max-w-[240px]">
                      {item.reusedItems.join(', ')}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-[#16a34a]">
                      {item.utilizationPercent}%
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#111a16]">
                      {item.massDivertedGrams} g
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#111a16]">
                      {item.co2AvoidedGrams} g
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => onDeleteHistory(item.id)}
                        aria-label={`Remove ${item.ideaTitle} from history`}
                        className="p-1.5 text-[#6a7a72] hover:text-[#b91c1c] rounded-md hover:bg-[#fef2f2] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}
    </div>
  );
}
