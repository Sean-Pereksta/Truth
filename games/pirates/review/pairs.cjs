'use strict'
// Run both revisions on the same machine. Alternate their order to
// distribute long-term thermal and system load changes between them.
const {execFileSync}=require('node:child_process')
const fs=require('node:fs'),path=require('node:path')
const [save,baseline,prefix='paired',...selection]=process.argv.slice(2)
if(!save||!baseline)throw Error('Usage: node pairs.cjs fixture.json baseline_root [prefix] [scenario ...]')
const cases=selection.length?selection:['giant','battle','harbor','scope','assault','return']
const current=path.resolve(__dirname,'../../..')
for(let i=0;i<3;i++)for(const [index,scenario] of cases.entries()){
 const sides=['before','after']
 if((i+index)%2)sides.reverse()
 for(const side of sides){
  const label=prefix+'-'+side,file=label+'.jsonl'
  if(fs.existsSync(file)){
   const rows=fs.readFileSync(file,'utf8').trim().split(/\r?\n/).filter(Boolean).map(line=>JSON.parse(line))
   if(rows.filter(r=>r.scenario===scenario&&r.seconds===60).length>i)continue
  }
  const env={...process.env,RUNS:'1',SECONDS:'60',PIRATES_ROOT:side==='before'?path.resolve(baseline):current}
  const args=[path.join(__dirname,'pace.cjs'),save,label,scenario]
  const line=execFileSync(process.execPath,args,{env,timeout:260000,encoding:'utf8'})
  const r=JSON.parse(line.trim().split(/\r?\n/).at(-1))
  console.log(new Date().toISOString(),scenario,side,i+1,r.frame,r.over50,r.frames)
 }
}
