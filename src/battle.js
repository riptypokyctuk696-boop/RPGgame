function makeNora(){return {...WORLD.companion,id:'nora',hp:WORLD.companion.max,mp:4,maxMp:4}}
function applyGrowth(s,show=true){
  const level=Math.min(20,1+Math.floor(s.xp/30));
  const gain=level-s.level;
  if(gain<=0)return;
  s.level=level;
  for(const u of [...s.party,...(s.absentNora?[s.absentNora]:[])]){
    const hp=gain*(u.id==='hero'?5:4);
    u.max+=hp;if(u.hp>0)u.hp+=hp;
    u.maxMp+=gain;u.mp+=gain;
  }
  if(show)append('成长','旅队升至 Lv.'+level+'，生命、法力和招式威力提高。','result');
}
function enemyPlan(b){
  const heavy=b.round%({red_dragon:2,lich:2,minotaur:2,slime:4}[b.id]||3)===0;
  const alive=state.party.filter(p=>p.hp>0);
  const target=b.id==='lich'?alive.slice().sort((a,b)=>a.hp-b.hp)[0]:alive[b.round%alive.length];
  return {heavy,target};
}
function queueEncounter(id,tell=true){
  if(state.narrative||state.reportQueue||!validEncounter(id)||state.pending||state.battle) return;
  if(tell)mark('调查'+WORLD.encounters[id].enemy);
  state.pending=id;
  if(tell) append(place().name,WORLD.encounters[id].start);
}
function beginBattle(){
  if(!state.pending||!validEncounter(state.pending)||state.battle) return;
  if(!state.party.some(p=>p.hp>0)){state.pending=null;notice='请先恢复队伍生命。';save();return}
  const id=state.pending;
  const foe=WORLD.encounters[id];
  state.battle={id,reportId:'battle-'+(++state.battleSequence),placeId:state.place,opening:combatSnapshot(),step:0,lead:state.log.slice(-5),
    enemy:{name:foe.enemy,hp:foe.hp,max:foe.hp},round:1,actor:state.party.findIndex(unit=>unit.hp>0),guard:[],log:['战斗开始。'],events:[],cgUnlocks:[]};
  state.pending=null;
  save(); render(); battleDialog();
}
function battleDialog(){
  const b=state.battle;
  if(!b) return;
  const foe=WORLD.encounters[b.id];
  const actor=state.party[b.actor];
  const partyView=b.result?(state.reports.find(report=>report.id===b.reportId)?.atEnd.party??state.party):state.party;
  const job=WORLD.classes[state.profile.role];
  const plan=b.result?null:enemyPlan(b);
  const actions=b.result
    ? btn('battle-end','回到剧情','primary')
    : '<p class="gold">轮到 '+esc(actor.name)+'</p><div class="row">'+btn('turn:attack','攻击','primary')+btn('turn:skill',(actor.id==='hero'?job.skill:'突进')+' · 2 MP','',actor.mp<2)+btn('turn:guard','防御')+(state.party.some(p=>p!==actor&&p.hp>0)?btn('turn:cover','保护队友'):'')+btn('turn:potion','伤药 · '+state.potions,'quiet',!state.potions||actor.hp===actor.max)+btn('turn:flee','撤退','quiet')+'</div>';
  open(heading(foe.name,b.result?'battle-end':'close')+'<div class="fightfield stack"><div class="row spread"><span class="gold">第 '+b.round+' 回合</span><span class="sub">'+esc(b.result||((plan.heavy?'蓄力重击':'普通攻击')+' → '+plan.target.name))+'</span></div>'+slot(ENEMY_ART[foe.sprite]||foe.art,foe.enemy,'battle-sprite')+hp(b.enemy,true)+'<div class="fighters">'+partyView.map(unit=>'<div class="card">'+hp(unit)+'<small class="sub">'+(unit.hp===0?'倒下':unit.maxMp?'MP '+unit.mp+' / '+unit.maxMp:'巡路剑士')+'</small></div>').join('')+'</div></div><div id="fightlog" class="fightlog" role="log">'+b.log.map(line=>'<div>'+esc(line)+'</div>').join('')+'</div>'+actions.replaceAll('data-action="turn:', 'data-step="'+(b.step||0)+'" data-action="turn:')+'<div class="row">'+btn('undo-battle','撤销上一步','quiet',!battleUndo)+btn('slots','存档管理','quiet')+'</div>');
  $('fightlog').scrollTop=$('fightlog').scrollHeight;
}
function finish(outcome){
  const b=state.battle;
  if(!b||b.result||state.ledger.some(r=>r.id===state.runId+':'+b.reportId))return;
  const foe=WORLD.encounters[b.id];
  const atEnd=combatSnapshot();
  const scene=outcome==='win'?foe.win:outcome==='loss'?foe.loss:'你们离开交战范围，遭遇仍留在原地。';
  b.result={win:'胜利',loss:'败北',flee:'撤退'}[outcome];
  b.log.push('战斗'+b.result+'。');
  if(outcome==='win'){
    state.wins++;
    state.clear.push(b.id);
    state.xp+=foe.xp;
    append('战斗胜利',foe.win+'（经验 +'+foe.xp+'）','result');
    applyGrowth(state);
    if(state.wins===1) unlock('win1');
  }
  if(outcome==='loss'){
    append('战斗败北',foe.loss,'result');
    if(foe.fallCG&&state.party.some(u=>u.id==='nora'&&u.hp===0)&&b.opening?.party?.some(u=>u.id==='nora'&&u.hp>0))unlock(foe.fallCG);
    arrive('town');
    recover();
  }
  if(outcome==='flee') append('撤退',scene,'result');
  archiveBattle(b,outcome,scene,atEnd,outcome==='win'?foe.xp:0);
  const report=state.reports.at(-1);
  const label=foe.enemy+' · '+b.result+' · 经验 +'+report.xp;
  receipt(state.runId+':'+report.id,'战斗结算',[{label,quote:scene,xp:report.xp,cg:b.cgUnlocks,items:b.events.filter(e=>e.kind==='item')}]);
  remember(state,'经历',label+'。'+scene);
}
function huntMenu(ids,disabled){
  const optional=ids.filter(id=>WORLD.encounters[id].optional);
  if(!optional.length) return '';
  return '<details class="hunts" '+(state.pending?'':'open')+'><summary>附近的魔物 · '+optional.length+'</summary><div class="row">'+optional.map(id=>btn('encounter:'+id,WORLD.encounters[id].enemy,'quiet',disabled)).join('')+'</div></details>';
}
function combatSnapshot(){
  return {party:state.party.map(({id,name,hp,max,mp,maxMp})=>({id,name,hp,max,mp,maxMp})),potions:state.potions};
}
function recordTurn(b,event){
  b.events??=[];
  b.events.push({round:b.round,...event});
  if(b.events.length>60) b.events.shift();
  if(b.log.length>120) b.log.shift();
}
function archiveBattle(b,outcome,scene,atEnd,xp){
  const foe=WORLD.encounters[b.id];
  const report={
    lead:b.lead||[],level:state.level,id:b.reportId??'battle-'+(++state.battleSequence),
    encounter:{id:b.id,title:foe.name,enemy:foe.enemy},
    startingPlace:WORLD.places[b.placeId??foe.place??({mill:'forest',slime:'marsh',armor:'tower'}[b.id])??state.place].name,
    destination:place().name,
    outcome,result:b.result,rounds:b.round,
    before:b.opening??null,atEnd,after:combatSnapshot(),
    enemy:{name:b.enemy.name,hp:b.enemy.hp,max:b.enemy.max},
    xp,cg:(b.cgUnlocks??[]).map(id=>WORLD.cgs[id].title),
    events:b.events??[],scene
  };
  b.reportId=report.id;
  state.reports.push(report);
  if(state.reports.length>20) state.reports.shift();
}
function currentReport(){
  return state.reports.find(report=>report.id===state.reportQueue);
}
function pendingReportCard(){
  if(!currentReport()) return '';
  return '<div class="card row spread"><strong>'+(busy?'AI 正在续写战后剧情…':'战报已保存，可续写战后剧情')+'</strong><div class="row">'+btn('report-retry','发送战报','primary',busy||!api.url||!api.model)+btn('report-skip','继续离线','quiet',busy)+'</div></div>';
}
function reportsDialog(){
  const reports=[...state.reports].reverse();
  open(heading('战报')+'<div class="stack reports">'+reports.map(report=>{
    const party=report.atEnd.party.map(unit=>esc(unit.name)+' '+unit.hp+'/'+unit.max+' HP'+(unit.maxMp?' · '+unit.mp+'/'+unit.maxMp+' MP':'')).join('　');
    const items=report.before?' · 伤药消耗 '+(report.before.potions-report.atEnd.potions):'';
    const cg=report.cg.length?'<p class="sub">CG · '+esc(report.cg.join('、'))+'</p>':'';
    return '<details class="card"><summary>'+esc(report.encounter.enemy)+' · '+esc(report.result)+' · '+report.rounds+' 回合</summary><p>'+esc(report.scene)+'</p><p class="sub">'+party+'</p><p class="sub">经验 +'+report.xp+items+'</p>'+cg+'</details>';
  }).join('')+'</div>');
}
function leaveBattle(){
  const b=state.battle;
  if(!b?.result||busy) return;
  state.reportQueue=api.url&&api.model&&state.reports.some(report=>report.id===b.reportId)?b.reportId:null;
  battleUndo=null;state.battle=null;
  notice='';
  save();
  close();
  if(state.reportQueue) return continueBattleStory();
  render();
}
async function continueBattleStory(){
  const report=currentReport();
  if(!report||busy||state.narrative||!api.url||!api.model) return;
  notice='';
  busy=true;
  render();
  try{
    const context=await contextFor(report.encounter.enemy+' '+report.scene);
    const {story}=await writeProse('battle',{context,player:state.profile,npc:place().npc,battle:report});
    mark('战后续写','battle');
    stageNarrative('battle',story);
    await extractNarrative();
  }catch(error){
    notice=(error.message||'战后续写失败。')+' 战果已保存，可以重试发送或继续离线。';
  }finally{
    busy=false;
    render();
  }
}
function recover(){
  for(const unit of state.party){
    unit.hp=unit.max;
    unit.mp=unit.maxMp;
  }
}
function takeTurn(action,step){
  const b=state.battle;
  if(!b||b.result||busy||(step!=null&&Number(step)!==(b.step||0)))return;
  const actor=state.party[b.actor];
  if(!actor||actor.hp<=0||!['attack','skill','potion','cover','guard','flee'].includes(action))return;
  if(action==='skill'&&actor.mp<2||action==='potion'&&(!state.potions||actor.hp===actor.max)||action==='cover'&&!state.party.some(u=>u!==actor&&u.hp>0))return;
  mark(actor.name+'行动','combat');
  b.step=(b.step||0)+1;
  const job=WORLD.classes[state.profile.role];
  if(action==='flee'){
    recordTurn(b,{kind:'retreat',actor:actor.name});
    finish('flee');
  }else if(action==='attack'||action==='skill'){
    const skill=action==='skill';
    const isHero=actor.id==='hero';
    if(skill){
      if(actor.mp<2) return;
      actor.mp-=2;
    }
    let power=(isHero?(skill?job.power:job.attack):(skill?12:8))+state.level-1;
    if(['stone_golem','armor'].includes(b.id)&&!skill)power=Math.ceil(power*.65);
    if(b.id==='red_dragon'&&skill&&isHero&&state.profile.role==='rune')power=Math.ceil(power*.6);
    const damage=Math.min(power,b.enemy.hp);
    b.enemy.hp-=damage;
    const move=skill?(isHero?job.skill:'突进'):'普通攻击';
    recordTurn(b,{kind:'strike',actor:actor.name,target:b.enemy.name,move,damage,mpSpent:skill?2:0,knockedOut:b.enemy.hp===0});
    b.log.push(actor.name+'使出'+move+'，造成 '+damage+' 点伤害。');
  }else if(action==='cover'){
    const other=state.party.find(u=>u!==actor&&u.hp>0);
    b.cover={actor:actor.id,target:other.id};
    recordTurn(b,{kind:'cover',actor:actor.name,target:other.name});
    b.log.push(actor.name+'挡在'+other.name+'身前。');
  }else if(action==='guard'){
    b.guard.push(actor.id);
    recordTurn(b,{kind:'guard',actor:actor.name});
    b.log.push(actor.name+'架起防御。');
  }else if(action==='potion'){
    if(!state.potions||actor.hp===actor.max) return;
    state.potions--;
    const heal=Math.min(20,actor.max-actor.hp);
    actor.hp+=heal;
    recordTurn(b,{kind:'item',actor:actor.name,item:'伤药',count:1,heal});
    b.log.push(actor.name+'使用伤药，恢复 '+heal+' 点生命。');
  }else return;
  if(!b.result){
    if(b.enemy.hp===0) finish('win');
    else{
      const next=state.party.findIndex((unit,index)=>index>b.actor&&unit.hp>0);
      if(next!==-1) b.actor=next;
      else{
        enemyTurn(b);
        b.actor=state.party.findIndex(unit=>unit.hp>0);
        if(b.actor===-1) finish('loss');
        else{b.round++;b.guard=[];b.cover=null}
      }
    }
  }
  receipt(state.runId+':'+b.reportId+':step:'+b.step,'战斗行动',[{label:actor.name+' · '+({attack:'攻击',skill:'技能',guard:'防御',cover:'保护',potion:'伤药',flee:'撤退'})[action],round:b.round}]);
  save(); render(); battleDialog();
}
function enemyTurn(b){
  const e=WORLD.encounters[b.id];
  let {heavy,target}=enemyPlan(b);
  const protector=b.cover?.target===target.id&&state.party.find(u=>u.id===b.cover.actor&&u.hp>0);
  if(protector){b.log.push(protector.name+'替'+target.name+'承受了攻击。');target=protector}
  const raw=heavy?e.windup:e.attack;
  const guarded=b.guard.includes(target.id)||!!protector;
  const damage=Math.min(target.hp,guarded?Math.ceil(raw/2):raw);
  target.hp-=damage;
  recordTurn(b,{kind:'strike',actor:e.enemy,target:target.name,move:heavy?'蓄力重击':'普通攻击',damage,guarded,knockedOut:target.hp===0});
  b.log.push(e.enemy+'击中'+target.name+'，造成 '+damage+' 点伤害'+(guarded?'（防御减伤）':'')+'。');
  if(target.hp===0){
    b.log.push(target.name+'倒下了。');

  }
}
