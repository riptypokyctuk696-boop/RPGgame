async function scenarios(check){
  const reset=(start='town',role='sword',companion=true)=>{
    profile={name:'小舟',role,companion,opening:'',background:''};
    newGame({start,story:'风过渡口。'});commitNarrative(state.narrative,[]);
  };
  profile.name='阿铃';await generateOpening();check(state.place==='town'&&!state.narrative,'离线开场');
  move('tower');check(state.place==='town','不可跳过地图');
  move('forest');check(state.place==='forest'&&restore()&&state.place==='town','移动撤回');
  append('邮差','远处的星盘落在荒原。');
  for(let i=0;i<180;i++)append('路人','重复 '+i);
  check(recall('荒原星盘').originals.some(r=>r.text.includes('星盘')),'原文召回');
  for(let i=0;i<14;i++){mark('动作');state.coins++;append('甲','新记录');localReceipt('钱')}
  install(decodeSave(JSON.stringify(bundle())));
  check(historyPoints.length===12,'检查点上限');
  for(let i=0;i<12;i++)if(!restore())throw Error('无法回滚');
  check(!restore()&&state.coins===2&&state.log.length===160&&state.archive.length===184&&state.ledger.length===3,'连续回滚');
  reset();const old=copy(state);delete old.ledger;delete old.memory;
  old.receipts=[{id:'story-1',kind:'narrative'}];old.facts=[{quote:'明早在塔下相会'}];old.checkpoints=[];
  install(decodeSave(JSON.stringify({format:'ashbell-save',version:2,data:old})));
  check(state.ledger.length===1&&state.memory.some(x=>x.text.includes('塔下')),'旧档收据与约定');
  let rejected=false;try{decodeSave(JSON.stringify({...state,xp:-3}))}catch{rejected=true}
  check(rejected,'非法存档');
  reset();remember(state,'地点','北门岗哨');
  api={embedUrl:'https://vectors.example',embedModel:'small',embedKey:'vector-only',key:'never-send'};
  let calls=0,headersOK=true,cached=false;
  fetch=async(url,{headers,body})=>{
    headersOK&&=headers.Authorization==='Bearer vector-only'&&url==='https://vectors.example/embeddings';
    const {input}=JSON.parse(body);if(++calls===2)cached=input.length===1;
    return {ok:true,json:async()=>({data:input.map((t,index)=>({index,embedding:[...Array(500).fill(0),1]})).reverse()})};
  };
  const v=await queryVector('城外');check(cosine(v,state.memory[0].vector)===1,'全维向量与批次乱序');
  check(await queryVector('城外')&&cached&&headersOK,'向量缓存与密钥隔离');
  check(!JSON.stringify(recall('北门',v)).includes('vectorModel'),'向量不进提示词');
  api.embedUrl='https://elsewhere.example';fetch=async()=>({ok:false,status:401});
  check(!await queryVector('城外')&&recall('北门').facts.length,'向量失败降级');
  check(!JSON.stringify(bundle()).includes('vector-only'),'密钥不进存档');
  reset();api={url:'https://primary.example',model:'main',semanticUrl:'https://secondary.example',semanticModel:'extract'};
  const quote='你接过尤恩递来的铜印。';stageNarrative('action',quote+'诺菈和你约定明早在渡口见面。','接印');
  const turn=state.narrative;
  let n=0;
  fetch=async(url,opts)=>{
    if(url!=='https://secondary.example/chat/completions'||JSON.parse(opts.body).model!=='extract')throw Error('路由错误');
    const content=['bad','{"events":[]}','{"events":[]}'][n++];
    return {ok:true,json:async()=>({choices:[{message:{content}}]})};
  };
  await retryExtraction();check(state.storyFlags.seal&&n===3&&state.ledger.length===2,'语义修复复核及铜印补漏');
  check(!commitNarrative(turn,[])&&state.memory.some(m=>m.text.includes('渡口')),'幂等与约定');
  reset();stageNarrative('action','如果你接过铜印。','试探');
  fetch=async()=>{throw Error('offline')};await retryExtraction();check(state.narrative&&!state.storyFlags.seal,'断线保留正文');
  fetch=async()=>({ok:true,json:async()=>({choices:[{message:{content:'{"events":[]}'}}]})});
  await retryExtraction();check(!state.narrative&&!state.storyFlags.seal,'重试与假设语气');
  api={};reset('forest');queueEncounter('mill');beginBattle();state.party[0].hp-=10;takeTurn('potion',0);takeTurn('potion',0);
  check(state.potions===1&&restore('battle')&&state.potions===2,'战斗幂等和撤回');
  state.battle.enemy.hp=1;takeTurn('attack');finish('win');
  check(state.wins===1&&state.reports.length===1&&state.xp===12,'战果幂等');
  check(restore('battle')&&state.wins===0&&!state.gallery.includes('win1'),'战果回滚');
  let count=0;
  for(const [id,foe] of Object.entries(WORLD.encounters))for(const role of Object.keys(WORLD.classes))for(const companion of [true,false]){
    const placeId=Object.keys(WORLD.places).find(k=>WORLD.places[k].encounters?.includes(id));
    reset(placeId,role,companion);if(placeId==='tower'){state.place='tower';state.storyFlags.seal=true;state.clear.push('mill')}
    queueEncounter(id);beginBattle();
    for(let i=0;i<80&&!state.battle.result;i++)takeTurn('attack');
    if(!state.battle.result||state.reports.length!==1)throw Error('战斗未结算 '+id);
    decodeSave(JSON.stringify(bundle()));count++;
  }
  check(count===108,'108 组战斗');
}