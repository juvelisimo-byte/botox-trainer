import {auth,db,TAB_UID,LOCAL_UID} from './firebase-client.js?v=personal1';
import {GoogleAuthProvider,signInWithPopup,signInWithEmailAndPassword,createUserWithEmailAndPassword,sendEmailVerification,sendPasswordResetEmail,onAuthStateChanged,signOut,setPersistence,browserLocalPersistence,reload,getIdToken} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js';
import {doc,getDocFromServer} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js';
const $=id=>document.getElementById(id);
const form=$('gate-form'),email=$('gate-email'),password=$('gate-password'),confirmPassword=$('gate-confirm'),status=$('gate-status');
const config=window.VAULT_ACCOUNT_CONFIG,page=document.body.dataset.vaultPage,p=config.pages[page];
const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true});
const from64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
let mode='signin',attempt=0,opened=false,operation=false,unsub=()=>{},handling=false;
auth.languageCode='he';
const normalizedEmail=()=>email.value.trim().toLowerCase();
// Eligibility is assessed only by private Firestore rules; no email or email-derived data is public.
async function eligible(u){await getDocFromServer(doc(db,'siteAccess','eligibility'));return true}
async function deny(){await signOut(auth);showLogin();busy(false);message('החשבון הזה אינו מורשה להיכנס לאתר.','error')}
function message(s,kind='info'){status.textContent=s;status.dataset.kind=kind}
function busy(b){operation=b;for(const el of document.querySelectorAll('[data-auth-action]'))el.disabled=b;}
function showMode(m){mode=m;$('gate-confirm-group').hidden=m!=='signup';confirmPassword.required=m==='signup';password.autocomplete=m==='signup'?'new-password':'current-password';password.minLength=m==='signup'?8:1;$('gate-submit').textContent=m==='signup'?'הרשמה ואימות אימייל':'כניסה לאתר';$('gate-mode').textContent=m==='signup'?'כבר נרשמתי — התחברות':'כניסה ראשונה? הרשמה';message('');}
function showVerify(u){$('gate-controls').hidden=true;$('gate-verify').hidden=false;$('gate-verify-email').textContent=u.email||'';message('יש לאמת את כתובת האימייל לפני הכניסה לאתר.');}
function showLogin(){ $('gate-controls').hidden=false;$('gate-verify').hidden=true; }
function authError(e){const c=e?.code||'';return ({'auth/invalid-credential':'האימייל או הסיסמה אינם נכונים. אפשר לאפס סיסמה.','auth/wrong-password':'הסיסמה אינה נכונה.','auth/email-already-in-use':'כתובת זו כבר רשומה. התחברו או השתמשו באיפוס סיסמה.','auth/weak-password':'יש לבחור סיסמה חזקה יותר.','auth/invalid-email':'כתובת אימייל לא תקינה.','auth/popup-closed-by-user':'חלון ההתחברות נסגר. נסו שוב.','auth/popup-blocked':'יש לאפשר חלונות קופצים או להתחבר באימייל ובסיסמה.','auth/too-many-requests':'יותר מדי ניסיונות. נסו שוב מאוחר יותר.','auth/network-request-failed':'אין חיבור לשרת ההתחברות. בדקו את האינטרנט.','auth/account-exists-with-different-credential':'כתובת זו כבר רשומה בשיטת כניסה אחרת. נסו להתחבר בדרך המקורית.'}[c]||'לא ניתן להשלים את הפעולה כרגע. נסו שוב.');}
async function decrypt(keyBytes,token){
 const key=await crypto.subtle.importKey('raw',keyBytes,'AES-GCM',false,['decrypt']);
 const result=await Promise.all(p.parts.map(async file=>{const r=await fetch(file,{cache:'force-cache'});if(!r.ok)throw Error('download');return new Uint8Array(await r.arrayBuffer())}));
 let at=0;const payload=new Uint8Array(result.reduce((n,a)=>n+a.byteLength,0));for(const a of result){payload.set(a,at);at+=a.byteLength}
 const clear=await crypto.subtle.decrypt({name:'AES-GCM',iv:from64(p.iv),additionalData:enc.encode(p.aad)},key,payload);
 if(!window.DecompressionStream)throw Error('browser');
 return dec.decode(await new Response(new Blob([clear]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}
// Navigation is presentation only: added to already-authorized, decrypted study pages.
function addStudyNavigation(html,page){
 if(!['guide','trainer','summaries'].includes(page)||html.includes('id="study-quick-nav"'))return html;
 const links=[["index#search", "חיפוש"], ["guide", "מדריך"], ["trainer", "שאלות ותרגול"], ["summaries", "סיכום יומי"]];
 const nav='<nav id="study-quick-nav" aria-label="ניווט מהיר בין מסכי הלימוד">'+links.map(([id,label])=>'<a href="'+(id==='index#search'?'index.html#search':id+'.html')+'"'+(id===page?' aria-current="page"':'')+'>'+label+'</a>').join('')+'</nav>';
 return html.replace('</head>','<link rel="stylesheet" href="study-quick-nav.css?v=1">\n</head>').replace(/<\/body>(?=\s*<\/html>\s*$)/i,()=>nav+'\n</body>');
}
async function handle(u){
 const seq=++attempt;if(opened)return;
 if(!u){showLogin();if(status.textContent.includes('טוען את שירות'))message('בחרו דרך התחברות.');return;}
 if(!u.emailVerified){
  try{await eligible(u);if(auth.currentUser?.uid===u.uid)showVerify(u);}
  catch(e){if(e?.code==='permission-denied')await deny();else{showLogin();busy(false);message('לא ניתן לבדוק הרשאה. נסו שוב.','error');$('gate-retry').hidden=false;$('gate-choose').hidden=false;}}
  return;
 }
 if(handling)return;
 handling=true;busy(true);message('מאמת הרשאה ופותח את מרכז הלימוד…');$('gate-controls').hidden=true;$('gate-verify').hidden=true;
 try{
  await getIdToken(u);
  const snapshot=await getDocFromServer(doc(db,'siteAccess','current'));
  const data=snapshot.data();
  if(!snapshot.exists()||data?.version!==config.version||typeof data?.key!=='string')throw Error('access-config');
  const bytes=from64(data.key);if(bytes.byteLength!==32)throw Error('access-config');
  const html=await decrypt(bytes,seq);
  bytes.fill(0);
  if(seq!==attempt||auth.currentUser?.uid!==u.uid){handling=false;busy(false);if(auth.currentUser)handle(auth.currentUser);return;}
  // Switch local cache namespace *before* protected content initializes. Never persist the decryption key.
  sessionStorage.setItem(TAB_UID,u.uid);
  try{localStorage.setItem(LOCAL_UID,u.uid)}catch{}
  opened=true;unsub();
  document.open();document.write(addStudyNavigation(html,page));document.close();
 }catch(e){
  handling=false;if(e?.code==='permission-denied'){await deny();return;}showLogin();busy(false);
  message(e.message==='access-config'?'האתר בשלבי עדכון. נסו שוב בעוד רגע.':e.message==='browser'?'נדרש דפדפן עדכני.':'לא ניתן לטעון את תוכן האתר. בדקו את החיבור ונסו שוב.','error');
  $('gate-retry').hidden=false;
  $('gate-choose').hidden=false;
 }
}
form.onsubmit=async e=>{
 e.preventDefault();if(operation)return;
 const mail=normalizedEmail(),pw=password.value;
 if(mode==='signup'&&(pw.length<8||pw!==confirmPassword.value)){message('יש לבחור לפחות 8 תווים ולהקליד את אותה הסיסמה פעמיים.','error');return;}
 busy(true);message('מתחבר…');
 try{if(mode==='signup'){const result=await createUserWithEmailAndPassword(auth,mail,pw);await eligible(result.user);await sendEmailVerification(result.user);message('שלחנו קישור אימות לאימייל. לאחר האימות לחצו על הכפתור למטה.','success');}
 else await signInWithEmailAndPassword(auth,mail,pw);
 password.value='';confirmPassword.value='';
 }catch(e){if(e?.code==='permission-denied')await deny();else message(authError(e),'error');}
 finally{if(!handling&&!opened)busy(false);}
};
$('gate-mode').onclick=()=>showMode(mode==='signin'?'signup':'signin');
$('gate-google').onclick=async()=>{if(operation)return;busy(true);message('פותח את Google…');try{const provider=new GoogleAuthProvider();provider.setCustomParameters({prompt:'select_account'});await signInWithPopup(auth,provider);}catch(e){message(authError(e),'error');}finally{if(!handling&&!opened)busy(false);}};
$('gate-reset').onclick=async()=>{const mail=normalizedEmail();if(!mail||!email.checkValidity()){message('הקלידו כתובת אימייל תקינה.','error');email.focus();return;}busy(true);try{await sendPasswordResetEmail(auth,mail);message('אם החשבון רשום, יישלח אליו קישור לאיפוס הסיסמה.','success');}catch(e){message(authError(e),'error')}finally{busy(false)}};
$('gate-verified').onclick=async()=>{const u=auth.currentUser;if(!u)return;busy(true);try{await reload(u);await getIdToken(u,true);if(u.emailVerified)await handle(u);else message('האימייל עדיין לא אומת. בדקו את תיבת הדואר.','error');}catch(e){message(authError(e),'error')}finally{if(!handling&&!opened)busy(false)}};
$('gate-resend').onclick=async()=>{const u=auth.currentUser;if(!u)return;busy(true);try{await sendEmailVerification(u);message('נשלח קישור אימות נוסף.','success')}catch(e){message(authError(e),'error')}finally{busy(false)}};
async function choose(){await signOut(auth);showLogin();$('gate-retry').hidden=true;$('gate-choose').hidden=true;message('');}
$('gate-choose').onclick=choose;$('gate-cancel-verify').onclick=choose;
$('gate-retry').onclick=()=>{if(auth.currentUser)handle(auth.currentUser);else showLogin()};
$('show-password').onclick=()=>{password.type=password.type==='password'?'text':'password';$('show-password').textContent=password.type==='password'?'הצג':'הסתר'};
if(!window.crypto?.subtle){message('יש להשתמש בדפדפן עדכני ובחיבור HTTPS.','error');busy(true);}
else {
 try{await setPersistence(auth,browserLocalPersistence)}catch{}
 busy(false);
 unsub=onAuthStateChanged(auth,u=>{handle(u).catch(()=>{showLogin();busy(false);message('אירעה שגיאת התחברות. נסו שוב.','error')})});
}
