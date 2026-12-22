// Optional self-hosted connector. API and access secrets are server-side only.
const encoder=new TextEncoder();
const SYSTEM='Medical aesthetics study tutor for a physician. Answer in Hebrew with English technical terms. Course content is unverified. Explain reasoning; distinguish approved use from off-label; do not invent sources or patient-specific injection instructions. Flag emergencies and uncertainty. Preserve quiz hints when requested. No patient identifying data.';
async function equals(a,b){const [x,y]=await Promise.all([crypto.subtle.digest('SHA-256',encoder.encode(a)),crypto.subtle.digest('SHA-256',encoder.encode(b))]);const xa=new Uint8Array(x),ya=new Uint8Array(y);let diff=0;for(let i=0;i<xa.length;i++)diff|=xa[i]^ya[i];return diff===0;}
async function readBounded(req,limit){let n=0,chunks=[];const r=req.body?.getReader();if(!r)throw Error('Empty body');try{while(true){const {done,value}=await r.read();if(done)break;n+=value.length;if(n>limit){await r.cancel();throw Error('Too large');}chunks.push(value);}}finally{r.releaseLock();}const bytes=new Uint8Array(n);let i=0;for(const c of chunks){bytes.set(c,i);i+=c.length;}return JSON.parse(new TextDecoder().decode(bytes));}
export default {
 async fetch(req,env){
  const origin=req.headers.get('Origin');
  const site=env.ALLOWED_ORIGIN||'https://juvelisimo-byte.github.io';
  const cors=origin===site?{'Access-Control-Allow-Origin':site,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type, Authorization','Vary':'Origin'}:{};
  const json=(obj,status=200)=>new Response(JSON.stringify(obj),{status,headers:{...cors,'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
  if(origin!==site)return json({error:'Origin denied'},403);
  if(new URL(req.url).pathname!=='/ask')return json({error:'Unknown path'},404);
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
  if(req.method!=='POST')return json({error:'POST only'},405);
  const access=env.AI_ACCESS_TOKEN;
  if(!access||access.length<32)return json({error:'Connector not configured'},503);
  const auth=req.headers.get('Authorization')||'';
  if(auth.length>512||!await equals(auth,'Bearer '+access))return json({error:'Unauthorized'},401);
  if(!env.AI_RATE_LIMIT)return json({error:'Rate limit binding required'},503);
  const allowed=await env.AI_RATE_LIMIT.limit({key:'botox-tutor'});
  if(!allowed.success)return json({error:'Rate limit exceeded'},429);
  let data;try{data=await readBounded(req,42000);}catch{return json({error:'Invalid request'},400);}
  if(!data||typeof data.prompt!=='string'||!data.prompt.trim()||data.prompt.length>10000||!['openai','gemini'].includes(data.provider))return json({error:'Invalid payload'},400);
  const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),45000);
  try{
    let response,answer;
    if(data.provider==='openai'){
      if(!env.OPENAI_API_KEY||!env.OPENAI_MODEL)return json({error:'OpenAI not configured'},503);
      response=await fetch('https://api.openai.com/v1/responses',{method:'POST',signal:controller.signal,headers:{'Authorization':'Bearer '+env.OPENAI_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({model:env.OPENAI_MODEL,instructions:SYSTEM,input:data.prompt,max_output_tokens:1200,store:false})});
      if(!response.ok)return json({error:'Provider request failed'},502);
      const out=await response.json();
      answer=out.output?.flatMap(x=>x.content||[]).filter(x=>x.type==='output_text').map(x=>x.text).join('\n');
    }else{
      if(!env.GEMINI_API_KEY||!env.GEMINI_MODEL||!/^gemini-[a-zA-Z0-9.-]+$/.test(env.GEMINI_MODEL))return json({error:'Gemini not configured'},503);
      response=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(env.GEMINI_MODEL)+':generateContent',{method:'POST',signal:controller.signal,headers:{'x-goog-api-key':env.GEMINI_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({systemInstruction:{parts:[{text:SYSTEM}]},contents:[{role:'user',parts:[{text:data.prompt}]}],generationConfig:{maxOutputTokens:1500}})});
      if(!response.ok)return json({error:'Provider request failed'},502);
      const out=await response.json();answer=out.candidates?.[0]?.content?.parts?.filter(p=>p.text&&!p.thought).map(p=>p.text).join('\n');
    }
    if(!answer?.trim())return json({error:'Empty provider answer'},502);
    return json({answer:answer.slice(0,16000)});
  }catch{return json({error:'Provider unavailable'},502);}finally{clearTimeout(timer);}
 }
};
