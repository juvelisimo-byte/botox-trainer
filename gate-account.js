import {addBotoxFocus} from './study-focus.js?v=1';
import {auth,db,TAB_UID,LOCAL_UID} from './firebase-client.js?v=personal1';
import {GoogleAuthProvider,signInWithPopup,signInWithEmailAndPassword,createUserWithEmailAndPassword,sendEmailVerification,sendPasswordResetEmail,onAuthStateChanged,signOut,setPersistence,browserLocalPersistence,reload,getIdToken} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js';
import {doc,getDocFromServer} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js';
const $=id=>document.getElementById(id);
const form=$('gate-form'),email=$('gate-email'),password=$('gate-password'),confirmPassword=$('gate-confirm'),status=$('gate-status');
const config=window.VAULT_ACCOUNT_CONFIG,page=document.body.dataset.vaultPage,p=config.pages[page];
const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true});
const from64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
let mode='signin',attempt=0,opened=false,operation=false,unsub=()=>{},handling=false,activeUid=null,settled=false,authTimer=null;
auth.languageCode='he';
const normalizedEmail=()=>email.value.trim().toLowerCase();
// Eligibility is assessed only by private Firestore rules; no email or email-derived data is public.
async function eligible(u){await getDocFromServer(doc(db,'siteAccess','eligibility'));return true}
async function deny(){await signOut(auth);showLogin();busy(false);message('החשבון הזה אינו מורשה להיכנס לאתר.','error')}
function message(s,kind='info'){status.textContent=s;status.dataset.kind=kind;$('gate-loading-status').textContent=s||'טוען את העמוד…';$('gate-loading-status').dataset.kind=kind}
function shell(){document.getElementById('gate-loading').hidden=false;document.getElementById('gate-card').hidden=true;$('gate-controls').hidden=true;$('gate-verify').hidden=true;}
function shellError(s,{choose=false}={}){shell();busy(false);message(s,'error');$('gate-loading-retry').hidden=false;$('gate-loading-choose').hidden=!choose}
function resetShell(){shell();$('gate-loading-retry').hidden=true;$('gate-loading-choose').hidden=true;message('טוען את העמוד…')}

function busy(b){operation=b;for(const el of document.querySelectorAll('[data-auth-action]'))el.disabled=b;}
function showMode(m){mode=m;$('gate-confirm-group').hidden=m!=='signup';confirmPassword.required=m==='signup';password.autocomplete=m==='signup'?'new-password':'current-password';password.minLength=m==='signup'?8:1;$('gate-submit').textContent=m==='signup'?'הרשמה ואימות אימייל':'כניסה לאתר';$('gate-mode').textContent=m==='signup'?'כבר נרשמתי — התחברות':'כניסה ראשונה? הרשמה';message('');}
function showVerify(u){$('gate-loading').hidden=true;$('gate-card').hidden=false;$('gate-controls').hidden=true;$('gate-verify').hidden=false;$('gate-verify-email').textContent=u.email||'';message('יש לאמת את כתובת האימייל לפני הכניסה לאתר.');}
function showLogin(){if(!settled||auth.currentUser){return;}clearTimeout(authTimer);$('gate-loading').hidden=true;$('gate-card').hidden=false;$('gate-controls').hidden=false;$('gate-verify').hidden=true;busy(false);}
function authError(e){const c=e?.code||'';return ({'auth/invalid-credential':'האימייל או הסיסמה אינם נכונים. אפשר לאפס סיסמה.','auth/wrong-password':'הסיסמה אינה נכונה.','auth/email-already-in-use':'כתובת זו כבר רשומה. התחברו או השתמשו באיפוס סיסמה.','auth/weak-password':'יש לבחור סיסמה חזקה יותר.','auth/invalid-email':'כתובת אימייל לא תקינה.','auth/popup-closed-by-user':'חלון ההתחברות נסגר. נסו שוב.','auth/popup-blocked':'יש לאפשר חלונות קופצים או להתחבר באימייל ובסיסמה.','auth/too-many-requests':'יותר מדי ניסיונות. נסו שוב מאוחר יותר.','auth/network-request-failed':'אין חיבור לשרת ההתחברות. בדקו את האינטרנט.','auth/account-exists-with-different-credential':'כתובת זו כבר רשומה בשיטת כניסה אחרת. נסו להתחבר בדרך המקורית.'}[c]||'לא ניתן להשלים את הפעולה כרגע. נסו שוב.');}
async function downloadPayload(){
 const result=await Promise.all(p.parts.map(async file=>{const r=await fetch(file,{cache:'force-cache'});if(!r.ok)throw Error('download');return new Uint8Array(await r.arrayBuffer())}));
 let at=0;const payload=new Uint8Array(result.reduce((n,a)=>n+a.byteLength,0));for(const a of result){payload.set(a,at);at+=a.byteLength}return payload;
}
async function decrypt(keyBytes,payload){
 const key=await crypto.subtle.importKey('raw',keyBytes,'AES-GCM',false,['decrypt']);
 const clear=await crypto.subtle.decrypt({name:'AES-GCM',iv:from64(p.iv),additionalData:enc.encode(p.aad)},key,payload);
 if(!window.DecompressionStream)throw Error('browser');
 return dec.decode(await new Response(new Blob([clear]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}
async function authorizedSnapshot(u){
 await getIdToken(u);
 try{return await getDocFromServer(doc(db,'siteAccess','current'))}
 catch(e){if(e?.code!=='permission-denied')throw e;await getIdToken(u,true);return await getDocFromServer(doc(db,'siteAccess','current'))}
}
function repairStudyAI(){
  // This adapter is inserted only in the already-authorized trainer, before listeners are attached.
  const personal=aiEl('aiPersonalControls'), keyField=aiEl('aiPersonalKey');
  if(!personal||!keyField)return;
  const row=document.createElement('div');row.style.cssText='display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:8px 0';
  const test=document.createElement('button');test.type='button';test.id='aiKeyTest';test.textContent='בדיקת חיבור';
  const check=document.createElement('button');check.type='button';check.id='aiGenerationTest';check.textContent='בדיקת תשובה';
  const label=document.createElement('label');label.textContent='מודל Gemini';
  const choice=document.createElement('select');choice.id='aiModelChoice';choice.setAttribute('aria-label','מודל Gemini');
  const auto=document.createElement('option');auto.value='';auto.textContent='אוטומטי (Flash חסכוני)';choice.append(auto);
  label.append(choice);row.append(test,check,label);personal.append(row);
  const note=document.createElement('small');note.textContent='בדיקת חיבור בודקת את המפתח ורשימת המודלים. בדיקת תשובה שולחת טקסט בדיקה בלבד ועשויה להיות כרוכה בעלות. אפשר לבחור מודל אחר אם יש מגבלת מכסה.';personal.append(note);
  keyField.autocomplete='off';keyField.spellcheck=false;
  let models=[], modelKey='', testing=false;
  const inputKey=()=>keyField.value.trim()||aiReadKey();
  function resetModels(){models=[];modelKey='';choice.replaceChildren(auto);choice.value='';}
  function displayModels(list,key){
    if(modelKey!==key)choice.value='';
    const selected=choice.value;models=list;modelKey=key;choice.replaceChildren(auto);
    for(const name of models){const o=document.createElement('option');o.value=name;o.textContent=name.replace(/^models\//,'');choice.append(o)}
    if(models.includes(selected))choice.value=selected;
  }
  const validKey=k=>k.length>=20&&k.length<=512&&!/\s/.test(k)&&/^[A-Za-z0-9_.-]+$/.test(k);
  function errFor(status,code,stage){
    const m={400:'בקשה או מפתח לא תקינים. אם זה מפתח ישן, צרו מפתח Authorization חדש ב-AI Studio.',401:'המפתח לא התקבל. מפתח חדש עשוי להזדקק לדקה להפעלה.',403:'אין הרשאה. בדקו שהמפתח מוגבל ל-Gemini API ושהפרויקט זכאי לשימוש.',404:'המודל אינו זמין לפרויקט. בחרו מודל אחר.',429:'מכסת השימוש מוצתה או אינה זמינה לפרויקט. בדקו Usage / Billing ב-AI Studio או בחרו מודל אחר.',500:'שגיאה זמנית אצל Google.',503:'Gemini עמוס כרגע. נסו שוב או בחרו מודל אחר.'};
    const e=new Error((m[status]||'שגיאה בשירות Gemini.')+' (HTTP '+status+(code?' / '+code:'')+' · '+stage+')');e.http=status;return e;
  }
  async function requestGemini(path,key,body,signal){
    let r;
    try{
      r=await fetch('https://generativelanguage.googleapis.com/v1beta/'+path,{method:body?'POST':'GET',headers:{'x-goog-api-key':key,...(body?{'Content-Type':'application/json'}:{})},credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal,...(body?{body:JSON.stringify(body)}:{})});
    }catch(e){if(signal.aborted)throw new Error('החיבור ל-Gemini חרג מזמן ההמתנה.');throw new Error('לא ניתן להגיע ל-Google Gemini. בדקו אינטרנט, חסימת רשת או הגבלות דפדפן.');}
    let data;try{data=await r.json()}catch{throw new Error('Gemini החזיר תשובה שאינה תקינה (HTTP '+r.status+').')}
    if(!r.ok){const code=typeof data?.error?.status==='string'&&/^[A-Z_]+$/.test(data.error.status)?data.error.status:'';throw errFor(r.status,code,body?'יצירת תשובה':'בדיקת מפתח')}
    return data;
  }
  function orderedModels(list){
    const names=[...new Set(list.filter(m=>/^models\/gemini-[\w.-]+$/.test(m.name)&&m.supportedGenerationMethods?.includes('generateContent')&&/flash/i.test(m.name)&&!/image|audio|tts|live|embedding|robot|vision|computer-use/i.test(m.name)).map(m=>m.name))];
    const rank=n=>Number(/preview|experimental|exp-|latest/i.test(n))*100+Number(!/flash-lite/i.test(n))*10;
    return names.sort((a,b)=>rank(a)-rank(b)||b.localeCompare(a,undefined,{numeric:true}));
  }
  async function getModels(key,signal,refresh=false){
    if(!validKey(key))throw new Error('הזינו מפתח Gemini API תקין מ-AI Studio (לא אימייל או סיסמה).');
    if(!refresh&&modelKey===key&&models.length)return models;
    let list=[],next='';
    for(let i=0;i<5;i++){
      const data=await requestGemini('models?pageSize=100'+(next?'&pageToken='+encodeURIComponent(next):''),key,null,signal);
      list.push(...(data.models||[]));next=data.nextPageToken||'';if(!next)break;
    }
    const names=orderedModels(list);if(!names.length)throw new Error('המפתח התקבל אך לא נמצא מודל Flash לטקסט. בדקו את הפרויקט ב-AI Studio.');
    displayModels(names,key);return names;
  }
  async function generateGemini(prompt,key,signal){
    const names=await getModels(key,signal);
    const candidates=choice.value&&names.includes(choice.value)?[choice.value]:names.slice(0,4);
    let last;
    for(const name of candidates){
      try{
        aiAnswerStatus('Gemini חושב… '+name.replace(/^models\//,''));
        const data=await requestGemini(name+':generateContent',key,{contents:[{role:'user',parts:[{text:prompt}]}],generationConfig:{maxOutputTokens:4096}},signal);
        const answer=data.candidates?.[0]?.content?.parts?.filter(p=>!p.thought&&typeof p.text==='string').map(p=>p.text).join('');
        if(!answer?.trim()){
          const reason=data.promptFeedback?.blockReason||data.candidates?.[0]?.finishReason;
          throw new Error('לא התקבלה תשובת טקסט'+(typeof reason==='string'&&/^[A-Z_]+$/.test(reason)?' ('+reason+')':'')+'. נסו ניסוח קצר יותר או מודל אחר.');
        }
        aiStatus('התשובה התקבלה באמצעות '+name.replace(/^models\//,'')+'.');
        return {text:answer.slice(0,16000)};
      }catch(e){last=e;if(e.http!==404)throw e}
    }
    throw last||new Error('לא נמצא מודל זמין.');
  }
  aiPersonalAnswer=prompt=>aiBounded(signal=>generateGemini(prompt,inputKey(),signal),75000,'חיבור Gemini');
  aiCloudAnswer=(prompt,provider)=>provider==='personal'?aiPersonalAnswer(prompt):aiOldCloud(prompt,provider);
  async function runTest(generation){
    if(testing||aiBusy)return;
    if(generation&&!window.confirm('בדיקת תשובה תשלח רק משפט בדיקה ל-Google ועשויה להיות כרוכה בעלות. להמשיך?'))return;
    const key=inputKey();testing=true;test.disabled=check.disabled=aiEl('aiSend').disabled=true;
    try{
      aiStatus('בודק מפתח והרשאות מול Google…');
      const names=await aiBounded(signal=>getModels(key,signal,true),20000,'בדיקת החיבור');
      if(generation){await aiBounded(signal=>generateGemini('Reply with the single word OK.',key,signal),60000,'בדיקת תשובה');aiAnswerStatus('בדיקת תשובה הצליחה ✓');}
      else aiStatus('המפתח התקבל. נמצאו '+names.length+' מודלי Flash. בדיקת תשובה תוודא שיש גם מכסה והרשאת יצירה.');
    }catch(e){aiStatus(e.message);aiAnswerStatus(e.message);}
    finally{testing=false;test.disabled=check.disabled=aiEl('aiSend').disabled=false;}
  }
  test.onclick=()=>runTest(false);check.onclick=()=>runTest(true);
  const init=initInlineTutor;
  initInlineTutor=function(){init();
    aiEl('aiKeySave').onclick=()=>{
      const k=keyField.value.trim();
      if(!validKey(k)){aiStatus('יש להזין מפתח API תקין מ-AI Studio.');return;}
      try{localStorage.setItem(aiKeyName(),k);keyField.value='';keyField.placeholder='מפתח שמור (מוסתר)';resetModels();aiStatus('המפתח נשמר במכשיר. לחצו בדיקת חיבור כדי לוודא שהוא עובד.');}catch{aiStatus('המפתח לא נשמר. אפשר להשתמש בו לשאלה הנוכחית בלי לשמור.');}
    };
    const remove=aiEl('aiKeyRemove').onclick;
    aiEl('aiKeyRemove').onclick=()=>{remove?.();resetModels();};
  };
  // A browser can report the API as present even when the on-device model is unavailable.
  let localState='', localProbe=0;
  aiProbe=async function(){
    const token=++localProbe;if(aiEl('aiProvider').value!=='local')return;
    const b=aiEl('aiConnect');
    if(aiLocalReady){aiStatus('Gemini Nano מוכן. לשאלות בעברית הפעילו גם תרגום.');return;}
    if(!globalThis.LanguageModel){localState='unavailable';b.disabled=true;aiStatus('Gemini Nano אינו נתמך כאן. השתמשו בכרום עדכני במחשב מתאים או בחרו Gemini אישי / גיבוי.');return;}
    try{
      const available=await aiBounded(()=>LanguageModel.availability(aiOpts),8000,'בדיקת מודל מקומי');
      if(token!==localProbe||aiEl('aiProvider').value!=='local')return;
      localState=available;b.disabled=available==='unavailable';
      aiStatus(available==='unavailable'?'Gemini Nano לא זמין במכשיר זה (דרישות חומרה, מקום אחסון או מדיניות Chrome). לא ניתן להפעילו באמצעות האתר. בחרו Gemini אישי או גיבוי.':available==='available'?'המודל זמין — לחצו הפעל AI מקומי.':'נדרשת הורדה ראשונית של המודל. השתמשו ב-Wi-Fi והמתינו; אפשר להמשיך ללמוד בינתיים.');
    }catch(e){if(token===localProbe){b.disabled=false;aiStatus(e.message)}}
  };
  aiConnectLocal=async function(){
    const b=aiEl('aiConnect');if(b.disabled||localState==='unavailable')return;
    if(!globalThis.LanguageModel){aiProbe();return;}
    b.disabled=true;
    const report=s=>{if(aiEl('aiProvider').value==='local')aiStatus(s)};
    report('מפעיל מודל מקומי. הורדה ראשונה יכולה להימשך מספר דקות…');
    try{
      aiModel?.destroy?.();aiModel=null;aiLocalReady=false;
      aiModel=await aiBounded(signal=>LanguageModel.create({...aiOpts,signal,monitor:m=>m.addEventListener('downloadprogress',e=>{if(!signal.aborted)report('הורדת מודל: '+Math.round(e.loaded*100)+'%')})}),240000,'הורדת והפעלת המודל');
      aiLocalReady=true;report('Gemini Nano מוכן. הפעילו תרגום מקומי כדי לשאול בעברית.');
    }catch(e){aiLocalReady=false;report(e.name==='NotAllowedError'?'Chrome לא אפשר הפעלה מקומית. בדקו זמינות והרשאות בדפדפן.':e.message||'המודל לא הופעל.');}
    finally{b.disabled=false;}
  };
  aiConnectTranslation=async function(){
    const b=aiEl('aiTranslate');if(b.disabled)return;
    if(!globalThis.Translator){aiStatus('תרגום מקומי אינו נתמך בדפדפן. לשאלה בעברית השתמשו ב-Gemini אישי.');return;}
    b.disabled=true;aiStatus('טוען תרגום עברית ואנגלית. ההורדה הראשונית עשויה להימשך מספר דקות…');
    try{
      if(!aiToEnglish)aiToEnglish=await aiBounded(signal=>Translator.create({sourceLanguage:'he',targetLanguage:'en',signal,monitor:aiMonitor('הורדת תרגום עברית לאנגלית')}),180000,'תרגום לאנגלית');
      if(!aiToHebrew)aiToHebrew=await aiBounded(signal=>Translator.create({sourceLanguage:'en',targetLanguage:'he',signal,monitor:aiMonitor('הורדת תרגום אנגלית לעברית')}),180000,'תרגום לעברית');
      aiStatus('תרגום מקומי מוכן.');
    }catch(e){aiStatus('תרגום לא הושלם. '+(aiToEnglish?'אפשר לקבל תשובה באנגלית.':'השתמשו ב-Gemini אישי לשאלות בעברית.'));}
    finally{b.disabled=false;}
  };
  aiLocalAnswer=prompt=>aiBounded(async signal=>{
    if(!aiLocalReady)throw new Error('יש להפעיל תחילה את Gemini Nano. אם אינו זמין, בחרו Gemini אישי.');
    if(!aiEnglish(prompt)&&!aiToEnglish)throw new Error('הקשר הלימוד בעברית. הפעילו תרגום מקומי או בחרו Gemini אישי.');
    let en=aiEnglish(prompt)?prompt:await aiToEnglish.translate(prompt,{signal});
    let session=aiModel;aiModel=null;
    try{
      if(!session)session=await LanguageModel.create({...aiOpts,signal});
      const original=await session.prompt('You are a medical aesthetics study tutor. Answer in English, flag uncertainty, avoid invented sources and patient-specific treatment instructions. Respect hint requests.\n\n'+en,{signal});
      if(!original?.trim())throw new Error('המודל לא החזיר תשובה.');
      if(aiToHebrew){try{return {text:await aiToHebrew.translate(original,{signal}),original}}catch{}}
      return {text:original};
    }finally{session?.destroy?.()}
  },75000,'תשובת המודל המקומי');
}
function addStudyAIRepair(html,page){
 if(page!=='trainer'||!html.includes('const aiOldCloud=aiCloudAnswer')||!html.includes('    initLearningAI();'))return html;
 return html.replace('    initLearningAI();',()=> '    ('+repairStudyAI.toString()+')();\n    initLearningAI();');
}

// Navigation is presentation only: added to already-authorized, decrypted study pages.
function addStudyNavigation(html,page){
 if(!['guide','trainer','summaries'].includes(page)||html.includes('id="study-quick-nav"'))return html;
 const links=[["index#search", "חיפוש"], ["guide", "מדריך"], ["trainer", "שאלות ותרגול"], ["summaries", "סיכום יומי"]];
 const nav='<nav id="study-quick-nav" aria-label="ניווט מהיר בין מסכי הלימוד">'+links.map(([id,label])=>'<a href="'+(id==='index#search'?'index.html#search':id+'.html')+'"'+(id===page?' aria-current="page"':'')+'>'+label+'</a>').join('')+'</nav>';
 return html.replace('</head>','<link rel="stylesheet" href="study-quick-nav.css?v=1">\n</head>').replace(/<\/body>(?=\s*<\/html>\s*$)/i,()=>nav+'\n</body>');
}
async function handle(u){
 if(opened||!settled)return;
 if(!u){if(auth.currentUser)return;attempt++;handling=false;activeUid=null;showLogin();if(!operation)message('בחרו דרך התחברות.');return}
 // Ignore duplicate notifications for the same in-flight account, but invalidate any different account.
 if(handling&&activeUid===u.uid)return;
 const seq=++attempt;handling=true;activeUid=u.uid;resetShell();busy(true);
 const current=()=>seq===attempt&&auth.currentUser?.uid===u.uid&&!opened;
 if(!u.emailVerified){
  try{await eligible(u);if(current()){showVerify(u);busy(false)}}
  catch(e){if(!current())return;if(e?.code==='permission-denied')await deny();else shellError('לא ניתן לבדוק הרשאה כרגע. נסו שוב.',{choose:true})}
  finally{if(seq===attempt)handling=false}
  return;
 }
 try{
  // Ciphertext may be downloaded in parallel. Access still requires a fresh server-authorized key,
  // never a local flag, stored key or cached Firestore document.
  const [snapshot,payload]=await Promise.all([authorizedSnapshot(u),downloadPayload()]);
  if(!current())return;
  const data=snapshot.data();if(!snapshot.exists()||data?.version!==config.version||typeof data?.key!=='string')throw Error('access-config');
  const bytes=from64(data.key);if(bytes.byteLength!==32)throw Error('access-config');
  let html;try{html=await decrypt(bytes,payload)}finally{bytes.fill(0)}
  if(!current())return;
  sessionStorage.setItem(TAB_UID,u.uid);try{localStorage.setItem(LOCAL_UID,u.uid)}catch{}
  opened=true;unsub();document.open();document.write(addBotoxFocus(addStudyAIRepair(addStudyNavigation(html,page),page),page));document.close();
 }catch(e){
  if(!current())return;
  if(e?.code==='permission-denied'){await deny();return}
  shellError(e.message==='access-config'?'האתר בשלבי עדכון. נסו שוב בעוד רגע.':e.message==='browser'?'נדרש דפדפן עדכני.':'לא ניתן לטעון כרגע. בדקו את החיבור ונסו שוב. הסשן הקיים לא אופס.',{choose:true});
 }finally{if(seq===attempt)handling=false}
}
form.onsubmit=async e=>{
 e.preventDefault();if(operation)return;
 const mail=normalizedEmail(),pw=password.value;
 if(mode==='signup'&&(pw.length<8||pw!==confirmPassword.value)){message('יש לבחור לפחות 8 תווים ולהקליד את אותה הסיסמה פעמיים.','error');return;}
 busy(true);message('מתחבר…');
 try{await setPersistence(auth,browserLocalPersistence);if(mode==='signup'){const result=await createUserWithEmailAndPassword(auth,mail,pw);await eligible(result.user);await sendEmailVerification(result.user);message('שלחנו קישור אימות לאימייל. לאחר האימות לחצו על הכפתור למטה.','success');}
 else await signInWithEmailAndPassword(auth,mail,pw);
 password.value='';confirmPassword.value='';
 }catch(e){if(e?.code==='permission-denied')await deny();else message(authError(e),'error');}
 finally{if(!handling&&!opened)busy(false);}
};
$('gate-mode').onclick=()=>showMode(mode==='signin'?'signup':'signin');
$('gate-google').onclick=async()=>{if(operation)return;busy(true);message('פותח את Google…');try{await setPersistence(auth,browserLocalPersistence);const provider=new GoogleAuthProvider();provider.setCustomParameters({prompt:'select_account'});await signInWithPopup(auth,provider);}catch(e){message(authError(e),'error');}finally{if(!handling&&!opened)busy(false);}};
$('gate-reset').onclick=async()=>{const mail=normalizedEmail();if(!mail||!email.checkValidity()){message('הקלידו כתובת אימייל תקינה.','error');email.focus();return;}busy(true);try{await sendPasswordResetEmail(auth,mail);message('אם החשבון רשום, יישלח אליו קישור לאיפוס הסיסמה.','success');}catch(e){message(authError(e),'error')}finally{busy(false)}};
$('gate-verified').onclick=async()=>{const u=auth.currentUser;if(!u)return;busy(true);try{await reload(u);await getIdToken(u,true);if(u.emailVerified)await handle(u);else message('האימייל עדיין לא אומת. בדקו את תיבת הדואר.','error');}catch(e){message(authError(e),'error')}finally{if(!handling&&!opened)busy(false)}};
$('gate-resend').onclick=async()=>{const u=auth.currentUser;if(!u)return;busy(true);try{await sendEmailVerification(u);message('נשלח קישור אימות נוסף.','success')}catch(e){message(authError(e),'error')}finally{busy(false)}};
async function choose(){try{await signOut(auth);showLogin();$('gate-retry').hidden=true;$('gate-choose').hidden=true;message('');}catch{shellError('לא ניתן להתנתק כרגע. נסו שוב.',{choose:true})}}
$('gate-choose').onclick=choose;$('gate-cancel-verify').onclick=choose;
async function retry(){if(!settled){location.reload();return}if(handling)return;await handle(auth.currentUser)}
$('gate-retry').onclick=retry;$('gate-loading-retry').onclick=retry;$('gate-loading-choose').onclick=choose;
$('show-password').onclick=()=>{password.type=password.type==='password'?'text':'password';$('show-password').textContent=password.type==='password'?'הצג':'הסתר'};
if(!window.crypto?.subtle){shellError('יש להשתמש בדפדפן עדכני ובחיבור HTTPS.');}
else {
 authTimer=setTimeout(()=>{if(!opened&&!settled)shellError('טעינת החיבור מתעכבת. אפשר לנסות שוב בלי לשנות את החשבון.')},12000);
 try{
  // Firebase resolves persisted credentials before its first state notification.
  // Do not invoke setPersistence here; that is only necessary when signing in.
  await auth.authStateReady();settled=true;clearTimeout(authTimer);
  unsub=onAuthStateChanged(auth,u=>{handle(u).catch(()=>shellError('טעינת העמוד נכשלה. נסו שוב.',{choose:!!auth.currentUser}))});
 }catch(e){clearTimeout(authTimer);shellError('לא ניתן לשחזר כרגע את הסשן. נסו שוב.')}
}

