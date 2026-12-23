// 仅显式运行时调用供应商，可能产生费用。用户真实存档不参与测试。
const run=require('./engine.test.cjs');
if(!process.env.DEEPSEEK_API_KEY)throw Error('请在环境变量中设置 DEEPSEEK_API_KEY');
async function live(){
  await ready;
  api={url:'https://api.deepseek.com',model:'deepseek-flash',semanticUrl:'https://api.deepseek.com',semanticModel:'deepseek-v4-pro'};
  profile.name='小舟';profile.opening='渡铃镇渡口，诺菈在等我，先聊天，不战斗。';
  await generateOpening();
  check(state&&!state.narrative&&state.archive.length,notice||'正文与语义结算');
  newGame({start:'town',story:'你站在渡铃镇的邮局门口，邮差尤恩举起铜印。'});
  commitNarrative(state.narrative,[]);
  stageNarrative('action','你接过尤恩递来的铜印。诺菈和你约定明早在渡口见面。','接下委托');
  await retryExtraction();
  check(!state.narrative&&state.storyFlags.seal&&state.memory.some(m=>m.text.includes('渡口')),notice||'铜印与约定');
  if(globalThis.process.env.EMBED_URL&&process.env.EMBED_MODEL){
    api.embedUrl=process.env.EMBED_URL;api.embedModel=process.env.EMBED_MODEL;
    check(await queryVector('渡口的约定')&&state.memory.some(m=>m.vector),'向量接口');
  }else console.log('SKIP 未配置独立向量接口');
}
run('return ('+live.toString()+')()',async(url,options)=>{
  const chat=url==='https://api.deepseek.com/chat/completions';
  const key=chat?process.env.DEEPSEEK_API_KEY:process.env.EMBED_KEY;
  if(!chat&&(!process.env.EMBED_URL||!url.endsWith('/embeddings')||new URL(url).origin!==new URL(process.env.EMBED_URL).origin))throw Error('意外的接口');
  if(key)options.headers.Authorization='Bearer '+key;
  const r=await fetch(url,options);
  console.log('HTTP',r.status,JSON.parse(options.body).model);return r;
}).catch(e=>{console.error(e.message);process.exitCode=1});
