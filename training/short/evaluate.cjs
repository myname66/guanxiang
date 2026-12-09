const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const {JSDOM}=require('jsdom');
const base=require('node:path').resolve(__dirname,'../..') + '/';
const dom=new JSDOM(fs.readFileSync(base+'assets/index.html','utf8'),{url:'https://example.test',runScripts:'outside-only'});
const w=dom.window, ctx=dom.getInternalVMContext(),form=w.document.querySelector('#ziwei-topic'),out=form.querySelector('output');
function load(p){vm.runInContext(fs.readFileSync(p,'utf8'),ctx);}
load(base+'assets/ziwei/topic-model.js');
{
load(base+'assets/ziwei/short-model.js');load(base+'assets/ziwei/topic.js');load(base+'assets/ziwei/deepseek-topic.js');
}
const names=Array.from(form.elements.confirmedTopic.options,o=>o.value).slice(1);
const readExamples=fs.readFileSync(base+'training/short/questions.txt','utf8').trim().split('\n').flatMap(row=>{const [name,...texts]=row.split('|');return texts.map(t=>[t,name]);});
const excerpts=JSON.parse(fs.readFileSync(process.argv[2] || '/tmp/gx-short-holdout.json','utf8')).map(([s,i])=>[s,names[i]]);
function evaluate(rows){
 let correct=0, wrong=0, defer=0;
 for(const [str,name] of rows){
   form.elements.excerpt.value=str;form.dispatchEvent(new w.Event('submit',{cancelable:true}));
   if(!out.textContent.startsWith('建议主题：')) defer++;
   else if(out.textContent==='建议主题：'+name)correct++;
   else wrong++;
 }
 return {total:rows.length,correct,wrong,defer};
}
console.log(JSON.stringify({questions:evaluate(readExamples),excerpts:evaluate(excerpts),peakKiB:process.resourceUsage().maxRSS}));
async function check(){

 let sent=0,result='事业',status=200;
 w.fetch=async(url,opts)=>{assert.equal(url,'https://api.deepseek.com/chat/completions');assert.equal(JSON.parse(opts.body).messages[1].content,'换岗位该怎么想');sent++;return {ok:status===200,status,json:async()=>({choices:[{message:{content:result}}]})};};
 const click=async()=>{form.querySelector('[data-deepseek]').click();await new Promise(r=>setImmediate(r));};
 form.elements.excerpt.value='换岗位该怎么想';
 await click();assert.equal(sent,0);form.elements.topicKey.value='local-test-placeholder';
 await click();assert.equal(out.textContent,'DeepSeek 建议：事业');
 result='其他内容';await click();assert.equal(out.textContent,'请直接选择主题。');
 status=401;await click();assert.match(out.textContent,/401/);
 console.log('DeepSeek mock checks passed');
}
check().catch(e=>{console.error(e);process.exitCode=1});
