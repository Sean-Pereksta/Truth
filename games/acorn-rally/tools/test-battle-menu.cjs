const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {test}=require('node:test');

// Exercise the real menu and driver selection logic without a graphics context.
function menu(saved=new Map()){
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
    localStorage:{getItem:key=>saved.get(key)??null,setItem:(key,value)=>{writes.push(key);saved.set(key,value)}},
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

test('new circuits launch from the hub and retain their own records without changing existing unlocks',async()=>{
  for(const [id,name] of [[21,'Crownring Speedway'],[22,'Emberdeep Tunnels'],[23,'Aurora Cloudfall']]){
    const {element,starts,run}=menu();
    assert.match(element('#main').innerHTML,new RegExp('data-new-track="'+id+'"'));
    assert.equal(run('tracks['+id+'].name'),name);
    assert.equal(run('AcornCourseScores['+id+'].bars.length'),16);
    assert.equal(run('new Set(cups.flatMap(c=>c.tracks)).size'),24);
    assert.equal(run('cups[5].tracks.includes('+id+')'),true);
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

test('the hub, record list and cup itinerary use the new illustrations',()=>{
  const {element,run}=menu();
  const hub=element('#main').innerHTML;
  assert.match(hub,/class="aurora-entry" data-cup="5"/);
  run('showRecords()');
  const records=element('#main').innerHTML;
  for(const i of [13,14,15,16,17,18,19,23]){
    const art='art/course-'+i+'.webp?v=aurora-1';
    assert.ok(hub.includes(art)&&records.includes(art));
    assert.ok(run('cupItinerary(cups.findIndex(c=>c.tracks.includes('+i+')))').includes(art));
  }
  run("cupIndex=5;setup('cup')");
  const setup=element('#dialogContent').innerHTML;
  assert.match(setup,/Aurora Cup/);
  assert.match(setup,/Race 3 reward/);
  assert.match(setup,/Aurora Cloudfall/);
});

test('Aurora Cup resumes after reload, credits Grimoire in round three and saves its own gold',async()=>{
  const saved=new Map();
  let page=menu(saved);
  page.run("cupIndex=5;cpuLevel='ultimate';beginDriverSelect('cup');confirmGridDriver()");
  const standings=Array.from({length:8},(_,i)=>({driverIndex:i,position:i+1,human:i===0,time:100+i}));
  for(const [round,index] of [21,22,20,23].entries()){
    await new Promise(setImmediate);
    const race=page.starts.at(-1);
    assert.equal(race.trackIndex,index);
    assert.equal(race.mode,'cup');
    race.onFinish({trackIndex:index,mode:'cup',difficulty:'ultimate',driverIndex:0,standings,position:1,time:100,bestLap:32});
    if(round===2){
      assert.match(page.element('#dialogContent').innerHTML,/Grimoire the Vile/);
      assert.equal(page.run('driverAvailable(championship.wolfDriver)'),true);
      assert.equal(page.run('driverAvailable(championship.angelDriver)'),false);
    }
    if(round===0){
      page=menu(saved);
      page.run('cupIndex=5;resumeCup()');
    }else if(round<3)page.run('rematch()');
  }
  assert.match(page.element('#dialogContent').innerHTML,/Cup champion/);
  page=menu(saved);
  assert.equal(page.run('championship.goldLevel(5)'),'ultimate');
  assert.equal(page.run('championship.activeRun(5)'),null);
  assert.equal(page.run('championship.qualifyingWins()'),0);
  assert.equal(page.run('championship.rewardProgress(championship.angelDriver)'),'0/20 Ultimate wins');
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

