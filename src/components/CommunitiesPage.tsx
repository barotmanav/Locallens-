

import React, { useEffect, useState } from 'react';
import { api } from '../api/client';
import type {
  AppView,
  CityInfo,
  Community,
  CommunityPost,
  UserProfile,
} from '../types/locallens';

interface CommunitiesPageProps {
  city: CityInfo;
  user: UserProfile | null;
  onNavigate: (view: AppView) => void;
}

const CATEGORIES = ['Students', 'Family', 'Commuters', 'Travel'];

const CommunitiesPage: React.FC<CommunitiesPageProps> = ({ city, user, onNavigate }) => {
  const [communities, setCommunities] = useState<Community[]>([]);
  const [selectedComm, setSelectedComm] = useState<Community | null>(null);
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [filterByCity, setFilterByCity] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Create Community form
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState('Family');
  const [newDesc, setNewDesc] = useState('');
  const [creating, setCreating] = useState(false);

  // Ask Question / Post form
  const [postTitle, setPostTitle] = useState('');
  const [postBody, setPostBody] = useState('');
  const [isQuestion, setIsQuestion] = useState(true);
  const [posting, setPosting] = useState(false);

  const loadCommunities = async () => {
    setLoading(true);
    setError('');
    try {
      const list = await api.getCommunities(filterByCity ? city.id : undefined);
      setCommunities(list);
      if (list.length > 0 && (!selectedComm || !list.some((c) => c.id === selectedComm.id))) {
        setSelectedComm(list[0]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load communities.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCommunities();
  }, [filterByCity, city.id, user?.id]);

  useEffect(() => {
    if (!selectedComm) {
      setPosts([]);
      return;
    }
    api
      .getCommunityPosts(selectedComm.id)
      .then(setPosts)
      .catch(() => setPosts([]));
  }, [selectedComm?.id]);

  const handleJoin = async (commId: string) => {
    if (!user) {
      onNavigate('profile');
      return;
    }
    setError('');
    try {
      const updated = await api.joinCommunity(commId);
      setCommunities((prev) => prev.map((c) => (c.id === commId ? updated : c)));
      if (selectedComm?.id === commId) setSelectedComm(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not join community.');
    }
  };

  const handleCreateCommunity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onNavigate('profile');
      return;
    }
    if (!newName.trim() || !newDesc.trim()) return;
    setCreating(true);
    setError('');
    try {
      const created = await api.createCommunity({
        name: newName.trim(),
        city_id: city.id,
        category: newCategory,
        description: newDesc.trim(),
      });
      setCommunities((prev) => [created, ...prev]);
      setSelectedComm(created);
      setNewName('');
      setNewDesc('');
      setShowCreate(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create community.');
    } finally {
      setCreating(false);
    }
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onNavigate('profile');
      return;
    }
    if (!selectedComm || !postTitle.trim() || !postBody.trim()) return;
    setPosting(true);
    setError('');
    try {
      const created = await api.createCommunityPost(selectedComm.id, {
        title: postTitle.trim(),
        body: postBody.trim(),
        is_question: isQuestion,
      });
      setPosts((prev) => [created, ...prev]);
      setPostTitle('');
      setPostBody('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not publish post.');
    } finally {
      setPosting(false);
    }
  };

  const handleUpvote = async (postId: string) => {
    if (!user) {
      onNavigate('profile');
      return;
    }
    try {
      const updated = await api.upvoteCommunityPost(postId);
      setPosts((prev) => prev.map((p) => (p.id === postId ? updated : p)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not upvote.');
    }
  };

  return (
    <div className="flex-1 flex flex-col gap-gutter-md">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <div>
          <h1 className="font-headline text-headline-md text-light-on-surface">
            Traveller Communities &amp; Q&amp;A
          </h1>
          <span className="font-label text-label-sm text-light-primary">
            Family circles, student groups &amp; verified local answers
          </span>
        </div>
        <div className="flex items-center gap-gutter-xs">
          <button
            type="button"
            onClick={() => setFilterByCity((f) => !f)}
            className={`px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm border cursor-pointer ${filterByCity
                ? 'bg-light-primary text-light-on-primary border-ink-dark'
                : 'bg-light-surface-container-low text-ink-dark border-light-outline-variant'
              }`}
          >
            {filterByCity ? `${city.name} Only` : 'All Cities'}
          </button>
          <button
            type="button"
            onClick={() => (user ? setShowCreate((s) => !s) : onNavigate('profile'))}
            className="px-gutter-md py-gutter-xs rounded-full bg-brand-sandstone text-ink-dark font-label text-label-sm border-2 border-ink-dark cursor-pointer"
          >
            + New Circle
          </button>
        </div>
      </div>

      {!user && (
        <div className="rounded-DEFAULT bg-brand-sandstone border-2 border-ink-dark px-gutter-md py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-sm">
          <span className="font-body text-body-md text-ink-dark">
            Sign in on your Profile to create circles, join groups, or ask community questions.
          </span>
          <button
            type="button"
            onClick={() => onNavigate('profile')}
            className="px-gutter-md py-gutter-xs rounded-full bg-light-primary text-light-on-primary font-label text-label-sm border border-ink-dark cursor-pointer"
          >
            Sign In / Demo Profile
          </button>
        </div>
      )}

      {error && (
        <div className="rounded-DEFAULT bg-light-error-container text-light-on-error-container border border-light-tertiary px-gutter-md py-gutter-sm font-body text-body-md">
          ⚠ {error}
        </div>
      )}

      {/* Create Community Form */}
      {showCreate && (
        <form
          onSubmit={handleCreateCommunity}
          className="rounded-md bg-light-surface-container-lowest border-2 border-ink-dark p-gutter-md flex flex-col gap-gutter-sm"
        >
          <h2 className="font-title text-title-md text-ink-dark">
            Create Community / Family Circle ({city.name})
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-sm">
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Circle name (e.g., Surat to Pune Family)"
              className="rounded-DEFAULT border border-ink-dark bg-light-surface-container-low px-gutter-sm py-gutter-xs text-body-md text-ink-dark"
            />
            <select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              aria-label="Community Category"
              className="rounded-DEFAULT border border-ink-dark bg-light-surface-container-low px-gutter-sm py-gutter-xs text-body-md text-ink-dark"
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
          <textarea
            required
            rows={2}
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
            placeholder="Describe who this circle helps (e.g., safe auto fares, hostel tips)..."
            className="rounded-DEFAULT border border-ink-dark bg-light-surface-container-low px-gutter-sm py-gutter-xs text-body-md text-ink-dark"
          />
          <div className="flex justify-end gap-gutter-xs">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="px-gutter-md py-gutter-xs rounded-DEFAULT border border-light-outline-variant font-label text-label-sm cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creating}
              className="px-gutter-md py-gutter-xs rounded-DEFAULT bg-light-primary text-light-on-primary font-label text-label-sm border border-ink-dark cursor-pointer disabled:opacity-60"
            >
              {creating ? 'Creating…' : 'Create Circle'}
            </button>
          </div>
        </form>
      )}

      {/* Main Split: Communities List + Selected Q&A Thread */}
      <div className="grid grid-cols-1 md:grid-cols-[320px_1fr] gap-gutter-md">
        {/* Left: Community List */}
        <section aria-label="Communities" className="flex flex-col gap-gutter-sm">
          {loading ? (
            <div className="rounded-md bg-light-surface-container-low border border-light-outline-variant p-gutter-md font-body text-body-md text-light-on-surface-variant">
              Loading communities…
            </div>
          ) : communities.length === 0 ? (
            <div className="rounded-md bg-light-surface-container-low border border-light-outline-variant p-gutter-md font-body text-body-md text-light-on-surface-variant">
              No communities for this filter yet.
            </div>
          ) : (
            communities.map((comm) => {
              const active = selectedComm?.id === comm.id;
              return (
                <article
                  key={comm.id}
                  onClick={() => setSelectedComm(comm)}
                  className={`rounded-md p-gutter-md border-2 cursor-pointer transition-all flex flex-col gap-gutter-xs ${active
                      ? 'bg-light-surface-container-lowest border-light-primary shadow-sm'
                      : 'bg-light-surface-container-low border-ink-dark hover:bg-light-surface-container-high'
                    }`}
                >
                  <div className="flex items-start justify-between gap-gutter-xs">
                    <h2 className="font-title text-title-md text-ink-dark">{comm.name}</h2>
                    <span className="px-gutter-xs py-0.5 rounded-full bg-brand-sandstone text-ink-dark font-label text-[11px] border border-ink-dark shrink-0">
                      {comm.category}
                    </span>
                  </div>
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    {comm.description}
                  </p>
                  <div className="flex items-center justify-between pt-gutter-xs">
                    <span className="font-label text-label-sm text-light-outline">
                      {comm.member_count} members · {comm.city_id.toUpperCase()}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleJoin(comm.id);
                      }}
                      className={`px-gutter-sm py-1 rounded-full font-label text-label-sm border cursor-pointer ${comm.joined
                          ? 'bg-light-surface-variant text-light-primary border-light-primary'
                          : 'bg-light-primary text-light-on-primary border-ink-dark'
                        }`}
                    >
                      {comm.joined ? '✓ Joined' : 'Join'}
                    </button>
                  </div>
                </article>
              );
            })
          )}
        </section>

        {/* Right: Community Q&A Feed */}
        <section aria-label="Community Q&A" className="flex flex-col gap-gutter-sm">
          {selectedComm && (
            <>
              <form
                onSubmit={handleCreatePost}
                className="rounded-md bg-light-surface-container-lowest border-2 border-ink-dark p-gutter-md flex flex-col gap-gutter-xs"
              >
                <div className="flex items-center justify-between">
                  <h2 className="font-title text-title-md text-ink-dark">
                    Ask {selectedComm.name}
                  </h2>
                  <label className="inline-flex items-center gap-1 font-label text-label-sm text-ink-dark cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isQuestion}
                      onChange={(e) => setIsQuestion(e.target.checked)}
                    />
                    Mark as Question
                  </label>
                </div>
                <input
                  type="text"
                  required
                  value={postTitle}
                  onChange={(e) => setPostTitle(e.target.value)}
                  placeholder="Question or local tip title…"
                  className="rounded-DEFAULT border border-ink-dark bg-light-surface-container-low px-gutter-sm py-gutter-xs text-body-md text-ink-dark"
                />
                <textarea
                  required
                  rows={2}
                  value={postBody}
                  onChange={(e) => setPostBody(e.target.value)}
                  placeholder="Share details, route, or fare observation…"
                  className="rounded-DEFAULT border border-ink-dark bg-light-surface-container-low px-gutter-sm py-gutter-xs text-body-md text-ink-dark"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={posting}
                    className="px-gutter-md py-gutter-xs rounded-DEFAULT bg-light-primary text-light-on-primary font-label text-label-sm border border-ink-dark cursor-pointer disabled:opacity-60"
                  >
                    {posting ? 'Posting…' : user ? 'Post to Circle' : 'Sign In to Post'}
                  </button>
                </div>
              </form>

              {posts.length === 0 ? (
                <div className="rounded-md bg-light-surface-container-low border border-light-outline-variant p-gutter-md font-body text-body-md text-light-on-surface-variant">
                  No questions yet in this circle. Be the first to ask!
                </div>
              ) : (
                posts.map((post) => (
                  <article
                    key={post.id}
                    className="rounded-md bg-light-surface-container-lowest border-2 border-ink-dark p-gutter-md flex flex-col gap-gutter-xs"
                  >
                    <div className="flex items-start justify-between gap-gutter-sm">
                      <div>
                        <span className="inline-block px-gutter-xs py-0.5 rounded-full bg-light-surface-variant text-light-primary font-label text-[11px] mb-1">
                          {post.is_question ? 'Question' : 'Local Tip'} · {post.author_name}
                        </span>
                        <h3 className="font-title text-title-md text-ink-dark">{post.title}</h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleUpvote(post.id)}
                        className="px-gutter-sm py-1 rounded-full bg-brand-sandstone text-ink-dark font-label text-label-sm border border-ink-dark shrink-0 cursor-pointer"
                      >
                        ▲ {post.upvotes}
                      </button>
                    </div>
                    <p className="font-body text-body-md text-light-on-surface-variant">
                      {post.body}
                    </p>
                  </article>
                ))
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
};

export default CommunitiesPage;
