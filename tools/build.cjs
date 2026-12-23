const fs=require('node:fs'),path=require('node:path');
process.chdir(path.resolve(__dirname,'..'));
const read=p=>fs.readFileSync(p,'utf8').replace(/\r\n/g,'\n');
function build(read){
  const source=read('index.html').split('\n');
  const media=prefix=>{
    const line=source.find(l=>l.startsWith(prefix));
    if(!line||line.length<100000)throw Error('内嵌素材缺失 '+prefix);
    return line;
  };
  const modules=['world','storage','persistence','memory','events','battle','api','ui','controls'];
  const js=modules.map(m=>'// ---- '+m+' ----\n'+read('src/'+m+'.js')).join('\n');
  new Function(js);
  if(/<\/script/i.test(js))throw Error('脚本结束标签未转义');
  return read('src/template.html')
    .replace('/* COVER */',()=>media('.title-screen::before{background-image:'))
    .replace('/* PROGRAM */',()=>["'use strict';",media('const ENEMY_ART ='),media('const NORA_ART ='),media('const CG_VIDEOS ='),js].join('\n'));
}
const html=build(read);
if(process.argv.includes('--check')){
  if(html!==read('index.html'))throw Error('请先运行 node tools/build.cjs');
}else fs.writeFileSync('index.html',html);
