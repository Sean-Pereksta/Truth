/* Deployment settings apply to both pilots for the lifetime of an expedition. */
(() => {
  'use strict';
  const difficulties=[
    {id:'scout',name:'Scout',description:'Smaller squads, lighter hits, and more room to recover between boss attacks.',
      wave:.80,hull:.78,damage:.75,packDelay:1.16,live:.82,
      enemyCadence:1.10,alternateStart:3,alternateEvery:4,bossCadence:.96,bossArea:1.04,bossFollowups:0},
    {id:'standard',name:'Standard',description:'Crowded opening rooms and mixed patrols. Bosses add follow-up attacks as the fight escalates.',
      wave:1,hull:1,damage:1,packDelay:1,live:1,
      enemyCadence:.98,alternateStart:1,alternateEvery:3,bossCadence:.84,bossArea:1.14,bossFollowups:1},
    {id:'veteran',name:'Veteran',description:'Larger squads, quicker reinforcements, and wider boss patterns with earlier follow-ups.',
      wave:1.23,hull:1.18,damage:1.18,packDelay:.88,live:1.12,
      enemyCadence:.89,alternateStart:1,alternateEvery:3,bossCadence:.75,bossArea:1.24,bossFollowups:1},
    {id:'nightmare',name:'Nightmare',description:'Dense waves and frequent enemy attack variants. Bosses chain multiple wide attacks.',
      wave:1.48,hull:1.38,damage:1.40,packDelay:.77,live:1.25,
      enemyCadence:.80,alternateStart:1,alternateEvery:2,bossCadence:.66,bossArea:1.34,bossFollowups:2},
    {id:'cataclysm',name:'Cataclysm',description:'The largest waves and fastest reinforcements. Bosses add sweeping follow-ups from the opening phase.',
      wave:1.72,hull:1.50,damage:1.55,packDelay:.68,live:1.40,
      enemyCadence:.72,alternateStart:1,alternateEvery:2,bossCadence:.60,bossArea:1.44,bossFollowups:2}
  ];
  const byId=new Map(difficulties.map(t=>[t.id,t]));
  const difficulty=id=>byId.get(id)||byId.get('standard');
  const gates=[1,2,3,4,5,6,10,15,20,30,50,100].map(id=>({
    id,name:'Gate '+id,description:id===1?'Campaign opening':id<6?'Campaign boss sector':
      id%5===0?'Deep route with a boss sector':'Deep route with field objectives'
  }));
  function normalize(options={}){
    const rawGate=Number(options?.startGate);
    const startGate=Number.isSafeInteger(rawGate)&&rawGate>=1?rawGate:1;
    const rawRegion=options?.startRegion;
    const region=typeof rawRegion==='string'&&/^\d+$/.test(rawRegion)||typeof rawRegion==='number'?Number(rawRegion):-1;
    const startRegion=Number.isInteger(region)&&region>=0&&region<(window.World?.maps.length||0)?region:'auto';
    return {difficulty:difficulty(options?.difficulty).id,startGate,startRegion};
  }
  function start(g,options={}){
    const settings=normalize(options);
    Object.assign(g,settings);
    g.stage=settings.startGate;
    const fixed=settings.startRegion!=='auto';
    if(g.stage<=5&&g.expeditionMode!=='endless'){
      g.mapId=fixed?settings.startRegion:g.stage-1;g.route=null;
      return settings;
    }
    // Roll the usual modifier and reward at the selected depth. A fixed biome
    // draws its objective from the same regional catalogue as later route cards.
    const route=g.route||Progress.routes(g)[0];
    g.route=route;
    if(fixed&&route.mapId!==settings.startRegion){
      const mapId=settings.startRegion,[name,desc,threat,objectives]=Progress.routeMaps[mapId];
      g.route={...route,mapId,name,desc,threat,objective:objectives[Math.floor(g.rng()*objectives.length)]};
    }
    g.mapId=g.route.mapId;
    return settings;
  }
  window.ExpeditionRules={
    difficulties,gates,difficulty,normalize,start,
    get regions(){
      const regions=(window.World?.maps||[]).map((m,id)=>({id,name:m.name,description:m.desc}));
      return [{id:'auto',name:'Automatic',description:'Follow the campaign or roll an endless route.'},...regions];
    }
  };
})();
