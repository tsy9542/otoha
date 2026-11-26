'use strict';

function parseLyricSheet(text) {
  const records=[], gaps=[];
  let end=null,offset=0,hasRepeatedTags=false;
  for(const raw of String(text||'').split(/\r?\n/)){
    const line=raw.trim();
    if(!line)continue;
    const o=/^\[offset:\s*([+-]?\d+)\s*\]$/i.exec(line);
    if(o){offset=Number(o[1])/1000;continue;}
    if(/^\[[a-z][\w-]*:.*\]$/i.test(line))continue;
    const prefix=/^(?:\[\d+:[0-5]\d(?:[.:]\d{1,3})?\]\s*)+/.exec(line)?.[0]||'';
    const jp=line.slice(prefix.length).replace(/<\d+:[0-5]\d(?:[.:]\d{1,3})?>/g,'').trim();
    const times=[...prefix.matchAll(/\[(\d+):([0-5]\d)(?:[.:](\d{1,3}))?\]/g)].map(m=>Number(m[1])*60+Number(m[2])+Number('0.'+(m[3]||'0')));
    if (jp && times.length > 1) hasRepeatedTags = true;
    if(!jp){for(const n of times){end=Math.max(end??0,n);gaps.push(n);}continue;}
    for(const t of times.length?times:[null]) records.push({jp,t});
  }
  const timed=records.length&&records.every(l=>l.t!==null);

  if (timed && hasRepeatedTags) records.sort((a, b) => a.t - b.t);
  const lines=records.map(l=>({...analyze(l.jp),t:l.t===null?null:l.t-offset}));
  return {lines,gaps:timed?gaps.map(t=>t-offset).filter(t=>t>0&&t<lines.at(-1)?.t):[],end:timed&&end!==null&&end-offset>lines.at(-1)?.t?end-offset:null};
}
function cueIndexAt(lines,t){
  if(!lines.length||!Number.isFinite(t)||t<lines[0].t)return -1;
  let low=0,high=lines.length;
  while(low<high){const mid=(low+high)>>>1;if(lines[mid].t<=t) low=mid+1;else high=mid;}
  return low-1;
}
function cueClock(s){
  const cs=Math.max(0,Math.round(s*100));
  return Math.floor(cs/6000)+':'+String(Math.floor(cs/100)%60).padStart(2,'0')+'.'+String(cs%100).padStart(2,'0');
}
