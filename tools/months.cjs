const [input,output]=process.argv.slice(2);
if (!input || !output) throw Error('Usage: node months.cjs SOURCE_DIR OUTPUT_DIR');
require('fs').mkdirSync(output,{recursive:true});
const fs=require('fs'),{spawn}=require('child_process'),{once}=require('events'),{createInterface}=require('readline');
(async()=>{for(let y=1950;y<=2026;y++){
const proc=spawn('zstd',['--long=27','-dc',input+'/year-'+y+'.jsonl.zst']);const end=once(proc,'close');
let month='',lines,rows,ids;
function flush(){if(month)fs.writeFileSync(output+'/'+month+'.js','window.gxReadingMonth('+JSON.stringify(month)+','+JSON.stringify(lines)+','+JSON.stringify(rows)+');');}
for await(const line of createInterface({input:proc.stdout,crlfDelay:Infinity})){
const r=JSON.parse(line),m=r.k.slice(0,7);
if(m!==month){flush();month=m;lines=[];rows={};ids=new Map();}
const fields={};for(const [key,body] of Object.entries(r.c))fields[key]=body.split('\n').map(t=>{if(!ids.has(t)){ids.set(t,lines.length);lines.push(t);}return ids.get(t)});
rows[r.k]=fields;
}if((await end)[0])throw Error(y);flush(); console.log(y);
}})().catch(e=>{console.error(e);process.exitCode=1});
