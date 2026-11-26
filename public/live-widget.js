'use strict';

(() => {
  // Numeric IDs avoid matching another performer who uses the same stage name.
  const profiles = {
    kitani: [15505978, 'キタニタツヤ'],
    natori: [15586571, 'なとり'],
    kaze: [15516119, '藤井風'],
    yonezu: [5265193, '米津玄師']
  };

  window.liveWidget = id => {
    if (!Object.hasOwn(profiles, id)) return '';
    const [number, name] = profiles[id];
    return `<div class="space" data-live-host="${id}">
      <div class="actions"><button class="outline" type="button" data-live-toggle aria-expanded="false">查看即時巡演行事曆</button>
      <a class="text-btn" href="https://www.bandsintown.com/a/${number}" target="_blank" rel="noopener noreferrer">${name} 的 Bandsintown 頁面</a></div>
    </div>`;
  };

  document.addEventListener('click', event => {
    const button = event.target.closest('button[data-live-toggle]');
    if (!button) return;
    const host = button.closest('[data-live-host]');
    const entry = profiles[host?.dataset.liveHost];
    if (!entry) return;
    const existing = host.querySelector('iframe');
    if (existing) {
      existing.remove();
      button.textContent = '查看即時巡演行事曆';
      button.setAttribute('aria-expanded', 'false');
      return;
    }
    const [number, name] = entry;
    const frame = document.createElement('iframe');
    frame.title = name + '即時巡演行事曆';
    frame.setAttribute('sandbox', 'allow-scripts allow-popups allow-popups-to-escape-sandbox');
    frame.style.cssText = 'width:100%;height:24rem;border:0;margin-top:1rem;background:#fff;border-radius:10px';
    frame.srcdoc = `<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><base target="_blank"><style>body{font:16px/1.6 system-ui,sans-serif;color:#303f49;margin:12px}a{color:#3b5976}</style></head><body>
      <p id="status" role="status">正在向 Bandsintown 查詢場次…</p>
      <a class="bit-widget-initializer" data-artist-name="id_${number}" data-display-past-dates="false" data-display-limit="8" data-text-color="#303f49" data-background-color="#ffffff" data-auto-style="false"></a>
      <script>
        const statusLine = document.getElementById('status');
        const update = () => {
          const ready = document.querySelector('.bit-widget, .bit-event, iframe') || document.querySelector('.bit-widget-initializer')?.children.length;
          if (ready) { statusLine.hidden = true; observer.disconnect(); }
        };
        const observer = new MutationObserver(update);
        observer.observe(document.body,{childList:true,subtree:true});
        setTimeout(() => { if (!statusLine.hidden) statusLine.textContent = '目前未取得行事曆。可開啟上方的 Bandsintown 頁面，或查閱歌手官方演出公告。'; }, 8500);
      <\/script><script async charset="utf-8" src="https://widgetv3.bandsintown.com/main.min.js"><\/script></body></html>`;
    host.append(frame);
    button.textContent = '收合即時巡演行事曆';
    button.setAttribute('aria-expanded', 'true');
  });
})();
