'use strict';

// Official lyric text fingerprints, in performance order. Only timing and
// fingerprints ship with the app. The display text is fetched at runtime.
const nanText = ["1siya8l","4x8xqq","36gqom","1wyzddu","zymbf8","1keq56d","1wh4kjz","1esptnr","1kesjn0","fm2kn9","1del9c4","1ae4cij","de2sns","15ohik1","mb0pky","okclbq","dixj8i","13fooon","1qh99qc","rxm0wv","sk9t44","1ki5vo1","ogdsz7","yf44pf","efdu4t","1w3du4c","10ssq92","1ae4cij","de2sns","15ohik1","mb0pky","okclbq","dixj8i","13fooon","1qh99qc","1fj55c0","an0406","p014p6","e8cpc","bsz60v","r5je4k","przot1","15ohik1","1i1dlgp","wlkn1j","13fooon","1qh99qc","pn1don"];
const nanProfiles = {
  Nt6ZwuVzOS4: {record:15844884,label:'官方 MV',seconds:327.37,end:283.65,times:[62.81,68.91,74.51,84.22,90.53,95.89,100.89,107.07,111.15,117.51,121.73,127.45,129.77,132.39,135.18,137.71,140.6,143.76,146.34,149.89,155.2,160.43,165.8,170.87,175.1,181.47,185.7,191.34,193.71,196.32,199.09,201.72,204.52,207.91,210.53,219.55,230.1,234.62,245.72,252.66,258.12,261.77,263,266.29,269.26,274.69,277.1,279.96]},
  V8KLgLrU280: {record:4046610,label:'專輯音源',seconds:321,end:275.04,times:[57.44,63.3,69.07,78.76,85.27,90.47,95.43,101.5,105.83,111.9,116.42,122.03,124.34,127.04,129.51,132.56,135.08,138.46,141.09,144.67,149.85,155.18,160.54,165.42,169.82,176.08,180.47,185.94,188.36,191.05,193.64,196.4,199.16,202.31,204.97,214.13,224.98,229.41,240.44,247.32,252.61,255.66,257.77,260.85,264.01,269.17,271.62,274.59]}
};
function lyricFingerprint(value){
  let hash=2166136261;
  const normalized=value.normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{S}]/gu,'');
  for(const char of normalized)hash=Math.imul(hash^char.codePointAt(0),16777619);
  return (hash>>>0).toString(36);
}
function validTimeline(lines,end){
  return lines.length>0&&lines.every((line,i)=>Number.isFinite(line.t)&&line.t>=0&&(!i||line.t>lines[i-1].t))&&
    (end==null||Number.isFinite(end)&&end>lines.at(-1).t);
}
function verifiedNanLines(record,profile){
  if(!record||!['fujiikaze','藤井風'].includes(norm(record.artistName)))throw Error('歌手不符');
  const sheet=parseLyricSheet(record.syncedLyrics||record.plainLyrics);
  // The source uses kana for 良い on this line. Both spellings are equivalent.
  if(sheet.lines.length!==nanText.length||sheet.lines.some((l,i)=>lyricFingerprint(i===20?l.jp.replace(/いい$/,'良い'):l.jp)!==nanText[i]))throw Error('歌詞與原站文字的順序不符');
  return {...sheet,lines:sheet.lines.map((l,i)=>({...l,t:profile.times[i]})),end:profile.end,
    gaps:record.id===profile.record?sheet.gaps:[],profile,url:'https://lrclib.net/api/get/'+profile.record};
}
const pinnedSheets=new Map();
async function getVersionSheet(video){
  if(pinnedSheets.has(video))return pinnedSheets.get(video);
  const profile=nanProfiles[video];
  // If one transcription is unavailable, the other can supply text only.
  // Every line must match the official text before applying this video's cues.
  for(const id of [profile.record,...Object.values(nanProfiles).map(x=>x.record).filter(x=>x!==profile.record)]){
    try{
      const record=await fetchJSON('https://lrclib.net/api/get/'+id,6500);
      if(record.id!==id)continue;
      const sheet=verifiedNanLines(record,profile);pinnedSheets.set(video,sheet);return sheet;
    }catch{}
  }
  throw Error('無法取得與官方歌詞一致的文字');
}
function sheetIdentity(sheet){
  return lyricFingerprint(sheet.lines.map(l=>l.jp+'時'+Math.round(l.t*1000)).join('|')+'終'+Math.round(sheet.end*1000));
}
function auditionIndices(lines){
  return [...new Set([0,Math.floor(lines.length/2),lines.length-1])];
}

// Require full ordered text equality and an actual caption boundary for each
// lyric line. Never estimate a line time from the number of characters.
function alignCaptions(lines,cues){
  const clean=s=>s.normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{S}]/gu,'');
  const starts=new Map(),gaps=[];let text='',previousEnd=0;
  for(const cue of cues){
    const part=clean(cue.text);if(!part)continue;
    if(!Number.isFinite(cue.start)||!Number.isFinite(cue.end)||cue.start<previousEnd-.05||cue.end<=cue.start)throw Error('字幕時間重疊或順序有誤');
    if(text&&cue.start>previousEnd+.3)gaps.push(previousEnd);
    starts.set(text.length,cue.start);text+=part;previousEnd=cue.end;
  }
  if(!text||lines.map(l=>clean(l.jp)).join('')!==text)throw Error('字幕與歌詞文字或順序不同');
  let pos=0;
  const result=lines.map(l=>{const t=starts.get(pos);pos+=clean(l.jp).length;if(t===undefined)throw Error('字幕沒有標出每句歌詞的起點');return {...l,t}});
  if(!validTimeline(result,previousEnd))throw Error('缺少逐句時間');
  return {lines:result,end:previousEnd,gaps:gaps.filter(t=>result.some((l,i)=>i+1<result.length&&l.t<t&&result[i+1].t>t)),captions:true};
}
function parseCaptionFile(text){
  const cues=[];
  const seconds=s=>s.replace(',','.').split(':').reduce((n,v)=>n*60+Number(v),0);
  for(const block of text.replace(/\r/g,'').split(/\n\s*\n/)){
    const rows=block.trim().split('\n'),i=rows.findIndex(l=>l.includes('-->'));if(i<0)continue;
    const m=rows[i].match(/^((?:\d+:)?\d{2}:\d{2}[.,]\d{3})\s+-->\s+((?:\d+:)?\d{2}:\d{2}[.,]\d{3})(?:\s|$)/);
    if(!m)throw Error('字幕時間格式無法辨識');
    cues.push({start:seconds(m[1]),end:seconds(m[2]),text:rows.slice(i+1).join('').replace(/<rt>.*?<\/rt>/gi,'').replace(/<[^>]+>/g,'')});
  }
  return cues;
}
