// Card definitions shared by the online client and the authoritative match engine.
(function (root, build) {
  if (typeof module === 'object' && module.exports) module.exports = build();
  else root.TripleFrontierCatalog = build();
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  const rows = [
    ["infantry", "Infantry", "G", 1, 2, "", 0, "Straightforward power with no ability."],
    ["mortar", "Mortar-Man", "G", 3, 2, "When revealed, Destroy the lowest Power enemy Ground Unit here.", 3, "Guaranteed removal when the front has a ground target."],
    ["special", "Marine", "G", 3, 3, "When revealed, You may move this Unit to another location.", 1, "A one-time move gives modest flexibility."],
    ["medic", "Field Medic", "G", 2, 0, "If a friendly Ground Unit here would be destroyed, return it to your hand.", 2, "Can save several troops, but they must be played again."],
    ["scout", "Scout", "G", 1, 1, "Each round, reveal a random card from the enemy's hand.", 0, "Reveals information without changing either side’s cards or power."],
    ["engineer", "Field Engineer", "G", 1, 1, "When revealed, Discard a card and draw 2.", 1, "Improves hand selection while giving up a card."],
    ["officer", "Officer", "G", 1, 3, "", 0, "Straightforward power with no ability."],
    ["rifle", "Rifle-Man", "G", 2, 4, "", 0, "Straightforward power with no ability."],
    ["drill", "Drill Sergeant", "G", 3, 2, "When you play a friendly Ground Unit here, it gains +1 Power.", 2, "Repeated boosts add up as more ground units arrive."],
    ["planner", "Battle Planner", "G", 2, 1, "Whenever a Ground Unit is destroyed here, draw a card.", 1, "Extra draws depend on ground units being destroyed here."],
    ["commander", "General", "G", 4, 0, "Friendly Ground Units here get +2 Power.", 5, "A lasting bonus can strengthen an entire ground formation."],
    ["machine", "Machine Gunner", "G", 2, 2, "+1 Power for each friendly Infantry here.", 0, "Needs friendly Infantry at this front for a small bonus."],
    ["anti", "Anti-Tank Team", "G", 3, 3, "+3 Power if an enemy Armored Unit is here.", 1, "One modest bonus that requires opposing armor."],
    ["artillery", "Artillery Crew", "G", 5, 2, "+2 Power for each enemy Ground Unit here.", 3, "Its power scales with every opposing ground unit here."],
    ["gas", "Gas-Man", "G", 3, 2, "All other Ground Units here get -1 Power.", 2, "Weakens a whole front but also hits friendly ground units."],
    ["mad", "Mad-Gunner", "G", 3, 2, "+2 Power for each friendly Armored Unit here.", 1, "Needs friendly armor at this front to gain power."],
    ["coms", "Coms-Officer", "G", 3, 2, "When you play a friendly Aircraft Unit here, it gains +2 Power.", 2, "Repeated boosts reward building an air formation."],
    ["sniper", "Sniper", "G", 2, 1, "When revealed, Destroy an enemy Ground Unit here with 2 or less Power.", 1, "Can remove one enemy, limited to low-power ground units."],
    ["rescue", "Rescue Team", "G", 5, 3, "When revealed, Return a friendly Ground Unit from your discard to this location.", 3, "Returning a discarded troop puts an extra unit directly into play."],
    ["reinforce", "Reinforcements", "G", 3, 2, "When revealed, Draw 3 cards and discard 1.", 4, "Drawing three gives immediate choice and a net hand gain."],
    ["para", "Para-Trooper", "G", 2, 3, "When revealed, Move this Unit to an adjacent location.", 1, "One short move with a limited destination."],
    ["saboteur", "Saboteur", "G", 2, -3, "When revealed, Move this Unit to the enemy's side of this location.", 3, "Clogs an enemy slot and lowers the opponent’s score."],
    ["dummy", "Dummy Company", "G", 0, 0, "When revealed, If the enemy played a Unit here this turn, destroy this Unit and draw 2 cards.", 2, "Free hand refill, conditional on guessing the enemy’s front."],
    ["veteran", "Veteran", "G", 3, 4, "When revealed, Draw a card.", 2, "Replaces itself with a draw when played."],
    ["flamethrower", "Flamethrower", "G", 2, 2, "When revealed, The enemy discards a card.", 3, "Immediately takes a card out of the opponent’s hand."],
    ["footman", "Footmen", "G", 2, 3, "When revealed, Draw a card.", 2, "Replaces itself with a draw when played."],
    ["mine", "Demo Crew", "G", 2, 2, "When revealed, If an enemy Armored Unit was played here this turn, destroy it.", 0, "Removal requires predicting opposing armor at this exact front."],
    ["turret", "Turret Gunner", "G", 4, 3, "When revealed, Destroy an enemy Aircraft Unit with power 4 or less here.", 2, "Removal is limited to a low-power aircraft at this front."],
    ["commando", "Commando", "G", 3, 3, "When revealed, Remove a Unit from your hand or discard from your deck.", 0, "Removes one of your own cards from hand or discard."],
    ["recon", "Recon Plane", "F", 1, 1, "When revealed, Draw 1 card.", 2, "A cheap deployment that replaces itself with a draw."],
    ["skirmisher", "Skirmisher", "F", 0, 0, "When revealed, Remove this Unit and another unit in your hand or discard from your deck.", 1, "Leaves the front and removes one of your cards for zero supply."],
    ["scanner", "Spy Plane", "F", 2, 2, "Enemy Armored Units are played face up here.", 1, "Reveals deployments but only for enemy armor at this front."],
    ["junker", "Junker", "F", 5, 4, "When revealed, Put up to 2 Ground Units of cost 3 or less from your hand here.", 5, "Can deploy two extra troops without paying their supply costs."],
    ["bugger", "Bugger", "F", 3, 1, "When revealed, Put an Aircraft Unit from your deck into your hand.", 1, "Finds an aircraft but uses the deployment to put it in hand."],
    ["dive", "Dive Bomber", "F", 5, 3, "When revealed, Destroy an enemy Armored Unit with the lowest power here.", 4, "Removes opposing armor without a power ceiling."],
    ["supplyplane", "Supply Carrier", "F", 3, 3, "When revealed, Draw a card and gain +1 Supply next turn.", 4, "Replaces itself and accelerates next turn’s supply."],
    ["fighter", "Fighter Pilot", "F", 3, 3, "When revealed, Destroy an enemy Aircraft Unit of cost 3 or less here.", 2, "Removes one aircraft, limited by its supply cost."],
    ["gladiator", "Gladiator", "F", 4, 5, "When revealed, If an enemy Aircraft Unit was played here this turn, double Gladiators Power.", 3, "Doubling power is substantial but requires predicting an aircraft."],
    ["carpet", "Carpet Bomber", "F", 5, 3, "When revealed, Destroy each enemy Ground Unit with 2 or less power here.", 4, "Can remove multiple enemy ground units in one reveal."],
    ["grumman", "Grumman", "F", 6, 4, "When revealed, Return each enemy Ground Unit played here this turn to the enemy's hand.", 4, "Can undo several enemy deployments in a single turn."],
    ["escort", "Escort", "F", 2, 2, "+2 Power for each friendly Aircraft Unit here.", 3, "Gains power from every friendly aircraft at its front."],
    ["support", "Bulldog", "F", 4, 6, "Can't be destroyed by Ground or Armored Units.", 3, "Protection keeps its high power on the front against two unit types."],
    ["firefly", "FireFly", "F", 0, 2, "", 1, "No ability, with a small premium for free battlefield deployment."],
    ["hawker", "Hawker", "F", 2, 4, "", 0, "Straightforward power with no ability."],
    ["huntsman", "Huntsman", "F", 3, 4, "+1 Power for each enemy Armored Unit here.", 2, "A conditional bonus that can scale across several opposing vehicles."],
    ["pacifier", "Pacifier", "F", 1, 2, "The first friendly Unit you play here next turn gets +1 Power.", 1, "One small boost that requires a follow-up at the same front."],
    ["warblimp", "War-Blimp", "F", 7, 9, "Friendly Aircraft Units here get +2 Power.", 6, "A lasting bonus strengthens present and future aircraft together."],
    ["interceptor", "Interceptor", "F", 3, 3, "+3 Power if an enemy Aircraft Unit is here.", 1, "One modest bonus that requires opposing aircraft."],
    ["deployer", "Deployer", "F", 2, 0, "When revealed, Draw a card, then put a Ground Unit of cost 4 or less from your hand here.", 6, "Draws a card and can put another unit straight into play for free."],
    ["foxtrot", "Fox-Trot", "F", 5, 2, "When revealed, Next turn, double the Power of the first Ground or Aircraft Unit you play here.", 3, "Can double a strong follow-up but needs the right next play."],
    ["bombadier", "Bombadier", "F", 7, 4, "When revealed, Friendly Ground Units here get +2 Power.", 3, "Can boost several troops at once, limited to those already here."],
    ["tank", "Heavy Tank", "A", 5, 8, "", 1, "No ability. Large printed power carries a small premium."],
    ["light", "Light Tank", "A", 4, 6, "", 0, "Straightforward power with no ability."],
    ["truck", "Supply Truck", "A", 3, 0, "Gain +1 Supply each round.", 5, "Repeatable supply acceleration can fund stronger turns all battle."],
    ["armescort", "Armored Escort", "A", 3, 3, "Friendly Infantry and Rifle-Men here get +1 Power.", 1, "Buffs just two named units at its own front."],
    ["dingo", "Dingo", "A", 2, 3, "At the end of the battle, you may move this Unit to another location.", 3, "Can shift power after seeing how the battle developed."],
    ["jeep", "Jeep", "A", 3, 3, "+2 Power if a friendly Ground Unit is here.", 1, "One modest bonus for having a friendly ground unit here."],
    ["flak", "Air-Controler", "A", 3, 2, "Enemy Aircraft Units here get -2 Power. (This cannot reduce it below 0)", 3, "Can weaken several aircraft for as long as they contest this front."],
    ["rocket", "Whiz-Bang", "A", 4, 2, "Add +3 Power to each of the other locations.", 5, "Adds power to two other fronts without occupying slots there."],
    ["siege", "Siege-Tank", "A", 4, 3, "+1 Power for each empty enemy slot here.", 2, "Strong early pressure falls as the enemy fills its slots."],
    ["goliath", "Goliath", "A", 6, 9, "Friendly Armored Units here get +2 Power.", 6, "A lasting bonus strengthens present and future armor together."],
    ["repellant", "Repellant", "A", 2, 2, "When an enemy Aircraft Unit is played here, the enemy discards a card.", 2, "Can force repeated discards, but only against aircraft played here."],
    ["scrapper", "Scrapper", "A", 1, 1, "Whenever the enemy discards a card, draw a card.", 1, "Draws repeatedly only if another effect makes the foe discard."],
    ["abrahm", "Abrahm", "A", 3, 7, "Can't be played at a location with friendly Ground Units. Friendly Ground Units can't be played here.", 2, "Efficient power, offset by blocking friendly ground deployments."],
    ["outpost", "Outpost", "A", 5, 0, "Retrigger reveal abilities of newly played friendly Armored Units here.", 3, "Can repeat powerful reveals but needs follow-up armor at this front."],
    ["transport", "Transport", "A", 2, 1, "When revealed, Move up to 2 Ground Units from this location to another one.", 2, "Can reposition two troops together to swing another front."],
    ["fracker", "Fracker", "A", 0, 0, "When revealed, The enemy discards a card.", 5, "Immediate enemy discard with zero supply spent."],
    ["incindiary", "Incindiary Truck", "A", 2, 2, "When revealed, Destroy each Ground Unit here with the lowest Power.", 2, "Can remove several tied units but also hits friendly troops."],
    ["rover", "Rover", "A", 3, 1, "When revealed, Draw 2 cards and gain +1 Supply next turn.", 5, "Two draws plus extra supply combine hand and tempo advantages."],
    ["bulldozer", "Bull-Dozer", "A", 4, 4, "When revealed, Draw 2 cards.", 3, "Two immediate draws leave the player ahead on cards."],
    ["harley", "Harley", "A", 1, 1, "When revealed, +2 Power if a friendly Ground Unit was played here this turn.", 0, "A small bonus only when a friendly troop arrives the same turn."],
    ["hellcat", "Hell-Cat", "A", 4, 2, "When revealed, Enemy Units here get -1 Power.", 2, "Can reduce several enemy units together at one front."],
    ["panzer", "Panzer", "A", 4, 5, "When revealed, Discard a card, then destroy an enemy unit here with power equal to that card's cost.", 3, "Removal can be strong but costs a discard and needs a power match."],
    ["sherman", "Sherman", "A", 6, 4, "When revealed, Destroy an enemy Ground Unit here with 3 or more Power.", 4, "Removes a stronger enemy ground unit without an upper power limit."],
    ["cruiser", "Cruiser", "A", 4, 2, "When revealed, Draw 3 cards.", 4, "Three immediate draws provide a large hand advantage."],
    ["sweeper", "Sweeper", "A", 4, 2, "When revealed, The enemy discards 2 cards.", 4, "Two immediate discards can strip several opposing options."],
    ["bunker", "Field Bunker", "A", 3, 2, "When revealed, choose any number of friendly Ground Units here. Remove them and add their combined current Power to this Bunker.", 2, "Combines existing power and opens slots, but needs friendly troops."],
    ["shockmortar", "Mortar Shock Troop", "G", 3, 2, "When revealed, the enemy cannot deploy units here next turn.", 6, "Denies a whole front to every opposing deployment next turn."]
  ];
  const CARDS = Object.fromEntries(rows.map(([id, n, t, c, p, a, deckValue, valueReason]) => [id, {id, n, t, c, p, a, deckValue, valueReason}]));
  const DECKS = [
    {
      id: "vanguard", name: "Vanguard Infantry",
      description: "Build a ground formation around Drill Sergeant and General. Garrison Field Bunker with the troops you choose.",
      cards: "infantry infantry officer rifle medic machine drill commander rifle escort artillery anti footman reinforce bunker truck".split(' ')
    },
    {
      id: "airwing", name: "Expeditionary Air Wing",
      description: "Contest the skies with cheap aircraft, then bring in heavy support. Deployer and Coms-Officer link the air wing to the ground.",
      cards: "infantry firefly recon coms escort hawker pacifier fighter gladiator deployer warblimp bombadier support bugger interceptor officer".split(' ')
    },
    {
      id: "armored", name: "Armored Spearhead",
      description: "Use scouts and low-cost vehicles to establish a foothold. Outpost repeats the reveal abilities of your heavy armor.",
      cards: "infantry scout armescort jeep light tank mad goliath outpost panzer sherman harley fracker rover bulldozer firefly".split(' ')
    },
    {
      id: "raiders", name: "Frontier Raiders",
      description: "Shift troops between fronts and disrupt enemy plans. Dingo can reposition just before the final score.",
      cards: "infantry rifle special para saboteur dingo transport junker gas commando skirmisher flamethrower veteran grumman hawker firefly".split(' ')
    },
    {
      id: "siege", name: "Siege Engineers",
      description: "Deny a front with the Mortar Shock Troop. Indirect fire, aircraft removal and fortifications shape the remaining lanes.",
      cards: "infantry rifle engineer mortar shockmortar bunker rocket siege mine incindiary flak turret dive carpet dummy light".split(' ')
    },
    {
      id: "signals", name: "Signals Command",
      description: "Turn reconnaissance and discard into extra cards. Plan the decisive deployment around Spy Plane and Fox-Trot.",
      cards: "infantry planner scrapper scanner repellant sweeper supplyplane foxtrot abrahm rescue hellcat cruiser sweeper recon huntsman sniper".split(' ')
    },
  ];
  const DECK_SIZE = 16;
  const validDeckCards = cards => Array.isArray(cards) && cards.length === DECK_SIZE &&
    cards.every(id => typeof id === 'string' && Object.hasOwn(CARDS,id));
  const DECK_BUDGET = 36;
  const MAX_COPIES = 2;

  function deckTotals(cards) {
    const counts = new Map();
    let value = 0;
    for (const id of cards) {
      counts.set(id,(counts.get(id) || 0) + 1);
      value += CARDS[id].deckValue;
    }
    return {counts,value};
  }

  function customDeckProblem(cards) {
    if (!validDeckCards(cards)) return 'Choose ' + DECK_SIZE + ' cards from the collection.';
    const {counts,value} = deckTotals(cards);
    for (const [id,n] of counts) {
      if (n > MAX_COPIES) return 'Remove ' + (n - MAX_COPIES) + ' extra ' +
        (n - MAX_COPIES === 1 ? 'copy' : 'copies') + ' of ' + CARDS[id].n + '.';
    }
    if (value > DECK_BUDGET) return 'Reduce deck value by ' + (value - DECK_BUDGET) + ' to fit the ' + DECK_BUDGET + '-point budget.';
    return '';
  }
  return {CARDS, DECKS, DECK_SIZE, DECK_BUDGET, MAX_COPIES, validDeckCards, deckTotals, customDeckProblem};
});
