import { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  EyeOff,
  Loader2,
  MapPin,
  Phone,
  Plus,
  Search,
  Trash2,
  User,
  X,
} from 'lucide-react';
import type {
  CommunityPost,
  CommunityPostStatus,
  CommunityPostType,
  UserCommunityProfile,
} from '../types';

interface CommunityViewProps {
  userSignedIn: boolean;
  currentUserId: string | null;
  profile: UserCommunityProfile | null;
  posts: CommunityPost[];
  isLoading: boolean;
  onSignIn: () => void;
  onRefresh: () => void;
  onSaveProfile: (updates: { displayName: string; department?: string; contactPhone?: string }) => Promise<void>;
  onCreatePost: (input: {
    postType: CommunityPostType;
    title: string;
    description: string;
    locationText: string;
    eventDate?: string;
    itemsTags: string[];
    isAnonymous: boolean;
    contactName?: string;
    contactPhone?: string;
  }) => Promise<boolean>;
  onUpdatePostStatus: (id: string, status: CommunityPostStatus) => Promise<void>;
  onDeletePost: (id: string) => Promise<void>;
}

const POST_TYPE_META: Record<CommunityPostType, { label: string; colorClass: string; placeholder: string }> = {
  camp: {
    label: 'Recycling Camp',
    colorClass: 'text-[#14532d]',
    placeholder: 'e.g. Saturday Campus E-Waste & Plastic Drive',
  },
  need: {
    label: 'Need / Request',
    colorClass: 'text-amber-800',
    placeholder: 'e.g. Need 10 clean glass jars or old notebooks',
  },
  offer: {
    label: 'Free Offer',
    colorClass: 'text-[#1d4ed8]',
    placeholder: 'e.g. Giving away working desk lamp and cardboard boxes',
  },
};

const INPUT_CLASS =
  'w-full px-3 py-2 text-sm bg-[#f8faf9] border border-[#e2e8e4] rounded-lg text-[#111a16] placeholder:text-[#6a7a72] focus:outline-none focus:ring-2 focus:ring-[#14532d]/20 focus:border-[#14532d]';

function formatPostDate(ms?: number): string {
  if (!ms) return '';
  return new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function CommunityView({
  userSignedIn,
  currentUserId,
  profile,
  posts,
  isLoading,
  onSignIn,
  onRefresh,
  onSaveProfile,
  onCreatePost,
  onUpdatePostStatus,
  onDeletePost,
}: CommunityViewProps) {
  const [filterType, setFilterType] = useState<'all' | CommunityPostType>('all');
  const [searchText, setSearchText] = useState('');
  const [showProfilePanel, setShowProfilePanel] = useState(false);
  const [showModal, setShowModal] = useState(false);

  const [profileName, setProfileName] = useState(profile?.displayName || '');
  const [profileDept, setProfileDept] = useState(profile?.department || '');
  const [profilePhone, setProfilePhone] = useState(profile?.contactPhone || '');
  const [savingProfile, setSavingProfile] = useState(false);

  const [postType, setPostType] = useState<CommunityPostType>('camp');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [locationText, setLocationText] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [tagsRaw, setTagsRaw] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(true);
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    setProfileName(profile?.displayName || '');
    setProfileDept(profile?.department || '');
    setProfilePhone(profile?.contactPhone || '');
  }, [profile]);

  const filteredPosts = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return posts.filter((post) => {
      if (filterType !== 'all' && post.postType !== filterType) return false;
      if (!q) return true;
      const haystack = [
        post.title,
        post.description,
        post.locationText,
        post.eventDate,
        post.isAnonymous ? 'anonymous' : post.contactName,
        ...(post.itemsTags || []),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [posts, filterType, searchText]);

  function openNewPostModal(defaultType: CommunityPostType = 'camp') {
    if (!userSignedIn) {
      onSignIn();
      return;
    }
    setPostType(defaultType);
    setTitle('');
    setDescription('');
    setLocationText('');
    setEventDate('');
    setTagsRaw('');
    setIsAnonymous(true);
    setContactName(profile?.displayName || '');
    setContactPhone(profile?.contactPhone || '');
    setFormError(null);
    setShowModal(true);
  }

  async function handleSubmitProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!userSignedIn) return;
    setSavingProfile(true);
    try {
      await onSaveProfile({
        displayName: profileName.trim() || 'ReLife Builder',
        department: profileDept.trim(),
        contactPhone: profilePhone.trim(),
      });
      setShowProfilePanel(false);
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleSubmitPost(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (title.trim().length < 3) {
      setFormError('Please enter a short headline (at least 3 characters).');
      return;
    }
    if (description.trim().length < 8) {
      setFormError('Please add a brief description (at least 8 characters).');
      return;
    }
    if (locationText.trim().length < 2) {
      setFormError('Please enter a neighborhood, campus, or city.');
      return;
    }

    const itemsTags = tagsRaw
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 8);

    setIsSubmitting(true);
    try {
      const ok = await onCreatePost({
        postType,
        title: title.trim(),
        description: description.trim(),
        locationText: locationText.trim(),
        eventDate: eventDate.trim(),
        itemsTags,
        isAnonymous,
        contactName: isAnonymous ? '' : contactName.trim(),
        contactPhone: isAnonymous ? '' : contactPhone.trim(),
      });
      if (ok) {
        setShowModal(false);
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to publish post right now.');
    } finally {
      setIsSubmitting(false);
    }
  }

  const campCount = posts.filter((p) => p.postType === 'camp').length;
  const needCount = posts.filter((p) => p.postType === 'need').length;
  const offerCount = posts.filter((p) => p.postType === 'offer').length;

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#e2e8e4] pb-5">
        <div>
          <h1 className="text-2xl font-bold text-[#111a16] tracking-tight">Community</h1>
          <p className="text-sm text-[#52625a] mt-1">
            Share recycling camps, request needed materials, or offer usable items. Posts are anonymous by default.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {userSignedIn && (
            <button
              type="button"
              onClick={() => setShowProfilePanel((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-[#e2e8e4] text-xs font-semibold text-[#111a16] hover:bg-[#f1f4f2] whitespace-nowrap cursor-pointer"
            >
              <User className="w-3.5 h-3.5" aria-hidden="true" />
              My profile
            </button>
          )}
          <button
            type="button"
            onClick={() => openNewPostModal(filterType === 'all' ? 'camp' : filterType)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#14532d] text-white text-xs font-semibold hover:bg-[#114526] whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            {userSignedIn ? 'New post' : 'Sign in to post'}
          </button>
        </div>
      </div>

      {showProfilePanel && userSignedIn && (
        <form
          onSubmit={handleSubmitProfile}
          className="bg-[#edf4ef]/75 border border-[#dce8df] rounded-xl p-6 space-y-4"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-[#14532d]">Optional contact profile (private)</h2>
              <p className="text-xs text-[#52625a] mt-0.5">
                Stored privately to your account only. Never displayed unless you disable anonymous posting on a post.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowProfilePanel(false)}
              aria-label="Close profile panel"
              className="p-1 text-[#52625a] hover:text-[#111a16] cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#52625a] mb-1.5">Display name</label>
              <input
                type="text"
                maxLength={80}
                value={profileName}
                onChange={(e) => setProfileName(e.target.value)}
                placeholder="Your name or group"
                className="w-full px-3 py-2 text-sm bg-white border border-[#e2e8e4] rounded-lg focus:outline-none focus:border-[#14532d]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#52625a] mb-1.5">Phone number</label>
              <input
                type="tel"
                maxLength={24}
                value={profilePhone}
                onChange={(e) => setProfilePhone(e.target.value)}
                placeholder="Optional contact number"
                className="w-full px-3 py-2 text-sm bg-white border border-[#e2e8e4] rounded-lg focus:outline-none focus:border-[#14532d]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#52625a] mb-1.5">Group / Campus</label>
              <input
                type="text"
                maxLength={80}
                value={profileDept}
                onChange={(e) => setProfileDept(e.target.value)}
                placeholder="e.g. First-Year Engineering"
                className="w-full px-3 py-2 text-sm bg-white border border-[#e2e8e4] rounded-lg focus:outline-none focus:border-[#14532d]"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowProfilePanel(false)}
              className="px-3.5 py-2 text-xs font-medium text-[#52625a] bg-white border border-[#e2e8e4] rounded-lg hover:bg-[#f1f4f2] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#14532d] rounded-lg hover:bg-[#114526] disabled:opacity-60 cursor-pointer"
            >
              {savingProfile && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
              Save profile
            </button>
          </div>
        </form>
      )}

      <div className="bg-white border border-[#e2e8e4] rounded-xl p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-0.5 p-1 bg-[#f1f4f2] rounded-lg">
          {(
            [
              { id: 'all', label: `All (${posts.length})` },
              { id: 'camp', label: `Camps (${campCount})` },
              { id: 'need', label: `Needs (${needCount})` },
              { id: 'offer', label: `Free Offers (${offerCount})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterType(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap tabular-nums ${
                filterType === tab.id
                  ? 'bg-white text-[#14532d] font-semibold shadow-xs'
                  : 'text-[#52625a] hover:text-[#111a16]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 md:w-64">
            <Search className="w-4 h-4 text-[#6a7a72] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Search city, item, or camp..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-[#f8faf9] border border-[#e2e8e4] rounded-lg text-[#111a16] placeholder:text-[#6a7a72] focus:outline-none focus:border-[#14532d]"
            />
          </div>
          <button
            type="button"
            onClick={onRefresh}
            className="px-3 py-2 text-xs font-medium text-[#111a16] bg-[#f8faf9] border border-[#e2e8e4] rounded-lg hover:bg-[#f1f4f2] cursor-pointer whitespace-nowrap"
          >
            Refresh
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="bg-white border border-[#e2e8e4] rounded-xl p-12 text-center text-xs text-[#6a7a72] space-y-2">
          <Loader2 className="w-5 h-5 animate-spin text-[#16a34a] mx-auto" aria-hidden="true" />
          <div>Loading community board...</div>
        </div>
      ) : filteredPosts.length === 0 ? (
        <div className="bg-white border border-[#e2e8e4] rounded-xl p-10 text-center space-y-3">
          <div className="text-base font-semibold text-[#111a16]">
            {posts.length === 0 ? 'No community posts yet' : 'No posts match your search'}
          </div>
          <p className="text-xs text-[#6a7a72] max-w-md mx-auto leading-relaxed">
            {posts.length === 0
              ? 'Be the first to share a local recycling camp, request reusable items, or offer unused goods anonymously.'
              : 'Clear your search query or switch the category filter to view more posts.'}
          </p>
          {posts.length === 0 && (
            <div className="flex flex-wrap justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => openNewPostModal('camp')}
                className="px-4 py-2 rounded-lg bg-[#14532d] text-white text-xs font-semibold hover:bg-[#114526] cursor-pointer"
              >
                Post a recycling camp
              </button>
              <button
                type="button"
                onClick={() => openNewPostModal('need')}
                className="px-4 py-2 rounded-lg bg-[#edf4ef] text-[#14532d] text-xs font-semibold hover:bg-[#dce8df] cursor-pointer"
              >
                Post a requirement
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredPosts.map((post) => {
            const meta = POST_TYPE_META[post.postType];
            const isOwner = Boolean(currentUserId && post.ownerId === currentUserId);
            const isClosed = post.status === 'closed';
            const formattedDate = formatPostDate(post.createdAtMs);

            return (
              <article
                key={post.id}
                className={`bg-white border border-[#e2e8e4] rounded-xl p-5 flex flex-col gap-3 ${
                  isClosed ? 'opacity-70' : ''
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-x-1.5">
                    <span className={`font-semibold ${meta.colorClass}`}>{meta.label}</span>
                    <span aria-hidden="true" className="text-[#b8c4bc]">·</span>
                    <span className={isClosed ? 'text-[#6a7a72]' : 'text-[#16a34a] font-medium'}>
                      {isClosed ? 'Closed' : 'Active'}
                    </span>
                    {formattedDate && (
                      <>
                        <span aria-hidden="true" className="text-[#b8c4bc]">·</span>
                        <span className="font-mono text-[#6a7a72]">{formattedDate}</span>
                      </>
                    )}
                  </div>
                </div>

                <div>
                  <h3 className="text-base font-semibold text-[#111a16] leading-snug">
                    {post.title}
                  </h3>
                  <p className="text-sm text-[#43534b] mt-1 leading-relaxed whitespace-pre-line">
                    {post.description}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#52625a]">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[#16a34a]" aria-hidden="true" />
                    {post.locationText}
                  </span>
                  {post.eventDate && (
                    <span className="inline-flex items-center gap-1 text-[#111a16] font-medium">
                      <Calendar className="w-3.5 h-3.5 text-[#16a34a]" aria-hidden="true" />
                      {post.eventDate}
                    </span>
                  )}
                </div>

                {Array.isArray(post.itemsTags) && post.itemsTags.length > 0 && (
                  <div className="text-xs text-[#6a7a72]">
                    <span className="font-medium text-[#52625a]">Items: </span>
                    {post.itemsTags.join(' · ')}
                  </div>
                )}

                <div className="mt-auto pt-3 border-t border-[#edf1ee] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[#52625a]">
                    {post.isAnonymous ? (
                      <span className="inline-flex items-center gap-1.5 font-medium text-[#6a7a72]">
                        <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                        Anonymous Member
                      </span>
                    ) : (
                      <>
                        <span className="inline-flex items-center gap-1.5 font-medium text-[#111a16]">
                          <User className="w-3.5 h-3.5 text-[#16a34a]" aria-hidden="true" />
                          {post.contactName || 'Community Member'}
                        </span>
                        {post.contactPhone && (
                          <a
                            href={`tel:${post.contactPhone}`}
                            className="inline-flex items-center gap-1 font-semibold text-[#14532d] hover:underline"
                          >
                            <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                            {post.contactPhone}
                          </a>
                        )}
                      </>
                    )}
                  </div>

                  {isOwner && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          void onUpdatePostStatus(post.id, isClosed ? 'active' : 'closed')
                        }
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#14532d] hover:underline cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        {isClosed ? 'Reopen' : 'Close'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDeletePost(post.id)}
                        aria-label={`Delete ${post.title}`}
                        className="p-1 text-[#6a7a72] hover:text-[#b91c1c] rounded cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {showModal && (
        <div
          className="fixed inset-0 z-50 bg-[#111a16]/45 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Create community post"
        >
          <div className="bg-white border border-[#e2e8e4] rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-xl">
            <div className="px-6 py-4 border-b border-[#edf1ee] flex items-center justify-between sticky top-0 bg-white">
              <h2 className="text-base font-semibold text-[#111a16]">Share with the community</h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                aria-label="Close modal"
                className="p-1.5 text-[#52625a] hover:text-[#111a16] rounded-lg hover:bg-[#f1f4f2] cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSubmitPost} className="p-6 space-y-4">
              <div>
                <div className="text-xs font-medium text-[#52625a] mb-2">Post type</div>
                <div className="grid grid-cols-3 gap-1 p-1 bg-[#f1f4f2] rounded-lg">
                  {(['camp', 'need', 'offer'] as CommunityPostType[]).map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setPostType(type)}
                      className={`px-2.5 py-2 text-xs font-medium rounded-md cursor-pointer ${
                        postType === type
                          ? 'bg-white text-[#14532d] font-semibold shadow-xs'
                          : 'text-[#52625a] hover:text-[#111a16]'
                      }`}
                    >
                      {POST_TYPE_META[type].label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#52625a] mb-1.5">Headline</label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={POST_TYPE_META[postType].placeholder}
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#52625a] mb-1.5">Details</label>
                <textarea
                  required
                  rows={3}
                  maxLength={600}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={
                    postType === 'camp'
                      ? 'Mention accepted materials, organizer info, and drop-off instructions.'
                      : 'Describe the items, condition, and how people can coordinate.'
                  }
                  className={`${INPUT_CLASS} resize-none`}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#52625a] mb-1.5">
                    City / Area / Venue
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={locationText}
                    onChange={(e) => setLocationText(e.target.value)}
                    placeholder="e.g. Main Campus Hall"
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#52625a] mb-1.5">
                    {postType === 'camp' ? 'Date & Time' : 'Preferred Date (optional)'}
                  </label>
                  <input
                    type="text"
                    maxLength={40}
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    placeholder="e.g. Sun, 10 AM – 2 PM"
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#52625a] mb-1.5">
                  Material tags (comma-separated, optional)
                </label>
                <input
                  type="text"
                  value={tagsRaw}
                  onChange={(e) => setTagsRaw(e.target.value)}
                  placeholder="e.g. Clothes, Books, E-Waste, Plastic"
                  className={INPUT_CLASS}
                />
              </div>

              <div className="bg-[#f8faf9] border border-[#e2e8e4] rounded-xl p-4 space-y-3">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isAnonymous}
                    onChange={(e) => setIsAnonymous(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-[#14532d]"
                  />
                  <div>
                    <div className="text-xs font-semibold text-[#111a16]">
                      Post anonymously (recommended)
                    </div>
                    <div className="text-[11px] text-[#6a7a72] mt-0.5">
                      {isAnonymous
                        ? 'Your post displays "Anonymous Member" with no name or phone number.'
                        : 'Optional: enter a public name and/or phone number for this post.'}
                    </div>
                  </div>
                </label>

                {!isAnonymous && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div>
                      <label className="block text-[11px] font-medium text-[#52625a] mb-1">
                        Name (optional)
                      </label>
                      <input
                        type="text"
                        maxLength={60}
                        value={contactName}
                        onChange={(e) => setContactName(e.target.value)}
                        placeholder="Your name or club"
                        className="w-full px-3 py-1.5 text-xs bg-white border border-[#e2e8e4] rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[#52625a] mb-1">
                        Phone (optional)
                      </label>
                      <input
                        type="tel"
                        maxLength={24}
                        value={contactPhone}
                        onChange={(e) => setContactPhone(e.target.value)}
                        placeholder="Public contact number"
                        className="w-full px-3 py-1.5 text-xs bg-white border border-[#e2e8e4] rounded-lg"
                      />
                    </div>
                  </div>
                )}
              </div>

              {formError && (
                <div className="p-3 rounded-lg bg-[#fef2f2] border border-[#fecaca] text-xs text-[#991b1b]">
                  {formError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 text-xs font-medium text-[#52625a] bg-white border border-[#e2e8e4] rounded-lg hover:bg-[#f1f4f2] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold text-white bg-[#14532d] rounded-lg hover:bg-[#114526] disabled:opacity-60 cursor-pointer"
                >
                  {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
                  Publish post
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
