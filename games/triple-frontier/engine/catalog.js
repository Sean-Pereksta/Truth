// Card definitions shared by the online client and the authoritative match engine.
(function (root, build) {
  if (typeof module === 'object' && module.exports) module.exports = build();
  else root.TripleFrontierCatalog = build();
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  const rows = [
    ["infantry", "Infantry", "G", 1, 2, ""],
    ["mortar", "Mortar-Man", "G", 3, 2, "When revealed, Destroy the lowest Power enemy Ground Unit here."],
    ["special", "Marine", "G", 3, 3, "When revealed, You may move this Unit to another location."],
    ["medic", "Field Medic", "G", 2, 0, "If a friendly Ground Unit here would be destroyed, return it to your hand."],
    ["scout", "Scout", "G", 1, 1, "Each round, reveal a random card from the enemy's hand."],
    ["engineer", "Field Engineer", "G", 1, 1, "When revealed, Discard a card and draw 2."],
    ["officer", "Officer", "G", 1, 3, ""],
    ["rifle", "Rifle-Man", "G", 2, 4, ""],
    ["drill", "Drill Sergeant", "G", 3, 2, "When you play a friendly Ground Unit here, it gains +1 Power."],
    ["planner", "Battle Planner", "G", 2, 1, "Whenever a Ground Unit is destroyed here, draw a card."],
    ["commander", "General", "G", 4, 0, "Friendly Ground Units here get +2 Power."],
    ["machine", "Machine Gunner", "G", 2, 2, "+1 Power for each friendly Infantry here."],
    ["anti", "Anti-Tank Team", "G", 3, 3, "+3 Power if an enemy Armored Unit is here."],
    ["artillery", "Artillery Crew", "G", 5, 2, "+2 Power for each enemy Ground Unit here."],
    ["gas", "Gas-Man", "G", 3, 2, "All other Ground Units here get -1 Power."],
    ["mad", "Mad-Gunner", "G", 3, 2, "+2 Power for each friendly Armored Unit here."],
    ["coms", "Coms-Officer", "G", 3, 2, "When you play a friendly Aircraft Unit here, it gains +2 Power."],
    ["sniper", "Sniper", "G", 2, 1, "When revealed, Destroy an enemy Ground Unit here with 2 or less Power."],
    ["rescue", "Rescue Team", "G", 5, 3, "When revealed, Return a friendly Ground Unit from your discard to this location."],
    ["reinforce", "Reinforcements", "G", 3, 2, "When revealed, Draw 3 cards and discard 1."],
    ["para", "Para-Trooper", "G", 2, 3, "When revealed, Move this Unit to an adjacent location."],
    ["saboteur", "Saboteur", "G", 2, -3, "When revealed, Move this Unit to the enemy's side of this location."],
    ["dummy", "Dummy Company", "G", 0, 0, "When revealed, If the enemy played a Unit here this turn, destroy this Unit and draw 2 cards."],
    ["veteran", "Veteran", "G", 3, 4, "When revealed, Draw a card."],
    ["flamethrower", "Flamethrower", "G", 2, 2, "When revealed, The enemy discards a card."],
    ["footman", "Footmen", "G", 2, 3, "When revealed, Draw a card."],
    ["mine", "Demo Crew", "G", 2, 2, "When revealed, If an enemy Armored Unit was played here this turn, destroy it."],
    ["turret", "Turret Gunner", "G", 4, 3, "When revealed, Destroy an enemy Aircraft Unit with power 4 or less here."],
    ["commando", "Commando", "G", 3, 3, "When revealed, Remove a Unit from your hand or discard from your deck."],
    ["recon", "Recon Plane", "F", 1, 1, "When revealed, Draw 1 card."],
    ["skirmisher", "Skirmisher", "F", 0, 0, "When revealed, Remove this Unit and another unit in your hand or discard from your deck."],
    ["scanner", "Spy Plane", "F", 2, 2, "Enemy Armored Units are played face up here."],
    ["junker", "Junker", "F", 5, 4, "When revealed, Put up to 2 Ground Units of cost 3 or less from your hand here."],
    ["bugger", "Bugger", "F", 3, 1, "When revealed, Put an Aircraft Unit from your deck into your hand."],
    ["dive", "Dive Bomber", "F", 5, 3, "When revealed, Destroy an enemy Armored Unit with the lowest power here."],
    ["supplyplane", "Supply Carrier", "F", 3, 3, "When revealed, Draw a card and gain +1 Supply next turn."],
    ["fighter", "Fighter Pilot", "F", 3, 3, "When revealed, Destroy an enemy Aircraft Unit of cost 3 or less here."],
    ["gladiator", "Gladiator", "F", 4, 5, "When revealed, If an enemy Aircraft Unit was played here this turn, double Gladiators Power."],
    ["carpet", "Carpet Bomber", "F", 5, 3, "When revealed, Destroy each enemy Ground Unit with 2 or less power here."],
    ["grumman", "Grumman", "F", 6, 4, "When revealed, Return each enemy Ground Unit played here this turn to the enemy's hand."],
    ["escort", "Escort", "F", 2, 2, "+2 Power for each friendly Aircraft Unit here."],
    ["support", "Bulldog", "F", 4, 6, "Can't be destroyed by Ground or Armored Units."],
    ["firefly", "FireFly", "F", 0, 2, ""],
    ["hawker", "Hawker", "F", 2, 4, ""],
    ["huntsman", "Huntsman", "F", 3, 4, "+1 Power for each enemy Armored Unit here."],
    ["pacifier", "Pacifier", "F", 1, 2, "The first friendly Unit you play here next turn gets +1 Power."],
    ["warblimp", "War-Blimp", "F", 7, 9, "Friendly Aircraft Units here get +2 Power."],
    ["interceptor", "Interceptor", "F", 3, 3, "+3 Power if an enemy Aircraft Unit is here."],
    ["deployer", "Deployer", "F", 2, 0, "When revealed, Draw a card, then put a Ground Unit of cost 4 or less from your hand here."],
    ["foxtrot", "Fox-Trot", "F", 5, 2, "When revealed, Next turn, double the Power of the first Ground or Aircraft Unit you play here."],
    ["bombadier", "Bombadier", "F", 7, 4, "When revealed, Friendly Ground Units here get +2 Power."],
    ["tank", "Heavy Tank", "A", 5, 8, ""],
    ["light", "Light Tank", "A", 4, 6, ""],
    ["truck", "Supply Truck", "A", 3, 0, "Gain +1 Supply each round."],
    ["armescort", "Armored Escort", "A", 3, 3, "Friendly Infantry and Rifle-Men here get +1 Power."],
    ["dingo", "Dingo", "A", 2, 3, "At the end of the battle, you may move this Unit to another location."],
    ["jeep", "Jeep", "A", 3, 3, "+2 Power if a friendly Ground Unit is here."],
    ["flak", "Air-Controler", "A", 3, 2, "Enemy Aircraft Units here get -2 Power. (This cannot reduce it below 0)"],
    ["rocket", "Whiz-Bang", "A", 4, 2, "Add +3 Power to each of the other locations."],
    ["siege", "Siege-Tank", "A", 4, 3, "+1 Power for each empty enemy slot here."],
    ["goliath", "Goliath", "A", 6, 9, "Friendly Armored Units here get +2 Power."],
    ["repellant", "Repellant", "A", 2, 2, "When an enemy Aircraft Unit is played here, the enemy discards a card."],
    ["scrapper", "Scrapper", "A", 1, 1, "Whenever the enemy discards a card, draw a card."],
    ["abrahm", "Abrahm", "A", 3, 7, "Can't be played at a location with friendly Ground Units. Friendly Ground Units can't be played here."],
    ["outpost", "Outpost", "A", 5, 0, "Retrigger reveal abilities of newly played friendly Armored Units here."],
    ["transport", "Transport", "A", 2, 1, "When revealed, Move up to 2 Ground Units from this location to another one."],
    ["fracker", "Fracker", "A", 0, 0, "When revealed, The enemy discards a card."],
    ["incindiary", "Incindiary Truck", "A", 2, 2, "When revealed, Destroy each Ground Unit here with the lowest Power."],
    ["rover", "Rover", "A", 3, 1, "When revealed, Draw 2 cards and gain +1 Supply next turn."],
    ["bulldozer", "Bull-Dozer", "A", 4, 4, "When revealed, Draw 2 cards."],
    ["harley", "Harley", "A", 1, 1, "When revealed, +2 Power if a friendly Ground Unit was played here this turn."],
    ["hellcat", "Hell-Cat", "A", 4, 2, "When revealed, Enemy Units here get -1 Power."],
    ["panzer", "Panzer", "A", 4, 5, "When revealed, Discard a card, then destroy an enemy unit here with power equal to that card's cost."],
    ["sherman", "Sherman", "A", 6, 4, "When revealed, Destroy an enemy Ground Unit here with 3 or more Power."],
    ["cruiser", "Cruiser", "A", 4, 2, "When revealed, Draw 3 cards."],
    ["sweeper", "Sweeper", "A", 4, 2, "When revealed, The enemy discards 2 cards."],
    ["bunker", "Field Bunker", "A", 3, 2, "When revealed, choose any number of friendly Ground Units here. Remove them and add their combined current Power to this Bunker."],
    ["shockmortar", "Mortar Shock Troop", "G", 3, 2, "When revealed, the enemy cannot deploy units here next turn."]
  ];
  const CARDS = Object.fromEntries(rows.map(([id, n, t, c, p, a]) => [id, {id, n, t, c, p, a}]));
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
  return {CARDS, DECKS, DECK_SIZE, validDeckCards};
});
