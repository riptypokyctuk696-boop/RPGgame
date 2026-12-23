const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
async function exercise(){
  await ready;
  const check=(ok,msg)=>{if(!ok)throw Error(msg)};
  if(sessionStorage.tested){
    check(state.archive.at(-1).text.length===6300000&&state.profile.name==='小舟','刷新读档');
    check((await slots()).length>=1,'手动档');
    document.body.textContent='PASS · IndexedDB 630 万字、刷新、战斗回滚、手动档、导入与语义结算';return;
  }
  const click=async action=>{
    const el=(modal.open?modal:document).querySelector('[data-action="'+action+'"]');
    check(el&&!el.disabled,action);el.click();
    for(let i=0;i<200&&busy;i++)await new Promise(r=>setTimeout(r,30));
    check(!busy,'超时');
  };
  const fill=(id,v)=>{const el=$(id);el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}))};
  const quote='你接过尤恩手里的铜印。';
  globalThis.fetch=async(url,{body})=>{
    const packet=JSON.parse(body).model==='event'?{events:[{type:'scene',id:'seal',quote}]}:{story:quote+'风'.repeat(830),startPlace:'town'};
    return {ok:true,json:async()=>({choices:[{message:{content:JSON.stringify(packet)}}]})};
  };
  await click('settings');fill('api-url','https://api.example/v1');fill('api-model','story');fill('api-token','no-store');
  fill('semantic-url','https://semantic.example/v1');fill('semantic-model','event');
  $('api-form').requestSubmit();
  await click('new');fill('hero-name','小舟');await click('next');await click('next');await click('next');
  check(state.storyFlags.seal&&!localStorage.getItem(API_KEY).includes('no-store'),'语义与配置');
  await click('slots');await click('slot-save');const first=(await slots())[0];check(first,'保存');
  await click('close');await click('move:forest');await click('encounter:mill');await click('fight');
  await click('turn:attack');await click('undo-battle');check(state.battle.step===0,'撤销');
  for(let i=0;i<12&&!state.battle.result;i++)await click('turn:attack');
  await click('battle-end');globalThis.confirm=()=>true;await click('reroll');check(state.wins===1&&state.xp===12,'重复结算');
  await click('slots');await slotAction('slot-import','',new File([first.raw],'test.json'));check((await slots()).length>=2,'导入');
  await click('slot-load:'+first.id);check(state.place==='town'&&state.wins===0&&galleryKeys().includes('win1'),'换档');
  check(database,'IndexedDB');
  state.archive.push({who:'测试',text:'铃'.repeat(6300000)});check(await save(),'大档');
  sessionStorage.tested='yes';location.reload();
}
const page=html.replace('</body>',()=>'<script>('+exercise.toString()+')().catch(e=>document.body.textContent="FAIL "+e.stack)</script></body>');
const server=http.createServer((req,res)=>{
  if(req.url!=='/selftest'){res.writeHead(404);res.end();return}
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});res.end(page);
});
server.listen(0,'127.0.0.1',()=>console.log('http://127.0.0.1:'+server.address().port+'/selftest'));
setTimeout(()=>server.close(),240000);
