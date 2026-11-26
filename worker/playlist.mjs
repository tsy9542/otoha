import { safeUpstream } from './upstream.mjs';
const youtube = 'https://www.youtube.com';
const reply = (value,status=200) => Response.json(value,{status,headers:{'Cache-Control':'private, no-store'}});

// Only traverse the selected playlist tab and its continuation, never recommendations.
function* contents(node) {
  if (!node || typeof node !== 'object') return;
  if (node.playlistVideoRenderer || node.lockupViewModel || node.continuationItemRenderer || node.continuationItemViewModel) {
    yield node;
    return;
  }
  for (const child of Object.values(node)) yield* contents(child);
}
function continuation(node) {
  if (!node || typeof node !== 'object') return '';
  if (node.continuationCommand?.token) return node.continuationCommand.token;
  for (const child of Object.values(node)) {
    const token = continuation(child);
    if (token) return token;
  }
  return '';
}
function collect(root) {
  const tracks = [];
  let cursor = '', skipped = 0;
  for (const node of contents(root)) {
    if (node.continuationItemRenderer || node.continuationItemViewModel) {
      cursor ||= continuation(node);
      continue;
    }
    const old = node.playlistVideoRenderer, card = node.lockupViewModel;
    const meta = card?.metadata?.lockupMetadataViewModel;
    const video = old?.videoId || card?.contentId;
    const title = old?.title?.runs?.map(r=>r.text).join('') || old?.title?.simpleText || meta?.title?.content;
    const author = old?.shortBylineText?.runs?.[0]?.text || meta?.metadata?.contentMetadataViewModel?.metadataRows?.[0]?.metadataParts?.[0]?.text?.content || '';
    if (!/^[\w-]{11}$/.test(video || '') || !title || old?.isPlayable === false || /^\[?(Private video|Deleted video|私人影片|已刪除的影片)\]?$/i.test(title)) {
      skipped++;
      continue;
    }
    tracks.push({video,title,author_name:author});
  }
  return {tracks,cursor,skipped};
}

export async function readPlaylistPage(request) {
  if (request.method !== 'POST') return reply({error:'method'},405);
  try {
    const {id,cursor,version,visitor} = await request.json();
    if (!/^[\w-]{10,100}$/.test(id) || (cursor && (typeof cursor!=='string' || cursor.length>9000 || !/^[\w.\-]{1,100}$/.test(version) || typeof visitor!=='string' || visitor.length>1400))) return reply({error:'invalid request'},400);
    const signal = AbortSignal.timeout(9500);
    if (cursor) {
      const context = {client:{clientName:'WEB',clientVersion:version,hl:'en',gl:'TW',visitorData:visitor}};
      const response = await safeUpstream(youtube+'/youtubei/v1/browse?prettyPrint=false',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({context,continuation:cursor}),signal});
      if (!response.ok) throw Error('continuation');
      const data = await response.json();
      const actions = data.onResponseReceivedActions || data.onResponseReceivedEndpoints;
      if (!actions?.some(action=>Array.isArray(action.appendContinuationItemsAction?.continuationItems) || Array.isArray(action.reloadContinuationItemsCommand?.continuationItems))) throw Error('page shape');
      return reply(collect(actions));
    }
    const response = await safeUpstream(youtube+'/playlist?list='+encodeURIComponent(id),{signal});
    if (!response.ok) throw Error('listing');
    const html = await response.text();
    const data = JSON.parse(html.match(/var ytInitialData\s*=\s*(\{.*?\});\s*<\/script>/s)?.[1] || 'null');
    const tabs = data?.contents?.twoColumnBrowseResultsRenderer?.tabs;
    const root = tabs?.find(t=>t.tabRenderer?.selected)?.tabRenderer?.content;
    if (!root || !data?.metadata?.playlistMetadataRenderer) throw Error('listing shape');
    return reply({...collect(root),name:data.metadata.playlistMetadataRenderer.title,
      version:html.match(/"INNERTUBE_CLIENT_VERSION"\s*:\s*"([^"]+)"/)?.[1] || '',
      visitor:data.responseContext?.visitorData || ''});
  } catch { return reply({error:'YouTube 暫時未提供這一頁曲目'},502); }
}
