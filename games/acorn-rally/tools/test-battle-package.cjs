'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {releaseContent}=require('../pc-download.js');
// Exercise the PC source overlay without downloading the runtime or artwork.
(async()=>{
  const files=await releaseContent(async name=>new Blob([
    /\.(html|js|css)$/.test(name)?fs.readFileSync(path.join(__dirname,'..',name)):'asset'
  ]));
  const html=new TextDecoder().decode(files.get('index.html'));
  assert.match(html,/file-textures-current\.js/);
  assert.doesNotMatch(html,/src="pc-download\.js/);
  for(const file of ['battle-sim.js','battle-world.js','battle-hud.js']){
    assert.ok(files.get(file)?.length);
    const at=html.indexOf('src="'+file);
    assert.ok(at>html.indexOf('src="race-world.js')&&at<html.indexOf('src="race.js'));
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
