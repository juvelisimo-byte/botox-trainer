// Reversible trainer-only focus. The original authenticated vault stays unchanged.
// Reviewed 2026-12-24: 495 of 1,050 built-in questions/clinical statements.
// Only IDs are stored here. All questions, answers, explanations and progress remain in the vault/profile.
const ARCHIVE_MANIFEST = `
book_sim_lip_|1 1
c|2 12
curr2_|3 3-4,6,8,12-19,22,24-38,41-44,46,48,50-52,54-59
curr2_case_|3 4,7,9-10,12,14,18,21,26,28-30,33
curr2_casetf_|3 4,7,9-10,12,14,17-18,21,25-26,28-30,32-33
curr2_tf_|3 3-4,12-19,22-24,26-38,41,43-44,46,48,51-52,54-59
d|1 1
d10n_a|1 1-2
d10n_ac|1 1
d10n_d|1 1-2
d10n_do|1 1
d10n_s|1 1
d10n_v|1 1
d10x_|1 6
d11_a|1 1-2
d11_ac|1 1
d11_c|1 1
d11_d|1 1
d11_do|1 1
d11_s|1 1-2
d11_v|1 1
d11n_a|1 2
d11n_ac|1 1
d11n_c|1 1
d11n_d|1 1
d11n_do|1 1
d11n_s|1 1
d11n_v|1 1
d12_a|1 1
d12_ac|1 1
d12_c|1 1-2
d12_d|1 1
d12_do|1 1-2
d12_s|1 1
d12_v|1 1
d12n_ac|1 2
d12n_do|1 1-2
d12n_v|1 1
d13_a|1 1
d13_ac|1 1
d13_c|1 1
d13_d|1 1-2
d13_do|1 1
d13_s|1 1-2
d13_v|1 1
d13n_a|1 1-2
d13n_c|1 1
d13n_do|1 1-2
d13n_s|1 1
d13n_v|1 1
d14_a|1 1-2
d14_ac|1 1
d14_c|1 1
d14_d|1 1-2
d14_do|1 1
d14_s|1 1
d14_v|1 1
d14n_a|1 1-2
d14n_c|1 1
d14n_do|1 2
d14n_s|1 1
d15_a|1 1-3
d15_ac|1 1
d15_c|1 1
d15_d|1 1
d15_do|1 1-2
d15_s|1 1
d15_v|1 1
d|2 16
d16_a|1 1-2
d16_ac|1 1
d16_c|1 1
d16_d|1 1-2
d16_do|1 1
d16_s|1 1
d16_v|1 1
d17_a|1 1-2
d17_ac|1 1
d17_c|1 1
d17_d|1 1
d17_do|1 1
d17_s|1 1
d17_v|1 1
d18_a|1 1-2
d18_ac|1 1
d18_c|1 1
d18_d|1 1
d18_do|1 1-2
d18_s|1 1-2
d18_v|1 1
d8n_a|1 1
d8n_ac|1 1
d8n_c|1 1
d8n_d|1 1
d8n_s|1 1
d9n_c|1 1
d9n_s|1 1-2
day1_ten_|2 3-8
day1deep_1_|2 16,25
day1deep_2_|2 1,10-11,13-15
day1deep_3_|2 1-11
day1deep_4_|2 1-21
day2deep_1_|2 4,7,10,12-13,15
day2deep_2_|2 3-4,6-9,11-12
day2deep_3_|2 5-8,11-12
day2deep_4_|2 3-6,8-10
day3deep_3_|2 1-7
day3deep_4_|2 1-7
deep345_|2 2,13-18,20,22,24-25,27-30,32-37
deep345tf_|2 7,9,11-12,14-18
q|1 4
review|3 11-17,19,22-23,28-30
tf|3 25,31-39,41-45,47,49-51,56,58-63,68,75-76,78
tf_day1_ten_|2 3-8
tf_day1deep_1_|2 25
tf_day1deep_2_|2 10-11,13-15
tf_day1deep_3_|2 1-5,7-8,10-11
tf_day1deep_4_|2 1-21
tf_day2deep_1_|2 7-8,11-12,15
tf_day2deep_2_|2 8-9,12
tf_day2deep_3_|2 4-6,9,11
tf_day2deep_4_|2 3-10
tf_day3deep_2_|2 3
tf_day3deep_3_|2 1-7
tf_day3deep_4_|2 1-7
tr04_|1 1
tr05_|1 2-3
tr06_|1 1-3
tr07_|1 1,3
tr09_|1 1,3
tr10_|1 1-3
tr11_|1 2
tr12_|1 1-2
tr13_|1 1-3
trtf|2 4-7,9-12
`;
export function archivedQuestionIds(){
 const ids=new Set(['day1_ten_all']);
 for(const line of ARCHIVE_MANIFEST.trim().split('\n')){
  const [group,ranges]=line.split(' '),[prefix,width]=group.split('|');
  for(const range of ranges.split(',')){
   const [start,end=start]=range.split('-').map(Number);
   for(let n=start;n<=end;n++)ids.add(prefix+String(n).padStart(Number(width),'0'));
  }
 }
 return ids;
}
function focusRuntime(){
 // These helpers run inside the authorized trainer script. They never write the archived
 // card data, performance, SRS, mistakes, XP, account records or historical metrics.
 function focusIsActive(c){
  if(focusArchiveIds.has(String(c.id)))return false;
  const custom=String(c.id).startsWith('u_')||state.customCards?.some(x=>x.id===c.id);
  // New personal/imported questions are suspended too if explicitly about a non-toxin modality.
  return !custom||!/(?:פילר|חומר[י]?\s*מילוי|ה[יי]{0,2}אלורו|hyaluron|\bfillers?\b|\bHA\b|ביוסטימ|biostim|\bPLLA\b|\bCaHA\b|\bPCL\b|\bFern\b|רדיאס|סקולפטרה|radiesse|sculptra|vascular occlusion|חסימ(?:ה|ת)\s*(?:וסקולרית|כלי דם|עורק)|ריאולוג|rheolog|subcision|tyndall|צלקות? אקנה)/i.test([c.mod,c.q,c.statement,c.a].join(' '));
 }
 function focusArchiveRows(){
  return [...getUnfilteredCards().filter(c=>!focusIsActive(c)),...TF_ITEMS.filter(t=>!focusIsActive(t)).map(t=>({...t,q:t.statement,a:t.truth?'נכון':'לא נכון',exp:t.explanation}))];
 }
 function focusRebuildTopics(){
  focusActiveTopics=new Set(allStudyItems().flatMap(c=>{const t=topicTag(c);return [t.topic,t.sub]}));
 }
 function focusRenderArchive(rows){
  const host=document.getElementById('botox-focus-archive-rows');
  if(!host)return;
  const fragment=document.createDocumentFragment();
  for(const c of rows){
   const item=document.createElement('div');item.className='card-item';
   const body=document.createElement('div'),q=document.createElement('strong'),a=document.createElement('span'),meta=document.createElement('span');
   q.textContent=c.q; a.textContent='תשובה: '+c.a;
   meta.textContent=[c.day?.replace(/^day/,'יום '),c.mod].filter(Boolean).join(' · ');
   body.append(q,meta,a);
   if(c.exp){const exp=document.createElement('details'),summary=document.createElement('summary'),p=document.createElement('p');summary.textContent='הסבר';p.textContent=c.exp;exp.append(summary,p);body.appendChild(exp)}
   item.appendChild(body);fragment.appendChild(item);
  }
  host.replaceChildren(fragment);
 }
 function focusUpdateUI(){
  const note=document.getElementById('botox-focus-note'),details=document.getElementById('botox-focus-archive');
  if(!note||!details)return;
  const rows=focusArchiveRows(),active=allStudyItems().length;
  document.getElementById('botox-focus-active-label').textContent='מיקוד בוטוקס · '+active+' פריטים פעילים';
  details.querySelector('summary').textContent='ארכיון שאלות ('+rows.length+')';
  document.getElementById('botox-focus-archive-link').textContent=rows.length+' בארכיון';
  if(details.open)focusRenderArchive(rows);else document.getElementById('botox-focus-archive-rows').replaceChildren();
 }
 function focusInstallUI(){
  const list=document.getElementById('card-list'),daily=document.getElementById('daily-note');
  if(!list||!daily||document.getElementById('botox-focus-archive'))return;
  const archive=document.createElement('details');archive.id='botox-focus-archive';archive.style.cssText='margin:12px 0;padding:12px;border:1px solid var(--border,#94a3b8);border-radius:12px';
  const summary=document.createElement('summary');summary.style.cssText='cursor:pointer;font-weight:700';
  const info=document.createElement('p');info.textContent='פילרים, חומצה היאלורונית, ביוסטימולטורים וטיפולים משולבים. הפריטים וההתקדמות הקודמת נשמרו ואינם נכנסים לתרגול הפעיל.';
  const rows=document.createElement('div');rows.id='botox-focus-archive-rows';rows.style.cssText='max-height:65vh;overflow:auto;';
  archive.append(summary,info,rows);list.before(archive);
  archive.addEventListener('toggle',()=>{if(archive.open)focusRenderArchive(focusArchiveRows());else rows.replaceChildren()});
  const note=document.createElement('div');note.id='botox-focus-note';note.style.cssText='display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:8px 0;font-size:.9rem;';
  const label=document.createElement('span');label.id='botox-focus-active-label';
  const link=document.createElement('button');link.id='botox-focus-archive-link';link.type='button';link.className='btn';link.style.cssText='padding:3px 9px;min-height:unset;font-size:.85rem';
  link.onclick=()=>{document.querySelector('[data-tab="manage"]')?.click();archive.open=true;focusUpdateUI();archive.scrollIntoView({block:'start',behavior:'smooth'})};
  note.append(label,link);daily.after(note);
  focusUpdateUI();
 }
}
export function addBotoxFocus(html,page){
 if(page!=='trainer'||html.includes('botox-focus-runtime-v1'))return html;
 const src=focusRuntime.toString();
 const body=src.slice(src.indexOf('{')+1,src.lastIndexOf('}'));
 const injected='// botox-focus-runtime-v1\nconst focusArchiveIds=new Set('+JSON.stringify([...archivedQuestionIds()])+');\nlet focusActiveTopics=null;\n'+body+'\n';
 // Each edit is intentionally exact and once-only. Fail safely on a future incompatible vault.
 const changes=[
  ['const BASE_CARDS = [',injected+'const BASE_CARDS = ['],
  ['function getAllCards() {','function getUnfilteredCards() {'],
  ['function topicTag(c){','function getAllCards(){return getUnfilteredCards().filter(focusIsActive)}\nfunction topicTag(c){\n if(c.id==="curr2_tf_025")return {topic:"טיפולים וחומרים",sub:"טוקסין: מנגנון וטכניקה",day:c.day||"other"};'],
  ['...TF_ITEMS.map(t=>','...TF_ITEMS.filter(focusIsActive).map(t=>'],
  ['filteredPool(TF_ITEMS)','filteredPool(TF_ITEMS.filter(focusIsActive))'],
  ['TF_ITEMS.filter(t=>t.day===activeDay)','TF_ITEMS.filter(t=>focusIsActive(t)&&t.day===activeDay)'],
  ['function preferences(){return {...{newLimit:10,unlimitedNew:false,goal:10,days:[],topics:[],weak:false,untimed:false},...(state.prefs||{})}}','function preferences(){const p={...{newLimit:10,unlimitedNew:false,goal:10,days:[],topics:[],weak:false,untimed:false},...(state.prefs||{})};if(focusActiveTopics&&p.topics.length)p.topics=p.topics.filter(x=>focusActiveTopics.has(x));return p}'],
  ["function renderMultiFilters(){","function renderMultiFilters(){\n focusRebuildTopics();"],
  ["used=Object.keys(state.newSeen||{}).filter(k=>k.startsWith(date+'|')).length","activeKeys=new Set(allStudyItems().map(c=>questionKey(c))),used=Object.keys(state.newSeen||{}).filter(k=>k.startsWith(date+'|')&&activeKeys.has(k.slice(date.length+1))).length"],
  ["return {date,stored:Array.isArray(stored),remaining:plan.filter(x=>map.has(x.key)&&!state.dailyDone[date+'|'+x.key]),plan};","const activePlan=plan.filter(x=>map.has(x.key));return {date,stored:Array.isArray(stored),remaining:activePlan.filter(x=>!state.dailyDone[date+'|'+x.key]),plan:activePlan};"],
  ['function refreshHome(){','function refreshHome(){\n focusUpdateUI();'],
  ['function renderManageList() {','function renderManageList() {\n focusUpdateUI();'],
  ['\ninitStudyUpgrade();','\nfocusRebuildTopics();\ninitStudyUpgrade();\nfocusInstallUI();']
 ];
 let result=html;
 for(const [before,after] of changes){
  if(result.indexOf(before)<0||result.indexOf(before)!==result.lastIndexOf(before)){
   console.warn('Botox focus: incompatible trainer source, leaving original vault intact',before.slice(0,65));return html;
  }
  result=result.replace(before,()=>after);
 }
 return result;
}
