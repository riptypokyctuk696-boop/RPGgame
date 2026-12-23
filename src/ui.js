const modal = $('modal');
let cgVideoUrl=null;
modal.addEventListener('close',()=>{if(!modal.open) releaseCgVideo()});
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const btn = (action,label,style='',disabled=false) => '<button type="button" data-action="'+esc(action)+'" class="btn '+style+'" '+(disabled?'disabled':'')+'>'+esc(label)+'</button>';
function slot(src,label,extra=''){
  return '<div class="portrait '+extra+'">'+(src ? '<img src="'+esc(src)+'" alt="'+esc(label)+'">' : '<span>'+esc(label)+'</span>')+'</div>';
}
function noraPortrait(){
  return '<figure class="nora-portrait"><img src="'+NORA_ART+'" alt="诺菈半身立绘"></figure>';
}
function heading(title,close='close',label='关闭'){
  return '<div class="row spread"><h2>'+esc(title)+'</h2>'+btn(close,label,'quiet')+'</div>';
}
function newGame(opening){
  collection=galleryKeys();historyPoints=[];syncPoints();
  const job=WORLD.classes[profile.role];
  const party=[{id:'hero',name:profile.name,role:job.name,portrait:'',hp:job.max,max:job.max,mp:job.mp,maxMp:job.mp}];
  if(profile.companion) party.push(makeNora());
  state=normalize({profile:{...profile},party,place:opening.start==='tower'?'forest':opening.start,openingPlace:opening.start==='tower'?'forest':opening.start,visited:[opening.start==='tower'?'forest':opening.start],clear:[],gallery:[],wins:0,xp:0,potions:2,pending:null,battle:null,reports:[],battleSequence:0,reportQueue:null,storyFlags:{},storyLedger:[],storySequence:0,narrative:null,log:[]});
  notice='';draft='';screen='game';
  stageNarrative('opening',opening.story);
  render();
}
function hp(unit,enemy=false){
  return '<div class="row spread"><strong>'+esc(unit.name)+'</strong><small class="sub">'+unit.hp+' / '+unit.max+' HP</small></div><progress aria-label="'+esc(unit.name)+'生命值" '+(enemy?'class="enemy"':'')+' max="'+unit.max+'" value="'+unit.hp+'"></progress>';
}
function gameMenu(){
  return '<header><div class="brand">'+WORLD.title+'</div><div class="row"><span class="sub">'+esc(api.model ? api.model+' · 剧情识别' : '离线剧情')+'</span>'+btn('slots','存档管理','quiet',busy)+btn('settings','API 设置','quiet',busy)+btn('home','返回标题','quiet',busy)+'</div></header>';
}
function render(){
  const app=$('app');
  if(screen==='home'){
    app.innerHTML='<main class="title-screen"><section class="title-copy" aria-labelledby="game-title"><h1 id="game-title">'+WORLD.title+'</h1><p>在灰钟边境，写下你想经历的第一幕。</p><nav class="title-actions" aria-label="旅程">'+(state?btn('resume','继续旅程','primary'):'')+btn('new','新建旅程',state?'':'primary')+btn('slots','存档管理')+(state?btn('gallery','CG 回廊'):'')+btn('settings','API 设置')+btn('credits','素材署名','quiet')+'</nav></section></main>';
    return;
  }
  if(screen==='wizard'){
    const steps=['旅人档案','初始同行者','开场设想'];
    const content=[
      '<label>玩家姓名<input id="hero-name" maxlength="24" value="'+esc(profile.name)+'" placeholder="给你的角色命名" autocomplete="off"></label><label>出身<select id="hero-role">'+Object.entries(WORLD.classes).map(([id,job])=>'<option value="'+id+'" '+(id===profile.role?'selected':'')+'>'+job.name+'</option>').join('')+'</select></label><label>人物背景（选填）<textarea id="hero-background" maxlength="400" placeholder="你的来历、目的或性格">'+esc(profile.background)+'</textarea></label>',
      '<div class="companion-preview">'+noraPortrait()+'<div class="stack"><div><h3>诺菈</h3><p class="gold">巡路剑士</p></div><p class="sub">负责往返雾松驿的巡路人。入队后可以独立行动，也会受到伤害。</p><label class="party-choice"><input id="hero-companion" type="checkbox" '+(profile.companion?'checked':'')+'> 开局邀请诺菈同行</label></div></div>',
      '<div class="card"><strong>'+esc(profile.name)+'</strong> · '+WORLD.classes[profile.role].name+'<p class="sub">'+(profile.companion?'诺菈同行':'独自出发')+'</p></div><label>你想要怎样开场？<textarea id="hero-opening" rows="5" maxlength="1200" '+(busy?'disabled':'')+' placeholder="例如：我在南下的空艇上和诺菈久别重逢，二人原本约好只喝一杯，空艇却临时在边境迫降。">'+esc(profile.opening)+'</textarea></label><p class="sub">可写地点、相遇方式和想要的气氛。留空由 AI 构思。开场会在剧情中交代诺菈与你的关系，以及这个世界的背景。</p>'+(state?'<p class="sub">创建新旅程前将自动备份当前进度，CG 回廊跨旅程保留。</p>':'')
    ];
    app.innerHTML=gameMenu()+'<main class="sheet wizard stack"><div class="steps sub">'+steps.map((s,i)=>'<span class="'+(i===stage?'gold':'')+'">'+s+'</span>').join('　/　')+'</div><h2>'+steps[stage]+'</h2>'+content[stage]+'<p id="notice" class="alert" role="status">'+esc(notice)+'</p><div class="row spread">'+btn('prev','返回','quiet',busy)+btn('next',stage===2?(busy?'正在生成开场…':api.model?'生成开场':'离线开场'):'下一步','primary',busy)+'</div></main>';
    return;
  }
  const d = Boolean(state.pending||state.battle||state.reportQueue||state.narrative||busy);
  const available=(place().encounters||[]).filter(validEncounter);
  const choices=[...place().actions];
  if(state.place==='town'&&!state.storyFlags.seal)choices.unshift('接过尤恩的铜印');
  if(state.place==='shrine'&&!state.storyFlags.seal)choices[0]='询问铜印的来历';
  if(state.place==='tower'&&state.clear.includes('armor')&&!state.storyFlags.sealReturn)choices.unshift('把铜印归还给洛文');
  const suggestions=choices.map((action,i)=>btn('suggest:'+encodeURIComponent(action),action,'quiet',d));
  const queued=state.pending ? '<div class="card row spread"><div><strong>'+WORLD.encounters[state.pending].name+'</strong><p class="sub">遭遇已出现</p></div>'+btn('fight','进入战斗','primary')+btn('decline','先撤开','quiet')+'</div>' : state.battle ? btn('battle',state.battle.result?'查看战果':'继续战斗','primary') : state.narrative ? narrativePanel() : pendingReportCard();
  const recent=state.log.map(row=>'<article class="entry '+row.kind+'"><b class="gold">'+esc(row.who)+'</b><p>'+esc(row.text)+'</p></article>').join('');
  app.innerHTML=gameMenu()+'<nav class="tabs row">'+btn('mobile:left','队伍',mobile==='left'?'selected':'')+btn('mobile:right','地图与菜单',mobile==='right'?'selected':'')+'</nav><div class="layout">'
    +'<aside class="side stack '+(mobile==='left'?'visible':'')+'"><section class="sheet stack"><div class="row spread"><h3>旅队</h3><strong class="gold">Lv. '+state.level+'</strong></div>'+state.party.map(unit=>'<div class="unit stack">'+(unit.id==='nora'?noraPortrait():slot(unit.portrait,unit.name+'立绘'))+'<div>'+hp(unit)+'<small class="sub">'+esc(unit.role)+(unit.maxMp?' · MP '+unit.mp+'/'+unit.maxMp:'')+'</small></div></div>').join('')+'</section><section class="sheet stack"><h3>行囊</h3><div class="row spread"><span>伤药</span><strong>'+state.potions+'</strong></div><div class="row spread"><span>经验</span><strong>'+state.xp+' / '+(30*state.level)+'</strong></div><div class="row spread"><span>金币</span><strong>'+state.coins+'</strong></div>'+btn('bag','物品与档案','wide')+''+btn('rest','在渡铃镇休整','wide quiet',state.place!=='town'||d)+'</section></aside>'
    +'<main class="sheet story"><div class="story-head row spread"><div><p class="sub">第 '+state.day+' 天 · '+esc(state.phase)+'　/　'+place().npc+'</p><h2>'+place().name+'</h2></div><span class="sub">已探索 '+state.visited.length+' / '+Object.keys(WORLD.places).length+'</span></div><div class="feed" id="feed" aria-label="剧情记录">'+recent+'</div><div class="composer stack">'+queued+'<div class="row">'+suggestions.join('')+available.filter(id=>!WORLD.encounters[id].optional).map(id=>btn('encounter:'+id,'调查 · '+WORLD.encounters[id].name,'',d)).join('')+'</div>'+huntMenu(available,d)+'<form id="action-form" class="row"><div class="grow"><textarea id="action-text" aria-label="行动" maxlength="700" placeholder="你想做什么？" '+(d?'disabled':'')+'>'+esc(draft)+'</textarea></div><button class="btn primary" '+(d?'disabled':'')+'>'+(busy?'续写中…':'提交行动')+'</button></form><p id="notice" class="alert" role="status">'+esc(notice)+'</p></div></main>'
    +'<aside class="side stack '+(mobile==='right'?'visible':'')+'"><section class="sheet stack"><div class="row spread"><h3>边境地图</h3>'+btn('map','展开','quiet')+'</div>'+slot(place().art,place().name+'场景图')+'<div class="mini">'+Object.entries(WORLD.places).map(([id,p])=>btn('move:'+id,p.name+(!allowedPlace(id)?unlocked(id)?' · 绕行':' · 锁定':''),id===state.place?'selected':'quiet',d||!allowedPlace(id)||id===state.place)).join('')+'</div></section><section class="sheet stack">'+btn('gallery','CG 回廊　'+galleryKeys().length+' / '+Object.keys(WORLD.cgs).length,'wide')+btn('journal','旅程记录','wide quiet',busy)+btn('memories','旅途记忆','wide quiet',busy)+btn('undo','回滚上一步 · '+historyPoints.length,'wide quiet',busy||!checkpoint)+btn('reroll','重新生成','wide quiet',busy||!api.url||!['action','battle'].includes(checkpoint?.kind))+btn('reports','战报','wide quiet',!state.reports.length)+'<p class="sub">当前旅程自动保存 · 可导出备份</p></section></aside></div>';
  $('feed').scrollTop=$('feed').scrollHeight;
}
function releaseCgVideo(){
  if(!cgVideoUrl) return;
  modal.querySelector('video')?.pause();
  URL.revokeObjectURL(cgVideoUrl);
  cgVideoUrl=null;
}
function open(content){
  releaseCgVideo();
  modal.innerHTML='<section class="stack">'+content+'</section>';
  if(!modal.open) modal.showModal();
}
function close(){releaseCgVideo();if(modal.open) modal.close()}
function mapDialog(){
  open(heading('灰钟边境')+'<div class="map">'+Object.entries(WORLD.places).map(([id,p])=>
    '<button type="button" data-action="move:'+id+'" class="btn map-node '+(id===state.place?'selected':'')+'" '+(busy||state.pending||state.battle||state.narrative||state.reportQueue||!allowedPlace(id)||id===state.place?'disabled':'')+'><strong>'+p.name+'</strong><small class="sub">'+(id==='tower'?'需铜印和磨坊胜利，从雾松驿上山。':p.note)+'</small></button>'
  ).join('')+'</div>');
}
function gallery(id){
  if(id&&Object.hasOwn(WORLD.cgs,id)&&galleryKeys().includes(id)){
    const cg=WORLD.cgs[id];
    const title=heading(cg.title,'gallery','返回回廊');
    if(CG_VIDEOS[id]){
      open(title+'<video class="cg-player" controls playsinline preload="metadata" aria-label="'+esc(cg.title)+'"></video><p>'+esc(cg.caption)+'</p>');
      const bytes=Uint8Array.from(atob(CG_VIDEOS[id]),char=>char.charCodeAt(0));
      cgVideoUrl=URL.createObjectURL(new Blob([bytes],{type:'video/mp4'}));
      modal.querySelector('video').src=cgVideoUrl;
    }else open(title+slot(cg.art,'CG 已解锁 · 待装入素材')+'<p>'+esc(cg.caption)+'</p>');
    return;
  }
  open(heading('CG 回廊')+'<p class="sub">已解锁 '+galleryKeys().length+' / '+Object.keys(WORLD.cgs).length+'</p><div class="gallery">'+Object.entries(WORLD.cgs).map(([key,cg])=>galleryKeys().includes(key)
    ? '<button type="button" class="btn" data-action="cg:'+key+'">'+(CG_VIDEOS[key]?'<div class="portrait cg-tile"><span aria-hidden="true">▶</span><span>播放视频</span></div>':slot(cg.art,'待装入素材'))+'<strong>'+cg.title+'</strong></button>'
    : '<div class="card locked">'+slot('','未解锁')+'</div>').join('')+'</div>');
}
function unlock(id){
  if(!id||state.gallery.includes(id))return;
  const seen=galleryKeys().includes(id);
  state.gallery.push(id);
  if(seen)return;
  if(state.battle) (state.battle.cgUnlocks??=[]).push(id);
  append('CG 回廊','已解锁「'+WORLD.cgs[id].title+'」。','result');
}
function credits(){
  open(heading('素材署名')+'<p>モンスター素材：無限モンスター素材（商用OKの透過PNGモンスター素材）</p><p><a style="color:var(--gold)" href="https://xn--zckm7hwc3bw468bgeql23b.jp" target="_blank" rel="noopener noreferrer">https://xn--zckm7hwc3bw468bgeql23b.jp</a></p>');
}
function bagDialog(){
  const items=[...Object.entries(state.inventory).map(([k,n])=>k+' × '+n),'伤药 × '+state.potions,'金币 × '+state.coins];
  if(state.storyFlags.seal&&!state.storyFlags.sealReturn)items.unshift('灰铃铜印');
  const section=(title,values)=>'<section class="card stack"><h3>'+title+'</h3><p>'+esc(values.join('\n')||'暂无记录')+'</p></section>';
  open(heading('行囊与档案')+section('物品',items)+section('剧情技能',state.skills)+section('剧情装备',state.equipment)+
    section('相识的人',Object.entries(state.people).map(([k,v])=>k+' · '+v))+'<p class="sub">剧情装备和技能会提供给续写模型。战斗采用当前职业的招式。</p>');
}
function storyJournal(){
  const quest=state.storyFlags.sealReturn?'已完成 · 铜印交给了洛文':state.storyFlags.seal?'进行中 · 将灰铃铜印交给洛文':'在渡铃镇向尤恩接取';
  const legacy=state.storyLedger.flatMap(t=>(Array.isArray(t.events)?t.events:[]).filter(Boolean).map(e=>({turn:'旧档',origin:'旅程',events:[{label:e.id,quote:e.quote}]})));
  const list=[...legacy,...state.ledger].reverse().slice(0,120);
  const cards=list.map(r=>'<details class="card"><summary>第 '+esc(r.turn)+' 幕 · '+esc(r.origin)+'　'+esc(r.events.map(e=>e.label).join('、')||'无状态变化')+(r.rejected?.length?' · 有过滤':'')+'</summary>'+
    r.events.map(e=>'<p>'+esc(e.quote||e.label)+'</p>').join('')+(Array.isArray(r.rejected)?r.rejected.map(v=>'<p class="sub">'+esc(v)+'</p>').join(''):'')+'<small class="sub">'+esc(r.id)+'</small></details>').join('');
  open(heading('旅程记录')+'<div class="card stack"><strong>归还灰铃铜印</strong><p>'+quest+'</p><p class="sub">经雾松驿上山 · 磨坊'+(state.clear.includes('mill')?'已平息':'尚未平息')+'</p>'+
    Object.entries(state.quests).map(([k,v])=>'<p>'+esc(k)+' · '+esc(v)+'</p>').join('')+'</div><h3>事件账本</h3><div class="note-list">'+cards+'</div>');
}
