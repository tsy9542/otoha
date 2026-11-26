const baseline = {
  'X-Content-Type-Options':'nosniff',
  'X-Frame-Options':'DENY',
  'Referrer-Policy':'strict-origin-when-cross-origin',
  'Permissions-Policy':'camera=(), microphone=(), payment=(), usb=(), geolocation=(self), translator=(self)',
  'Cross-Origin-Opener-Policy':'same-origin-allow-popups'
};
export const pageCSP = [
  "default-src 'self'",
  "script-src 'self' https://www.youtube.com https://s.ytimg.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: https://i.ytimg.com https://*.mzstatic.com https://upload.wikimedia.org",
  "connect-src 'self' https://lrclib.net https://api.mymemory.translated.net https://www.youtube.com https://noembed.com https://www.wikidata.org https://ja.wikipedia.org https://en.wikipedia.org",
  "frame-src 'self' https://www.youtube.com https://www.youtube-nocookie.com",
  "media-src 'self' blob: https://upload.wikimedia.org",
  "worker-src 'self'", "object-src 'none'", "base-uri 'none'",
  "form-action 'self'", "frame-ancestors 'none'"
].join('; ');

export const widgetCSP = [
  "default-src 'none'", "script-src 'self' https://widgetv3.bandsintown.com",
  "style-src 'self' 'unsafe-inline' https://*.bandsintown.com",
  "img-src data: https:","font-src https://*.bandsintown.com",
  "connect-src https://*.bandsintown.com", "frame-src https://*.bandsintown.com",
  "base-uri 'none'", "form-action 'none'", "frame-ancestors 'self'"
].join('; ');

export function secureResponse(response, pathname='') {
  const headers=new Headers(response.headers);
  for(const [key,value] of Object.entries(baseline))headers.set(key,value);
  if(pathname==='/'||pathname==='/index.html')headers.set('Content-Security-Policy',pageCSP);
  if(pathname==='/live-widget-frame.html'||pathname==='/live-widget-frame'){
    headers.set('Content-Security-Policy',widgetCSP);
    headers.set('X-Frame-Options','SAMEORIGIN');
    headers.set('Permissions-Policy','camera=(), microphone=(), payment=(), usb=(), geolocation=()');
  }
  if(pathname.startsWith('/api/')) {
    headers.set('Content-Security-Policy',"default-src 'none'; frame-ancestors 'none'");
    headers.set('Cache-Control','private, no-store');
  }
  return new Response(response.body,{status:response.status,statusText:response.statusText,headers});
}
