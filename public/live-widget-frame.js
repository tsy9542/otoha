'use strict';
const artist=new URLSearchParams(location.search).get('artist');
const statusLine=document.getElementById('status');
if(!['15505978','15586571','15516119','5265193'].includes(artist)){
  statusLine.textContent='暫無演出資料。';
}else{
  const widget=document.createElement('a');
  widget.className='bit-widget-initializer';
  Object.assign(widget.dataset,{artistName:'id_'+artist,displayPastDates:'false',displayLimit:'8',textColor:'#303f49',backgroundColor:'#ffffff',autoStyle:'false'});
  document.body.append(widget);
  const observer=new MutationObserver(()=>{
    if(document.querySelector('.bit-widget, .bit-event, iframe')||widget.children.length){statusLine.hidden=true;observer.disconnect()}
  });
  observer.observe(document.body,{childList:true,subtree:true});
  const script=document.createElement('script');
  script.src='https://widgetv3.bandsintown.com/main.min.js';
  script.async=true;
  document.head.append(script);
  setTimeout(()=>{if(!statusLine.hidden)statusLine.textContent='目前未取得行事曆。可查閱歌手官方演出公告。';observer.disconnect()},8500);
}
