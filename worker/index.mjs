import { runRepair } from './repair.mjs';
import { handleAPI } from './api.mjs';
import { secureResponse } from './security.mjs';

export default {
  async scheduled(event,env) {
    await runRepair(env,event.scheduledTime);
  },
  async fetch(request,env,context) {
    const pathname=new URL(request.url).pathname;
    if(pathname.startsWith('/api/'))return handleAPI(request,env,request.headers.get('CF-Connecting-IP')||'unknown',context);
    return secureResponse(await env.ASSETS.fetch(request),pathname);
  }
};

export { SongBoard } from './game.mjs';
