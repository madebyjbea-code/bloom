'use client';

import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useStore } from '../lib/store';
import { buildAvatarUrl } from '../lib/avatarUrl';
import AvatarCircle from './AvatarCircle';

const ADMIN_USER_ID = '3f5a0efe-6932-4821-b7fa-334a8f0bffc3';

const POST_CATEGORIES = [
  { key: 'check_in',    label: '🌿 Wellness',    color: '#5a7a5a' },
  { key: 'recipe',      label: '🥗 Recipe',       color: '#7a9e5a' },
  { key: 'beauty',      label: '✨ Beauty & Care', color: '#9e7a8a' },
  { key: 'milestone',   label: '🏆 Member Win',   color: '#8a7a5a' },
  { key: 'science',     label: '🔬 Science',       color: '#5a7a9e' },
  { key: 'challenge',   label: '🎯 Weekly challenge', color: '#9a6810' }, // newest one is pinned on the Pulse
];

const FILTER_TABS = [
  { key: 'all',       label: 'All' },
  { key: 'check_in',  label: '🌿 Wellness' },
  { key: 'recipe',    label: '🥗 Recipes' },
  { key: 'beauty',    label: '✨ Beauty' },
  { key: 'milestone', label: '🏆 Member Wins' },
  { key: 'science',   label: '🔬 Science' },
  { key: 'donation',  label: '🌍 Planet' },
];

export default function CommunityFeed() {
  const [posts, setPosts]             = useState([]);
  const [loading, setLoading]         = useState(true);
  const [postText, setPostText]       = useState('');
  const [postCategory, setPostCategory] = useState('check_in');
  const [posting, setPosting]         = useState(false);
  const [filter, setFilter]           = useState('all');
  const [expandedPost, setExpanded]   = useState(null);
  const [comments, setComments]       = useState({});
  const [commentText, setCommentText] = useState({});
  const [submittingComment, setSubmittingComment] = useState(null);
  const [editingPost, setEditingPost] = useState(null); // Post ID being edited
  const [editText, setEditText]       = useState('');   // Edited content

  const userId  = useStore(s => s.userId);
  const name    = useStore(s => s.name);
  const avEmoji = useStore(s => s.avatarEmoji);
  // Same avatar as Profile/Home (skin, hair, mood from health)
  const avatarSkin      = useStore(s => s.avatarSkin);
  const avatarHair      = useStore(s => s.avatarHair);
  const avatarHairColor = useStore(s => s.avatarHairColor);
  const avatarEyes      = useStore(s => s.avatarEyes);
  const avatarBg        = useStore(s => s.avatarBg);
  const avatarAccessory = useStore(s => s.avatarAccessory);
  const health          = useStore(s => s.health);
  const isRestDayToday  = useStore(s => s.isRestDayToday);
  const myAvatarUrl = buildAvatarUrl({ name, avatarSkin, avatarHair, avatarHairColor, avatarEyes, avatarBg, avatarAccessory, health, isRestDayToday });
  // Own posts always show your current avatar; others show the one saved on the post
  const urlFor = (row) => (row.user_id === userId ? myAvatarUrl : row.user_avatar_url || null);

  // Insert with the avatar URL; if the user_avatar_url column hasn't been
  // added yet (migration not run), retry without it so posting never breaks.
  async function insertPost(row) {
    let res = await supabase.from('community_posts').insert({ ...row, user_avatar_url: myAvatarUrl }).select().single();
    if (res.error && /user_avatar_url/.test(res.error.message || '')) {
      res = await supabase.from('community_posts').insert(row).select().single();
    }
    return res;
  }

  const isAdmin = userId === ADMIN_USER_ID;

  useEffect(() => {
    loadPosts();
    const channel = supabase
      .channel('community_posts')
      .on('postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'community_posts' },
        payload => {
          if (!payload.new.parent_id) {
            setPosts(prev => [payload.new, ...prev]);
          } else {
            setComments(prev => {
              const pid = payload.new.parent_id;
              if (!prev[pid]) return prev;
              return { ...prev, [pid]: [...prev[pid], payload.new] };
            });
          }
        }
      )
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, []);

  async function loadPosts() {
    const { data } = await supabase
      .from('community_posts')
      .select('*')
      .is('parent_id', null)
      .order('created_at', { ascending: false })
      .limit(40);
    if (data) setPosts(data);
    setLoading(false);
  }

  async function loadComments(postId) {
    if (comments[postId]) return;
    const { data } = await supabase
      .from('community_posts')
      .select('*')
      .eq('parent_id', postId)
      .order('created_at', { ascending: true });
    if (data) setComments(prev => ({ ...prev, [postId]: data }));
  }

  function toggleExpand(postId) {
    if (expandedPost === postId) { setExpanded(null); }
    else { setExpanded(postId); loadComments(postId); }
  }

  async function submitPost() {
    if (!postText.trim() || !userId || !isAdmin) return;
    setPosting(true);
    const { data, error } = await insertPost({
        user_id: userId,
        user_name: name || 'J Bea',
        user_avatar_emoji: avEmoji || '🌿',
        content: postText.trim(),
        post_type: postCategory,
        parent_id: null,
      });
    if (data && !error) {
      setPosts(prev => [data, ...prev]);
      setPostText('');
    }
    setPosting(false);
  }

  async function submitComment(postId) {
    const text = (commentText[postId] || '').trim();
    if (!text || !userId) return;
    setSubmittingComment(postId);
    const { data, error } = await insertPost({
        user_id: userId,
        user_name: name || 'Anonymous',
        user_avatar_emoji: avEmoji || '🌱',
        content: text,
        post_type: 'comment',
        parent_id: postId,
      });
    if (data && !error) {
      setComments(prev => ({ ...prev, [postId]: [...(prev[postId] || []), data] }));
      setCommentText(prev => ({ ...prev, [postId]: '' }));
    }
    setSubmittingComment(null);
  }

  function startEdit(post) {
    setEditingPost(post.id);
    setEditText(post.content);
  }

  function cancelEdit() {
    setEditingPost(null);
    setEditText('');
  }

  async function saveEdit(postId) {
    if (!editText.trim()) return;
    const { error } = await supabase
      .from('community_posts')
      .update({ content: editText.trim() })
      .eq('id', postId);
    if (!error) {
      setPosts(prev => prev.map(p => p.id === postId ? { ...p, content: editText.trim() } : p));
      setEditingPost(null);
      setEditText('');
    }
  }

  async function deletePost(postId) {
    if (!window.confirm('Delete this post? This cannot be undone.')) return;
    const { error } = await supabase
      .from('community_posts')
      .delete()
      .eq('id', postId);
    if (!error) {
      setPosts(prev => prev.filter(p => p.id !== postId));
    }
  }

  function getCat(key) {
    return POST_CATEGORIES.find(c => c.key === key) || { label: '🌿 Post', color: '#5a7a5a' };
  }

  function typeBg(t) {
    const m = { recipe:'#f3f8f0', beauty:'#fdf5f8', milestone:'#fdf8ed', science:'#f0f4fa', donation:'#f0fdf4', check_in:'#f7f3ed', comment:'#f7f3ed' };
    return m[t] || '#f7f3ed';
  }

  function timeAgo(ts) {
    const diff = Date.now() - new Date(ts);
    const m = Math.floor(diff/60000), h = Math.floor(diff/3600000), d = Math.floor(diff/86400000);
    if (m < 1) return 'Just now';
    if (m < 60) return `${m}m ago`;
    if (h < 24) return `${h}h ago`;
    return `${d}d ago`;
  }

  const filtered = filter === 'all' ? posts : posts.filter(p => p.post_type === filter);

  return (
    <div style={{ background: 'white', border: '1.5px solid #e8e4de', borderRadius: 20, padding: 22 }}>
      <div style={{ fontSize: 10, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '1.2px', color: '#888', marginBottom: 16 }}>
        From J Bea · posts &amp; replies
      </div>

      {/* Admin post input */}
      {isAdmin && (
        <div style={{ marginBottom: 18 }}>
          <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
            <AvatarCircle url={myAvatarUrl} emoji={avEmoji || '🌿'} size={34} ring="#8aad8a" />
            <div style={{ flex: 1 }}>
              <textarea
                value={postText}
                onChange={e => setPostText(e.target.value)}
                placeholder="Share something with your community..."
                rows={3}
                style={{ width: '100%', padding: '10px 14px', border: '1.5px solid #e8e4de', borderRadius: 12, fontSize: 13, fontFamily: 'DM Sans, sans-serif', outline: 'none', color: '#2a2a2a', background: '#f7f3ed', resize: 'vertical', transition: 'border-color 0.2s' }}
                onFocus={e => e.target.style.borderColor = '#8aad8a'}
                onBlur={e => e.target.style.borderColor = '#e8e4de'}
              />

              {/* Category selector */}
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8, marginBottom: 8 }}>
                {POST_CATEGORIES.map(c => (
                  <button key={c.key} onClick={() => setPostCategory(c.key)}
                    style={{ padding: '4px 12px', borderRadius: 99, border: `1.5px solid ${postCategory === c.key ? c.color : '#e8e4de'}`, background: postCategory === c.key ? c.color + '18' : 'white', color: postCategory === c.key ? c.color : '#888', fontSize: 11, fontWeight: 600, cursor: 'pointer', fontFamily: 'DM Sans, sans-serif', transition: 'all 0.2s' }}>
                    {c.label}
                  </button>
                ))}
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 11, color: '#bbb' }}>Only you can post · members can comment</span>
                <button onClick={submitPost} disabled={posting || !postText.trim()}
                  style={{ padding: '8px 18px', background: postText.trim() ? '#8aad8a' : '#e8e4de', color: postText.trim() ? 'white' : '#aaa', border: 'none', borderRadius: 10, fontSize: 13, fontWeight: 600, cursor: postText.trim() ? 'pointer' : 'not-allowed', fontFamily: 'DM Sans, sans-serif', transition: 'all 0.2s' }}>
                  {posting ? 'Posting...' : 'Post →'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Filter tabs */}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 16 }}>
        {FILTER_TABS.map(f => (
          <button key={f.key} onClick={() => setFilter(f.key)}
            style={{ padding: '5px 12px', borderRadius: 99, border: `1.5px solid ${filter === f.key ? '#8aad8a' : '#e8e4de'}`, background: filter === f.key ? '#f3f8f3' : 'white', color: filter === f.key ? '#5a7a5a' : '#888', fontSize: 11, fontWeight: 500, cursor: 'pointer', fontFamily: 'DM Sans, sans-serif', transition: 'all 0.2s' }}>
            {f.label}
          </button>
        ))}
      </div>

      {/* Feed — no fixed height, scrolls naturally with page */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {loading ? (
          <p style={{ fontSize: 13, color: '#888', textAlign: 'center', padding: 20 }}>Loading community...</p>
        ) : filtered.length === 0 ? (
          <p style={{ fontSize: 13, color: '#888', textAlign: 'center', padding: 20 }}>Nothing here yet — check back soon 🌱</p>
        ) : filtered.map(post => {
          const cat = getCat(post.post_type);
          const isExpanded = expandedPost === post.id;
          const postComments = comments[post.id] || [];

          return (
            <div key={post.id} style={{ borderRadius: 14, border: '1px solid #e8e4de', overflow: 'hidden' }}>
              <div style={{ display: 'flex', gap: 10, padding: 14, background: typeBg(post.post_type) }}>
                <AvatarCircle url={urlFor(post)} emoji={post.user_avatar_emoji || '🌱'} size={36} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 4, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 13, fontWeight: 600, color: '#2a2a2a' }}>{post.user_name || 'Anonymous'}</span>
                    {post.post_type !== 'check_in' && (
                      <span style={{ fontSize: 10, color: cat.color, background: 'white', border: `1px solid ${cat.color}33`, borderRadius: 99, padding: '2px 8px', fontWeight: 600 }}>
                        {cat.label}
                      </span>
                    )}
                  </div>
                  {editingPost === post.id ? (
                    // Edit mode
                    <div style={{ marginBottom: 8 }}>
                      <textarea
                        value={editText}
                        onChange={e => setEditText(e.target.value)}
                        rows={3}
                        style={{ width: '100%', padding: '10px 12px', border: '1.5px solid #8aad8a', borderRadius: 10, fontSize: 13, fontFamily: 'DM Sans, sans-serif', outline: 'none', color: '#2a2a2a', background: 'white', resize: 'vertical', marginBottom: 8 }}
                      />
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button onClick={() => saveEdit(post.id)} disabled={!editText.trim()}
                          style={{ padding: '6px 14px', background: editText.trim() ? '#8aad8a' : '#e8e4de', color: editText.trim() ? 'white' : '#aaa', border: 'none', borderRadius: 8, fontSize: 12, fontWeight: 600, cursor: editText.trim() ? 'pointer' : 'not-allowed', fontFamily: 'DM Sans, sans-serif' }}>
                          Save
                        </button>
                        <button onClick={cancelEdit}
                          style={{ padding: '6px 14px', background: 'transparent', color: '#888', border: '1.5px solid #e8e4de', borderRadius: 8, fontSize: 12, fontWeight: 600, cursor: 'pointer', fontFamily: 'DM Sans, sans-serif' }}>
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    // View mode
                    <div style={{ fontSize: 13, color: '#444', lineHeight: 1.6, marginBottom: 8, wordBreak: 'break-word' }}>{post.content}</div>
                  )}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 4, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 11, color: '#bbb' }}>{timeAgo(post.created_at)}</span>
                    <button onClick={() => toggleExpand(post.id)}
                      style={{ fontSize: 12, color: '#5a7a5a', fontWeight: 600, background: '#f3f8f3', border: '1px solid #b5ceb5', borderRadius: 99, padding: '4px 12px', cursor: 'pointer', fontFamily: 'DM Sans, sans-serif', display: 'flex', alignItems: 'center', gap: 4 }}>
                      💬 {isExpanded ? 'Hide replies' : `Reply${postComments.length > 0 ? ` (${postComments.length})` : ''}`}
                    </button>
                    {/* Edit & Delete buttons — only for post author or admin */}
                    {(post.user_id === userId || isAdmin) && editingPost !== post.id && (
                      <>
                        <button onClick={() => startEdit(post)}
                          style={{ fontSize: 11, color: '#5a7a5a', fontWeight: 600, background: 'transparent', border: '1px solid #e8e4de', borderRadius: 99, padding: '4px 10px', cursor: 'pointer', fontFamily: 'DM Sans, sans-serif', transition: 'all 0.2s' }}
                          onMouseOver={e => e.currentTarget.style.borderColor = '#8aad8a'}
                          onMouseOut={e => e.currentTarget.style.borderColor = '#e8e4de'}>
                          ✏️ Edit
                        </button>
                        <button onClick={() => deletePost(post.id)}
                          style={{ fontSize: 11, color: '#e07070', fontWeight: 600, background: 'transparent', border: '1px solid #e8e4de', borderRadius: 99, padding: '4px 10px', cursor: 'pointer', fontFamily: 'DM Sans, sans-serif', transition: 'all 0.2s' }}
                          onMouseOver={e => e.currentTarget.style.borderColor = '#e07070'}
                          onMouseOut={e => e.currentTarget.style.borderColor = '#e8e4de'}>
                          🗑️ Delete
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {isExpanded && (
                <div style={{ background: 'white', borderTop: '1px solid #f0ece6' }}>
                  {postComments.length > 0 && (
                    <div style={{ padding: '10px 14px 6px', display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {postComments.map(c => (
                        <div key={c.id} style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                          <AvatarCircle url={urlFor(c)} emoji={c.user_avatar_emoji || '🌱'} size={28} bg="#f0ece6" />
                          <div style={{ flex: 1, background: '#f7f3ed', borderRadius: 10, padding: '8px 12px' }}>
                            <div style={{ fontSize: 11, fontWeight: 600, color: '#2a2a2a', marginBottom: 2 }}>{c.user_name}</div>
                            <div style={{ fontSize: 12, color: '#555', lineHeight: 1.5 }}>{c.content}</div>
                            <div style={{ fontSize: 10, color: '#bbb', marginTop: 4 }}>{timeAgo(c.created_at)}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  <div style={{ padding: '10px 14px 12px', display: 'flex', gap: 8, alignItems: 'center' }}>
                    <AvatarCircle url={myAvatarUrl} emoji={avEmoji || '🌱'} size={28} bg="#f0ece6" />
                    <input
                      value={commentText[post.id] || ''}
                      onChange={e => setCommentText(prev => ({ ...prev, [post.id]: e.target.value }))}
                      onKeyDown={e => e.key === 'Enter' && submitComment(post.id)}
                      placeholder="Add a comment..."
                      style={{ flex: 1, padding: '8px 12px', border: '1.5px solid #e8e4de', borderRadius: 10, fontSize: 12, fontFamily: 'DM Sans, sans-serif', outline: 'none', background: '#f7f3ed', color: '#2a2a2a', transition: 'border-color 0.2s' }}
                      onFocus={e => e.target.style.borderColor = '#8aad8a'}
                      onBlur={e => e.target.style.borderColor = '#e8e4de'}
                    />
                    <button onClick={() => submitComment(post.id)}
                      disabled={submittingComment === post.id || !(commentText[post.id] || '').trim()}
                      style={{ padding: '8px 14px', background: (commentText[post.id] || '').trim() ? '#8aad8a' : '#e8e4de', color: (commentText[post.id] || '').trim() ? 'white' : '#aaa', border: 'none', borderRadius: 10, fontSize: 12, fontWeight: 600, cursor: (commentText[post.id] || '').trim() ? 'pointer' : 'not-allowed', fontFamily: 'DM Sans, sans-serif', transition: 'all 0.2s' }}>
                      {submittingComment === post.id ? '...' : '→'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
