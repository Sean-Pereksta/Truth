// The solo storm closes in about 4½ minutes. Set the first resupply
// decision well inside that window, even for a player hiding in cover.
export function advanceNeeds(game, actor, dt) {
  const hot = game.world.arena === 1, cold = game.world.arena === 2;
  const effort = actor.mantle || actor.speed > 5 ? 1.38 : actor.windup > 0 || actor.speed > 2 ? 1.12 : 1;
  const nourished = actor.fedUntil > game.clock;
  actor.hunger = Math.max(0, actor.hunger - dt * (cold ? .59 : .51) * effort * (nourished ? .55 : 1));
  actor.hydration = Math.max(0, actor.hydration - dt * (hot ? .76 : .64) * effort);
  const hungry = Math.max(0, 1 - actor.hunger / 35);
  const thirsty = Math.max(0, 1 - actor.hydration / 38);
  const strain = Math.min(1, .8 * Math.max(hungry, thirsty) + .3 * Math.min(hungry, thirsty));
  actor.strain = Math.max(0, Math.min((actor.strain || 0) + dt / 6, Math.max(strain, (actor.strain || 0) - dt / 4)));
  actor.starving = actor.hunger > 0 ? 0 : (actor.starving || 0) + dt;
  actor.parched = actor.hydration > 0 ? 0 : (actor.parched || 0) + dt;
  const loss = (actor.parched > 5 ? 2.5 : 0) + (actor.starving > 8 ? 1.65 : 0);
  if (loss) {
    game.damage(actor, loss * dt);
    if (!actor.alive) game.feed = actor.name + (actor.parched > 5 ? " succumbed to thirst." : " succumbed to hunger.");
  }
}

export function eat(game, actor, item) {
  const meal = item === "meal";
  actor.hunger = Math.min(100, actor.hunger + (meal ? 48 : 18));
  if (meal) actor.fedUntil = game.clock + 30;
  else actor.hydration = Math.min(100, actor.hydration + 4);
}

// Use match time, not wall time. No water accrues while paused.
export function storedWater(barrel, clock) {
  return Math.min(80, (barrel.stored || 0) + Math.max(0, clock - barrel.collectedAt) * 1.25);
}

export function drinkBarrel(actor, barrel, clock) {
  const available = storedWater(barrel, clock);
  const sip = Math.min(available, 100 - actor.hydration, 55);
  const fill = actor.bag.waterskin ? Math.min(available - sip, 42 - actor.water) : 0;
  actor.hydration += sip;
  actor.water += fill;
  barrel.stored = available - sip - fill;
  barrel.collectedAt = clock;
  return sip + fill;
}
