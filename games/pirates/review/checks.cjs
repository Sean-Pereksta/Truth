'use strict'
// Exercise one WebGL profile at a time and finish the remaining checks even
// if a single case fails. A failed case still gives the suite a nonzero exit.
const path=require('node:path')
const {spawnSync}=require('node:child_process')
const [save='fixture.json',...only]=process.argv.slice(2)
const cases=['coast','water-view','cloth','harbor','resolution','command','travel','chart-size','menus','campaign-save','stance','quick','scope','dispatch-start','approach','helm-actions','seats','voyage','roster','inputs','signals','dispatch','retire','masks','combined','silhouettes','helm']
const failed=[]
for(const name of only.length?only:cases){
 if(!cases.includes(name))throw Error('Unknown case '+name)
 const begin=Date.now()
 console.log('Running',name)
 const result=spawnSync(process.execPath,[path.join(__dirname,name+'.cjs'),save],{stdio:'inherit',timeout:240000})
 if(result.error)console.error(result.error)
 console.log(result.status===0?'PASS':'FAIL',name,((Date.now()-begin)/1000).toFixed(1)+'s')
 if(result.status!==0)failed.push(name)
}
if(failed.length){
 console.error('Failed cases',failed.join(', '))
 process.exitCode=1
}
