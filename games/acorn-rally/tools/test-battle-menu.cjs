const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {test}=require('node:test');

// Exercise the real menu and driver selection logic without a graphics context.
function menu(){
  const elements=new Map(),writes=[],starts=[];
  const noop=()=>{};
  const element=key=>{
    if(!elements.has(key))elements.set(key,{
      style:{},dataset:{},addEventListener:noop,focus:noop,prepend:noop,
      replaceChildren:noop,querySelector:()=>null,querySelectorAll:()=>[],
      showModal(){this.open=true},close(){this.open=false}
    });
    return elements.get(key);
  };
  const context=vm.createContext({
    URLSearchParams,console,location:{hash:'',search:''},navigator:{getGamepads:()=>[]},
    requestAnimationFrame:noop,scrollTo:noop,addEventListener:noop,
    document:{querySelector:element,querySelectorAll:()=>[],createElement:element,
      addEventListener:noop,body:element('body')},
    localStorage:{getItem:()=>null,setItem:key=>writes.push(key)},
    AcornSim:require('../race-sim.js'),AcornHazards:require('../hazards.js'),
    KartViewer:{stop:noop,loadModels:async()=>{},loadRaceGraphics:async()=>({})},
    AcornRace:{start:options=>starts.push(options),stop:noop}
  });
  context.window=context;
  for(const file of ['data.js','tracks-expansion.js','rally-course-scores.js','rally-music.js','championship.js','local-grid.js','app.js']){
    vm.runInContext(fs.readFileSync(path.join(__dirname,'..',file),'utf8'),context,{filename:file});
  }
  return {element,writes,starts,run:code=>vm.runInContext(code,context)};
}

test('bonus circuits launch from the hub and retain their own records without changing cup unlocks',async()=>{
  for(const [id,name] of [[21,'Crownring Speedway'],[22,'Emberdeep Tunnels']]){
    const {element,starts,run}=menu();
    assert.match(element('#main').innerHTML,new RegExp('data-new-track="'+id+'"'));
    assert.equal(run('tracks['+id+'].name'),name);
    assert.equal(run('AcornCourseScores['+id+'].bars.length'),16);
    assert.equal(run('cups.flatMap(c=>c.tracks).length'),20);
    assert.equal(run('cups.some(c=>c.tracks.includes('+id+'))'),false);
    run('chooseTrack('+id+');confirmGridDriver()');
    await new Promise(setImmediate);
    assert.equal(starts[0].trackIndex,id);
    assert.equal(starts[0].mode,'race');
    assert.equal(run(`championship.recordUltimate({mode:'race',trackIndex:${id},difficulty:'ultimate',
      driverIndex:0,standings:[{human:true,position:1,time:80,driverIndex:0},{human:false}]})`),false);
    assert.equal(run('championship.hasUltimateWin('+id+')'),true);
    assert.equal(run('championship.rewardProgress(championship.angelDriver)'),'0/20 Ultimate wins');
    assert.equal(run('championship.isDriverAvailable(championship.wolfDriver)'),false);
    run('updateResults({trackIndex:'+id+',cc:100,bestLap:52.25});showRecords()');
    assert.match(element('#main').innerHTML,new RegExp(name+'.*?Ultimate win.*?0:52.250'));
  }
});

test('solo battle, results and quick rematch stay separate from race progress',async()=>{
  const {element,writes,starts,run}=menu();
  assert.match(element('#main').innerHTML,/data-setup="battle"/);
  run("setup('battle')");
  assert.doesNotMatch(element('#dialogContent').innerHTML,/data-laps|data-setup-track/);
  run("beginDriverSelect('battle',true);confirmGridDriver()");
  await new Promise(setImmediate);
  assert.equal(starts[0].mode,'battle');
  assert.equal(starts[0].gridSize,8);
  assert.equal(starts[0].players,1);
  const before=writes.length;
  starts[0].onFinish({winner:1,time:61,racers:[
    {seat:0,place:2,driverIndex:0,name:'Nib',hits:2,balloons:0},
    {seat:1,place:1,driverIndex:1,name:'Bristle',hits:3,balloons:1}
  ]});
  assert.match(element('#dialogContent').innerHTML,/Bristle wins!/);
  assert.deepEqual(writes.slice(before),[]);
  run('rematch()');
  await new Promise(setImmediate);
  assert.equal(starts[1].mode,'battle');
});

test('four local drivers can fill the arena with no bots and keep input assignments',async()=>{
  const {element,starts,run}=menu();
  run("players=4;battleSize=2;setup('battle')");
  assert.match(element('#dialogContent').innerHTML,/Local players only/);
  run("beginDriverSelect('battle',true);for(let i=0;i<4;i++)localConfirm(i)");
  assert.match(element('#main').innerHTML,/Start battle/);
  run('confirmGridDriver()');
  await new Promise(setImmediate);
  assert.equal(starts[0].players,4);
  assert.equal(starts[0].gridSize,4);
  assert.equal(starts[0].padSeats.length,4);
});

