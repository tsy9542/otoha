/* MyMemory accepts at most 500 UTF-8 bytes per request. Each request belongs to one lyric row. */
(() => {
  'use strict';

  const cacheKey = 'otoha.mt.ja-zh-TW.v1';
  const memory = new Map();
  const inflight = new Map();
  const queue = [];
  const encoder = new TextEncoder();
  const graphemes = typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter('ja', {granularity: 'grapheme'}) : null;
  let requests = 0;
  let quotaUntil = 0;
  let cacheTimer = null;
  let storage;
  try {
    storage = window.localStorage;
    const entries = JSON.parse(storage.getItem(cacheKey) || '[]');
    if (Array.isArray(entries)) {
      for (const pair of entries.slice(-800)) {
        if (Array.isArray(pair) && pair.length === 2 && pair.every(v => typeof v === 'string' && v)) {
          memory.set(pair[0], pair[1]);
        }
      }
    }
  } catch { /* Memory caching also works without local storage. */ }

  function flush() {
    clearTimeout(cacheTimer);
    cacheTimer = null;
    try { storage?.setItem(cacheKey, JSON.stringify([...memory])); } catch { /* Storage may be full. */ }
  }
  window.addEventListener?.('pagehide', () => { if (cacheTimer !== null) flush(); });
  function remember(source, text) {
    memory.set(source, text);
    while (memory.size > 800) memory.delete(memory.keys().next().value);
    if (cacheTimer === null) cacheTimer = setTimeout(flush, 120);
  }

  const offline = () => window.navigator?.onLine === false;
  const failure = (kind, retryable = false) => Object.assign(new Error(kind), {kind, retryable});
  const cancelled = () => failure('cancelled');
  const utf8Size = text => encoder.encode(text).length;

  function chunks(source) {
    if (utf8Size(source) <= 500) return [source];
    const units = graphemes ? Array.from(graphemes.segment(source), item => item.segment) : [...source];
    const chars = units.flatMap(unit => utf8Size(unit) <= 500 ? [unit] : [...unit]);
    const parts = [];
    for (let i = 0; i < chars.length;) {
      let end = i;
      let bytes = 0;
      let boundary = 0;
      while (end < chars.length) {
        const len = utf8Size(chars[end]);
        if (bytes + len > 500) break;
        bytes += len;
        end++;
        if (bytes >= 120 && /[。！？!?、,，.;；：:\s]/u.test(chars[end - 1])) boundary = end;
      }
      if (end < chars.length && boundary > i) end = boundary;
      parts.push(chars.slice(i, end).join(''));
      i = end;
    }
    return parts;
  }

  function decodeText(raw) {
    return raw.replace(/&(?:#[xX][\dA-Fa-f]+|#\d+|[A-Za-z][\da-zA-Z]+);/g, entity => {
      const el = document.createElement('textarea');
      el.innerHTML = entity;
      return el.value;
    }).trim();
  }

  function joinTranslation(first, next) {
    if (!first) return next;
    return first + (/[\p{Script=Latin}\d]$/u.test(first) && /^[\p{Script=Latin}\d]/u.test(next) ? ' ' : '') + next;
  }

  function waitFor(ms, signal) {
    return new Promise((resolve, reject) => {
      if (signal.aborted) return reject(cancelled());
      const aborted = () => { clearTimeout(timer); reject(cancelled()); };
      const timer = setTimeout(() => { signal.removeEventListener('abort', aborted); resolve(); }, ms);
      signal.addEventListener('abort', aborted, {once: true});
    });
  }

  // Chrome's installed, on-device language packs can still work when the network or quota is unavailable.
  // 'downloadable' requires a user gesture. The automatic fallback only opens an already available pack.
  async function withDeadline(operation, ms, signal) {
    if (signal.aborted) throw cancelled();
    const ctrl = new AbortController();
    const abort = () => ctrl.abort();
    signal.addEventListener('abort', abort, {once: true});
    const timer = setTimeout(abort, ms);
    try {
      const stopped = new Promise((_, reject) => {
        ctrl.signal.addEventListener('abort', () => reject(signal.aborted ? cancelled() : failure('error')), {once: true});
      });
      return await Promise.race([operation(ctrl.signal), stopped]);
    } finally {
      clearTimeout(timer);
      signal.removeEventListener('abort', abort);
    }
  }

  const traditional = {sourceLanguage: 'ja', targetLanguage: 'zh-Hant'};
  const simplified = {sourceLanguage: 'ja', targetLanguage: 'zh'};
  let deviceTask;
  let converterTask;
  let preferSimplified = false;
  try { preferSimplified = storage?.getItem('otoha.translation.prefer-zh') === '1'; } catch {}

  function loadConverter() {
    if (!converterTask) {
      const patch = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = '/vendor/opencc-cn2t-1.4.2.js';
        const done = (error) => {
          clearTimeout(timer);
          script.onload = null;
          script.onerror = null;
          script.remove();
          if (error) reject(error);
          else resolve(window.OpenCC.Converter({from:'cn', to:'twp'}));
        };
        const timer = setTimeout(() => done(failure('converter')), 10000);
        script.onload = () => {
          if (!window.OpenCC?.Converter) return done(failure('converter'));
          try { done(); } catch { reject(failure('converter')); }
        };
        script.onerror = () => done(failure('converter'));
        document.head.append(script);
      });
      converterTask = patch.catch(error => { converterTask = null; throw error; });
    }
    return converterTask;
  }

  window.otohaDeviceTranslationContext = function () {
    const policy = document.permissionsPolicy || document.featurePolicy;
    if (window.self !== window.top &&
        (!window.Translator?.create || (policy?.features?.().includes('translator') && !policy.allowsFeature('translator')))) {
      return 'embedded';
    }
    return window.Translator?.create && window.Translator?.availability ? 'supported' : 'unsupported';
  };

  function deviceError(error) {
    if (error?.kind) return error;
    if (error?.name === 'NotAllowedError') {
      return failure(window.self !== window.top ? 'embedded' : 'activation');
    }
    if (error?.name === 'NotSupportedError') return failure('language');
    return failure('download');
  }

  async function inspectLanguages() {
    const signal = new AbortController().signal;
    const api = window.Translator;
    return Promise.all([traditional, simplified].map(pair =>
      withDeadline(() => api.availability(pair), 2000, signal).catch(() => null)));
  }
  function createDevice(pair, onProgress) {
    if (window.navigator?.userActivation && !window.navigator?.userActivation.isActive && onProgress) {
      return Promise.reject(failure('activation'));
    }
    return withDeadline(signal => window.Translator.create({...pair, signal, monitor(monitor) {
      monitor.addEventListener('downloadprogress', event => onProgress?.(event.loaded));
    }}), 120000, new AbortController().signal)
      .catch(error => { throw error?.kind === 'error' ? failure('download') : deviceError(error); });
  }

  async function simplifiedDevice(onProgress) {
    // Begin model creation before downloading the conversion table, while the click is active.
    const translator = await createDevice(simplified, onProgress);
    try {
      const convert = await loadConverter();
      preferSimplified = true;
      try { storage?.setItem('otoha.translation.prefer-zh', '1'); } catch {}
      return {translate: async (text, options) => convert(await translator.translate(text, options))};
    } catch (error) {
      translator.destroy?.();
      throw error;
    }
  }

  function setDevice(promise) {
    deviceTask = promise.catch(error => { deviceTask = null; throw error; });
    return deviceTask;
  }
  window.otohaEnableDeviceTranslation = function (onProgress) {
    const context = window.otohaDeviceTranslationContext();
    if (context !== 'supported') return Promise.reject(failure(context));
    if (deviceTask) return deviceTask;
    return setDevice((async () => {
      const [direct, converted] = await inspectLanguages();
      if (offline() && direct !== 'available' && converted !== 'available') throw failure('offline-setup');
      if ((direct === 'unavailable' || preferSimplified) && converted !== 'unavailable') {
        return simplifiedDevice(onProgress);
      }
      if (direct === 'unavailable') throw failure('language');
      try { return await createDevice(traditional, onProgress); }
      catch (error) {
        if (converted === 'unavailable' || ['embedded','activation'].includes(error.kind)) throw error;
        if (window.navigator?.userActivation && !window.navigator?.userActivation.isActive) {
          preferSimplified = true;
          throw failure('retry-converted');
        }
        return simplifiedDevice(onProgress);
      }
    })());
  };
  async function findDeviceTranslator(signal) {
    if (deviceTask) return deviceTask.catch(() => null);
    if (!window.Translator?.availability || !window.Translator?.create) return null;
    const [direct, converted] = await inspectLanguages();
    if (signal.aborted) return null;
    if (deviceTask) return deviceTask.catch(() => null);
    if (direct === 'available') return setDevice(createDevice(traditional)).catch(() => null);
    if (converted === 'available') return setDevice(simplifiedDevice()).catch(() => null);
    return null;
  }

  // A shared queue caps simultaneous requests, including overlapping page changes and manual retries.
  function nextRequest() {
    while (requests < 2 && queue.length) {
      const start = queue.shift();
      start();
    }
  }

  function runRequest(fn, signal) {
    return new Promise((resolve, reject) => {
      if (signal.aborted) return reject(cancelled());
      function aborted() {
        const i = queue.indexOf(start);
        if (i >= 0) queue.splice(i, 1);
        reject(cancelled());
      }
      function start() {
        signal.removeEventListener('abort', aborted);
        if (signal.aborted) { reject(cancelled()); return; }
        requests++;
        Promise.resolve().then(fn).then(resolve, reject).finally(() => { requests--; nextRequest(); });
      }
      signal.addEventListener('abort', aborted, {once: true});
      queue.push(start);
      nextRequest();
    });
  }

  async function fetchChunk(text, signal) {
    if (offline()) throw failure('offline');
    if (Date.now() < quotaUntil) throw failure('quota');
    if (signal.aborted) throw cancelled();
    const ctrl = new AbortController();
    const abort = () => ctrl.abort();
    signal.addEventListener('abort', abort, {once: true});
    const timeout = setTimeout(abort, 6500);
    try {
      const url = new URL('https://api.mymemory.translated.net/get');
      url.search = new URLSearchParams({q: text, langpair: 'ja|zh-TW'});
      const response = await fetch(url, {signal: ctrl.signal, credentials: 'omit', referrerPolicy: 'no-referrer'});
      let data;
      try { data = await response.json(); } catch { data = {}; }
      const code = Number(data.responseStatus);
      const raw = typeof data.responseData?.translatedText === 'string' ? data.responseData.translatedText : '';
      const detail = String(data.responseDetails || '') + ' ' + raw;
      if (response.status === 429 || code === 429 || data.quotaFinished === true || data.quotaFinished === 'true'
        || /MYMEMORY WARNING|(?:daily|usage|free translation) (?:quota|limit)[^\n]{0,40}(?:exceed|reach|finish)|(?:quota|available free translations?)[^\n]{0,20}(?:exceed|finish)/i.test(detail)) {
        const after = Number(response.headers?.get('retry-after')) || 30;
        quotaUntil = Date.now() + 1000 * Math.min(Math.max(1, after), 86400);
        throw failure('quota');
      }
      if (response.status >= 500 || code >= 500 || response.status === 408 || code === 408) throw failure('unavailable', true);
      if (!response.ok || code !== 200 || !raw.trim()
        || /^(?:MYMEMORY (?:WARNING|ERROR)|INVALID (?:LANGUAGE|LANGPAIR)|QUERY LENGTH LIMIT EXCEEDED|NO QUERY SPECIFIED)\b/i.test(raw.trim())) {
        throw failure('error');
      }
      const result = decodeText(raw);
      if (!result) throw failure('error');
      return result;
    } catch (err) {
      if (signal.aborted) throw cancelled();
      if (err.kind) throw err;
      if (offline()) throw failure('offline');
      throw failure('unavailable', true);
    } finally {
      clearTimeout(timeout);
      signal.removeEventListener('abort', abort);
    }
  }

  async function translateSource(source, signal) {
    let result = '';
    for (const chunk of chunks(source)) {
      const text = chunk.trim();
      if (!text) continue;
      let value;
      try {
        value = await runRequest(() => fetchChunk(text, signal), signal);
      } catch (err) {
        if (!err.retryable) throw err;
        await waitFor(420, signal);
        value = await runRequest(() => fetchChunk(text, signal), signal);
      }
      result = joinTranslation(result, value);
    }
    if (!result) throw failure('error');
    if (signal.aborted) throw cancelled();
    remember(source, result);
    return result;
  }

  // Consumers can leave independently. Abort networking when nobody is waiting for that source.
  function subscribe(source, signal) {
    if (signal.aborted) return Promise.reject(cancelled());
    if (memory.has(source)) return Promise.resolve({text: memory.get(source), kind: 'cached'});
    let task = inflight.get(source);
    if (!task || task.ctrl.signal.aborted) {
      const ctrl = new AbortController();
      task = {ctrl, users: 0, promise: translateSource(source, ctrl.signal)};
      inflight.set(source, task);
      const clean = () => { if (inflight.get(source) === task) inflight.delete(source); };
      task.promise.then(clean, clean);
    }
    task.users++;
    return new Promise((resolve, reject) => {
      let interested = true;
      function release() {
        if (!interested) return false;
        interested = false;
        signal.removeEventListener('abort', abort);
        task.users--;
        return true;
      }
      function abort() {
        if (!release()) return;
        if (task.users === 0) task.ctrl.abort();
        reject(cancelled());
      }
      signal.addEventListener('abort', abort, {once: true});
      task.promise.then(
        text => { if (release()) resolve({text, kind: 'machine'}); },
        err => { if (release()) reject(err); }
      );
    });
  }

  window.otohaTranslateRows = async function (lines, config = {}) {
    const {getKnown = () => '', isActive = () => true, onLine = () => {}, onStatus = () => {}, signal} = config;
    const items = Array.isArray(lines) ? lines : [];
    const rows = Array.from(items, () => ({text: '', kind: 'pending'}));
    const status = {phase: 'running', total: items.length, done: 0, failed: 0, quota: 0, offline: 0};
    const ctrl = new AbortController();
    const abort = () => ctrl.abort();
    const active = () => !ctrl.signal.aborted && !signal?.aborted && isActive();
    if (signal) signal.addEventListener('abort', abort, {once: true});
    const sourceOf = item => (typeof item === 'string' ? item : item?.jp || '').trim().normalize('NFC');
    const known = items.map(item => {
      const supplied = getKnown(item);
      return (typeof supplied === 'string' ? supplied.trim() : '') || (typeof item?.zh === 'string' ? item.zh.trim() : '');
    });
    const knownBySource = new Map();
    items.forEach((item, idx) => {
      if (known[idx]) knownBySource.set(sourceOf(item), known[idx]);
    });
    function emit(index, text, kind) {
      if (!active()) return;
      rows[index] = {text, kind};
      status.done++;
      if (['quota', 'offline', 'error'].includes(kind)) status.failed++;
      if (kind === 'quota' || kind === 'offline') status[kind]++;
      onLine(index, text, kind);
    }
    function progress() { if (active()) onStatus({...status}); }
    const groups = new Map();
    let watcher;
    let device;
    try {
      if (active()) {
        items.forEach((item, index) => {
          const key = sourceOf(item);
          const translated = known[index] || (key && knownBySource.get(key));
          if (translated) emit(index, translated, 'known');
          else if (!key || !/[\p{L}\p{N}]/u.test(key)) emit(index, '', 'empty');
          else if (memory.has(key)) emit(index, memory.get(key), 'cached');
          else {
            if (!groups.has(key)) groups.set(key, []);
            groups.get(key).push(index);
          }
        });
      }
      progress();
      if (groups.size && active()) {
        watcher = setInterval(() => { if (!active()) abort(); }, 90);
        device = findDeviceTranslator(ctrl.signal);
        // Claim a group once. On a seek, favor the new verse and its neighbors
        // without cancelling either running job or duplicating a repeated line.
        const pending = groups.keys();
        function claim() {
          const current = config.priority?.();
          let key;
          if (Number.isInteger(current) && current >= 0) {
            for (const i of [current, current + 1, current - 1]) {
              const source = sourceOf(items[i]);
              if (groups.has(source)) { key = source; break; }
            }
          }
          key ??= pending.next().value;
          if (key === undefined) return;
          const indices = groups.get(key);
          groups.delete(key);
          return [key, indices];
        }
        let serviceDown = false;
        async function worker() {
          while (active()) {
            const next = claim();
            if (!next) return;
            const [source, indices] = next;
            let result;
            const translator = await device;
            if (!active()) return;
            if (translator) {
              try {
                const raw = await withDeadline(signal => translator.translate(source, {signal}), 6500, ctrl.signal);
                if (typeof raw === 'string' && raw.trim() && active()) {
                  remember(source, raw.trim());
                  result = {text: raw.trim(), kind: 'machine'};
                }
              } catch {}
            }
            if (!result && active() && config.localOnly) result = {text: '', kind: 'device'};
            if (!result && active()) {
              try {
                if (offline()) throw failure('offline');
                if (Date.now() < quotaUntil) throw failure('quota');
                if (serviceDown) throw failure('unavailable');
                result = await subscribe(source, ctrl.signal);
              } catch (err) {
                if (err.kind === 'cancelled' || !active()) return;
                if (err.kind === 'unavailable') serviceDown = true;
                result = {text: '', kind: ['quota', 'offline'].includes(err.kind) ? err.kind : 'error'};
              }
            }
            if (!active() || !result) return;
            for (const i of indices) emit(i, result.text, result.kind);
            progress();
          }
        }
        await Promise.all([worker(), worker()]);
      }
      status.phase = active() ? 'complete' : 'cancelled';
      progress();
      return {...status, rows};
    } finally {
      clearInterval(watcher);
      signal?.removeEventListener('abort', abort);
      ctrl.abort();

    }
  };
})();
