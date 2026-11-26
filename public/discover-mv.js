'use strict';

// Match storefront records by artist, exact song title and release type. The
// destination is Apple's own song/video page. Snippets have no full-song clock.
async function officialMediaCandidates(song) {
  if (!song?.artist?.trim() || !song?.title?.trim() || song.title === 'YouTube 影片') return [];
  const profile = artistOf(song.artist);
  const artists = new Set([song.artist,profile?.name,profile?.latin,...(song.artistAliases || []),...(profile?.aliases || [])].filter(Boolean).map(norm));
  const titles = new Set([song.title,...(song.titleAliases || [])].filter(Boolean).map(norm));
  const candidates = [];
  const seen = new Set();
  function add(raw, kind) {
    let store;
    try { store = new URL(raw); } catch { return; }
    if (store.protocol !== 'https:' || !['music.apple.com','itunes.apple.com'].includes(store.hostname)) return;
    const video = /\/music-video\/(?:[^/]+\/)?(?:id)?\d+\/?$/i.test(store.pathname);
    const audio = /\/song\/(?:[^/]+\/)?(?:id)?\d+\/?$/i.test(store.pathname) ||
      (/\/album\//i.test(store.pathname) && /^\d+$/.test(store.searchParams.get('i') || ''));
    if (kind === 'store-video' ? !video : !audio) return;
    const id = store.searchParams.get('i') || store.pathname.match(/(\d+)\/?$/)?.[1];
    if (seen.has(id)) return;
    seen.add(id);
    const storeUrl = new URL(store.pathname,'https://music.apple.com');
    if (store.searchParams.has('i')) storeUrl.searchParams.set('i', store.searchParams.get('i'));
    candidates.push({kind, title:video?'Apple Music 官方 MV':'Apple Music 官方音源', storeUrl:storeUrl.href});
  }
  async function lookup(entity) {
    const isVideo = entity === 'musicVideo';
    try {
      const rows = await apple('search', {term:song.artist+' '+song.title, media:isVideo?'musicVideo':'music',entity,limit:40});
      return (rows || []).filter(row => row.kind === (isVideo?'music-video':'song') &&
        artists.has(norm(row.artistName)) && titles.has(norm(row.trackName)));
    } catch { return []; }
  }
  const knownAudio = /^apple-\d+$/.test(song.id || '') && song.official;
  const [videos, recordings] = await Promise.all([lookup('musicVideo'),knownAudio?[]:lookup('song')]);
  for (const row of videos) add(row.trackViewUrl,'store-video');
  if (knownAudio) add(knownAudio,'store-audio');
  for (const row of recordings) add(row.trackViewUrl,'store-audio');
  return candidates;
}
