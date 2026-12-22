// Private progress synchronization. Pure, tested merge model.
const copy=x=>JSON.parse(JSON.stringify(x??null));
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o||{},k);
const safeKey=k=>typeof k==='string'&&k.length<180&&!['__proto__','constructor','prototype'].includes(k);
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const object=x=>x&&typeof x==='object'&&!Array.isArray(x)?x:{};
const numeric=x=>Number.isFinite(x)?x:0;
const fields={trainer:['srs','edits','performance','customCards','mistakes','dailyPlans','dailyDone','newSeen','statsDays'],reading:['positions','fractions'],simulator:['cases','metrics','combined','landmarks']};
function normalized(section,state){
 const s=copy(object(state));if(section==='trainer')s.customCards=Object.fromEntries((Array.isArray(s.customCards)?s.customCards:Object.values(object(s.customCards))).filter(c=>c&&safeKey(c.id)).map(c=>[c.id,c]));
 return s;
}
function restored(section,s){const out=copy(s);if(section==='trainer')out.customCards=Object.values(object(out.customCards)).sort((a,b)=>String(b.id).localeCompare(String(a.id)));return out;}
export function diff(section,before,after,stamp=Date.now(),force=false){
 const b=normalized(section,before),a=normalized(section,after),changes=[];
 const maps=fields[section]||[];
 for(const key of new Set([...Object.keys(b),...Object.keys(a)])){
  if(!safeKey(key))continue;
  if(maps.includes(key)){
   const x=object(b[key]),y=object(a[key]);
   for(const id of new Set([...Object.keys(x),...Object.keys(y)])){
    if(!safeKey(id)||equal(x[id],y[id]))continue;
    if(!own(y,id)){changes.push({path:[key,id],remove:true,stamp});continue;}
    if(section==='trainer'&&key==='performance'&&x[id]&&!force){
     changes.push({path:[key,id],delta:{correct:numeric(y[id].correct)-numeric(x[id].correct),wrong:numeric(y[id].wrong)-numeric(x[id].wrong)},value:y[id],stamp});
    }else if(section==='trainer'&&key==='performance'&&!x[id]&&!force){
     changes.push({path:[key,id],delta:{correct:numeric(y[id].correct),wrong:numeric(y[id].wrong)},value:y[id],stamp});
    }else changes.push({path:[key,id],value:y[id],stamp});
   }
  }else if(!equal(b[key],a[key])){
   if(section==='trainer'&&key==='xp'&&!force)changes.push({path:[key],delta:numeric(a[key])-numeric(b[key]),stamp});
   else if(!own(a,key))changes.push({path:[key],remove:true,stamp});
   else changes.push({path:[key],value:a[key],stamp});
  }
 }
 return changes;
}
function apply(section,record,changes,opid){
 const data=normalized(section,record?.data||{}),clock=copy(object(record?.clock)),seen=Array.isArray(record?.seen)?record.seen.slice(-255):[];
 if(opid&&seen.includes(opid))return {data:restored(section,data),clock,seen};
 for(const x of changes){
  if(!Array.isArray(x.path)||!x.path.length||x.path.length>2||!x.path.every(safeKey))continue;
  const key=JSON.stringify(x.path),prev=clock[key]||0,stamp=numeric(x.stamp);
  let holder=data;const field=x.path.at(-1);
  if(x.path.length===2){const group=x.path[0];data[group]=object(data[group]);holder=data[group];}
  if(typeof x.delta==='number'){
   holder[field]=Math.max(0,numeric(holder[field])+x.delta);clock[key]=Math.max(prev,stamp);
  }else if(x.delta&&x.value){
   const old=object(holder[field]);holder[field]={...(stamp>=prev?x.value:old),correct:Math.max(0,numeric(old.correct)+numeric(x.delta.correct)),wrong:Math.max(0,numeric(old.wrong)+numeric(x.delta.wrong))};clock[key]=Math.max(prev,stamp);
  }else if(stamp>=prev){
   if(x.remove)delete holder[field];else holder[field]=copy(x.value);
   clock[key]=stamp;
  }
 }
 if(opid)seen.push(opid);
 return {data:restored(section,data),clock,seen};
}
export function commit(section,record,op){return apply(section,record,op.changes,op.id)}
export function applyLocal(section,remote,changes){return apply(section,{data:remote},changes).data;}
export function emptyRecord(defaultData){return {data:copy(defaultData),clock:{},seen:[]}}
export function legacyMerge(section,current,legacy){
 const a=normalized(section,current),b=normalized(section,legacy);
 if(section==='trainer'){
  a.xp=Math.max(numeric(a.xp),numeric(b.xp));a.streak=Math.max(numeric(a.streak),numeric(b.streak));
  for(const key of ['srs','performance','edits','customCards','mistakes','dailyPlans','dailyDone','newSeen','statsDays']){
   a[key]=object(a[key]);
   for(const [id,x] of Object.entries(object(b[key]))){
    if(!safeKey(id))continue;
    if(!own(a[key],id))a[key][id]=x;
    else if(key==='srs'||key==='performance'||key==='mistakes'){
      const y=a[key][id];if(numeric(x?.last)>numeric(y?.last))a[key][id]=x;
      if(key==='performance'){a[key][id].correct=Math.max(numeric(x?.correct),numeric(y?.correct));a[key][id].wrong=Math.max(numeric(x?.wrong),numeric(y?.wrong));}
    }
   }
  }
  if(!a.cursor&&b.cursor)a.cursor=b.cursor;
 }else if(section==='reading'){
  a.positions={...object(b.positions),...object(a.positions)};a.fractions={...object(b.fractions),...object(a.fractions)};
  if(!Object.keys(object(current?.positions)).length)a.active=b.active||a.active;
 }else if(section==='simulator'){a.cases={...object(b.cases),...object(a.cases)};if(!Object.keys(object(current?.cases)).length)a.active=b.active||a.active}
 return restored(section,a);
}
