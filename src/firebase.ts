import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import type {
  ActiveReport,
  CommunityPost,
  CommunityPostStatus,
  CommunityPostType,
  IdeaStatus,
  ProjectHistoryRecord,
  ProjectIdea,
  SavedIdeaRecord,
  UserCommunityProfile,
} from './types';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export function safeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const stamp = Date.now().toString(36);
  return `${prefix}-${stamp}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120);
}

function clampString(val: string, max: number): string {
  return (val || '').trim().slice(0, max);
}

function clampStringList(list: string[], maxItems: number, maxLen = 220): string[] {
  return list
    .map((item) => clampString(String(item), maxLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

export async function signInWithGoogle() {
  const cred = await signInWithPopup(auth, googleProvider);
  await ensureUserProfile(cred.user);
  return cred.user;
}

export async function signOutUser() {
  await signOut(auth);
}

export async function ensureUserProfile(user: User) {
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        ownerId: user.uid,
        displayName: clampString(user.displayName || 'ReLife Builder', 80),
        department: 'First-Year Engineering',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadSavedIdeas(uid: string): Promise<SavedIdeaRecord[]> {
  const path = 'savedIdeas';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(50));
    const snap = await getDocs(q);
    const list: SavedIdeaRecord[] = [];
    snap.forEach((d) => {
      list.push({ id: d.id, ...(d.data() as Omit<SavedIdeaRecord, 'id'>) });
    });
    return list.sort((a, b) => {
      const ta = toMillis(a.updatedAt ?? a.createdAt);
      const tb = toMillis(b.updatedAt ?? b.createdAt);
      return tb - ta;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadProjectHistory(uid: string): Promise<ProjectHistoryRecord[]> {
  const path = 'projectHistory';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(50));
    const snap = await getDocs(q);
    const list: ProjectHistoryRecord[] = [];
    snap.forEach((d) => {
      const data = d.data() as Omit<ProjectHistoryRecord, 'id'>;
      list.push({
        id: d.id,
        ...data,
        createdAtMs: toMillis(data.createdAt),
      });
    });
    return list.sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function toMillis(ts: unknown): number {
  if (!ts) return Date.now();
  if (typeof ts === 'number') return ts;
  if (typeof ts === 'object' && ts !== null && 'toMillis' in ts && typeof (ts as { toMillis: () => number }).toMillis === 'function') {
    return (ts as { toMillis: () => number }).toMillis();
  }
  return Date.now();
}

export async function saveIdeaToCloud(uid: string, idea: ProjectIdea): Promise<SavedIdeaRecord> {
  const id = safeId('idea');
  const path = `savedIdeas/${id}`;
  const payload = {
    ownerId: uid,
    title: clampString(idea.title, 100) || 'Untitled Project',
    summary: clampString(idea.summary, 400) || 'Second-life upcycling build.',
    purpose: clampString(idea.purpose, 60) || 'Decoration',
    imageKey: idea.imageKey,
    difficulty: idea.difficulty,
    timeMinutes: Math.min(600, Math.max(5, Math.round(idea.timeMinutes || 30))),
    utilizationPercent: Math.min(100, Math.max(0, Math.round(idea.utilizationPercent || 80))),
    estimatedMassGrams: Math.min(50000, Math.max(1, Math.round(idea.estimatedMassGrams || 100))),
    estimatedCo2Grams: Math.min(100000, Math.max(0, Math.round(idea.estimatedCo2Grams || 150))),
    status: 'saved' as IdeaStatus,
    materials: clampStringList(idea.materialsUsed.length ? idea.materialsUsed : ['Recycled Material'], 15),
    tools: clampStringList(idea.tools, 15),
    safetyTips: clampStringList(idea.safetyTips, 10),
    steps: clampStringList(idea.steps.length ? idea.steps : ['Assemble safely and verify fit.'], 15),
    engineeringNote: clampString(idea.engineeringNote, 320),
    userNotes: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'savedIdeas', id), payload);
    return { id, ...payload, createdAt: Date.now(), updatedAt: Date.now() };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateSavedIdeaInCloud(
  id: string,
  updates: { status?: IdeaStatus; userNotes?: string }
) {
  const path = `savedIdeas/${id}`;
  const patch: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.status !== undefined) patch.status = updates.status;
  if (updates.userNotes !== undefined) patch.userNotes = clampString(updates.userNotes, 500);

  try {
    await updateDoc(doc(db, 'savedIdeas', id), patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSavedIdeaFromCloud(id: string) {
  const path = `savedIdeas/${id}`;
  try {
    await deleteDoc(doc(db, 'savedIdeas', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function logProjectHistoryInCloud(
  uid: string,
  report: ActiveReport
): Promise<ProjectHistoryRecord> {
  const id = safeId('hist');
  const path = `projectHistory/${id}`;
  const categories = Array.from(new Set(report.reusedItems.map((i) => i.category))).slice(0, 10);
  const payload = {
    ownerId: uid,
    ideaTitle: clampString(report.ideaTitle, 100) || 'ReLife Build',
    purpose: clampString(report.purpose, 60) || 'Decoration',
    imageKey: report.imageKey,
    difficulty: report.difficulty,
    timeMinutes: Math.min(600, Math.max(5, Math.round(report.timeMinutes || 30))),
    utilizationPercent: Math.min(100, Math.max(0, Math.round(report.utilizationPercent || 80))),
    reusedItems: clampStringList(
      report.reusedItems.length
        ? report.reusedItems.map((r) => `${r.name} — ${r.quantityLabel}`)
        : ['Recycled Material — 1 item'],
      20
    ),
    materialCategories: categories.length ? categories : ['Cardboard'],
    reusedCount: Math.min(200, Math.max(1, Math.round(report.reusedCount || 1))),
    totalInputCount: Math.min(200, Math.max(1, Math.round(report.totalInputCount || 1))),
    massDivertedGrams: Math.min(50000, Math.max(1, Math.round(report.massDivertedGrams || 100))),
    co2AvoidedGrams: Math.min(100000, Math.max(0, Math.round(report.co2AvoidedGrams || 120))),
    waterSavedLiters: Math.min(50000, Math.max(0, Math.round(report.waterSavedLiters || 0))),
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'projectHistory', id), payload);
    return { id, ...payload, createdAt: Date.now(), createdAtMs: Date.now() };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteProjectHistoryFromCloud(id: string) {
  const path = `projectHistory/${id}`;
  try {
    await deleteDoc(doc(db, 'projectHistory', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function loadUserProfile(uid: string): Promise<UserCommunityProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      ownerId: uid,
      displayName: typeof data.displayName === 'string' ? data.displayName : 'ReLife Builder',
      department: typeof data.department === 'string' ? data.department : '',
      contactPhone: typeof data.contactPhone === 'string' ? data.contactPhone : '',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserProfileDetails(
  uid: string,
  updates: { displayName: string; department?: string; contactPhone?: string }
) {
  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    const snap = await getDoc(ref);
    const displayName = clampString(updates.displayName || 'ReLife Builder', 80) || 'ReLife Builder';
    const department = clampString(updates.department || '', 80);
    const contactPhone = clampString(updates.contactPhone || '', 24);

    if (!snap.exists()) {
      await setDoc(ref, {
        ownerId: uid,
        displayName,
        department,
        contactPhone,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        displayName,
        department,
        contactPhone,
        updatedAt: serverTimestamp(),
      });
    }
    return { ownerId: uid, displayName, department, contactPhone };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadCommunityPosts(): Promise<CommunityPost[]> {
  const path = 'communityPosts';
  try {
    const q = query(collection(db, path), where('visibility', '==', 'public'), limit(50));
    const snap = await getDocs(q);
    const list: CommunityPost[] = [];
    snap.forEach((d) => {
      const data = d.data() as Omit<CommunityPost, 'id'>;
      list.push({
        id: d.id,
        ...data,
        createdAtMs: toMillis(data.createdAt),
      });
    });
    return list.sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createCommunityPost(
  uid: string,
  input: {
    postType: CommunityPostType;
    title: string;
    description: string;
    locationText: string;
    eventDate?: string;
    itemsTags: string[];
    isAnonymous: boolean;
    contactName?: string;
    contactPhone?: string;
  }
): Promise<CommunityPost> {
  const id = safeId('post');
  const path = `communityPosts/${id}`;
  const isAnonymous = Boolean(input.isAnonymous);
  const payload = {
    ownerId: uid,
    visibility: 'public' as const,
    postType: input.postType,
    title: clampString(input.title, 100),
    description: clampString(input.description, 600),
    locationText: clampString(input.locationText, 120),
    eventDate: clampString(input.eventDate || '', 40),
    itemsTags: clampStringList(input.itemsTags, 8, 40),
    isAnonymous,
    contactName: isAnonymous ? '' : clampString(input.contactName || '', 60),
    contactPhone: isAnonymous ? '' : clampString(input.contactPhone || '', 24),
    status: 'active' as CommunityPostStatus,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'communityPosts', id), payload);
    return { id, ...payload, createdAt: Date.now(), updatedAt: Date.now(), createdAtMs: Date.now() };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCommunityPostStatus(id: string, status: CommunityPostStatus) {
  const path = `communityPosts/${id}`;
  try {
    await updateDoc(doc(db, 'communityPosts', id), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCommunityPost(id: string) {
  const path = `communityPosts/${id}`;
  try {
    await deleteDoc(doc(db, 'communityPosts', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

