const fs=require('fs'), vm=require('vm'),readline=require('readline'),{spawn}=require('child_process'),{once}=require('events');
const base=__dirname+'/';
const context=vm.createContext({window:{}});
vm.runInContext(fs.readFileSync(base+'short-model.js','utf8'),context);
const model=context.window.GuanxiangShortModel;
const ids=new Map(model.vocabulary.map((word,i)=>[word,i]));
function independent(body) {
  const scores=Array(13).fill(0);
  for(const line of body.split('\n')){
    const text=line.replace(/[^一-鿿]/g,'').slice(0,45);
    if(text.length<8)continue;
    const features=new Set();
    for(let j=0;j<text.length;j++) for(const word of [text[j],text.slice(j,j+2)]) if(ids.has(word))features.add(ids.get(word));
    for(let i=0;i<13;i++){scores[i]+=model.bias[i];for(const id of features)scores[i]+=model.weights[i][id];}
  }
  return scores.indexOf(Math.max(...scores));
}
(async()=>{
const topics=JSON.parse(fs.readFileSync(base+'v4-topic-model.json')).topics;
const counts=topics.map(()=>[0,0]);
let state=159796;function random(){state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;}
for(const year of [2025,2026]){
 const pool=topics.map(()=>[]),seen=topics.map(()=>0);
 const p=spawn('zstd',['--long=27','-dc',base+'year-'+year+'.jsonl.zst']);const end=once(p,'close');
 for await(const line of readline.createInterface({input:p.stdout,crlfDelay:Infinity})){
   const row=JSON.parse(line);
   for(const [i,key] of topics.entries()){
    if(!row.c[key])continue;
    seen[i]++;
    const j=seen[i]<=100?seen[i]-1:Math.floor(random()*seen[i]);
    if(j<100)pool[i][j]=row.c[key];
   }
 }
 if((await end)[0])throw Error(year);
 for(const [i,items] of pool.entries())for(const body of items){counts[i][1]++; if(independent(body)===i)counts[i][0]++;}
}
console.log(JSON.stringify(counts));
})().catch(e=>{console.error(e);process.exitCode=1});
