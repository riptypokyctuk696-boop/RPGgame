const fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,p),'utf8');
const source=read('../index.html').split('<script>')[1].split('</script>')[0];
function run(code,fetch){
  const nodes={},db=new Map();
  const document={addEventListener(){},getElementById(id){
    return nodes[id]??={addEventListener(){},showModal(){this.open=true},close(){this.open=false}};
  }};
  const localStorage={getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v),removeItem:k=>db.delete(k)};
  const check=(ok,label)=>{if(!ok)throw Error(label);console.log('PASS',label)};
  return new Function('document','localStorage','fetch','check',source+'\n'+code)(document,localStorage,fetch,check);
}
module.exports=run;
if(require.main===module)run(read('scenarios.js')+'\nreturn ready.then(()=>scenarios(check));')
  .catch(e=>{console.error(e);process.exitCode=1});
