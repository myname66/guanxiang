'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {spawn} = require('node:child_process');
const {once} = require('node:events');
const {createInterface} = require('node:readline');

const [source,modelPath,out] = process.argv.slice(2);
const manifest = JSON.parse(fs.readFileSync(path.join(source,'MANIFEST.json')));
const model = JSON.parse(fs.readFileSync(modelPath));
const topics = manifest.topics;
if (model.contentVersion !== manifest.contentVersion || String(model.topics)!==String(topics)) throw Error('model mismatch');
const marginMin = 2303;
const weights = model.weights;
function classify(text,phase) {
  const scores = Array(topics.length).fill(0);
  for(let i=0;i<64;i++){
    const pos=Math.floor((i+phase)*(text.length-1)/64);
    const bucket=(text.charCodeAt(pos)*127+text.charCodeAt(pos+1))%model.buckets;
    for(let j=0;j<scores.length;j++) scores[j]+=weights[j][bucket];
  }
  const best=scores.indexOf(Math.max(...scores));
  const top=scores[best];
  scores[best]=-Infinity;
  return [best,top-Math.max(...scores)];
}
function select(text,label){
  const paragraphs=text.split('\n').map(x=>x.trim()).filter(line=>
    line && !/^[#*>\[]|天[纪紀]|倪[师師海]|[「」『』“”"‘’]|\d{1,2}[:：]\d{2}/.test(line));
  const body=paragraphs.join('\n');
  const han=body.replace(/[^一-鿿]/g,'');
  if(han.length<128) return ['too_short',''];
  for(const phase of [0,0.5]){
    const [best,margin]=classify(han,phase);
    if(best!==label) return ['different_label',''];
    if(margin<marginMin) return ['low_margin',''];
  }
  return ['kept',body];
}
async function year(file){
  const name='year-'+file.year+'.jsonl.zst';
  const input=path.join(source,name);
  const hash=crypto.createHash('sha256').update(fs.readFileSync(input)).digest('hex');
  if(hash!==file.sha256) throw Error('bad source '+name);
  const dst=path.join(out,name);
  const reader=spawn('zstd',['--long=27','-dc',input],{stdio:['ignore','pipe','inherit']});
  const writer=spawn('zstd',['-q','-f','-3','--long=27','-o',dst+'.tmp'],{stdio:['pipe','inherit','inherit']});
  const readerDone=once(reader,'close'), writerDone=once(writer,'close');
  let charts=0,readings=0,bytes=0;
  const stats={kept:0,different_label:0,too_short:0,low_margin:0};
  const counts=topics.map(()=>0);
  reader.stdout.on('data',b=>{bytes+=b.length});
  for await(const line of createInterface({input:reader.stdout,crlfDelay:Infinity})){
    const row=JSON.parse(line), c={};charts++;
    for(const [i,key] of topics.entries()){
      const [reason,body]=select(row.c[key],i);
      stats[reason]++;readings++;
      if(reason==='kept'){c[key]=body;counts[i]++;}
    }
    if(Object.keys(c).length && !writer.stdin.write(JSON.stringify({k:row.k,c})+'\n')) await once(writer.stdin,'drain');
  }
  writer.stdin.end();
  if((await readerDone)[0] || (await writerDone)[0] || charts!==file.charts || readings!==file.readings || bytes!==file.rawBytes) throw Error('bad shard '+name);
  fs.renameSync(dst+'.tmp',dst);
  const entry={year:file.year,charts,bytes,readings,stats,counts,sha256:crypto.createHash('sha256').update(fs.readFileSync(dst)).digest('hex')};
  fs.writeFileSync(dst+'.stats',JSON.stringify(entry));
  console.log(file.year,stats.kept,readings);
}
(async()=>{for(const file of manifest.files) await year(file);})().catch(e=>{console.error(e);process.exitCode=1;});
