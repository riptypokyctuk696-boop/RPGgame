// 正文摘要、可编辑世界笔记、引用原文的事实和可选向量检索分开存储。
const MEMORY_TYPES=['约定','人物','关系','线索','经历','地点','秘密'];
function textOf(v,n=160){return typeof v==='string'?v.trim().slice(0,n):''}
function chunks(text){
  return String(text).split(/(?<=[。！？\n])/u).map(x=>x.trim()).filter(Boolean);
}
function terms(s){
  const set=new Set();
  for(const w of String(s).toLowerCase().match(/[a-z0-9]+|[\u3400-\u9fff]+/g)||[]){
    if(/[a-z0-9]/.test(w)||w.length<2)set.add(w);
    else for(let i=1;i<w.length;i++)set.add(w.slice(i-1,i+1));
  }
  return set;
}
function overlap(q,text){
  const t=terms(text);
  let hits=0;for(const k of t)if(q.has(k))hits++;
  return hits/Math.sqrt(1+t.size);
}
function remember(s,type,text,placeId=s.place,turn=s.storySequence){
  text=textOf(text,220);
  if(!text||s.memory.some(m=>m.text===text))return;
  s.memory.push({type:MEMORY_TYPES.includes(type)?type:'经历',text,place:placeId,turn});
  if(s.memory.length>400){
    const index=s.memory.findIndex(m=>!['约定','秘密'].includes(m.type));
    s.memory.splice(Math.max(0,index),1);
  }
}
function harvest(s,text){
  let count=0;
  for(const sentence of chunks(text)){
    const type=/约好|约定|发誓|承诺|说定|保证|答应|说好了|守约|失约/.test(sentence)?'约定':
      /身世|秘密|线索|证据|暗号|真相|落款|铭文/.test(sentence)?'线索':
      /信任|青梅竹马|和解|舍身|救下|误会|告白|喜欢|原谅/.test(sentence)?'关系':null;
    if(type)remember(s,type,sentence);
    if(type&&++count>=5)break;
  }
}
function recordStory(turn,packet){
  const story=turn.story;
  for(const m of packet.memories||[]){
    const quote=textOf(m?.quote,220);
    if(quote.length>=4&&story.includes(quote))remember(state,m.type,quote);
  }
  harvest(state,story);
  if(turn.action&&/答应|约定|承诺|发誓|说好/.test(turn.action))remember(state,'约定','玩家说过「'+turn.action+'」');
  const lines=chunks(story);
  const fallback=[lines[0],lines.length>1?lines.at(-1):''].join('');
  state.summaries.push({turn:state.storySequence,place:state.place,text:textOf(packet.summary,180)||fallback.slice(0,180)});
  if(state.summaries.length>180)state.summaries.shift();
}
function encodeVec(values){
  if(!Array.isArray(values)||!values.length||values.length>8192||!values.every(Number.isFinite))return '';
  const v=values,norm=Math.hypot(...v);
  if(!norm||!Number.isFinite(norm))return "";
  return btoa(Array.from(v,n=>String.fromCharCode(128+Math.round(n/norm*127))).join(''));
}
function cosine(a,b){
  if(!a||!b||a.length!==b.length)return 0;
  try{
    a=atob(a);b=atob(b);
    if(a.length!==b.length||a.length>8192)return 0;
    let dot=0,aa=0,bb=0;
    for(let i=0;i<a.length;i++){
      const x=a.charCodeAt(i)-128,y=b.charCodeAt(i)-128;
      dot+=x*y;aa+=x*x;bb+=y*y;
    }
    return dot/(Math.sqrt(aa*bb)||1);
  }catch{return 0}
}
function vectorSource(c){return endpoint(c.embedUrl,'embeddings')+'#'+c.embedModel}
async function embeddings(c,input){
  const headers={'Content-Type':'application/json'};
  if(c.embedKey)headers.Authorization='Bearer '+c.embedKey;
  const res=await fetch(endpoint(c.embedUrl,'embeddings'),{method:'POST',redirect:'error',headers,
    body:JSON.stringify({model:c.embedModel,input}),signal:AbortSignal.timeout(12000)});
  if(!res.ok)throw Error('向量接口 HTTP '+res.status);
  const rows=(await res.json()).data;
  guardVectors(Array.isArray(rows)&&rows.length===input.length);
  rows.sort((a,b)=>a.index-b.index);
  const vectors=rows.map((r,i)=>{
    const v=encodeVec(r.embedding);
    guardVectors(r.index===i&&v&&r.embedding.length===rows[0].embedding.length);
    return v;
  });
  return vectors;
}
function guardVectors(ok){if(!ok)throw Error('向量响应的数量、顺序或维度异常。')}
let vectorStatus='本地检索';
async function queryVector(query){
  vectorStatus='本地检索';
  if(!api.embedUrl||!api.embedModel)return '';
  try{
    const model=vectorSource(api);
    const todo=[...state.summaries,...state.memory].filter(m=>m.vectorModel!==model||!m.vector).slice(-12);
    const values=await embeddings(api,[query,...todo.map(m=>m.text)]);
    todo.forEach((m,i)=>{m.vector=values[i+1];m.vectorModel=model});
    vectorStatus='向量与关键词混合检索';
    return values[0];
  }catch{vectorStatus='向量服务不可用，已切换到本地检索';return ''}
}
function recall(query,vector=''){
  const q=terms(query);
  const scored=m=>overlap(q,m.text)+(m.place===state.place ? 0.4:0)+(m.type==='约定' ? 0.55:0)+
    (vector&&api.embedUrl&&m.vectorModel===vectorSource(api)?cosine(vector,m.vector)*4:0);
  const rank=(list,n)=>[...list].reverse().sort((a,b)=>scored(b)-scored(a)).slice(0,n);
  const recent=state.summaries.slice(-4);
  const previous=rank(state.summaries.slice(0,-4),3);
  const facts=uniq([...state.memory.filter(m=>m.type==='约定').slice(-3),...rank(state.memory,7)]);
  const originals=state.archive.slice(0,-10).map((r,i)=>({i,r,score:overlap(q,r.text)}))
    .filter(x=>x.score>0).sort((a,b)=>b.score-a.score).slice(0,3).sort((a,b)=>a.i-b.i)
    .map(({r})=>({who:r.who,text:r.text.slice(0,650)}));
  return {worldNotes:state.notes,originals,history:[...previous,...recent].sort((a,b)=>a.turn-b.turn).map(({turn,text,place})=>({turn,text,place})),
    facts:facts.map(({type,text,turn,place})=>({type,text,turn,place})).sort((a,b)=>a.turn-b.turn)};
}
function eventContext(query='',vector=''){
  const routes=[state.place,...routeFrom(state.place)];
  return {
    player:state.profile,party:combatSnapshot().party,location:state.place,level:state.level,
    scenes:routes.map(id=>({id,name:WORLD.places[id].name,npc:WORLD.places[id].npc,
      description:WORLD.places[id].note,encounters:encounterOptions(id)})),
    flags:state.storyFlags,cleared:state.clear,quests:state.quests,inventory:state.inventory,
    coins:state.coins,potions:state.potions,equipment:state.equipment,skills:state.skills,people:state.people,
    day:state.day,phase:state.phase,history:state.log.slice(-10),memory:recall(query,vector),
    recentChanges:state.ledger.slice(-5).map(r=>r.events.map(e=>e.label))};
}
async function contextFor(action){
  const query=[place().name,place().npc,action,state.log.at(-1)?.text.slice(-140)].join(' ');
  return eventContext(query,await queryVector(query));
}
function memories(){
  const facts=state.memory.slice().reverse();
  const items=facts.map(m=>'<article class="journal-entry"><small class="gold">'+esc(m.type)+' · 第 '+esc(m.turn)+' 幕</small><p>'+esc(m.text)+'</p></article>').join('');
  open(heading('旅途记忆')+'<p class="gold">'+esc(vectorStatus)+' · 原文 '+state.archive.length+' 条</p>'+'<p class="sub">长期记忆来自正文原句。保存的世界笔记会在每次续写时提供给 AI。记忆只影响叙述，数值和任务以本地记录为准。</p>'+
    '<label>世界笔记<textarea id="notes" maxlength="1800" rows="4" placeholder="每行一条，记录重要的约定、人物或世界设定。">'+esc(state.notes.join('\n'))+'</textarea></label>'+
    '<div class="row">'+btn('note-save','保存笔记','primary',busy)+'</div><details><summary>历次摘要 · '+state.summaries.length+'</summary><div class="note-list">'+state.summaries.slice().reverse().map(m=>'<p>第 '+esc(m.turn)+' 幕　'+esc(m.text)+'</p>').join('')+'</div></details>'+
    '<h3>人物与往事 · '+facts.length+'</h3><div class="note-list">'+(items||'<p class="sub">有些话，走得再远也会记住。</p>')+'</div>');
}
