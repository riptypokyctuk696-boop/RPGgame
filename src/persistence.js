// IndexedDB 事务内检查版本，避免多个窗口静默覆盖彼此。
let database=null, writes=Promise.resolve(true), pendingWrites=0, locked=false;
let historyPoints=[];
function syncPoints(){
  checkpoint=historyPoints.at(-1)||null;
  battleUndo=checkpoint?.kind==='combat'?checkpoint:null;
}
function capture(label,kind,action){
  const {archive,ledger,reports,storyLedger,log,...rest}=state;
  historyPoints.push({label,kind,action,state:copy(rest),lengths:[archive.length,ledger.length,reports.length,storyLedger.length]});
  if(historyPoints.length>12)historyPoints.shift();
  syncPoints();
}
function expand(point,s){
  if(!point.lengths)return point.state;
  const names=['archive','ledger','reports','storyLedger'];
  guard(Array.isArray(point.lengths)&&point.lengths.length===4);
  const result={...point.state};
  names.forEach((name,i)=>{
    guard(natural(point.lengths[i],s[name].length));
    result[name]=s[name].slice(0,point.lengths[i]);
  });
  result.log=result.archive.slice(-160);
  return result;
}
function migrateState(s){
  s.archive??=s.log.slice();
  guard(Array.isArray(s.archive)&&s.archive.every(r=>typeof r?.text==='string'&&typeof r.who==='string'));
  s.log=s.archive.slice(-160);
  if(Array.isArray(s.receipts)&&!s.ledger.length){
    s.ledger=s.receipts.map(r=>({id:s.runId+':'+r.id,origin:'旧档 · '+r.kind,turn:0,events:[{label:r.kind||'旧事件'}],source:r}));
    s.sequence=Math.max(s.sequence,s.txSequence||0);delete s.receipts;
  }
  if(Array.isArray(s.facts)){
    for(const f of s.facts)if(typeof f?.quote==='string')remember(s,'线索',f.quote);
    delete s.facts;
  }
  if(s.battle)s.battle.reportId??='battle-'+(++s.battleSequence);
}
function migratePR(s){
  const points=s.checkpoints||[];
  delete s.checkpoints;
  s.runId??=uid();
  return points.slice(-12).map(p=>({label:p.label,kind:'local',state:{...p.snapshot,runId:s.runId,
    archive:s.archive.slice(0,p.archiveLength),log:s.archive.slice(0,p.archiveLength).slice(-160),
    receipts:s.receipts.slice(0,p.receiptLength),storyLedger:s.storyLedger.slice(0,p.ledgerLength)}}));
}
const conflict='其他页面已更新进度。请导出当前旅程，再刷新页面。';
function autoTransaction(raw){
  return new Promise((resolve,reject)=>{
    const tx=database.transaction('auto',raw?'readwrite':'readonly');
    const table=tx.objectStore('auto'),get=table.get(SAVE_KEY);
    let next=null,error;
    get.onsuccess=()=>{
      if(!raw)return;
      if((get.result?.revision??null)!==revision){error=Error(conflict);tx.abort();return}
      next=uid();table.put({revision:next,raw},SAVE_KEY);
    };
    tx.oncomplete=()=>{if(next)revision=next;resolve(get.result)};
    tx.onabort=()=>reject(error||tx.error||Error('写入失败'));
  });
}
async function boot(){
  try{
    if(globalThis.indexedDB){
      database=await slotDB();
      const row=await autoTransaction();
      if(row){install(decodeSave(row.raw));revision=row.revision}
    }
    if(!state){
      const raw=localStorage.getItem(SAVE_KEY),legacy=raw||localStorage.getItem(LEGACY);
      if(legacy){
        const x=decodeSave(legacy);install(x);
        if(!database&&raw)revision=x.revision??null;
        else await save();
      }
    }
    for(let n=1;n<=3;n++){
      const id='legacy-'+n,old=read(LEGACY+'-slot-'+n);
      if(old&&!read('ashbell-migrated-'+n)){
        if(!await slots('get',id))await putSlot('旧版槽位 '+n,decodeSave(JSON.stringify(old)),id);
        localStorage.setItem('ashbell-migrated-'+n,'true');
      }
    }
  }catch(e){if(!state)locked=true;warning('读取存档失败，原始数据保留。'+e.message)}
}
function save(){
  if(!state||locked)return false;
  try{
    if(database){
      const raw=JSON.stringify(bundle());
      pendingWrites++;
      writes=writes.then(async()=>{
        try{await autoTransaction(raw);warning('');return true}
        catch(e){warning('自动保存失败，请导出备份。'+e.message);return false}
        finally{pendingWrites--}
      });
      return writes;
    }
    const old=localStorage.getItem(SAVE_KEY);
    if((old?JSON.parse(old).revision??null:null)!==revision)throw Error(conflict);
    const next=uid();
    localStorage.setItem(SAVE_KEY,JSON.stringify({...bundle(),revision:next}));
    revision=next;warning('');return true;
  }catch(e){warning('自动保存失败，请立即导出存档。'+e.message);return false}
}
if(globalThis.addEventListener)globalThis.addEventListener('beforeunload',e=>{
  if(pendingWrites){e.preventDefault();e.returnValue=''}
});
