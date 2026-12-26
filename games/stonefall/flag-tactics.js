// Only observe() can acquire a combat target. A theft raises a team alarm,
// but defenders must see the carrier to know which route they took.
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const near=(a,b,r)=>dist(a,b)<r && Math.abs(a.y-b.y)<.65;

export function flagPriority(m,p,q) {
  const ids=m.state.carriers, friend=m.players[ids[1-p.team]];
  if(q.id===ids[p.team])return 12;
  return friend && dist(q,friend)<6 ? 5 : 0;
}

// Offset a support position along/across the line to the next objective.
// Snap to a walkable surface when the lead point falls inside an obstacle.
function station(m,a,b,lead,side=0) {
  const d=Math.max(.01,dist(a,b)),x=(b.x-a.x)/d,z=(b.z-a.z)/d;
  const step=Math.min(lead,d);
  return m.routes.nearest({x:a.x+x*step-z*side,z:a.z+z*step+x*side,y:a.y},false)||a;
}

function track(m,p,q,home,away) {
  const id=m.state.carriers[p.team],b=p.brain;
  if(id<0)return b.flagReport=null;
  if(b.flagReport?.id!==id)b.flagReport={...home,id,at:m.time};
  if(q?.id===id)b.flagReport={x:q.x,y:q.y,z:q.z,id,at:m.time,seen:true};
  let report=b.flagReport;
  for(const a of m.players) {
    const call=a.brain?.flagReport;
    if(a.team!==p.team || !a.hp || call?.id!==id)continue;
    if(call.seen?(!report.seen || call.at>report.at):(!report.seen && call.at<report.at))report=call;
  }
  // Advance the last sighting toward the scoring point instead of tracking
  // live coordinates through walls. Only a new sighting corrects this guess.
  b.flagReport=report;
  return report.at===m.time?report:station(m,report,away,(m.time-report.at)*5);
}

function duty(m,p,home,away,runner,thief) {
  if(p===runner)return 'return';
  const team=m.players.filter(a=>a.team===p.team && a.hp>0);
  const pool=team.filter(a=>!a.human && a!==runner);
  const late=m.remaining<30, lead=m.scores[p.team]-m.scores[1-p.team];
  const pressure=team.some(a=>{
    const sight=a.brain?.memory;
    return sight?.seen && m.time-sight.at<1 && dist(sight,home)<12;
  });
  // Pick the best placed available teammate for each job. Favor incumbents
  // slightly so crossing paths doesn't make two bots trade jobs repeatedly.
  let role='raid';
  function assign(job,at,style) {
    let winner, best=Infinity;
    for(const a of pool) {
      const cost=dist(a,at)-(a.brain.flagRole===job?4:0)-(a.personality===style?3:0);
      if(cost<best){best=cost;winner=a;}
    }
    if(!winner)return;
    if(winner===p)role=job;
    pool.splice(pool.indexOf(winner),1);
  }
  if(thief) {
    assign('pursue',thief,'hunter');
    // Keep a counterattack alive unless this score could decide the match.
    const urgent=m.scores[1-p.team]+1>=m.limit || late && lead<=1;
    if(pool.length>1 || urgent)assign('intercept',station(m,thief,away,10),'flanker');
  }
  if(runner)assign('escort',runner,'protector');
  if(!thief) {
    const humanGuard=team.some(a=>a.human && a!==runner && dist(a,home)<5);
    const protect=pressure || late && lead>0;
    if((!humanGuard && team.length>=3 || protect) && (pool.length>1 || runner))
      assign('guard',home,'defender');
    if(protect && !humanGuard && pool.length>1)assign('screen',home,'protector');
  }
  if(runner) {
    if(pool.length>1)assign('support',runner,'flanker');
    // Wait off the pedestal for a second steal if the carrier scores or falls.
    assign('reserve',away,'objective');
    if(pool.includes(p))role='screen';
  }
  return role;
}

// All relic arenas have opposing bases on the Z axis. Compare the direct
// crossing with both open side lanes, then commit past midfield. Reconsider
// a lane when a recent contact makes the extra distance worthwhile.
function crossing(m,p,goal) {
  const b=p.brain,z=m.map.zone.z;
  if((p.z-z)*Math.sign(goal.z-z)>-3) {
    b.flagLane=null;
    return goal;
  }
  const sight=b.memory && m.time-b.memory.at<1.5 && b.memory;
  let best=Infinity, lane=0;
  for(const x of [0,-11,11]) {
    const via={x,y:0,z};
    const risk=sight ? Math.max(0,12-dist(via,sight)) : 0;
    const flank=x && b.flagRole==='raid' && p.personality==='flanker';
    const cost=dist(p,via)+dist(via,goal)+risk-(flank?7:0)-(x===b.flagLane?3:0);
    if(cost<best){best=cost;lane=x;}
  }
  b.flagLane=lane;
  return lane?{x:lane,y:0,z}:goal;
}

export function flagOrder(m,p,q) {
  const {carriers,bases}=m.state,t=p.team,b=p.brain;
  const home=bases[t],away=bases[1-t],runner=m.players[carriers[1-t]];
  const thief=track(m,p,q,home,away);
  const role=duty(m,p,home,away,runner,thief);
  if(b.flagRole!==role)b.flagLane=null;
  b.flagRole=role;
  b.hold=false;
  b.watch=null;
  if(role==='raid' || role==='return')return crossing(m,p,role==='raid'?away:home);
  if(role==='pursue')return thief;
  if(role==='intercept') {
    if(dist(p,thief)<4)return thief;
    const cut=station(m,thief,away,Math.min(10,dist(p,thief)*.75));
    b.hold=near(p,cut,1);
    b.watch=thief;
    return cut;
  }
  const escort=role==='escort'||role==='support';
  const anchor=escort?runner:role==='reserve'?away:home;
  if(q && dist(q,anchor)<9) {
    b.hold=near(p,q,m.restriction===2?1.5:3.5);
    return q;
  }
  const post=escort?station(m,runner,home,3,role==='escort'?2.5:-2.5):
    station(m,anchor,m.map.zone,role==='screen'?9:3.5,role==='reserve'?2:0);
  b.hold=near(p,post,1.25);
  b.watch=b.memory || m.map.zone;
  return post;
}
