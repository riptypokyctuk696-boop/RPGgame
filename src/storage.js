const SAVE_KEY='ashbell-story-alpha-save-v2', LEGACY='ashbell-story-alpha-save-v1';
const API_KEY='ashbell-story-alpha-api-v1', SLOT_PREFIX='ashbell-slot:';
const $=id=>document.getElementById(id);
const copy=obj=>JSON.parse(JSON.stringify(obj));
const uid=()=>Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,12);
const has=(o,k)=>typeof k==='string'&&Object.hasOwn(o,k);
const uniq=items=>[...new Set(items)];
function read(key){try{return JSON.parse(localStorage.getItem(key))}catch{return null}}
let state=null,checkpoint=null,battleUndo=null,collection=[],revision=null;
let api={...(read(API_KEY)||{}),key:'',semanticKey:'',embedKey:''};
let screen='home',stage=0,busy=false,mobile='',notice='',draft='';
let profile={name:'',background:'',role:'sword',companion:true,opening:''};
function guard(ok){if(!ok)throw Error('存档数据不完整或版本不兼容，原进度已保留。')}
function natural(x,max=10000000){return Number.isSafeInteger(x)&&x>=0&&x<=max}
function validateUnits(party){
  guard(Array.isArray(party)&&party.length>=1&&party.length<=2);
  party.forEach((p,i)=>{
    guard(p.id===(i?'nora':'hero')&&typeof p.name==='string'&&typeof p.role==='string');
    guard(natural(p.max,10000)&&p.max>0&&natural(p.hp,p.max)&&natural(p.maxMp,10000)&&natural(p.mp,p.maxMp));
    p.portrait='';
    if(i)p.name=WORLD.companion.name;
  });
}
function validIds(arr,book){return Array.isArray(arr)&&arr.every(k=>has(book,k))}
function normalize(s){
  guard(s&&has(WORLD.places,s.place)&&has(WORLD.classes,s.profile?.role)&&typeof s.profile.name==='string');
  validateUnits(s.party);
  guard(validIds(s.clear,WORLD.encounters)&&validIds(s.visited,WORLD.places)&&validIds(s.gallery,WORLD.cgs));
  guard(natural(s.xp)&&natural(s.potions)&&natural(s.wins)&&Array.isArray(s.log));
  s.reports??=[];s.storyLedger??=[];s.storyFlags??={};s.storySequence??=0;s.battleSequence??=0;
  s.runId??=uid();s.sequence??=0;s.ledger??=[];s.memory??=[];s.notes??=[];s.summaries??=[];
  s.coins??=0;s.inventory??={};s.quests??={};s.skills??=[];s.equipment??=[];s.people??={};s.day??=1;s.phase??='清晨';
  s.level??=1;migrateState(s);
  guard(typeof s.runId==='string'&&natural(s.sequence)&&natural(s.storySequence)&&natural(s.battleSequence)&&natural(s.coins)&&natural(s.day)&&typeof s.phase==='string');
  for(const dict of [s.inventory,s.quests,s.people,s.storyFlags])guard(dict&&Object.getPrototypeOf(dict)===Object.prototype);
  guard(Object.values(s.inventory).every(x=>natural(x))&&[...Object.values(s.people),...Object.values(s.quests)].every(x=>typeof x==='string'));
  for(const a of [s.skills,s.equipment,s.notes])guard(Array.isArray(a)&&a.every(x=>typeof x==='string'));
  for(const a of [s.reports,s.ledger,s.memory,s.summaries,s.storyLedger])guard(Array.isArray(a)&&a.every(x=>x&&typeof x==='object'));
  for(const m of [...s.memory,...s.summaries])guard(typeof m.text==='string'&&(!m.vector||typeof m.vector==='string'));
  for(const r of s.ledger)guard(typeof r.id==='string'&&Array.isArray(r.events)&&r.events.every(e=>e&&typeof e.label==='string'));
  guard(!s.pending||has(WORLD.encounters,s.pending));
  if(s.narrative)guard(typeof s.narrative.story==='string'&&typeof s.narrative.id==='string'&&['opening','action','battle'].includes(s.narrative.kind));
  for(const r of s.reports){
    guard(r.encounter&&Array.isArray(r.cg)&&Array.isArray(r.atEnd?.party)&&Array.isArray(r.after?.party)&&natural(r.rounds)&&natural(r.xp));
    for(const p of r.atEnd.party)guard(natural(p.hp)&&natural(p.mp)&&natural(p.max)&&natural(p.maxMp));
  }
  guard(!s.reportQueue||s.reports.some(r=>r.id===s.reportQueue));
  for(const row of s.log){
    guard(typeof row.text==='string'&&typeof row.who==='string');
    row.kind=['player','result'].includes(row.kind)?row.kind:'';
    if(row.kind!=='player'){row.who=row.who.replaceAll('诺拉','诺菈');row.text=row.text.replaceAll('诺拉','诺菈')}
  }
  if(s.battle){
    const b=s.battle;
    guard(has(WORLD.encounters,b.id)&&natural(b.round)&&natural(b.enemy?.hp)&&natural(b.enemy.max)&&Array.isArray(b.log)&&Array.isArray(b.guard));
    guard(b.result?s.reports.some(r=>r.id===b.reportId):natural(b.actor,s.party.length-1)&&s.party[b.actor].hp>0);
    b.log=b.log.map(t=>String(t).replaceAll('诺拉','诺菈'));
    b.cgUnlocks??=[];b.events??=[];guard(Array.isArray(b.events)&&validIds(b.cgUnlocks,WORLD.cgs));
  }
  guard(natural(s.level,20)&&s.level>=1);
  if(!s.battle)applyGrowth(s,false);
  return s;
}
// 一次写入包含检查点、账本和状态。旧键只读，跨标签页发现新版本会停止覆盖。
function bundle(){return {format:'ashbell',version:3,state,historyPoints,collection}}
function decodeSave(raw){
  guard(typeof raw==='string'&&raw.length<=134217728);
  let x=JSON.parse(raw,(key,v)=>{
    if(['__proto__','prototype','constructor','api','apiKey','token','authorization','semanticKey','embedKey'].includes(key))throw Error('存档含有不允许的字段。');
    return v;
  });
  if(x?.format==='ashbell-save'&&x.version===2)x=x.data;
  if(x?.profile&&x?.party)x={format:'ashbell',version:2,state:x};
  guard(x?.format==='ashbell'&&[2,3].includes(x.version));
  if(x.state?.checkpoints)x.historyPoints=migratePR(x.state);
  normalize(x.state);
  x.historyPoints??=[x.checkpoint,x.battleUndo].filter(Boolean);
  guard(Array.isArray(x.historyPoints)&&x.historyPoints.length<=12);
  for(const item of x.historyPoints){
    guard(item.state&&item.state.runId===x.state.runId&&typeof item.label==='string');
    const restored=normalize(expand(item,x.state));
    if(!item.lengths){
      const {archive,ledger,reports,storyLedger,log,...rest}=restored;
      const lists=[archive,ledger,reports,storyLedger];
      if(lists.every((a,i)=>JSON.stringify(a)===JSON.stringify([x.state.archive,x.state.ledger,x.state.reports,x.state.storyLedger][i].slice(0,a.length)))){
        item.lengths=lists.map(a=>a.length);item.state=rest;
      }
    }
  }
  delete x.checkpoint;delete x.battleUndo;
  x.collection??=[];guard(validIds(x.collection,WORLD.cgs));
  return x;
}
function install(x){
  state=x.state;historyPoints=x.historyPoints||[];syncPoints();collection=x.collection??[];
}
function warning(msg){
  const el=$('storage-alert');el.hidden=!msg;el.textContent=msg;
}
function mark(label,kind='local',action=''){capture(label,kind,action)}
function restore(which='story'){
  const point=which==='battle'?battleUndo:checkpoint;
  if(!point||busy)return false;
  state=copy(expand(point,state));historyPoints.pop();syncPoints();

  draft=point.kind==='action'?point.action:'';
  notice='已回到「'+point.label+'」之前。';screen='game';close();save();render();
  if(state.battle)battleDialog();
  return true;
}
async function reroll(){
  const p=checkpoint;
  if(!p||busy||!api.url||!api.model)return;
  if(p.kind==='action'){restore();return advance(p.action)}
  if(p.kind==='battle'){restore();return continueBattleStory()}
}
function append(who,text,kind=''){
  const row={who,text,kind};state.archive.push(row);state.log.push(row);
  if(state.log.length>160)state.log.shift();
}
function galleryKeys(){return uniq([...collection,...(state?.gallery||[])])}
function receipt(id,origin,events){
  if(state.ledger.some(r=>r.id===id))return false;
  state.ledger.push({id,origin,events,place:state.place,turn:state.storySequence});
  return true;
}
function localReceipt(label,extra={}){
  receipt(state.runId+':local:'+ ++state.sequence,'本地操作',[{label,...extra}]);
}

// 手动档独立保存在 IndexedDB；没有该接口的浏览器使用分键存储。
let dbPromise;
function slotDB(){
  if(!globalThis.indexedDB)return Promise.resolve(null);
  return dbPromise??=new Promise((resolve,reject)=>{
    const req=indexedDB.open('ashbell-library',2);
    req.onupgradeneeded=()=>{
      if(!req.result.objectStoreNames.contains('slots'))req.result.createObjectStore('slots',{keyPath:'id'});
      req.result.createObjectStore('auto');
    };
    req.onblocked=()=>reject(Error('请关闭旧版游戏标签后刷新。'));
    req.onerror=()=>reject(req.error);req.onsuccess=()=>resolve(req.result);
  });
}
async function slots(op='getAll',data){
  const db=await slotDB();
  if(!db){
    if(op==='getAll')return Object.keys(localStorage).filter(k=>k.startsWith(SLOT_PREFIX)).map(read);
    if(op==='delete')return localStorage.removeItem(SLOT_PREFIX+data);
    if(op==='get')return read(SLOT_PREFIX+data);
    return localStorage.setItem(SLOT_PREFIX+data.id,JSON.stringify(data));
  }
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('slots',op.startsWith('get')?'readonly':'readwrite');
    const table=tx.objectStore('slots');
    const req=op==='getAll'?table.getAll():table[op](data);
    tx.oncomplete=()=>resolve(req.result);tx.onabort=()=>reject(tx.error||Error('写入失败'));
  });
}
async function putSlot(label,x=bundle(),id=uid()){
  const row={id,label,when:Date.now(),name:x.state.profile.name,place:x.state.place,turn:x.state.storySequence,raw:JSON.stringify(x)};
  await slots('add',row);
  return row.id;
}
async function backup(){
  if(state)await putSlot('自动备份');
}
async function switchSlot(id){
  const next=decodeSave((await slots('get',id)).raw);
  await backup();
  const previous=bundle();
  next.collection=uniq([...galleryKeys(),...next.collection]);
  install(next);
  if(!await save()){install(previous);throw Error('无法切换存档，请先导出当前进度。')}
  draft='';notice='';mobile='';screen='game';close();render();if(state.battle)battleDialog();
}
function downloadSave(raw){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([raw],{type:'application/json'}));
  a.download='灰铃纪行-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json';
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
}
async function showSlots(message=''){
  const rows=(await slots()).sort((a,b)=>b.when-a.when);
  open(heading('存档管理')+'<p class="sub">切换旅程和新建开场前会备份当前进度。导入只会新建存档。密钥不随存档导出。</p>'+
    (state?'<div class="card stack"><strong>'+esc(state.profile.name)+' · '+place().name+'　故事 '+state.storySequence+'</strong><div class="row">'+btn('slot-save','另存进度','primary')+btn('slot-export','导出当前')+'</div></div>':'')+
    '<label>导入 JSON 存档<input type="file" id="save-file" accept=".json,application/json"></label><p class="gold" role="status">'+esc(message)+'</p><div class="note-list">'+
    (rows.map(r=>'<div class="card stack"><strong>'+esc(r.name)+' · '+esc(WORLD.places[r.place]?.name)+'　<span class="savetag">'+esc(r.label)+'</span></strong><small>'+esc(new Date(r.when).toLocaleString())+'　故事 '+esc(r.turn)+'</small><div class="row">'+btn('slot-load:'+r.id,'读取')+btn('slot-export:'+r.id,'导出','quiet')+btn('slot-delete:'+r.id,'删除','danger quiet')+'</div></div>').join('')||'<p class="sub">暂无手动档或备份。</p>')+'</div>');
}
async function slotAction(action,id,file){
  if(busy)return;
  busy=true;
  try{
    if(action==='slot-export')return downloadSave(id?(await slots('get',id)).raw:JSON.stringify(bundle()));
    if(action==='slot-load')return await switchSlot(id);
    if(action==='slot-save')await putSlot('手动存档');
    if(action==='slot-delete'&&confirm('永久删除这份备份？当前旅程不会受到影响。'))await slots('delete',id);
    if(file){
      guard(file.size<=134217728);
      await putSlot('导入存档',decodeSave(await file.text()));
    }
    await showSlots(file?'已导入，请选择读取。':action==='slot-save'?'已保存。':'');
  }catch(e){
    open(heading('存档操作失败')+'<p>'+esc(e.message)+'</p>'+(state?btn('slot-export','导出当前旅程'):'')+btn('slots','返回存档管理'));
  }finally{busy=false;if(screen==='game'&&!modal.open)render()}
}
