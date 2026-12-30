import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  BarChart3,
  Bookmark,
  Home,
  Layers,
  Leaf,
  Lightbulb,
  LogIn,
  LogOut,
  MapPin,
  Menu,
  Moon,
  Recycle,
  Search,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { ChatWidget } from './components/ChatWidget';
import { CommunityView } from './components/CommunityView';
import { DesignerView } from './components/DesignerView';
import { DonateView } from './components/DonateView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { IdeaDetailModal } from './components/IdeaDetailModal';
import { IdeasView } from './components/IdeasView';
import { ImpactView } from './components/ImpactView';
import { OverviewView } from './components/OverviewView';
import { SavedView } from './components/SavedView';
import { SorterView } from './components/SorterView';
import {
  DEFAULT_ADD_ONE_HINTS,
  DEFAULT_DISPOSITION_PLAN,
  STARTER_BUNDLES,
  STARTER_IDEAS,
  estimateImpactFromMass,
  estimateItemMassGrams,
} from './data/catalog';
import {
  auth,
  createCommunityPost,
  deleteCommunityPost,
  deleteProjectHistoryFromCloud,
  deleteSavedIdeaFromCloud,
  loadCommunityPosts,
  loadProjectHistory,
  loadSavedIdeas,
  loadUserProfile,
  logProjectHistoryInCloud,
  saveIdeaToCloud,
  saveUserProfileDetails,
  signInWithGoogle,
  signOutUser,
  updateCommunityPostStatus,
  updateSavedIdeaInCloud,
} from './firebase';
import type {
  ActiveReport,
  AddOneMoreHint,
  AppRoute,
  CommunityPost,
  CommunityPostStatus,
  CommunityPostType,
  DifficultyLevel,
  FocusMode,
  IdeaStatus,
  ItemDisposition,
  MaterialItem,
  ProjectHistoryRecord,
  ProjectIdea,
  SavedIdeaRecord,
  UserCommunityProfile,
  WasteLookupResult,
} from './types';

function createInitialMaterials(): MaterialItem[] {
  const classic = STARTER_BUNDLES[0];
  return classic.items.map((item, idx) => ({
    ...item,
    id: `init-${idx}-${Date.now()}`,
  }));
}

function buildReportFromIdea(idea: ProjectIdea, materials: MaterialItem[]): ActiveReport {
  const reusedItems =
    materials.length > 0
      ? materials.map((m) => ({
          name: m.name,
          category: m.category,
          quantityLabel: `${m.quantity} ${m.unit}`,
          massGrams: estimateItemMassGrams(m),
        }))
      : idea.materialsUsed.map((line) => ({
          name: line,
          category: 'Cardboard' as const,
          quantityLabel: '1 item',
          massGrams: Math.round(idea.estimatedMassGrams / Math.max(1, idea.materialsUsed.length)),
        }));

  const totalMass = reusedItems.reduce((sum, i) => sum + i.massGrams, 0);
  const totalImpact = reusedItems.reduce(
    (acc, item) => {
      const impact = estimateImpactFromMass(item.category, item.massGrams);
      return {
        co2: acc.co2 + impact.co2Grams,
        water: acc.water + impact.waterLiters,
      };
    },
    { co2: 0, water: 0 }
  );

  const totalInputCount =
    materials.length > 0
      ? materials.reduce((sum, m) => sum + (m.unit === 'items' ? m.quantity : 1), 0)
      : reusedItems.length;
  const reusedCount = Math.max(
    1,
    Math.round(totalInputCount * (Math.min(100, Math.max(40, idea.utilizationPercent)) / 100))
  );

  return {
    ideaTitle: idea.title,
    purpose: idea.purpose,
    imageKey: idea.imageKey,
    difficulty: idea.difficulty,
    timeMinutes: idea.timeMinutes,
    utilizationPercent: Math.round(idea.utilizationPercent),
    reusedItems,
    leftoverNote: idea.leftoverNotes,
    totalInputCount: Math.max(1, Math.round(totalInputCount)),
    reusedCount: Math.min(Math.max(1, Math.round(totalInputCount)), reusedCount),
    massDivertedGrams: Math.max(10, Math.round(totalMass || idea.estimatedMassGrams)),
    co2AvoidedGrams: Math.max(10, Math.round(idea.estimatedCo2Grams || totalImpact.co2)),
    waterSavedLiters: Math.max(1, Math.round(idea.waterSavedLiters || totalImpact.water)),
  };
}

function buildReportFromMaterials(materials: MaterialItem[]): ActiveReport {
  const reusedItems = materials.map((m) => ({
    name: m.name,
    category: m.category,
    quantityLabel: `${m.quantity} ${m.unit}`,
    massGrams: estimateItemMassGrams(m),
  }));
  const totalMass = reusedItems.reduce((sum, i) => sum + i.massGrams, 0);
  const totalImpact = reusedItems.reduce(
    (acc, item) => {
      const impact = estimateImpactFromMass(item.category, item.massGrams);
      return { co2: acc.co2 + impact.co2Grams, water: acc.water + impact.waterLiters };
    },
    { co2: 0, water: 0 }
  );
  const count = Math.max(1, materials.reduce((sum, m) => sum + (m.unit === 'items' ? m.quantity : 1), 0));

  return {
    ideaTitle: 'Sorted Recycling & Reuse Batch',
    purpose: 'Waste Sorting & Recycling',
    imageKey: 'desk_organizer',
    difficulty: 'Beginner',
    timeMinutes: 15,
    utilizationPercent: 95,
    reusedItems,
    leftoverNote: 'All logged items routed by waste hierarchy to reuse, recycling, composting, or safe drop-off.',
    totalInputCount: Math.round(count),
    reusedCount: Math.round(count),
    massDivertedGrams: Math.max(10, Math.round(totalMass)),
    co2AvoidedGrams: Math.max(10, Math.round(totalImpact.co2)),
    waterSavedLiters: Math.max(1, Math.round(totalImpact.water)),
  };
}

const ROUTE_META: Record<AppRoute, { section: string; label: string; ctaLabel?: string; ctaRoute?: AppRoute }> = {
  overview: { section: 'Home', label: 'Overview', ctaLabel: 'Plan Waste', ctaRoute: 'designer' },
  designer: { section: 'Workspace', label: 'Materials', ctaLabel: 'View Plans', ctaRoute: 'ideas' },
  ideas: { section: 'Workspace', label: 'Reuse Plans', ctaLabel: 'Edit Materials', ctaRoute: 'designer' },
  saved: { section: 'Workspace', label: 'Saved Library', ctaLabel: 'Browse Plans', ctaRoute: 'ideas' },
  sorter: { section: 'Tools', label: 'Waste Sorter', ctaLabel: 'Open Designer', ctaRoute: 'designer' },
  donate: { section: 'Tools', label: 'Donate Nearby', ctaLabel: 'Community Board', ctaRoute: 'community' },
  community: { section: 'Tools', label: 'Community', ctaLabel: 'Find Drop-Offs', ctaRoute: 'donate' },
  impact: { section: 'Reports', label: 'Impact Report', ctaLabel: 'Plan Waste', ctaRoute: 'designer' },
};

interface NavItem {
  id: AppRoute;
  label: string;
  icon: typeof Home;
  countKey?: 'materials' | 'ideas' | 'saved' | 'posts';
}

const NAV_GROUPS: Array<{ title: string; items: NavItem[] }> = [
  {
    title: 'Workspace',
    items: [
      { id: 'overview', label: 'Overview', icon: Home },
      { id: 'designer', label: 'Materials', icon: Layers, countKey: 'materials' },
      { id: 'ideas', label: 'Reuse Plans', icon: Lightbulb, countKey: 'ideas' },
      { id: 'saved', label: 'Saved Library', icon: Bookmark, countKey: 'saved' },
    ],
  },
  {
    title: 'Tools',
    items: [
      { id: 'sorter', label: 'Waste Sorter', icon: Search },
      { id: 'donate', label: 'Donate Nearby', icon: MapPin },
      { id: 'community', label: 'Community', icon: Users, countKey: 'posts' },
    ],
  },
  {
    title: 'Reports',
    items: [{ id: 'impact', label: 'Impact Report', icon: BarChart3 }],
  },
];

export default function App() {
  const [route, setRoute] = useState<AppRoute>('overview');
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      return localStorage.getItem('relife-theme') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [materials, setMaterials] = useState<MaterialItem[]>(() => createInitialMaterials());
  const [purpose, setPurpose] = useState('Waste Sorting & Recycling');
  const [focusMode, setFocusMode] = useState<FocusMode>('all');
  const [maxTime, setMaxTime] = useState(0);
  const [preferredDifficulty, setPreferredDifficulty] = useState<'Any' | DifficultyLevel>('Any');
  const [availableTools, setAvailableTools] = useState<string[]>([
    'Scissors',
    'Ruler',
    'Masking Tape',
    'Cleaning Brush',
  ]);

  const [ideas, setIdeas] = useState<ProjectIdea[]>(STARTER_IDEAS);
  const [dispositionPlan, setDispositionPlan] = useState<ItemDisposition[]>(DEFAULT_DISPOSITION_PLAN);
  const [hints, setHints] = useState<AddOneMoreHint[]>(DEFAULT_ADD_ONE_HINTS);
  const [hasGenerated, setHasGenerated] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationError, setGenerationError] = useState<string | null>(null);

  const [selectedIdea, setSelectedIdea] = useState<ProjectIdea | null>(null);
  const [savedIdeas, setSavedIdeas] = useState<SavedIdeaRecord[]>([]);
  const [history, setHistory] = useState<ProjectHistoryRecord[]>([]);
  const [activeReport, setActiveReport] = useState<ActiveReport>(() =>
    buildReportFromIdea(STARTER_IDEAS[1], createInitialMaterials())
  );

  const [toast, setToast] = useState<string | null>(null);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  const [userProfile, setUserProfile] = useState<UserCommunityProfile | null>(null);
  const [communityPosts, setCommunityPosts] = useState<CommunityPost[]>([]);
  const [communityLoading, setCommunityLoading] = useState(false);

  function showToast(message: string) {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 3200);
  }

  async function refreshCommunityPosts() {
    setCommunityLoading(true);
    try {
      const loaded = await loadCommunityPosts();
      setCommunityPosts(loaded);
    } catch (err) {
      console.error('Failed loading community posts:', err);
    } finally {
      setCommunityLoading(false);
    }
  }

  useEffect(() => {
    const isDark = theme === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
    try {
      localStorage.setItem('relife-theme', theme);
    } catch {
      // ignore storage quota/privacy restrictions
    }
  }, [theme]);

  useEffect(() => {
    const onQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  useEffect(() => {
    void refreshCommunityPosts();
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        try {
          const [loadedSaved, loadedHist, loadedProfile] = await Promise.all([
            loadSavedIdeas(nextUser.uid),
            loadProjectHistory(nextUser.uid),
            loadUserProfile(nextUser.uid),
          ]);
          setSavedIdeas(loadedSaved);
          setHistory(loadedHist);
          setUserProfile(loadedProfile);
        } catch (err) {
          console.error('Failed loading user data:', err);
        }
      } else {
        setSavedIdeas([]);
        setHistory([]);
        setUserProfile(null);
      }
    });
    return unsub;
  }, []);

  const savedTitles = useMemo(
    () => new Set(savedIdeas.map((s) => s.title.toLowerCase())),
    [savedIdeas]
  );

  const navCounts: Record<string, number> = {
    materials: materials.length,
    ideas: ideas.length,
    saved: savedIdeas.length,
    posts: communityPosts.length,
  };

  function handleNavigate(next: AppRoute) {
    setRoute(next);
    setMobileDrawerOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleSignIn() {
    try {
      await signInWithGoogle();
      showToast('Signed in to your ReLife workspace.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Sign-in was cancelled.');
    }
  }

  async function handleSignOut() {
    await signOutUser();
    showToast('Signed out.');
  }

  function handleAddMaterial(item: Omit<MaterialItem, 'id'>) {
    const id = `mat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setMaterials((prev) => [...prev, { ...item, id }]);
    showToast(`Added ${item.name} to Materials.`);
  }

  function handleUpdateMaterial(id: string, patch: Partial<MaterialItem>) {
    setMaterials((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  }

  function handleRemoveMaterial(id: string) {
    setMaterials((prev) => prev.filter((m) => m.id !== id));
  }

  function handleLoadPreset(presetId: string) {
    const found = STARTER_BUNDLES.find((b) => b.id === presetId);
    if (!found) return;
    setMaterials(
      found.items.map((item, idx) => ({
        ...item,
        id: `preset-${presetId}-${idx}-${Date.now()}`,
      }))
    );
    setPurpose(found.purpose);
    setRoute('designer');
    showToast(`Loaded ${found.name}.`);
  }

  function handleToggleTool(tool: string) {
    setAvailableTools((prev) =>
      prev.includes(tool) ? prev.filter((t) => t !== tool) : [...prev, tool]
    );
  }

  async function handleGenerateIdeas() {
    if (materials.length === 0) return;
    setGenerationError(null);
    setIsGenerating(true);

    try {
      const response = await fetch('/api/generate-ideas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          materials,
          purpose,
          focusMode,
          maxTime,
          preferredDifficulty,
          availableTools,
        }),
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload?.error || 'Could not generate recycling and reuse plan.');
      }

      if (Array.isArray(payload.dispositionPlan)) {
        setDispositionPlan(payload.dispositionPlan);
      }
      if (Array.isArray(payload.ideas) && payload.ideas.length > 0) {
        setIdeas(payload.ideas);
        setHasGenerated(true);
        setActiveReport(buildReportFromIdea(payload.ideas[0], materials));
      }
      if (Array.isArray(payload.addOneMoreHints)) {
        setHints(payload.addOneMoreHints);
      }

      setRoute('ideas');
      showToast(`Created sorting plan and ${payload.ideas?.length ?? 0} ranked actions.`);
    } catch (err) {
      setGenerationError(
        err instanceof Error ? err.message : 'Unable to generate plan right now.'
      );
    } finally {
      setIsGenerating(false);
    }
  }

  async function handleLogDispositionReport() {
    const report = buildReportFromMaterials(materials);
    setActiveReport(report);

    if (!user) {
      setRoute('impact');
      showToast('Report ready. Sign in to save recycling logs to history.');
      return;
    }

    try {
      const logged = await logProjectHistoryInCloud(user.uid, report);
      setHistory((prev) => [logged, ...prev]);
      setRoute('impact');
      showToast('Logged recycling & sorting batch to your impact report.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not log report.');
    }
  }

  async function handleLogQuickDiversion(item: WasteLookupResult) {
    const massGrams = Math.max(10, Math.round(item.estimatedWeightGrams || 40));
    const impact = estimateImpactFromMass(item.category, massGrams);
    const report: ActiveReport = {
      ideaTitle: `${item.bestAction}: ${item.itemName}`,
      purpose: item.binStream.slice(0, 60),
      imageKey: item.category === 'E-Waste' ? 'cable_organizer' : item.category === 'Organic' ? 'planter_stand' : 'desk_organizer',
      difficulty: 'Beginner',
      timeMinutes: 5,
      utilizationPercent: 100,
      reusedItems: [
        {
          name: item.itemName,
          category: item.category,
          quantityLabel: '1 item',
          massGrams,
        },
      ],
      leftoverNote: `Sorted via ReLife Sorter (${item.resinOrCode}) → ${item.binStream}`,
      totalInputCount: 1,
      reusedCount: 1,
      massDivertedGrams: massGrams,
      co2AvoidedGrams: impact.co2Grams,
      waterSavedLiters: Math.max(1, Math.round(impact.waterLiters)),
    };

    setActiveReport(report);
    if (!user) {
      showToast(`Logged ${item.itemName} in active report. Sign in to save history.`);
      return;
    }

    try {
      const logged = await logProjectHistoryInCloud(user.uid, report);
      setHistory((prev) => [logged, ...prev]);
      showToast(`Logged ${item.itemName} (${item.bestAction}) to your impact history.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not save log.');
    }
  }

  async function handleSaveIdea(idea: ProjectIdea) {
    if (!user) {
      showToast('Sign in with Google to save plans to your library.');
      return;
    }
    if (savedTitles.has(idea.title.toLowerCase())) {
      showToast('Already saved in your library.');
      return;
    }
    try {
      const created = await saveIdeaToCloud(user.uid, idea);
      setSavedIdeas((prev) => [created, ...prev]);
      showToast(`Saved "${idea.title}".`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not save plan.');
    }
  }

  async function handleCompleteIdea(idea: ProjectIdea) {
    const report = buildReportFromIdea(idea, materials);
    setActiveReport(report);
    setSelectedIdea(null);

    if (!user) {
      setRoute('impact');
      showToast('Report generated. Sign in to save completed builds.');
      return;
    }

    try {
      const logged = await logProjectHistoryInCloud(user.uid, report);
      setHistory((prev) => [logged, ...prev]);

      const matchingSaved = savedIdeas.find((s) => s.title.toLowerCase() === idea.title.toLowerCase());
      if (matchingSaved && matchingSaved.status !== 'completed') {
        await updateSavedIdeaInCloud(matchingSaved.id, { status: 'completed' });
        setSavedIdeas((prev) =>
          prev.map((s) => (s.id === matchingSaved.id ? { ...s, status: 'completed' } : s))
        );
      }

      setRoute('impact');
      showToast(`Logged "${idea.title}" to your impact report.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not log build history.');
    }
  }

  async function handleUpdateSavedStatus(record: SavedIdeaRecord, nextStatus: IdeaStatus) {
    try {
      await updateSavedIdeaInCloud(record.id, { status: nextStatus });
      setSavedIdeas((prev) =>
        prev.map((s) => (s.id === record.id ? { ...s, status: nextStatus } : s))
      );

      if (nextStatus === 'completed' && user) {
        const report = buildReportFromIdea(
          {
            id: record.id,
            title: record.title,
            summary: record.summary,
            purpose: record.purpose,
            imageKey: record.imageKey,
            difficulty: record.difficulty,
            timeMinutes: record.timeMinutes,
            matchScore: 90,
            utilizationPercent: record.utilizationPercent,
            estimatedMassGrams: record.estimatedMassGrams,
            estimatedCo2Grams: record.estimatedCo2Grams,
            waterSavedLiters: Math.round(record.estimatedMassGrams * 0.45),
            whyItRanksHigh: 'Completed from Saved Library',
            materialsUsed: record.materials,
            leftoverNotes: '',
            tools: record.tools,
            safetyTips: record.safetyTips,
            steps: record.steps,
            engineeringNote: record.engineeringNote,
          },
          []
        );
        const logged = await logProjectHistoryInCloud(user.uid, report);
        setHistory((prev) => [logged, ...prev]);
        setActiveReport(report);
        showToast(`Completed "${record.title}" and updated impact report.`);
      } else {
        showToast(`Updated status to ${nextStatus.replace('_', ' ')}.`);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update status.');
    }
  }

  async function handleUpdateSavedNotes(id: string, notes: string) {
    try {
      await updateSavedIdeaInCloud(id, { userNotes: notes });
      setSavedIdeas((prev) => prev.map((s) => (s.id === id ? { ...s, userNotes: notes } : s)));
      showToast('Notes saved.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not save notes.');
    }
  }

  async function handleDeleteSaved(id: string) {
    try {
      await deleteSavedIdeaFromCloud(id);
      setSavedIdeas((prev) => prev.filter((s) => s.id !== id));
      showToast('Removed from saved library.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not delete item.');
    }
  }

  async function handleDeleteHistory(id: string) {
    try {
      await deleteProjectHistoryFromCloud(id);
      setHistory((prev) => prev.filter((h) => h.id !== id));
      showToast('Removed history entry.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not remove entry.');
    }
  }

  function handleAddHintItem(hint: AddOneMoreHint) {
    handleAddMaterial({
      name: hint.itemName,
      category: hint.category,
      quantity: Math.max(1, hint.quantity || 1),
      unit: hint.unit === 'm' ? 'm' : hint.unit === 'g' ? 'g' : 'items',
      condition: 'Clean',
    });
  }

  async function handleSaveCommunityProfile(updates: {
    displayName: string;
    department?: string;
    contactPhone?: string;
  }) {
    if (!user) return;
    try {
      const saved = await saveUserProfileDetails(user.uid, updates);
      setUserProfile(saved);
      showToast('Private profile saved.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not save profile.');
    }
  }

  async function handleCreateCommunityPost(input: {
    postType: CommunityPostType;
    title: string;
    description: string;
    locationText: string;
    eventDate?: string;
    itemsTags: string[];
    isAnonymous: boolean;
    contactName?: string;
    contactPhone?: string;
  }): Promise<boolean> {
    if (!user) {
      showToast('Please sign in to publish a community post.');
      return false;
    }
    const created = await createCommunityPost(user.uid, input);
    setCommunityPosts((prev) => [created, ...prev]);
    showToast(
      input.isAnonymous
        ? 'Published anonymously to the community board.'
        : 'Published to the community board.'
    );
    return true;
  }

  async function handleUpdateCommunityPostStatus(id: string, status: CommunityPostStatus) {
    try {
      await updateCommunityPostStatus(id, status);
      setCommunityPosts((prev) => prev.map((p) => (p.id === id ? { ...p, status } : p)));
      showToast(status === 'closed' ? 'Post marked as closed.' : 'Post reopened.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update post status.');
    }
  }

  async function handleDeleteCommunityPost(id: string) {
    try {
      await deleteCommunityPost(id);
      setCommunityPosts((prev) => prev.filter((p) => p.id !== id));
      showToast('Community post deleted.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not delete post.');
    }
  }

  const currentMeta = ROUTE_META[route];
  const userInitial = (userProfile?.displayName || user?.displayName || user?.email || 'R')
    .charAt(0)
    .toUpperCase();

  function renderSidebarContent() {
    return (
      <div className="flex flex-col h-full">
        <div className="h-14 px-5 flex items-center justify-between border-b border-[#e2e8e4] shrink-0">
          <button
            type="button"
            onClick={() => handleNavigate('overview')}
            className="flex items-center gap-2.5 text-left cursor-pointer"
          >
            <span className="w-7 h-7 rounded-lg bg-[#14532d] text-white flex items-center justify-center shrink-0">
              <Recycle className="w-4 h-4" aria-hidden="true" />
            </span>
            <span className="text-[17px] font-bold tracking-tight text-[#111a16] whitespace-nowrap">
              ReLife
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMobileDrawerOpen(false)}
            aria-label="Close navigation"
            className="lg:hidden p-1.5 rounded-lg text-[#52625a] hover:bg-[#f1f4f2] cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-6" aria-label="Workspace navigation">
          {NAV_GROUPS.map((group) => (
            <div key={group.title} className="space-y-1">
              <div className="px-3 pb-1 text-[11px] font-medium text-[#6a7a72]">
                {group.title}
              </div>
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = route === item.id;
                const count = item.countKey ? navCounts[item.countKey] : undefined;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    aria-current={active ? 'page' : undefined}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-[13px] font-medium cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#edf4ef] text-[#14532d] font-semibold'
                        : 'text-[#43534b] hover:bg-[#f1f4f2] hover:text-[#111a16]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon
                        className={`w-4 h-4 shrink-0 ${active ? 'text-[#14532d]' : 'text-[#6a7a72]'}`}
                        aria-hidden="true"
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {typeof count === 'number' && count > 0 && (
                      <span
                        className={`font-mono tabular-nums text-[11px] ${
                          active ? 'text-[#14532d]' : 'text-[#6a7a72]'
                        }`}
                      >
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="p-3 border-t border-[#e2e8e4] shrink-0 space-y-2">
          {!authReady ? (
            <div className="px-3 py-2 text-xs text-[#6a7a72]">Checking account...</div>
          ) : user ? (
            <div className="flex items-center justify-between gap-2 px-2 py-2 rounded-lg bg-[#f8faf9]">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-full bg-[#14532d] text-white text-xs font-semibold flex items-center justify-center shrink-0">
                  {userInitial}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#111a16] truncate">
                    {userProfile?.displayName || user.displayName || 'Member'}
                  </div>
                  <div className="text-[11px] text-[#6a7a72] truncate">
                    {savedIdeas.length} saved · {history.length} logged
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                title="Sign out"
                aria-label="Sign out"
                className="p-1.5 rounded-md text-[#52625a] hover:text-[#111a16] hover:bg-[#e2e8e4]/60 shrink-0 cursor-pointer"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => void handleSignIn()}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg bg-[#14532d] text-white text-xs font-semibold hover:bg-[#114526] cursor-pointer whitespace-nowrap"
            >
              <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
              Sign in with Google
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-[#f8faf9] text-[#111a16] flex flex-col">
        {mapsQuotaExceeded && (
          <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2 text-xs text-center sticky top-0 z-50 no-print">
            <span>
              Google Maps Platform quota reached. If you are the app owner, visit{' '}
              <a
                href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                target="_blank"
                rel="noopener noreferrer"
                className="underline font-semibold text-amber-950 hover:text-amber-800"
              >
                maps developer site
              </a>{' '}
              for instructions to update your account.
            </span>
          </div>
        )}

        <div className="flex flex-1 min-h-0">
          {/* Desktop persistent sidebar */}
          <aside className="hidden lg:flex lg:flex-col lg:w-60 lg:fixed lg:inset-y-0 lg:left-0 bg-white border-r border-[#e2e8e4] z-30 no-print">
            {renderSidebarContent()}
          </aside>

          {/* Mobile slide-over drawer */}
          {mobileDrawerOpen && (
            <div className="fixed inset-0 z-50 lg:hidden no-print">
              <div
                className="absolute inset-0 bg-[#111a16]/35 backdrop-blur-[1px]"
                onClick={() => setMobileDrawerOpen(false)}
              />
              <aside className="absolute inset-y-0 left-0 w-72 max-w-[82vw] bg-white border-r border-[#e2e8e4] shadow-xl">
                {renderSidebarContent()}
              </aside>
            </div>
          )}

          {/* Main workspace column */}
          <div className="flex-1 flex flex-col lg:pl-60 min-w-0">
            <header className="sticky top-0 z-20 h-14 bg-white/95 backdrop-blur border-b border-[#e2e8e4] px-4 sm:px-8 flex items-center justify-between gap-4 no-print">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(true)}
                  aria-label="Open navigation menu"
                  className="lg:hidden p-2 -ml-2 rounded-lg text-[#111a16] hover:bg-[#f1f4f2] cursor-pointer shrink-0"
                >
                  <Menu className="w-5 h-5" aria-hidden="true" />
                </button>

                <div className="flex items-center gap-2 text-sm min-w-0">
                  <span className="hidden sm:inline text-[#6a7a72] whitespace-nowrap">
                    {currentMeta.section}
                  </span>
                  <span className="hidden sm:inline text-[#b8c4bc]" aria-hidden="true">
                    /
                  </span>
                  <span className="font-semibold text-[#111a16] truncate">
                    {currentMeta.label}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
                  aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                  title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                  className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-[#e2e8e4] bg-[#f8faf9] text-[#43534b] hover:bg-[#f1f4f2] hover:text-[#111a16] cursor-pointer shrink-0"
                >
                  {theme === 'dark' ? (
                    <Sun className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Moon className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
                {currentMeta.ctaLabel && currentMeta.ctaRoute && (
                  <button
                    type="button"
                    onClick={() => handleNavigate(currentMeta.ctaRoute!)}
                    className="px-4 py-2 text-xs font-semibold text-white bg-[#14532d] rounded-lg hover:bg-[#114526] cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {currentMeta.ctaLabel}
                  </button>
                )}
              </div>
            </header>

            <main className="flex-1 w-full max-w-[1160px] mx-auto px-4 sm:px-8 pt-8 pb-12">
              {route === 'overview' && (
                <OverviewView
                  materialsCount={materials.length}
                  savedIdeas={savedIdeas}
                  history={history}
                  onNavigate={handleNavigate}
                  onLoadPreset={handleLoadPreset}
                />
              )}

              {route === 'designer' && (
                <DesignerView
                  materials={materials}
                  purpose={purpose}
                  focusMode={focusMode}
                  maxTime={maxTime}
                  preferredDifficulty={preferredDifficulty}
                  availableTools={availableTools}
                  isGenerating={isGenerating}
                  generationError={generationError}
                  onAddMaterial={handleAddMaterial}
                  onUpdateMaterial={handleUpdateMaterial}
                  onRemoveMaterial={handleRemoveMaterial}
                  onClearMaterials={() => setMaterials([])}
                  onLoadPreset={handleLoadPreset}
                  onChangePurpose={setPurpose}
                  onChangeFocusMode={setFocusMode}
                  onChangeMaxTime={setMaxTime}
                  onChangeDifficulty={setPreferredDifficulty}
                  onToggleTool={handleToggleTool}
                  onGenerateIdeas={() => void handleGenerateIdeas()}
                />
              )}

              {route === 'sorter' && (
                <SorterView
                  onAddMaterial={handleAddMaterial}
                  onLogQuickDiversion={(item) => void handleLogQuickDiversion(item)}
                />
              )}

              {route === 'ideas' && (
                <IdeasView
                  ideas={ideas}
                  dispositionPlan={dispositionPlan}
                  hints={hints}
                  hasGenerated={hasGenerated}
                  availableTools={availableTools}
                  savedTitles={savedTitles}
                  onSelectIdea={(idea) => setSelectedIdea(idea)}
                  onSaveIdea={(idea) => void handleSaveIdea(idea)}
                  onAddHintItem={handleAddHintItem}
                  onLogDispositionReport={() => void handleLogDispositionReport()}
                  onTryAgain={() => handleNavigate('designer')}
                />
              )}

              {route === 'saved' && (
                <SavedView
                  userSignedIn={Boolean(user)}
                  savedIdeas={savedIdeas}
                  history={history}
                  onSignIn={() => void handleSignIn()}
                  onUpdateStatus={(rec, status) => void handleUpdateSavedStatus(rec, status)}
                  onUpdateNotes={(id, notes) => void handleUpdateSavedNotes(id, notes)}
                  onDeleteSaved={(id) => void handleDeleteSaved(id)}
                  onDeleteHistory={(id) => void handleDeleteHistory(id)}
                  onOpenIdea={(idea) => setSelectedIdea(idea)}
                />
              )}

              {route === 'donate' && <DonateView />}

              {route === 'community' && (
                <CommunityView
                  userSignedIn={Boolean(user)}
                  currentUserId={user?.uid ?? null}
                  profile={userProfile}
                  posts={communityPosts}
                  isLoading={communityLoading}
                  onSignIn={() => void handleSignIn()}
                  onRefresh={() => void refreshCommunityPosts()}
                  onSaveProfile={handleSaveCommunityProfile}
                  onCreatePost={handleCreateCommunityPost}
                  onUpdatePostStatus={handleUpdateCommunityPostStatus}
                  onDeletePost={handleDeleteCommunityPost}
                />
              )}

              {route === 'impact' && (
                <ImpactView
                  activeReport={activeReport}
                  history={history}
                  onStartNewDesign={() => handleNavigate('designer')}
                  isDark={theme === 'dark'}
                />
              )}
            </main>

            <footer className="border-t border-[#e2e8e4] px-4 sm:px-8 py-4 no-print">
              <div className="max-w-[1160px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#6a7a72]">
                <span className="inline-flex items-center gap-1.5">
                  <Leaf className="w-3.5 h-3.5 text-[#16a34a]" aria-hidden="true" />
                  ReLife · Recycling & Reuse Platform
                </span>
                <span>First-Year Engineering Project</span>
              </div>
            </footer>
          </div>
        </div>

        {selectedIdea && (
          <IdeaDetailModal
            idea={selectedIdea}
            isSaved={savedTitles.has(selectedIdea.title.toLowerCase())}
            onClose={() => setSelectedIdea(null)}
            onSave={(idea) => void handleSaveIdea(idea)}
            onComplete={(idea) => void handleCompleteIdea(idea)}
          />
        )}

        <ChatWidget
          materials={materials}
          purpose={purpose}
          focusMode={focusMode}
        />

        {toast && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-5 left-5 lg:left-64 z-50 bg-[#111a16] text-white text-xs font-medium px-4 py-3 rounded-lg shadow-lg max-w-sm no-print"
          >
            {toast}
          </div>
        )}
      </div>
    </ErrorBoundary>
  );
}
