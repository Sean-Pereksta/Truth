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
  const scenery=html.indexOf('src="speedway-world.js');
  assert.ok(scenery>=0&&scenery<html.indexOf('src="expansion-world.js'));
  assert.ok(files.get('speedway-world.js')?.length);
  const textures=new TextDecoder().decode(files.get('file-textures-current.js'));
  assert.ok(textures.includes("art/rally-materials.webp"));
  const sky=html.indexOf('src="cloud-world.js');
  assert.ok(sky>=0&&sky<html.indexOf('src="expansion-world.js'));
  assert.ok(files.get('cloud-world.js')?.length);
  for(const id of [13,14,15,16,17,18,19,23])
    assert.ok(files.has('art/course-'+id+'.webp'), 'missing menu tile '+id);
  for(const name of ['cloud-day','cloud-night','road-23'])
    assert.ok(textures.includes('art/'+name+'.webp'), 'missing offline texture '+name);
  for(const id of [21,22]){
    assert.ok(files.has('art/course-'+id+'.webp'));
    assert.ok(textures.includes('art/horizon-'+id+'.webp'));
  }
  for(const file of ['battle-sim.js','battle-world.js','battle-hud.js']){
    assert.ok(files.get(file)?.length);
    const at=html.indexOf('src="'+file);
    assert.ok(at>html.indexOf('src="race-world.js')&&at<html.indexOf('src="race.js'));
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
