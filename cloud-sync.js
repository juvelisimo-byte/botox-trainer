import {initializeApp} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js';
import {getAuth,GoogleAuthProvider,signInWithPopup,signOut,onAuthStateChanged,setPersistence,browserLocalPersistence} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js';
import {getFirestore,doc,getDocFromServer,runTransaction,serverTimestamp} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js';
import {diff,commit,applyLocal,emptyRecord,legacyMerge} from './cloud-core.js?v=sync1';
const firebaseConfig={apiKey:'AIzaSyAopWPOHBDh9cfMUu_XtFaizPMusXpGfoE',authDomain:'botox-trainer-yuval.firebaseapp.com',projectId:'botox-trainer-yuval',storageBucket:'botox-trainer-yuval.firebasestorage.app',messagingSenderId:'225465426563',appId:'1:225465426563:web:4c892a6b57db383cb831b6'};
const app=initializeApp(firebaseConfig),auth=getAuth(app),db=getFirestore(app);
const storage=window.StudyCloudStorage;
const clone=x=>JSON.parse(JSON.stringify(x??null));
const hooks=window.StudyCloudHooks||[];
let uid=null,user=null,epoch=0,timer=null,busy=false,retry=null,dirty=false;
const $=id=>document.getElementById(id);
const status=msg=>{const e=$('cloud-status');if(e)e.textContent=msg};
const read=(k,f)=>{try{return JSON.parse(localStorage.getItem(k))??f}catch{return f}};
const write=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch{status('אין די מקום לשמירה מקומית; ייצאו גיבוי.');return false}};
const erase=k=>{try{localStorage.removeItem(k)}catch{}};
const syncKey=(id,section,part)=>'botox_sync_v1::'+id+'::'+section+'::'+part;
const isNew=(h,d)=>!diff(h.section,h.defaults(),d).length;
const canSync=()=>!!uid&&auth.currentUser?.uid===uid;
function setUI(){
 const e=$('cloud-login');if(e){e.disabled=false;e.textContent=user?'🚪 התנתק':'☁ התחבר עם Google';}
 const label=$('cloud-account');if(label)label.textContent=user?(user.displayName||user.email||'פרופיל אישי'):'שמירה מקומית בלבד';
 const importBtn=$('cloud-import');if(importBtn)importBtn.hidden=!user||!hooks.some(h=>h.legacy?.(user)&&!isNew(h,h.legacy(user)));
 const syncBtn=$('cloud-sync');if(syncBtn)syncBtn.hidden=!user;
 const profile=$('profile-btn');if(profile&&user){const pl=$('profile-label');if(pl)pl.textContent=user.displayName||'פרופיל בענן';profile.classList.add('logged');}
}
async function flushHook(h,{pull=true}={}){
 if(!canSync())return false;
 const id=uid,generation=epoch,part=h.section,baseKey=syncKey(id,part,'base'),opKey=syncKey(id,part,'pending'),ref=doc(db,'users',id,'progress',part);
 let baseline=read(baseKey,h.defaults()),pending=read(opKey,null);
 const local=clone(h.get());let result;
 if(!pending){
  const changes=diff(part,baseline,local);
  if(changes.length){pending={id:crypto.randomUUID?.()||Date.now()+'-'+Math.random(),changes,snapshot:local};if(!write(opKey,pending))throw Error('cache-full');}
 }
 if(pending){
  result=await runTransaction(db,async tx=>{
   const snapshot=await tx.get(ref);
   const record=snapshot.exists()?JSON.parse(snapshot.data().payload):emptyRecord(h.defaults());
   const next=commit(part,record,pending),payload=JSON.stringify(next);
   if(new TextEncoder().encode(payload).length>600000)throw Error('payload-too-large');
   tx.set(ref,{payload,updatedAt:serverTimestamp(),version:1});
   return next;
  });
 }else{
  if(!pull)return true;
  const snapshot=await getDocFromServer(ref);
  result=snapshot.exists()?JSON.parse(snapshot.data().payload):emptyRecord(h.defaults());
 }
 if(generation!==epoch||uid!==id)return false;
 const latest=clone(h.get()),changes=diff(part,pending?.snapshot||local,latest);
 const data=result.data||h.defaults(),optimistic=applyLocal(part,data,changes);
 // A retry is idempotent; update baseline before allowing additional local changes.
 if(!write(baseKey,data))throw Error('cache-full');
 h.apply(optimistic,{remote:true});
 if(pending)erase(opKey);
 if(changes.length){dirty=true;schedule();}
 return true;
}
async function syncNow(pull=true){
 if(!canSync()||busy)return false;
 busy=true;dirty=false;const gen=epoch;status('מסנכרן…');
 try{
  for(const h of hooks){if(gen!==epoch)return false;await flushHook(h,{pull});}
  if(gen===epoch){status(!hooks.length?'מחובר — הסנכרון פעיל במסכי הלימוד.':'✓ סונכרן לענן · '+new Date().toLocaleTimeString('he-IL',{hour:'2-digit',minute:'2-digit'}));clearTimeout(retry);setUI();}
  return true;
 }catch(e){
  if(gen===epoch){status(e?.code==='permission-denied'?'אין הרשאה לסנכרון. הנתונים נשמרו במכשיר.':e.message==='payload-too-large'?'הפרופיל גדול מדי לסנכרון; הנתונים נשמרו במכשיר.':'הסנכרון ממתין לחיבור; הנתונים נשמרים במכשיר.');clearTimeout(retry);retry=setTimeout(()=>syncNow(),15000);}
  return false;
 }finally{busy=false;if(gen!==epoch&&canSync())syncNow();else if(dirty&&gen===epoch)schedule();}
}
function schedule(){if(!canSync())return;dirty=true;clearTimeout(timer);timer=setTimeout(()=>syncNow(false),900);status('שינויים ממתינים לסנכרון…');}
window.StudyCloudChanged=schedule;
window.addEventListener('online',()=>syncNow());window.addEventListener('focus',()=>syncNow());document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')syncNow();else if(dirty)syncNow(false);});
window.addEventListener('pagehide',()=>{if(dirty)syncNow(false)});
async function login(){
 const btn=$('cloud-login');if(btn)btn.disabled=true;
 try{
  if(user){
   const ok=await syncNow();if(!ok&&!confirm('הסנכרון לא הושלם. הנתונים המקומיים של החשבון יישארו במכשיר. להתנתק בכל זאת?'))return;
   await signOut(auth);
  }else{
   const p=new GoogleAuthProvider();p.setCustomParameters({prompt:'select_account'});
   await signInWithPopup(auth,p);
  }
 }catch(e){status(e?.code==='auth/popup-blocked'?'הדפדפן חסם חלון כניסה. אפשרו חלונות קופצים ונסו שוב.':e?.code==='auth/popup-closed-by-user'?'חלון הכניסה נסגר.':'ההתחברות לא הושלמה ('+(e?.code||'שגיאה')+').');}
 finally{if(btn)btn.disabled=false;}
}
$('cloud-login')?.addEventListener('click',login);
$('cloud-sync')?.addEventListener('click',()=>syncNow());
$('cloud-import')?.addEventListener('click',async()=>{
 if(!canSync())return;
 const hs=hooks.filter(h=>{const l=h.legacy?.(user);return l&&!isNew(h,l);});
 if(!hs.length){status('אין התקדמות מקומית לייבוא במסך זה.');return;}
 if(!confirm('לייבא את ההתקדמות המקומית של המכשיר הזה אל החשבון '+(user.email||user.displayName)+'? הייבוא ממזג נתונים בלי למחוק את המקור. בצעו זאת רק אם ההתקדמות המקומית שלכם.'))return;
 if(!await syncNow())return;
 for(const h of hs){const legacy=h.legacy(user),merged=legacyMerge(h.section,h.get(),legacy);h.apply(merged,{remote:true});}
 schedule();await syncNow(false);
});
$('profile-btn')?.addEventListener('click',e=>{if(user){e.stopImmediatePropagation();$('cloud-account')?.scrollIntoView({block:'center',behavior:'smooth'});}},true);
setPersistence(auth,browserLocalPersistence).catch(()=>{});
onAuthStateChanged(auth,async u=>{
 epoch++;clearTimeout(timer);clearTimeout(retry);user=u||null;uid=u?.uid||null;
 storage.setUid(uid);
 for(const h of hooks)h.switchUser(uid,u);
 setUI();
 if(!uid){status('שמירה מקומית בלבד. התחברו לסנכרון בין מכשירים.');return;}
 await syncNow();
});
setInterval(()=>{if(canSync()&&document.visibilityState==='visible')syncNow(true)},45000);
