'use strict';
// The old r * 7 + k assignment keys stay stable. Each resident has a real
// location, a reason to ask, and a new line and place in the town after help.
const localLevels = [17, 8, 12, 20, 1, 26, 24, 31, 35];
function resident(r, k, title, who, home, need, tasks, after, reward, benefit, ally = null) {
  const id = r * 7 + k,
    lv = localLevels[r] + k;
  const ask = meet(
    r,
    home,
    who,
    'Speak with ' +
      who +
      ' in ' +
      (places[home]?.[2] || townNames[r][{ west: 1, east: 2, south: 3, plaza: 0 }[home]] || regionNames[r]),
    need,
  );
  const thanks = meet(r, home, who, 'Return to ' + who, after);
  sideStories[id] = {
    id,
    r,
    k,
    title,
    who,
    home,
    summary: need,
    steps: [ask, ...tasks, thanks],
    after,
    reward,
    benefit,
    ally,
    lv,
    xp: 400 + min(1600, lv * 38),
    coins: 12 + 2 * lv,
  };
}
const captainAt = (r, text, detail) => stepAt('captain', r, 'gate', text, detail);
const localBoss = (r, reason) => confront(r, 'Defeat ' + bossNames[r], reason);
const cargo = (r, text, detail) => stepAt('caches', r, 'south', text, detail);
const strongbox = (r, text, detail) => stepAt('safe', r, 'east', text, detail);

// Ruhr Valley
resident(
  0,
  0,
  'The Whistle at Six',
  'Grete',
  'west',
  'The whistle stopped with the mill. My husband still sets the table for the night shift. Help us call the workers back for supper.',
  [
    findClue(
      0,
      'shed',
      'Find the old whistle pattern',
      'Two short notes and a long one. Someone has written “Soup!” beside it.',
    ),
    restoreSite(
      0,
      'plaza',
      'Reconnect the factory whistle',
      'Three swallows take flight from the roof. The supper line begins to form.',
      'boiler',
    ),
  ],
  'We ran out of chairs before we ran out of soup. A good problem to have.',
  'Workers’ canteen',
  'kitchen',
);
resident(
  0,
  1,
  'A Father’s Tools',
  'Cinder',
  'shed',
  'Your father and I used to fight over a little blue wrench. I’d like to argue about it with him again someday.',
  [
    cargo(
      0,
      'Check two Ruhr caches for tool receipts',
      'One docket is stamped with the address of the old family workshop.',
    ),
    collect(
      0,
      'east',
      'Recover Otto’s square, wrench and vise',
      'Check the initials in the worn leather grips.',
      'tool',
      3,
    ),
    workTogether(
      0,
      'shed',
      'Cinder',
      'Restore the blue tool chest',
      'Lift from the good side while Cinder reseats the tray.',
    ),
  ],
  'Listen to that drawer close. I can turn out parts for less with these.',
  'Lower weapon upgrade costs',
  'tools',
  2,
);
resident(
  0,
  2,
  'Lunch Pails',
  'Anke',
  'market',
  'Empty pails mean somebody was sent to the stockade before lunch. I found six of them on my cart.',
  [
    sneak(
      0,
      'market',
      'river',
      'Follow the prison wagon without being seen',
      'A faint line of flour marks the back of the wagon.',
    ),
    defend(
      0,
      'gate',
      'Give the workers time to slip away',
      'Block the gate patrol while Anke pilots the handcart out.',
    ),
  ],
  'Six clean pails on the rack. We’re packing lunches again.',
  'Workshop deliveries',
  'supply',
);
resident(
  0,
  3,
  'The Broken Violin',
  'Matthias',
  'south',
  'I played in the square for thirty years. I thought I could retire. Then the square went quiet.',
  [
    findClue(
      0,
      'loft',
      'Look inside the mill’s piano case',
      'A violin in a sack of felt, its bridge split down the middle.',
    ),
    workTogether(
      0,
      'shed',
      'Cinder',
      'Carve a new bridge with Cinder',
      'Try the strings while Cinder files the last thin slice of maple.',
    ),
  ],
  'The first tune is for the carpenter’s apprentice. The second is for you.',
  'Live music in Essen',
  'music',
);
resident(
  0,
  4,
  'Blue Glass',
  'Ottilie',
  'plaza',
  'They took the safety lenses from the furnace crew. The foreman locked them away for inspection day.',
  [
    strongbox(
      0,
      'Recover the inventory seal from the safe',
      'A cracked wax seal bears the sign of the glassmakers.',
    ),
    sneak(
      0,
      'depot',
      'gate',
      'Return the goggles before inspection',
      'Swap the official box with an empty toolbox.',
    ),
  ],
  'The foreman noticed the eyes watching him. All safe under blue glass.',
  'Glassworkers’ stall',
  'market',
);
resident(
  0,
  5,
  'The Clocking Machine',
  'Werner',
  'station',
  'A captain docks an hour’s pay from every shift. Look at the machine. It misses a full minute every eight.',
  [
    findClue(
      0,
      'signal',
      'Recover the railway time record',
      'The station clock agrees with the sun. The time cards don’t.',
    ),
    captainAt(
      0,
      'Recover the time cards from a captain',
      'Stop a field captain protecting the false timekeeper.',
    ),
  ],
  'We got the hours back. I spent the first one watching my son sleep.',
  'Workers’ patrol',
  'watch',
);
resident(
  0,
  6,
  'Nothing Left to Smelt',
  'Ada',
  'gate',
  'The Engineer wants to melt the church bells. Our children know their way home by those bells.',
  [
    localBoss(0, 'Break the Engineer’s hold on the furnace.'),
    restoreSite(
      0,
      'hill',
      'Rehang the recovered bell',
      'A trickle of dust falls from the arch. Then the whole valley answers.',
    ),
  ],
  'That’s the sound of half the town coming in for supper.',
  'Foundry bells and brass',
  'music',
);

// Hamburg
resident(
  1,
  0,
  'The Little Lighthouse',
  'Rika',
  'west',
  'My daughter left a painted stone at every place we slept. I’d like to show her that this one is home.',
  [
    collect(
      1,
      'pier',
      'Find the three painted stones',
      'Blue for the harbor, white for the gulls, yellow for the lighthouse.',
      'stone',
      3,
    ),
    restoreSite(
      1,
      'west',
      'Fix a lantern above the family’s door',
      'A little house of stones throws a long, crooked shadow.',
      'lamp',
    ),
  ],
  'She said we can leave the suitcases in the attic now.',
  'A lit safe house',
  'shelter',
);
resident(
  1,
  1,
  'Salt and Sugar',
  'Joris',
  'market',
  'My jam tastes of the sea. Somewhere a crew of trawlermen are trying to preserve their cod with icing sugar.',
  [
    cargo(1, 'Check the two mixed-up crates', 'The customs labels have been stuck on back to front.'),
    deduce(
      1,
      'dock',
      'Return the right crate to Joris',
      'A teaspoon dissolves in the tea. One cup is sweet, one makes you thirsty. The cook marks the sweet one with a heart.',
      ['Anchor crate', 'Heart crate', 'Hook crate'],
      1,
    ),
  ],
  'Strawberries from the mainland. A little summer in every jar.',
  'Jam for the community kitchen',
  'kitchen',
);
resident(
  1,
  2,
  'A Seat at the Minnow',
  'Hugo',
  'dock',
  'My brother Bruno left a half-finished game on my table at the Copper Minnow. A hand like that, he’d never have folded.',
  [
    findClue(
      4,
      'minnow',
      'Look under Bruno’s seat at the Minnow',
      'A ferry counterfoil for a Hamburg barge, with a fish doodled over the number.',
    ),
    defend(
      1,
      'pier',
      'Drive the press gang off Bruno’s barge',
      'Keep the gang away from the mooring while Bruno frees the rope.',
    ),
    accompany(
      1,
      'pier',
      'dock',
      'Bruno',
      'Bring Bruno back to his brother',
      'Bruno wants to know if his cards are still there.',
    ),
  ],
  'I peeked at the cards. First and last time I’ll admit to cheating. Your seat is on the house.',
  'Minnow discount and a new story',
  'minnow',
);
resident(
  1,
  3,
  'The Missing Fisherman',
  'Inge',
  'south',
  'My father’s boat came home without him. He taught me to look at the knot before I looked at the sea.',
  [
    findClue(
      1,
      'dock',
      'Inspect the abandoned boat',
      'The rope has a left-handed splice. Only the keeper on the far jetty ties one like that.',
    ),
    collect(
      1,
      'pier',
      'Follow the floats along the shore',
      'Fresh cork and a scrap of Dad’s blue jacket.',
      'float',
      3,
    ),
    accompany(
      1,
      'pier',
      'west',
      'Henrik',
      'Help Henrik reach a warm bed',
      'He stayed behind to save the nets. Inge is going to have words.',
    ),
  ],
  'He’s grounded until spring. Take the rod before he gets ideas.',
  'Henrik’s fishing rod',
  'rod',
);
resident(
  1,
  4,
  'A Tide of Ink',
  'Mert',
  'inn',
  'The customs office keeps a list of families with empty houses. If the watch gets it, those families can’t come back.',
  [
    strongbox(1, 'Retrieve the customs stamp', 'The stamp says “occupied”. Just the word we need.'),
    sneak(
      1,
      'gate',
      'depot',
      'Slip replacement forms into the office',
      'Stamp each house as occupied before the next patrol.',
    ),
  ],
  'They came back to their own doors. Even the keys still fit.',
  'Harbor shelter',
  'shelter',
);
resident(
  1,
  5,
  'The Harbor Chain',
  'Lotte',
  'pier',
  'I spent ten years keeping the harbor chain out of the water. A captain dropped it on my tug.',
  [
    captainAt(1, 'Take the release order from a captain', 'The harbor detachment holds the release order.'),
    workTogether(
      1,
      'dock',
      'Cinder',
      'Winch the chain clear of the tug',
      'Cinder works the brake. You work the drum.',
    ),
  ],
  'My tug goes where it pleases again. So do you.',
  'Tugboat supplies',
  'supply',
);
resident(
  1,
  6,
  'The Last Ferry',
  'Helmut',
  'plaza',
  'The Admiral made me count my passengers, then put half of them back on the quay. I want another crossing.',
  [
    localBoss(1, 'Open the ferry channel.'),
    accompany(
      1,
      'market',
      'pier',
      'Helmut',
      'Walk the waiting passengers to Helmut’s ferry',
      'The ferry has room this time.',
    ),
  ],
  'I counted them off on the other side. I have never enjoyed arithmetic so much.',
  'Ferry service and food',
  'market',
);

// Baltic Reach
resident(
  2,
  0,
  'A Bed by the Window',
  'Lumi',
  'west',
  'The nurses write down what people can see from bed. We have a patient who hasn’t seen the sky in a month.',
  [
    collect(
      2,
      'woods',
      'Gather three strips of strong willow',
      'Choose the long pliant stems for the chair.',
      'willow',
      3,
    ),
    workTogether(
      2,
      'clinic',
      'Lumi',
      'Fit the wheels to the chair',
      'Hold the back level. He wants to see the gulls before the tide turns.',
    ),
  ],
  'He said the sky was much too big. Then he asked to go back out tomorrow.',
  'Lumi’s bedside care',
  'clinic',
  1,
);
resident(
  2,
  1,
  'The Resistance Orchestra',
  'Frida',
  'plaza',
  'I have a baton, nine empty stands and the most enormous opening chord. Find me some musicians.',
  [
    meet(
      0,
      'south',
      'Matthias',
      'Invite the violinist in Bochum',
      'I’ll bring the music. Nobody has to know I can’t read it.',
    ),
    meet(
      1,
      'dock',
      'Bruno',
      'Ask Bruno for a concertina',
      'My brother says he can hear me from Berlin. Let’s test it.',
    ),
    meet(
      2,
      'east',
      'Evi',
      'Find the drummer in Travemünde',
      'I’ve got the best snare in the Baltic. It used to be a biscuit tin.',
    ),
  ],
  'We play at supper. No tuning up until the soup is served.',
  'Camp music and morale',
  'orchestra',
);
resident(
  2,
  2,
  'The Enemy Medic',
  'Tilda',
  'market',
  'A military doctor put down his pistol and picked up a child. Now his own patrol is coming for him.',
  [
    meet(
      2,
      'gate',
      'Dr. Falk',
      'Accept the doctor’s surrender',
      'I know you have no reason to trust me. Ask the girl if her brother can come too.',
    ),
    defend(2, 'gate', 'Protect the doctor and the children', 'Keep the patrol away from the medical cart.'),
    accompany(
      2,
      'river',
      'plaza',
      'Dr. Falk',
      'Escort Dr. Falk into Lübeck',
      'He takes the back handles of the stretcher without a word.',
    ),
  ],
  'He sleeps in his coat beside the ward door. He says it saves time.',
  'Medical supplies and stronger aid',
  'doctor',
);
resident(
  2,
  3,
  'Nine Lives',
  'Maja',
  'south',
  'Nine kittens. Nine little holes in a fence. If I ever get them back together I am buying a very large basket.',
  [
    collect(
      2,
      'south',
      'Rescue all nine kittens in Wismar',
      'Listen for the squeaks among the barrels and check both sides of the lane.',
      'kitten',
      9,
    ),
  ],
  'Eight in the basket. One in your hood. That makes nine.',
  'Unique charm · basket bell',
  'kittens',
);
resident(
  2,
  4,
  'The Salt Register',
  'Finn',
  'dock',
  'The wrong names on a salt license can turn a fisherman into a smuggler overnight. There are sixty crossed-out names.',
  [
    sneak(
      2,
      'dock',
      'east',
      'Copy the legitimate salt seals',
      'Walk past the weigh station with the empty basket.',
    ),
    strongbox(
      2,
      'Recover the list of licenses',
      'Folded under the ledger is the original order to confiscate the fleet.',
    ),
  ],
  'The boats have their names painted on the bows again.',
  'A fish market',
  'market',
);
resident(
  2,
  5,
  'Foghorn',
  'Dora',
  'station',
  'A captain signals his patrol with the rescue horn. Every time it sounds someone puts out to sea for nothing.',
  [
    captainAt(2, 'Wrest control of the horn from a captain', 'Cut the patrol’s hold on the shore.'),
    restoreSite(
      2,
      'pier',
      'Reconnect the lifesaving horn',
      'Two low notes. A lantern answers from the rescue boat.',
      'boiler',
    ),
  ],
  'Tonight the boats will sleep in the harbor.',
  'Rescue crew and safe beds',
  'shelter',
);
resident(
  2,
  6,
  'The White Pennant',
  'Bo',
  'pier',
  'The Corsair has been intercepting boats under a medical flag. My wife is on the next one.',
  [
    localBoss(2, 'Secure passage for the hospital launch.'),
    findClue(2, 'dock', 'Check the launch crew list', 'A damp scrap with Bo’s address and a lipstick mark.'),
  ],
  'That woman can find me in any storm. Thank you for giving her a chance.',
  'Medical shipments',
  'clinic',
);

// Rhine Valley
resident(
  3,
  0,
  'Pressed Flowers',
  'Frieda',
  'west',
  'My sister labelled every vine in the valley. I can save the old varieties if I can match her leaves to the rows.',
  [
    collect(
      3,
      'orchard',
      'Match the three pressed vine leaves',
      'The largest leaf is shaped like the missing page in the book.',
      'leaf',
      3,
    ),
    findClue(
      3,
      'loft',
      'Find the vineyard planting diagram',
      'The rootstock is older than the house. Somebody has marked the row with a small wooden sun.',
    ),
  ],
  'All three took. Next autumn, come back for the first grapes.',
  'Grapes at the kitchen',
  'kitchen',
);
resident(
  3,
  1,
  'The Empty Chair',
  'Agathe',
  'plaza',
  'Our son Paul went to bring a neighbor across the river. We still set out a chair in case he comes in late.',
  [
    cargo(
      3,
      'Search two river caches for Paul’s satchel',
      'A jacket with the name Paul stitched under the collar.',
    ),
    meet(
      3,
      'pier',
      'Walter',
      'Ask the ferryman about Paul',
      'He put my boy in the boat first. The rope gave way before I could go back. I’ve carried his cap ever since.',
    ),
    findClue(
      3,
      'hill',
      'Record Paul’s name at the chapel',
      'The stonecutter adds “He went back for another.”',
    ),
  ],
  'We’ll put the chair by the window. His cap can have it for a while.',
  'Paul’s cap · memorial garden',
  'chair',
);
resident(
  3,
  2,
  'The Paper Mill',
  'Till',
  'loft',
  'My paper goes to the nurses disguised as wrapping. The watch wants to know why the butcher buys so much and sells so little.',
  [
    sneak(3, 'loft', 'south', 'Carry the blank forms to the miller', 'Avoid the lamplighter’s inspection.'),
    defend(
      3,
      'south',
      'Keep the mill running through the raid',
      'Guard the door while the last batch comes off the press.',
    ),
  ],
  'Tomorrow’s papers are already dry. They say everyone may travel.',
  'Passes at the station',
  'supply',
);
resident(
  3,
  3,
  'A Different Uniform',
  'Marta',
  'south',
  'I threw out my first nurse’s apron because the pockets were too small. I’d like to remember what used to fit inside them.',
  [
    findClue(
      3,
      'clinic',
      'Find the old hospital sewing basket',
      'A receipt for a second pocket, paid for by a railway apprentice.',
    ),
    collect(
      3,
      'market',
      'Choose three bolts of washable linen',
      'The white roll has enough material for six aprons.',
      'linen',
      3,
    ),
    workTogether(
      3,
      'south',
      'Lumi',
      'Sew new aprons with Lumi',
      'Put the pockets exactly where her hands reach without looking.',
    ),
  ],
  'In the old pocket, a sweet for you. In the new one, enough for the whole ward.',
  'Marta’s field hospital',
  'clinic',
  5,
);
resident(
  3,
  4,
  'Under the Floorboards',
  'Wilma',
  'inn',
  'The Ghost knows which room the nurses meet in. A man who sleeps on the stairs must have heard his name.',
  [
    strongbox(
      3,
      'Recover the hotel register',
      'Room seven has been charged twice every evening, though it has no bed.',
    ),
    sneak(
      3,
      'west',
      'inn',
      'Watch the stairwell without being seen',
      'Meet the lodger in the back room and help him move his radio.',
    ),
  ],
  'We meet in a different room every week. Tonight we’re meeting in the kitchen for a change.',
  'A nurses’ refuge',
  'shelter',
);
resident(
  3,
  5,
  'The Cork Fleet',
  'Udo',
  'river',
  'My children sail tiny boats with the nurses’ messages inside. A captain has begun catching them with a net.',
  [
    captainAt(3, 'Stop the patrol collecting cork boats', 'Drive the captain’s trappers away from the bank.'),
    collect(
      3,
      'dock',
      'Recover four cork boats from the reeds',
      'Each one bears a different name on its sail.',
      'boat',
      4,
    ),
  ],
  'We’re making one for you. How do you spell “unsinkable”?',
  'Riverbank watch',
  'watch',
);
resident(
  3,
  6,
  'Footprints in the Ward',
  'Emmy',
  'clinic',
  'The Ghost used to bring us flowers. That’s how he remembered which beds were near the exits.',
  [
    findClue(
      3,
      'inn',
      'Check the florist’s old order book',
      'Every bouquet carries a little card with a bed number.',
    ),
    localBoss(3, 'End the hunt for Marta’s nurses.'),
  ],
  'The first bunch went to the window bed. Nobody had to move.',
  'Doctors return to the valley',
  'clinic',
);

// Berlin
resident(
  4,
  0,
  'The Baker’s Promise',
  'Alois',
  'west',
  'I promised my youngest a loaf as big as her head when the oven worked again. She’s growing faster than I can fix it.',
  [
    collect(
      4,
      'loft',
      'Gather three sacks of flour',
      'The miller swept the last dry grain into three paper bags.',
      'flour',
      3,
    ),
    restoreSite(
      4,
      'west',
      'Mend the bakery oven',
      'Alois taps the crust. The sound brings the whole lane to the door.',
      'boiler',
    ),
    meet(
      4,
      'south',
      'Ilse',
      'Bring the first loaves to the families',
      'Still warm! I’m saving the heel for my brother. He likes the crunchy bit.',
    ),
  ],
  'It took two hands to carry that loaf. The oven stays on for the camp now.',
  'Permanent bakery · fresh bread',
  'bread',
);
resident(
  4,
  1,
  'Letters From Home',
  'Ida',
  'plaza',
  'The post office closed in the middle of my round. I’ve been carrying the last three letters so long they’re shaped like my back.',
  [
    meet(
      4,
      'west',
      'Alois',
      'Deliver the letter with the flour thumbprint',
      'She named the baby after me. Poor little thing.',
    ),
    meet(
      4,
      'east',
      'Else',
      'Deliver the envelope tied in blue',
      'My son has a job mending umbrellas. How lucky that it rains.',
    ),
    meet(
      4,
      'south',
      'Ruth',
      'Deliver the letter addressed to the porch light',
      'That was your grandmother’s way of giving our address. She used to turn the lamp toward the road.',
    ),
  ],
  'I had forgotten how light the bag could be. Your grandmother would be proud.',
  'Grandmother’s postcard · family history',
  'post',
);
resident(
  4,
  2,
  'The Unarmed Line',
  'Saffron',
  'saffron',
  'The supply runners want rifles. I want them home. Show me which parts of their route we can protect.',
  [
    findClue(
      4,
      'pier',
      'Locate the patrol’s signal mirror',
      'A scrap of glass on the eastern bank flashes every time a cart goes by.',
    ),
    workTogether(
      4,
      'bridge',
      'Saffron',
      'Plot the sentry’s blind spot',
      'Watch the reflection. Wave when the mirror turns to face the city.',
    ),
    defend(4, 'dock', 'Cover the supply runners', 'Protect the handcarts on the east bank.'),
  ],
  'They came back arguing about football. I think that means we got it right.',
  'Saffron’s patrol intelligence',
  'watch',
  0,
);
resident(
  4,
  3,
  'Pearl’s Photograph',
  'Pearl',
  'south',
  'I know my old house is gone. I also know where Mother hid the biscuit tin. Could you stand beside me while I look?',
  [
    findClue(
      4,
      'barn',
      'Search the rubble of Pearl’s childhood home',
      'The painted tiles are still there. Three blackbirds, two cherries, one loose corner.',
    ),
    workTogether(
      4,
      'barn',
      'Pearl',
      'Lift the hearthstone together',
      'Don’t let it drop. The tin is right underneath.',
    ),
    findClue(
      4,
      'loft',
      'Dry the photograph by the mill stove',
      'When the faces come through, Pearl laughs. She’d forgotten the ridiculous hat.',
    ),
  ],
  'Look. Dad’s wearing my scarf. That’s why I can never get the knot quite right.',
  'Photograph · Shadow Dash',
  'photo',
  3,
);
resident(
  4,
  4,
  'Whose Key Is It?',
  'Günter',
  'east',
  'I can’t afford a key for every family coming home. The district safe holds a tray of spares.',
  [
    strongbox(
      4,
      'Find the caretaker’s key tray',
      'A card labels the blue door with an apple, the yellow door with a bell.',
    ),
    deduce(
      4,
      'east',
      'Return the right key to the first family',
      'Their little girl remembers a bell on a yellow door.',
      ['Apple · blue', 'Bell · yellow', 'Bird · white'],
      1,
    ),
  ],
  'The lights are coming on one at a time. All down the street.',
  'Open homes and shelter',
  'shelter',
);
resident(
  4,
  5,
  'A Fine Pair of Boots',
  'Mikkel',
  'station',
  'My son’s boots are in the window of the captain’s office. He’s still in his socks under the ticket counter.',
  [
    captainAt(
      4,
      'Defeat a captain to open the quartermaster’s office',
      'Recover the confiscated children’s belongings.',
    ),
    collect(
      4,
      'depot',
      'Pick up three bundles of winter shoes',
      'Somebody had tied the pairs together by their laces.',
      'boots',
      3,
    ),
  ],
  'He ran all the way home. Never in my life have I seen him so eager to wear shoes.',
  'Winter footwear',
  'boots',
);
resident(
  4,
  6,
  'The First Departure',
  'Rosa',
  'station',
  'I wrote the destinations for the night trains in chalk. The Marshal had me wipe them all away.',
  [
    localBoss(4, 'Take back the railway for Berlin’s passengers.'),
    restoreSite(
      4,
      'station',
      'Restore the departure board',
      'The letters clatter into place. Every line ends in a town, not a number.',
      'switch',
    ),
  ],
  'The first train is late. Imagine being allowed to complain about that again.',
  'Platform market',
  'market',
);

// Eastern Front
resident(
  5,
  0,
  'The Little Soldier',
  'Fritz',
  'west',
  'There’s a boy in my old unit who sleeps with his boots on. He thinks they’ll send him home if he keeps them clean enough.',
  [
    sneak(
      5,
      'gate',
      'station',
      'Reach the recruit’s bunk unseen',
      'Follow the laundry wall. Fritz will give you the all-clear.',
    ),
    accompany(
      5,
      'station',
      'east',
      'Karl',
      'Walk Karl to his waiting family',
      'Take the east path away from the uniforms.',
    ),
  ],
  'He dropped his boots on the step and ran the rest of the way barefoot.',
  'Fritz’s old squad stands down',
  'deserter',
  4,
);
resident(
  5,
  1,
  'Small Change',
  'Anja',
  'market',
  'The station took my scales. I can’t give fair change with a tin cup and a guess.',
  [
    cargo(5, 'Look for the missing weights in two caches', 'The brass discs are stamped 1, 2 and 4.'),
    deduce(
      5,
      'plaza',
      'Balance a five-unit parcel',
      'There are three weights. Use the fewest that add up to five.',
      ['1 and 2', '2 and 4', '4 and 1'],
      2,
    ),
  ],
  'Your first bag of oats weighs exactly what it says. I checked twice.',
  'Fair-trade market',
  'market',
);
resident(
  5,
  2,
  'The White Cloth',
  'Petra',
  'plaza',
  'My brother wants to surrender. They keep shooting before he can find anything white to wave.',
  [
    collect(
      5,
      'south',
      'Cut three strips from the laundry line',
      'Leave the wedding linen. The sheets will do.',
      'flag',
      3,
    ),
    defend(
      5,
      'gate',
      'Protect Petra’s surrender party',
      'Hold off the rearguard while the conscripts lower their weapons.',
    ),
  ],
  'He folded that sheet like a flag. I think I’ll keep it like that.',
  'Surrendering soldiers · safe road',
  'watch',
);
resident(
  5,
  3,
  'Two Left Mittens',
  'Ernst',
  'south',
  'I keep knitting the wrong hand. The lady who taught me moved to Eastwatch. I want to know if she still needs wool.',
  [
    findClue(
      5,
      'east',
      'Find the wool seller’s new address',
      'A chalkboard asks for anyone who can knit left mittens.',
    ),
    meet(
      5,
      'shed',
      'Lisel',
      'Bring Ernst’s basket to Lisel',
      'I only ever learnt the right one. Please tell Ernst I shall expect him at tea.',
    ),
  ],
  'We’ve made eleven pairs. The twelfth pair is for you.',
  'A warm shelter',
  'shelter',
);
resident(
  5,
  4,
  'The Red Pencil',
  'Jutta',
  'inn',
  'If they move the school again, the children will be scattered. Help me get their addresses out of the safe.',
  [
    strongbox(5, 'Take the class photograph from the safe', 'The addresses are written in red on the back.'),
    sneak(
      5,
      'station',
      'gate',
      'Carry the list past the registrar',
      'The original belongs with the teacher, not the military office.',
    ),
  ],
  'I asked who wanted to sit at the back. Every hand went up.',
  'Classroom and a traveling teacher',
  'school',
);
resident(
  5,
  5,
  'A Dog at the Barrier',
  'Pavel',
  'pier',
  'The captain’s unit took our old sheepdog. She still comes running whenever she hears the milk whistle.',
  [
    captainAt(
      5,
      'Drive off the captain’s handlers',
      'Stop the field captain who requisitioned the farm dogs.',
    ),
    findClue(
      5,
      'barn',
      'Sound the milk whistle at the barn',
      'A furious bark. Then sixty pounds of delighted mud.',
    ),
  ],
  'She’s retired from duty. Except, apparently, for guarding the cheese.',
  'Farm supplies',
  'supply',
);
resident(
  5,
  6,
  'The Last Salute',
  'Klara',
  'east',
  'The Iron Commander keeps sending patrols after deserters. My two brothers are still hiding under the station.',
  [
    localBoss(5, 'End the pursuit of the deserters.'),
    accompany(
      5,
      'station',
      'east',
      'Viktor',
      'Escort the brothers back to Klara',
      'They do not look back until they see the porch.',
    ),
  ],
  'They saluted me at the door. I saluted back with a tea towel.',
  'Volunteers for the final crossing',
  'watch',
);

// Black Forest
resident(
  6,
  0,
  'The Last Apple Tree',
  'Oskar',
  'west',
  'The old tree split in the frost. I saved enough shoots for three more if you can help me find a sheltered spot.',
  [
    collect(
      6,
      'orchard',
      'Take three living cuttings from the tree',
      'Choose branches with green under the bark.',
      'shoot',
      3,
    ),
    workTogether(
      6,
      'west',
      'Pearl',
      'Plant the saplings behind the wall',
      'Pearl can tie the top branches out of the wind.',
    ),
  ],
  'There are leaves already. Bring a basket next time.',
  'Renewable apples',
  'apples',
);
resident(
  6,
  1,
  'Pine Needle Post',
  'Heidi',
  'plaza',
  'These notes smell of pine and candle smoke. There must be another cottage behind the ridge.',
  [
    cargo(6, 'Follow two hidden caches of letters', 'Both are addressed to the keeper of the green lantern.'),
    findClue(
      6,
      'woods',
      'Locate the cottage with a green lantern',
      'A weather-worn letterbox. Inside, a thank-you note to the postwoman.',
    ),
  ],
  'No stamp for this address. I’ll walk the last mile myself.',
  'A woodland safe house',
  'shelter',
);
resident(
  6,
  2,
  'Firebreak',
  'Bruno',
  'woods',
  'They lit a signal fire in the dry brush. I have two buckets. They have an entire patrol.',
  [
    defend(6, 'woods', 'Protect the bucket line', 'Keep the patrol busy while the foresters wet the brush.'),
    restoreSite(
      6,
      'mine',
      'Bring the woodland pump online',
      'Clear water turns the ashes dark. A little green shoot survived.',
      'motor',
    ),
  ],
  'Watch the path tomorrow. Everything that can grow will be trying.',
  'Foresters’ patrol',
  'watch',
);
resident(
  6,
  3,
  'The Long Shortcut',
  'Hilda',
  'south',
  'My students used to cut through a hollow oak. One of them left a precious book on the other side.',
  [
    workTogether(
      6,
      'woods',
      'Pearl',
      'Slip a rope through the hollow trunk',
      'Pearl can fit if she leaves the satchel.',
    ),
    findClue(
      6,
      'hill',
      'Look inside the hollow oak',
      'The book is blank except for twenty different versions of one very small signature.',
    ),
  ],
  'He was practising. Yesterday he wrote his whole name for the first time.',
  'A woodland school',
  'school',
);
resident(
  6,
  4,
  'The Cuckoo Clock',
  'Albin',
  'inn',
  'The little bird carries a warning to anyone on the run. The Huntsman’s clerk put the spring in a safe.',
  [
    strongbox(
      6,
      'Recover the clockmaker’s spring',
      'Wrapped in a yellow square torn from the cuckoo’s wing.',
    ),
    sneak(
      6,
      'plaza',
      'river',
      'Return the clock past the checkpoint',
      'Wait for the watch to turn before crossing the road.',
    ),
    restoreSite(
      6,
      'inn',
      'Restart the walnut clock',
      'The bird sings on the half-hour and stays quiet when a patrol is near.',
      'switch',
    ),
  ],
  'Nobody complains about the noise anymore.',
  'Lookouts on the paths',
  'watch',
);
resident(
  6,
  5,
  'Briar and Thorn',
  'Alma',
  'mine',
  'We put ribbon on trees to lead people to safety. A captain has been moving it toward the hunting lodge.',
  [
    captainAt(
      6,
      'Find the captain who moved the markers',
      'Recover the stolen trail markers from the local captain.',
    ),
    collect(
      6,
      'woods',
      'Rehang the four trail ribbons',
      'Knot the blue ends twice so nobody can mistake them.',
      'bow',
      4,
    ),
  ],
  'A whole family came down the trail tonight. Nobody lost a step.',
  'Refugee supplies',
  'supply',
);
resident(
  6,
  6,
  'The Stag Path',
  'Linus',
  'hill',
  'The Huntsman keeps getting closer to the hidden settlement. I want to walk the old stag path without looking over my shoulder.',
  [
    localBoss(6, 'End the Huntsman’s search for the refugees.'),
    findClue(
      6,
      'woods',
      'Take down the last tracking notice',
      'The paper tears right through the painted face of a frightened child.',
    ),
  ],
  'There are wildflowers along the path. I’d forgotten how many.',
  'Open forest trails',
  'apples',
);

// Bavarian Alps
resident(
  7,
  0,
  'Snowbound',
  'Berta',
  'west',
  'The boiler has gone out and the weather office promises a storm. You can hear the pipes freezing one at a time.',
  [
    collect(
      7,
      'loft',
      'Bring back three dry fuel baskets',
      'Heat rises. Berta has kept the top shelf dry.',
      'coal',
      3,
    ),
    restoreSite(
      7,
      'west',
      'Restore heat to the village',
      'The first thing to thaw is a row of small boots.',
      'boiler',
    ),
  ],
  'My husband made these for the rescue team. I think you qualify.',
  'Cold-weather equipment',
  'snow',
);
resident(
  7,
  1,
  'The Quiet Station',
  'Otto',
  'station',
  'I designed this station for people going on holiday. I was the one who closed the ticket office. Let me open it again.',
  [
    cargo(
      7,
      'Recover the telegraph spools from two caches',
      'The old spools are stamped with the names of summer resorts.',
    ),
    workTogether(
      7,
      'station',
      'Otto',
      'Reconnect the points with Otto',
      'You set the blade. He’ll check the gap.',
    ),
    restoreSite(7, 'south', 'Light the Füssen station board', 'The first ticket is a return.', 'lamp'),
  ],
  'We can stop here now. All the passengers who want to can get off.',
  'Füssen express stop',
  'station',
  6,
);
resident(
  7,
  2,
  'Avalanche Dogs',
  'Otmar',
  'pass',
  'The rescue dogs won’t work with guns going off. I have three names left on my list and the light is going.',
  [
    defend(7, 'pass', 'Secure the search line', 'Keep the patrol out of the rescue lane.'),
    collect(
      7,
      'west',
      'Follow the dogs to three stranded hikers',
      'A glove, a voice, a hand above the snow.',
      'villager',
      3,
    ),
  ],
  'The dogs got sausages. The hikers asked for the same.',
  'Mountain rescue service',
  'clinic',
);
resident(
  7,
  3,
  'The Last Waltz',
  'Magda',
  'south',
  'Our gramophone survived the fall of the roof. The record did not. My husband and I met halfway through the second verse.',
  [
    meet(
      7,
      'west',
      'Berta',
      'Ask after a copy of the mountain waltz',
      'My sister lent it to the hotel for the winter dances.',
    ),
    findClue(
      7,
      'inn',
      'Search the hotel’s velvet sleeves',
      'Between two military marches, a waltz in three-quarter time.',
    ),
  ],
  'We started the record from the middle. It seemed right.',
  'Music in the square',
  'music',
);
resident(
  7,
  4,
  'The Glass Eye',
  'Anton',
  'depot',
  'The weather station uses a glass eye to signal the pass. The army took it to watch the road instead.',
  [
    strongbox(7, 'Locate the glass lens in the safe', 'The edge bears the weather service’s little cloud.'),
    sneak(
      7,
      'depot',
      'rail',
      'Carry the lens past the garrison',
      'Cup the lens against your coat to hide its glint.',
    ),
  ],
  'A clear sky tomorrow. That message is for everybody.',
  'Pass watch',
  'watch',
);
resident(
  7,
  5,
  'A Bag of Nails',
  'Gerda',
  'east',
  'Every bridge plank takes six nails. The patrol requisitioned the entire hardware store for a parade stand.',
  [
    captainAt(7, 'Defeat a captain and reclaim the hardware', 'Recover the stamped supply permit.'),
    workTogether(
      7,
      'bridge',
      'Cinder',
      'Reinforce the crossing for sledges',
      'Keep pressure on the plank until the last nail is flush.',
    ),
  ],
  'The stand has a very short front row now. The bridge is splendid.',
  'Sledges loaded with supplies',
  'supply',
);
resident(
  7,
  6,
  'An Open Window',
  'Josef',
  'plaza',
  'When the Avalanche patrols, we close every shutter. My daughter thinks the mountains have gone away.',
  [
    localBoss(7, 'Drive the Avalanche out of the high pass.'),
    meet(
      7,
      'south',
      'Leni',
      'Show Leni the mountain trail',
      'I can see all the way to the top. Can they see us too?',
    ),
  ],
  'We had breakfast by the window. It lasted nearly all morning.',
  'Open inns and hot meals',
  'kitchen',
);

// Elbe Highlands
resident(
  8,
  0,
  'The Bell Ringer',
  'Sofia',
  'west',
  'My father counted time for the town for fifty years. I can’t remember which bell he rang for an all-clear.',
  [
    findClue(
      8,
      'hill',
      'Read the bell ringer’s pencilled key',
      'Deep for danger. High for home. Two notes to open the doors.',
    ),
    deduce(
      8,
      'west',
      'Ring the all-clear',
      'Two notes for open doors. Home is the higher bell.',
      ['Low, high', 'High, high', 'Low, low'],
      1,
    ),
  ],
  'He would have told me I was a beat late. He would have been smiling.',
  'All-clear bell',
  'music',
);
resident(
  8,
  1,
  'The Coat Check',
  'Rainer',
  'station',
  'Forty coats and every ticket lost. A folded letter in a pocket might tell me who has been walking home cold.',
  [
    cargo(
      8,
      'Look for two bundles of cloakroom tickets',
      'One pair of numbers agrees. Ticket 36, a child’s oilskin.',
    ),
    meet(
      8,
      'west',
      'Leni',
      'Return the little yellow coat',
      'He said he would keep it safe. I’m glad somebody did.',
    ),
  ],
  'One down. Thirty-nine to go. I have all winter.',
  'Warm beds at the station',
  'shelter',
);
resident(
  8,
  2,
  'The Other Frequency',
  'Ines',
  'radio',
  'There’s a violin hiding under every official bulletin. Somebody is broadcasting to the children after dark.',
  [
    sneak(
      8,
      'station',
      'tower',
      'Trace the music to a hidden transmitter',
      'The guard hears only the bulletin. Keep the receiver close.',
    ),
    defend(
      8,
      'tower',
      'Protect the children’s broadcast',
      'Stay near the transmitter until the end of the lullaby.',
    ),
  ],
  'The violinist asked for requests. There were so many we had to find a second notebook.',
  'Evening radio music',
  'music',
);
resident(
  8,
  3,
  'Paper Boats',
  'Max',
  'south',
  'I make a boat every time my sister misses the ferry. They’re almost up to the ceiling.',
  [
    collect(
      8,
      'river',
      'Gather the four boats caught in the rushes',
      'Someone has drawn a return arrow on the last one.',
      'boat',
      4,
    ),
    accompany(
      8,
      'dock',
      'east',
      'Nele',
      'Walk Nele back to her brother’s road',
      'She brings a paper lighthouse to guide them in.',
    ),
  ],
  'She says we can launch them all on Sunday.',
  'Volunteer ferrymen',
  'supply',
);
resident(
  8,
  4,
  'An Honest Stamp',
  'Valentin',
  'market',
  'A clerk sells places on an empty train. He uses my name. I want everyone to know those tickets were never mine.',
  [
    strongbox(
      8,
      'Find the duplicate railway seal',
      'The forged crest has six spokes. The real one has five.',
    ),
    sneak(
      8,
      'gate',
      'station',
      'Replace the false timetable',
      'Post the list of refunds where everyone can see it.',
    ),
  ],
  'I’ll be at this window every day until the last coin is returned.',
  'Ticket office market',
  'market',
);
resident(
  8,
  5,
  'The Courier’s Bicycle',
  'Sabine',
  'east',
  'I could carry a dozen parcels on that bicycle. The captain rides it from his house to his office next door.',
  [
    captainAt(8, 'Recover Sabine’s bicycle from a captain', 'Get the bicycle keys back.'),
    restoreSite(
      8,
      'shed',
      'Mend the bent chain',
      'The bell works. Sabine demonstrates it twelve times.',
      'motor',
    ),
  ],
  'I can carry messages to the farthest street before the soup gets cold.',
  'Courier patrol',
  'watch',
);
resident(
  8,
  6,
  'Tickets, Please',
  'Moritz',
  'station',
  'The Conductor takes people aboard and crosses out their names. I want a railway ticket to mean a journey again.',
  [
    findClue(
      8,
      'depot',
      'Recover the crossed-out passenger ledger',
      'The conductor kept full names on the back sheets.',
    ),
    localBoss(8, 'Free the central junction from the Conductor.'),
  ],
  'I asked a passenger where he wanted to go. It took him a moment to understand the question.',
  'The highland railway reopens',
  'supply',
);
