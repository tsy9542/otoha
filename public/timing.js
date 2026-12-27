'use strict';

// Shared by the classic browser script and the Worker's side-effect import.
// Parse clocks without running the browser's language analysis on the server.
globalThis.otohaClock = function parseClock(text) {
  const records=[], gaps=[];
  let offset, repeated=false, invalid=false, lastFirst=-1, expanded=0;
  for(const raw of String(text||'').split(/\r?\n/)){
    const line=raw.trim();
    if(!line)continue;
    if(/^\[offset\s*:/i.test(line)){
      const m=/^\[offset:\s*([+-]?\d+)\s*\]$/i.exec(line);
      if(!m||offset!==undefined)invalid=true;
      else offset=Number(m[1])/1000;
      continue;
    }
    if(/^\[[a-z][\w-]*:.*\]$/i.test(line))continue;
    const prefix=/^(?:\[\d+:[0-5]\d(?:[.:]\d{1,3})?\]\s*)+/.exec(line)?.[0]||'';
    const jp=line.slice(prefix.length).replace(/<\d+:[0-5]\d(?:[.:]\d{1,3})?>/g,'').trim();
    const times=[];
    for(const m of prefix.matchAll(/\[(\d+):([0-5]\d)(?:[.:](\d{1,3}))?\]/g)){
      const time=Number(m[1])*60+Number(m[2])+Number('0.'+(m[3]||'0'));
      if(!Number.isFinite(time)||time<=(times.at(-1)??-1))invalid=true;
      times.push(time);
      // Bound malicious repeated-tag expansion, including repeated long lines.
      if(times.length>1 && (expanded+=jp.length+1)>262144)return {lines:[],gaps:[],end:null};
    }
    if(!jp){for(const t of times)gaps.push(t);continue;}
    if(times.length>1)repeated=true;
    if((times.length&&times[0]<=lastFirst)||/^\[\d+:/.test(jp))invalid=true;
    if(times.length)lastFirst=times[0];
    if(!times.length)records.push({jp,t:null});
    for(const t of times)records.push({jp,t});
  }
  const timed=records.length&&records.every(l=>l.t!==null);
  if(timed&&repeated)records.sort((a,b)=>a.t-b.t);
  if(offset||invalid)for(const l of records)if(l.t!==null)l.t=invalid?null:l.t-offset;
  const breaks=[];
  let end=null;
  if(timed&&!invalid)for(const raw of gaps){
    const t=raw-(offset||0);
    if(t>0&&t<records.at(-1).t)breaks.push(t);
    if(t>records.at(-1).t)end=Math.max(t,end??0);
  }
  return {lines:records,gaps:breaks,end};
};
function parseLyricSheet(text) {
  const sheet=globalThis.otohaClock(text);
  sheet.lines=sheet.lines.map(l=>({...analyze(l.jp),t:l.t}));
  return sheet;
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
