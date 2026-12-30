import { useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  Loader2,
  Plus,
  Recycle,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  AVAILABLE_TOOLS,
  CATEGORY_PRESETS,
  MATERIAL_CATEGORIES,
  PURPOSES,
  STARTER_BUNDLES,
  estimateItemMassGrams,
} from '../data/catalog';
import type {
  DifficultyLevel,
  FocusMode,
  MaterialCategory,
  MaterialCondition,
  MaterialDetectionResult,
  MaterialItem,
  MaterialUnit,
} from '../types';

interface DesignerViewProps {
  materials: MaterialItem[];
  purpose: string;
  focusMode: FocusMode;
  maxTime: number;
  preferredDifficulty: 'Any' | DifficultyLevel;
  availableTools: string[];
  isGenerating: boolean;
  generationError: string | null;
  onAddMaterial: (item: Omit<MaterialItem, 'id'>) => void;
  onUpdateMaterial: (id: string, patch: Partial<MaterialItem>) => void;
  onRemoveMaterial: (id: string) => void;
  onClearMaterials: () => void;
  onLoadPreset: (presetId: string) => void;
  onChangePurpose: (val: string) => void;
  onChangeFocusMode: (val: FocusMode) => void;
  onChangeMaxTime: (val: number) => void;
  onChangeDifficulty: (val: 'Any' | DifficultyLevel) => void;
  onToggleTool: (tool: string) => void;
  onGenerateIdeas: () => void;
}

const INPUT_CLASS =
  'w-full px-3 py-2 text-sm bg-[#f8faf9] border border-[#e2e8e4] rounded-lg text-[#111a16] placeholder:text-[#6a7a72] focus:outline-none focus:ring-2 focus:ring-[#14532d]/20 focus:border-[#14532d]';

export function DesignerView({
  materials,
  purpose,
  focusMode,
  maxTime,
  preferredDifficulty,
  availableTools,
  isGenerating,
  generationError,
  onAddMaterial,
  onUpdateMaterial,
  onRemoveMaterial,
  onClearMaterials,
  onLoadPreset,
  onChangePurpose,
  onChangeFocusMode,
  onChangeMaxTime,
  onChangeDifficulty,
  onToggleTool,
  onGenerateIdeas,
}: DesignerViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState<MaterialCategory>('Plastic');
  const [newQty, setNewQty] = useState(1);
  const [newUnit, setNewUnit] = useState<MaterialUnit>('items');
  const [newCondition, setNewCondition] = useState<MaterialCondition>('Clean');

  const [isDetecting, setIsDetecting] = useState(false);
  const [detectError, setDetectError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [detection, setDetection] = useState<MaterialDetectionResult | null>(null);

  const [draftName, setDraftName] = useState('');
  const [draftCategory, setDraftCategory] = useState<MaterialCategory>('Plastic');
  const [draftQty, setDraftQty] = useState(1);
  const [draftGrams, setDraftGrams] = useState(25);
  const [draftCondition, setDraftCondition] = useState<MaterialCondition>('Clean');

  const totalEstimatedGrams = materials.reduce((sum, m) => sum + estimateItemMassGrams(m), 0);

  function handleQuickAdd(e: React.FormEvent) {
    e.preventDefault();
    const label = newName.trim() || CATEGORY_PRESETS[newCategory].defaultName;
    onAddMaterial({
      name: label,
      category: newCategory,
      quantity: Math.max(0.1, Number(newQty) || 1),
      unit: newUnit,
      condition: newCondition,
    });
    setNewName('');
    setNewQty(1);
  }

  async function processPhotoFile(file: File) {
    if (!file.type.startsWith('image/')) {
      setDetectError('Please select a JPEG, PNG, or WebP photo.');
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      setDetectError('Photo must be under 6 MB.');
      return;
    }

    setDetectError(null);
    setDetection(null);
    setIsDetecting(true);

    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('Could not read image file.'));
        reader.onload = () => {
          const rawUrl = String(reader.result);
          const img = new Image();
          img.onerror = () => resolve(rawUrl);
          img.onload = () => {
            const maxDim = 640;
            const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
            const targetW = Math.max(1, Math.round(img.width * scale));
            const targetH = Math.max(1, Math.round(img.height * scale));
            const canvas = document.createElement('canvas');
            canvas.width = targetW;
            canvas.height = targetH;
            const ctx = canvas.getContext('2d');
            if (!ctx) {
              resolve(rawUrl);
              return;
            }
            ctx.drawImage(img, 0, 0, targetW, targetH);
            resolve(canvas.toDataURL('image/jpeg', 0.7));
          };
          img.src = rawUrl;
        };
        reader.readAsDataURL(file);
      });

      setPreviewUrl(dataUrl);

      const response = await fetch('/api/detect-material', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: dataUrl,
          mimeType: 'image/jpeg',
        }),
      });

      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload?.error || 'Material detection failed.');
      }

      const result = payload as MaterialDetectionResult;
      setDetection(result);
      setDraftName(result.itemName || CATEGORY_PRESETS[result.category].defaultName);
      setDraftCategory(result.category || 'Plastic');
      setDraftQty(Math.max(1, Math.round(result.suggestedQuantity || 1)));
      setDraftGrams(Math.max(1, Math.round(result.estimatedWeightGrams || 30)));
      setDraftCondition(result.condition || 'Clean');
    } catch (err) {
      setDetectError(err instanceof Error ? err.message : 'Unable to detect material from photo.');
    } finally {
      setIsDetecting(false);
    }
  }

  function handleConfirmDetected() {
    if (!detection) return;
    onAddMaterial({
      name: draftName.trim() || detection.itemName,
      category: draftCategory,
      quantity: Math.max(1, Number(draftQty) || 1),
      unit: 'items',
      condition: draftCondition,
      estimatedWeightGrams: Math.max(1, Number(draftGrams) || 25) * Math.max(1, Number(draftQty) || 1),
      detectedByAI: true,
    });
    setDetection(null);
    setPreviewUrl(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#e2e8e4] pb-5">
        <div>
          <h1 className="text-2xl font-bold text-[#111a16] tracking-tight">Materials Workspace</h1>
          <p className="text-sm text-[#52625a] mt-1">
            Add leftover items manually or scan a photo, then configure your pathway to build a complete plan.
          </p>
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          {STARTER_BUNDLES.map((bundle) => (
            <button
              key={bundle.id}
              type="button"
              onClick={() => onLoadPreset(bundle.id)}
              className="px-3 py-1.5 text-xs font-medium bg-white border border-[#e2e8e4] text-[#111a16] rounded-lg hover:bg-[#f1f4f2] cursor-pointer whitespace-nowrap"
            >
              {bundle.name}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-6">
          <form onSubmit={handleQuickAdd} className="bg-white border border-[#e2e8e4] rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="w-6 h-6 rounded-md bg-[#edf4ef] text-[#14532d] text-xs font-mono font-semibold flex items-center justify-center">
                  1
                </span>
                <h2 className="text-sm font-semibold text-[#111a16]">Add material manually</h2>
              </div>
              <span className="text-xs text-[#6a7a72]">Custom name or preset category</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-5">
                <label className="block text-xs font-medium text-[#52625a] mb-1.5">Item name</label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder={`e.g. ${CATEGORY_PRESETS[newCategory].defaultName}`}
                  className={INPUT_CLASS}
                />
              </div>

              <div className="sm:col-span-3">
                <label className="block text-xs font-medium text-[#52625a] mb-1.5">Category</label>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value as MaterialCategory)}
                  className={INPUT_CLASS}
                >
                  {MATERIAL_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#52625a] mb-1.5">Qty</label>
                <input
                  type="number"
                  min={0.1}
                  step="any"
                  value={newQty}
                  onChange={(e) => setNewQty(Number(e.target.value))}
                  className={`${INPUT_CLASS} font-mono tabular-nums`}
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#52625a] mb-1.5">Unit</label>
                <select
                  value={newUnit}
                  onChange={(e) => setNewUnit(e.target.value as MaterialUnit)}
                  className={INPUT_CLASS}
                >
                  <option value="items">items</option>
                  <option value="sheets">sheets</option>
                  <option value="g">g</option>
                  <option value="kg">kg</option>
                  <option value="m">m</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-2">
                <span className="text-xs text-[#6a7a72] font-medium">Condition</span>
                <div className="inline-flex items-center gap-0.5 p-0.5 bg-[#f1f4f2] rounded-lg">
                  {(['Clean', 'Needs Wash', 'Cut/Scrap'] as MaterialCondition[]).map((cond) => (
                    <button
                      type="button"
                      key={cond}
                      onClick={() => setNewCondition(cond)}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
                        newCondition === cond
                          ? 'bg-white text-[#111a16] shadow-xs'
                          : 'text-[#52625a] hover:text-[#111a16]'
                      }`}
                    >
                      {cond}
                    </button>
                  ))}
                </div>
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#14532d] text-white text-xs font-semibold rounded-lg hover:bg-[#114526] cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Add item
              </button>
            </div>
          </form>

          <div className="bg-white border border-[#e2e8e4] rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#edf1ee] flex items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-[#111a16] tabular-nums">
                  Logged inventory ({materials.length})
                </h2>
                <p className="text-xs text-[#6a7a72] font-mono tabular-nums mt-0.5">
                  Est. total mass: {totalEstimatedGrams >= 1000 ? `${(totalEstimatedGrams / 1000).toFixed(2)} kg` : `${totalEstimatedGrams} g`}
                </p>
              </div>
              {materials.length > 0 && (
                <button
                  type="button"
                  onClick={onClearMaterials}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#52625a] hover:text-[#b91c1c] cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  Clear all
                </button>
              )}
            </div>

            {materials.length === 0 ? (
              <div className="px-6 py-10 text-center text-sm text-[#6a7a72]">
                No materials logged yet. Add an item above, load a starter bundle, or upload a photo.
              </div>
            ) : (
              <div className="divide-y divide-[#edf1ee]">
                {materials.map((item) => (
                  <div
                    key={item.id}
                    className="px-6 py-3 flex flex-wrap items-center justify-between gap-3 hover:bg-[#f8faf9]"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium text-[#111a16] truncate">{item.name}</div>
                      <div className="text-xs text-[#6a7a72] mt-0.5 flex flex-wrap items-center gap-x-1.5">
                        <span>{item.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>{item.condition}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">~{estimateItemMassGrams(item)} g</span>
                        {item.detectedByAI && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#16a34a] font-medium">Scanned</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <input
                        type="number"
                        aria-label={`Quantity for ${item.name}`}
                        min={0.1}
                        step="any"
                        value={item.quantity}
                        onChange={(e) =>
                          onUpdateMaterial(item.id, { quantity: Math.max(0.1, Number(e.target.value) || 1) })
                        }
                        className="w-16 px-2 py-1 text-xs font-mono tabular-nums bg-[#f8faf9] border border-[#e2e8e4] rounded-md text-right focus:outline-none focus:border-[#14532d]"
                      />
                      <span className="text-xs text-[#6a7a72] w-11">{item.unit}</span>
                      <button
                        type="button"
                        onClick={() => onRemoveMaterial(item.id)}
                        aria-label={`Remove ${item.name}`}
                        className="p-1.5 text-[#6a7a72] hover:text-[#b91c1c] rounded-md hover:bg-[#fef2f2] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white border border-[#e2e8e4] rounded-xl p-6 space-y-5">
            <div className="flex items-center gap-2.5">
              <span className="w-6 h-6 rounded-md bg-[#edf4ef] text-[#14532d] text-xs font-mono font-semibold flex items-center justify-center">
                2
              </span>
              <h2 className="text-sm font-semibold text-[#111a16]">Pathway & constraints</h2>
            </div>

            <div>
              <div className="text-xs font-medium text-[#52625a] mb-2">Pathway focus</div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 bg-[#f1f4f2] rounded-lg">
                {(
                  [
                    { id: 'all', label: 'Complete Plan' },
                    { id: 'reuse_repair', label: 'Reuse & Repair' },
                    { id: 'upcycle', label: 'Functional Build' },
                    { id: 'recycle_prep', label: 'Recycle & Compost' },
                  ] as const
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => onChangeFocusMode(mode.id)}
                    className={`px-2.5 py-2 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
                      focusMode === mode.id
                        ? 'bg-white text-[#14532d] font-semibold shadow-xs'
                        : 'text-[#52625a] hover:text-[#111a16]'
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#52625a] mb-1.5">Purpose</label>
                <select
                  value={purpose}
                  onChange={(e) => onChangePurpose(e.target.value)}
                  className={INPUT_CLASS}
                >
                  {PURPOSES.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#52625a] mb-1.5">Difficulty</label>
                <select
                  value={preferredDifficulty}
                  onChange={(e) => onChangeDifficulty(e.target.value as 'Any' | DifficultyLevel)}
                  className={INPUT_CLASS}
                >
                  <option value="Any">Any level</option>
                  <option value="Beginner">Beginner</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Engineering">Engineering</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#52625a] mb-1.5">Max build time</label>
                <select
                  value={maxTime}
                  onChange={(e) => onChangeMaxTime(Number(e.target.value))}
                  className={INPUT_CLASS}
                >
                  <option value={0}>No limit</option>
                  <option value={30}>30 minutes</option>
                  <option value={60}>60 minutes</option>
                  <option value={90}>90 minutes</option>
                  <option value={120}>120+ minutes</option>
                </select>
              </div>
            </div>

            <div>
              <div className="text-xs font-medium text-[#52625a] mb-2">
                Available tools (ranks feasible builds higher)
              </div>
              <div className="flex flex-wrap gap-1.5">
                {AVAILABLE_TOOLS.map((tool) => {
                  const active = availableTools.includes(tool);
                  return (
                    <button
                      key={tool}
                      type="button"
                      onClick={() => onToggleTool(tool)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#edf4ef] border-[#14532d]/30 text-[#14532d] font-semibold'
                          : 'bg-[#f8faf9] border-[#e2e8e4] text-[#52625a] hover:bg-[#f1f4f2] hover:text-[#111a16]'
                      }`}
                    >
                      {active && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                      {tool}
                    </button>
                  );
                })}
              </div>
            </div>

            {generationError && (
              <div className="p-3 rounded-lg bg-[#fef2f2] border border-[#fecaca] text-xs text-[#991b1b]">
                {generationError}
              </div>
            )}

            <button
              type="button"
              onClick={onGenerateIdeas}
              disabled={isGenerating || materials.length === 0}
              className="w-full py-3 px-6 rounded-lg bg-[#14532d] text-white text-sm font-semibold hover:bg-[#114526] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  Building recycling & reuse plan...
                </>
              ) : (
                'Generate Reuse & Recycling Plan'
              )}
            </button>
          </div>
        </div>

        <aside className="lg:col-span-5 space-y-5">
          <div className="bg-white border border-[#e2e8e4] rounded-xl p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-[#edf4ef] text-[#14532d] flex items-center justify-center shrink-0">
                <Camera className="w-4 h-4" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-[#111a16]">Photo material detector</h2>
                <p className="text-xs text-[#6a7a72] mt-0.5 leading-relaxed">
                  Upload or capture a photo to identify the material, resin code, and prep steps. Edit any field before adding.
                </p>
              </div>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void processPhotoFile(file);
              }}
              className="hidden"
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isDetecting}
              className="w-full border border-dashed border-[#b8c4bc] bg-[#f8faf9] hover:bg-[#edf4ef]/60 rounded-xl p-7 flex flex-col items-center justify-center gap-2 text-center cursor-pointer disabled:opacity-60"
            >
              {isDetecting ? (
                <>
                  <Loader2 className="w-5 h-5 text-[#14532d] animate-spin" aria-hidden="true" />
                  <span className="text-xs font-semibold text-[#14532d]">Analyzing photo...</span>
                </>
              ) : (
                <>
                  <Upload className="w-5 h-5 text-[#14532d]" aria-hidden="true" />
                  <span className="text-sm font-semibold text-[#111a16]">Upload or capture a photo</span>
                  <span className="text-xs text-[#6a7a72]">JPEG, PNG, or WebP · Max 6 MB</span>
                </>
              )}
            </button>

            {detectError && (
              <div className="p-3 rounded-lg bg-[#fef2f2] border border-[#fecaca] text-xs text-[#991b1b]">
                {detectError}
              </div>
            )}

            {previewUrl && (
              <div className="rounded-lg overflow-hidden border border-[#e2e8e4] bg-[#f8faf9]">
                <img
                  src={previewUrl}
                  alt="Uploaded waste material preview"
                  className="w-full h-44 object-cover"
                />
              </div>
            )}

            {detection && (
              <div className="pt-4 border-t border-[#edf1ee] space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-medium text-[#16a34a] tabular-nums">
                      {detection.bestAction} · {detection.resinOrCode} · {Math.round(detection.confidence)}% match
                    </div>
                    <div className="text-sm font-semibold text-[#111a16] mt-0.5">
                      {detection.subType}
                    </div>
                    <div className="text-xs text-[#6a7a72] mt-0.5">
                      {detection.binStream} · {detection.recyclability}
                    </div>
                  </div>
                  <div className="text-right shrink-0 text-[11px] font-mono text-[#6a7a72] tabular-nums">
                    {detection.decompositionYears}
                  </div>
                </div>

                <div className="bg-[#f8faf9] border border-[#edf1ee] rounded-lg p-3.5 space-y-1.5 text-xs text-[#111a16]">
                  <div className="font-semibold text-[#14532d] flex items-center gap-1.5">
                    <Recycle className="w-3.5 h-3.5 text-[#16a34a]" aria-hidden="true" />
                    Direct reuse & prep
                  </div>
                  <p className="text-[#43534b] leading-relaxed">{detection.directReuseIdea || detection.prepTip}</p>
                  {Array.isArray(detection.prepSteps) && detection.prepSteps.length > 0 && (
                    <ul className="space-y-0.5 text-[#52625a] pt-1">
                      {detection.prepSteps.slice(0, 3).map((step, i) => (
                        <li key={i}>• {step}</li>
                      ))}
                    </ul>
                  )}
                </div>

                {detection.contaminationWarning && (
                  <div className="bg-amber-50/70 border border-amber-200/80 rounded-lg px-3 py-2 flex items-start gap-2 text-xs text-amber-900">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-700" aria-hidden="true" />
                    <span>{detection.contaminationWarning}</span>
                  </div>
                )}

                {detection.alternatives.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-xs font-medium text-[#52625a]">Wrong match? Select an alternative:</div>
                    <div className="flex flex-wrap gap-1.5">
                      {detection.alternatives.map((alt, idx) => (
                        <button
                          key={`${alt.itemName}-${idx}`}
                          type="button"
                          onClick={() => {
                            setDraftName(alt.itemName);
                            setDraftCategory(alt.category);
                          }}
                          className="px-2.5 py-1 text-xs bg-[#f8faf9] border border-[#e2e8e4] rounded-md text-[#111a16] hover:bg-[#edf4ef] cursor-pointer"
                        >
                          {alt.itemName} ({alt.category})
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3 pt-3 border-t border-[#edf1ee]">
                  <div className="col-span-2">
                    <label className="block text-xs font-medium text-[#52625a] mb-1">Item name</label>
                    <input
                      type="text"
                      value={draftName}
                      onChange={(e) => setDraftName(e.target.value)}
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#52625a] mb-1">Category</label>
                    <select
                      value={draftCategory}
                      onChange={(e) => setDraftCategory(e.target.value as MaterialCategory)}
                      className={INPUT_CLASS}
                    >
                      {MATERIAL_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#52625a] mb-1">Condition</label>
                    <select
                      value={draftCondition}
                      onChange={(e) => setDraftCondition(e.target.value as MaterialCondition)}
                      className={INPUT_CLASS}
                    >
                      <option value="Clean">Clean</option>
                      <option value="Needs Wash">Needs Wash</option>
                      <option value="Cut/Scrap">Cut/Scrap</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#52625a] mb-1">Quantity</label>
                    <input
                      type="number"
                      min={1}
                      value={draftQty}
                      onChange={(e) => setDraftQty(Math.max(1, Number(e.target.value) || 1))}
                      className={`${INPUT_CLASS} font-mono tabular-nums`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#52625a] mb-1">Est. g / item</label>
                    <input
                      type="number"
                      min={1}
                      value={draftGrams}
                      onChange={(e) => setDraftGrams(Math.max(1, Number(e.target.value) || 10))}
                      className={`${INPUT_CLASS} font-mono tabular-nums`}
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleConfirmDetected}
                    className="flex-1 py-2 px-4 bg-[#14532d] text-white text-xs font-semibold rounded-lg hover:bg-[#114526] cursor-pointer"
                  >
                    Add to Inventory
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDetection(null);
                      setPreviewUrl(null);
                    }}
                    className="py-2 px-3 bg-white border border-[#e2e8e4] text-[#52625a] text-xs font-medium rounded-lg hover:bg-[#f1f4f2] cursor-pointer"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="bg-[#edf4ef]/70 border border-[#dce8df] rounded-xl p-5 space-y-1.5">
            <h3 className="text-xs font-semibold text-[#14532d]">Engineering & safety note</h3>
            <p className="text-xs text-[#43534b] leading-relaxed">
              Accurate quantities improve mass and CO₂e estimates. Prioritize clean separation, mechanical joints over heavy glues, and strictly ≤12V DC for any lighting or e-waste reuse.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
