(()=>{'use strict';
const config=VAULT_CONFIG,page=document.body.dataset.vaultPage,p=config.pages[page],form=document.getElementById('gate-form'),input=document.getElementById('gate-password'),status=document.getElementById('gate-status'),submit=document.getElementById('gate-submit');
const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true}),from64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)),to64=b=>btoa(String.fromCharCode(...new Uint8Array(b)));
function message(m){status.textContent=m}
async function derive(pass){const base=await crypto.subtle.importKey('raw',enc.encode(pass),'PBKDF2',false,['deriveBits']);return crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:from64(config.salt),iterations:config.rounds},base,256)}
async function open(raw){
 const key=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['decrypt']);
 const res=await Promise.all(p.parts.map(async file=>{const r=await fetch(file,{cache:'force-cache'});if(!r.ok)throw new Error('download');return new Uint8Array(await r.arrayBuffer())}));
 let pos=0;const payload=new Uint8Array(res.reduce((n,a)=>n+a.byteLength,0));for(const a of res){payload.set(a,pos);pos+=a.byteLength}
 const clear=await crypto.subtle.decrypt({name:'AES-GCM',iv:from64(p.iv),additionalData:enc.encode(p.aad)},key,payload);
 if(!window.DecompressionStream)throw new Error('browser');
 const stream=new Blob([clear]).stream().pipeThrough(new DecompressionStream('gzip'));const text=dec.decode(await new Response(stream).arrayBuffer());
 // Store raw derived key for this tab only, never the password.
 try{sessionStorage.setItem(config.storage,to64(raw))}catch(e){}
 document.open();document.write(text);document.close();
}
document.getElementById('show-password').onclick=()=>{input.type=input.type==='password'?'text':'password';document.getElementById('show-password').textContent=input.type==='password'?'הצג':'הסתר'};
form.onsubmit=async e=>{e.preventDefault();if(!window.crypto?.subtle){message('נדרש חיבור HTTPS ודפדפן עדכני.');return}submit.disabled=true;message('פותח את מרכז הלימוד…');try{await open(await derive(input.value));}catch(err){message(err.message==='download'?'חלק מקובצי האתר לא נטענו. נסו שוב.':err.message==='browser'?'יש לעדכן את Safari או Chrome כדי לפתוח את האתר.':'הסיסמה אינה נכונה. נסו שוב.');submit.disabled=false;input.focus();input.select()}};
(async()=>{let stored;try{stored=sessionStorage.getItem(config.storage)}catch(e){}if(stored&&window.crypto?.subtle){submit.disabled=true;message('טוען…');try{await open(from64(stored));}catch(e){try{sessionStorage.removeItem(config.storage)}catch{};message('יש להזין שוב את הסיסמה.');submit.disabled=false}}})();
})();
