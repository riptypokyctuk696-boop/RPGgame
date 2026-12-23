function changePage(action){
  if(busy) return;
  if(action==='home'&&!busy){
    screen='home';notice='';draft='';close();render();
  }
  if(action==='resume'&&state){
    screen='game';render();
    if(state.battle) battleDialog();
  }
  if(action==='new'){
    profile={name:'',background:'',role:'sword',companion:true,opening:''};stage=0;screen='wizard';notice='';render();
  }
  if(action==='prev'){
    if(stage>0) stage--;else screen='home';
    notice='';render();
  }
  if(action==='next'){
    if(stage===0&&!profile.name.trim()){showNotice('请输入角色姓名。');$('hero-name').focus();return}
    profile.name=profile.name.trim();
    if(stage===2) generateOpening();else{stage++;notice='';render()}
  }
}
async function apiAction(action){
  if(action==='api-off'){
    api={key:''};
    try{localStorage.removeItem(API_KEY)}catch{}
    close();render();return;
  }
  const status=$('api-status');
  try{
    const config=getApi();
    $('api-form').querySelectorAll('button').forEach(button=>button.disabled=true);
    status.textContent='正在测试…';
    await request(config,[{role:'user',content:'只回复 OK，用于连通性测试。'}]);
    if(config.semanticUrl)await request(semanticConfig(config),[{role:'user',content:'只回复 OK，用于连通性测试。'}]);
    if(config.embedUrl)await embeddings(config,['渡口的约定']);
    status.textContent='已配置的接口均连接成功。';
  }catch(error){status.textContent=error.message}
  finally{if(status.isConnected) $('api-form').querySelectorAll('button').forEach(button=>button.disabled=false)}
}
document.addEventListener('change',event=>{
  if(event.target.id==='save-file'&&event.target.files[0])slotAction('slot-import','',event.target.files[0]);
});
document.addEventListener('input',event=>{
  const field=event.target;
  if(field.id==='hero-name') profile.name=field.value;
  if(field.id==='hero-role') profile.role=field.value;
  if(field.id==='hero-background') profile.background=field.value;
  if(field.id==='hero-opening') profile.opening=field.value;
  if(field.id==='hero-companion') profile.companion=field.checked;
  if(field.id==='action-text') draft=field.value;
});
document.addEventListener('submit',event=>{
  event.preventDefault();
  if(event.target.id==='action-form') advance($('action-text').value);
  if(event.target.id==='api-form'){
    try{
      api=getApi();
      const {key,semanticKey,embedKey,...publicConfig}=api;
      try{localStorage.setItem(API_KEY,JSON.stringify(publicConfig))}catch{}
      close();render();
    }catch(error){$('api-status').textContent=error.message}
  }
});
document.addEventListener('click',event=>{
  const button=event.target.closest('[data-action]');
  if(!button||button.disabled) return;
  const [action,arg]=button.dataset.action.split(':');
  if(['home','resume','new','prev','next'].includes(action)){changePage(action);return}
  if(action==='settings'){if(!busy) settings();return}
  if(action==='close'){close();return}
  if(action==='credits'){credits();return}
  if(action==='api-test'||action==='api-off'){apiAction(action);return}
  if(action==='slots'||action.startsWith('slot-')){slotAction(action,arg);return}
  if(action==='gallery'&&state){gallery();return}
  if(action==='cg'&&state){gallery(arg);return}
  if(screen!=='game') return;
  switch(action){
    case 'mobile': mobile=arg===mobile?'':arg;render();break;
    case 'map': mapDialog();break;
    case 'move': move(arg);break;
    case 'undo':
      if(!busy&&checkpoint&&confirm('回到「'+checkpoint.label+'」之前？此后的剧情和结算会一起撤销。'))restore();break;
    case 'undo-battle':restore('battle');break;
    case 'reroll':
      if(!busy&&checkpoint&&confirm('恢复本回合开始前的状态并重新请求 AI？'))reroll();break;
    case 'memories':memories();break;
    case 'note-save':
      if(!busy){state.notes=$('notes').value.slice(0,1800).split(/\n/).map(s=>s.trim()).filter(Boolean);save();close();render()}break;
    case 'bag':bagDialog();break;
    case 'encounter': queueEncounter(arg);save();render();break;
    case 'suggest': advance(decodeURIComponent(arg));break;
    case 'fight': beginBattle();break;
    case 'battle': battleDialog();break;
    case 'turn': takeTurn(arg,button.dataset.step);break;
    case 'battle-end': leaveBattle(); break;
    case 'report-retry': continueBattleStory(); break;
    case 'report-skip':
      if(state.reportQueue&&!busy){state.reportQueue=null; notice='';save();render()}
      break;
    case 'reports': reportsDialog(); break;
    case 'journal': storyJournal(); break;
    case 'extract-retry': retryExtraction(); break;
    case 'extract-skip':
      if(!busy&&state.narrative){commitNarrative(state.narrative,[]);render()}
      break;
    case 'decline':
      if(state.pending){mark('离开遭遇');state.pending=null;localReceipt('离开遭遇');append('旅人','你退回原来的位置。遭遇仍可再次调查。');save();render()}
      break;
    case 'rest':
      if(state.place==='town'&&!state.pending&&!state.battle&&!state.reportQueue&&!state.narrative&&!busy){mark('旅舍休整');recover();localReceipt('旅舍休整');append('渡铃镇','你在邮局旁的旅舍休整，队伍恢复全部生命和法力。');save();render()}
      break;
  }
});
const ready=boot().then(render);if(!globalThis.indexedDB)render();
