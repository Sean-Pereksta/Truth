'use strict';
// The quest step is the permanent identifier. A room's last stop hands
// control back to that step's original puzzle, choice or hand-in.
const interiors = {};
function interior(token, stage, title, cast, tasks) {
  interiors[token] = { stage, title, cast, tasks };
}
const lookInside = (x, action, object, line, options) => ({ x, action, object, line, ...options });
// Pearl can find a clue and hold it up while Nyx tells the memory.
const familyClue = (...args) => ({ ...lookInside(...args), voice: 'Nyx' });
const listenTo = (x, who, line, options) => ({ x, action: 'Talk to ' + who, who, line, ...options });
const lastCall = (x, action) => ({ x, action, final: true });
const roomBoard = (x, action, board) => ({ x, action, board });
const roomMachine = (x, action, who, machine) => ({ x, action, who, machine });
const consider = (answers, correct, again) => ({ answers, correct, again });

// I • A name on a platform, a familiar sound, and a child alone.
interior(
  'c1.2',
  0,
  'The market platform',
  [
    ['Ida', 1295, 'calm'],
    ['Pearl', 631],
  ],
  [
    listenTo(
      1295,
      'Ida',
      'A red pencil? A nurse came in with one last week. She bought a ticket to Berlin, then gave it to a boy. She spent the night on that bench.',
    ),
    familyClue(
      899,
      'Search beneath the bench',
      'ticket',
      'A used ticket folded once, corner to corner. Mama made little boats like this while she waited for my train after school.',
    ),
    listenTo(
      631,
      'Pearl',
      () =>
        S.story.choices.confide === 0
          ? 'The letter said the porch light was on. Did she really leave it on for you every night?'
          : 'You put the letter away very quickly. I won’t ask to read it. I do need to know what that red circle means.',
      { answers: ['Show her the folded ticket'], mood: 'worried' },
    ),
    familyClue(
      197,
      'Open the porter’s case',
      'watch',
      'My watch stopped while I was asleep. The porter keeps a clock inside his case. It’s a quarter past eleven and I can hear wheels.',
    ),
    listenTo(
      1295,
      'Ida',
      'They put a fresh schedule up every morning. Take a look at the old one behind it. Mind the corners, they’ve used paste.',
    ),
    lastCall(1457, 'Compare the two schedules'),
  ],
);
interior(
  'c2.4',
  11,
  'The first broadcast',
  [
    ['Saffron', 723, 'calm'],
    ['Cinder', 298, 'joy'],
  ],
  [
    listenTo(
      723,
      'Saffron',
      'We have five families standing outside a dark station waiting for an answer. Can you give me enough electricity to say two words?',
    ),
    listenTo(
      298,
      'Cinder',
      'I can hear the telephone. A line from your father’s old workshop runs under these boards. Find the little drawing of a pear. He never could draw an apple.',
    ),
    familyClue(
      1229,
      'Turn over the blotter',
      'plans',
      'There it is, right next to the call sign. There’s a tiny worm smiling out of it. I drew that bit.',
    ),
    lastCall(234, 'Connect the field radio'),
  ],
);
interior(
  'c3.1',
  2,
  'The first arrivals',
  [
    ['Lumi', 492, 'calm'],
    ['Ilse', 1050],
  ],
  [
    listenTo(
      492,
      'Lumi',
      'Someone moved the bags when I was out. My youngest patient thinks the red one is full of mice. She’s right about the noise.',
    ),
    lookInside(
      188,
      'Check the linen cupboard',
      'medicine',
      'Nothing except a tiny blue sock, six empty bottles and enough lavender to make my nose itch.',
    ),
    listenTo(
      1050,
      'Ilse',
      'My brother helped unload the wagon. He took the one that squeaks over to the screen because it woke the baby up.',
    ),
    lookInside(
      1380,
      'Look behind the screen',
      'case',
      'One bag has a brass clasp. The other has two green buttons. Which one was it?',
      consider(
        ['Try the brass clasp', 'Try the buttons'],
        0,
        'A buckle can squeak. The buttons are sewn on with wool.',
      ),
    ),
    lastCall(1082, 'Show Ilse the bag'),
  ],
);
interior(
  'c4.1',
  0,
  'Lost luggage',
  [
    ['Alois', 713],
    ['Ida', 1265],
  ],
  [
    listenTo(
      713,
      'Alois',
      'The lad was too short to see into the ticket window. I lifted him up. You’d be surprised how little a child weighs when he hasn’t eaten in days.',
    ),
    lookInside(
      1450,
      'Check the claim slips',
      'list',
      'They’ve marked three bags for the last coach. A musician, a child and a railway worker. The names ran when it rained.',
    ),
    lookInside(
      237,
      'Listen at the luggage cart',
      'case',
      'A hollow knock. Something small rolls from side to side. Another case has a bow tied to it. There’s oil soaking through the third one.',
    ),
    listenTo(
      1265,
      'Ida',
      'One tag says “musical instrument”. One has a wrench. The boy told me his father had made him a little train. Which case do we need?',
      consider(['The bow', 'The rolling sound', 'The oil stain'], 1, 'Listen for the wooden wheels.'),
    ),
    lastCall(179, 'Unfasten the child’s case'),
  ],
);
interior(
  'c5.4',
  11,
  'The Marshal’s files',
  [['Pearl', 1037]],
  [
    lookInside(
      1298,
      'Check the dispatch tray',
      'letter',
      'A courier has signed for the same packet every day this week. His signature is a neat little drawing of a lantern.',
    ),
    listenTo(
      1037,
      'Pearl',
      'There’s a map of hospitals behind this one. The pins go right through both sheets. Hold the bottom while I lift.',
    ),
    lookInside(
      738,
      'Line up the two maps',
      'map',
      'Every new railway siding ends at a ward. My father drew these lines. Did he ever ask what the buildings were for?',
    ),
    familyClue(
      252,
      'Listen to the operator',
      'phone',
      '“Would the engineer’s office confirm receipt?” A voice cuts in. I’d forgotten how he clears his throat before he speaks.',
      { mood: 'worried' },
    ),
    lastCall(1377, 'Collect the carbon copy'),
  ],
);

function railPlan(title, who, prompt, jobs, switches, solution, stops = []) {
  return { title, who, prompt, jobs, switches, solution, stops };
}
function sortPlan(title, who, prompt, order, pairs, finish) {
  return { title, who, prompt, order, pairs, finish };
}
interior(
  'c1.3',
  4,
  'The north signal box',
  [['Cinder', 1147, 'calm']],
  [
    listenTo(
      1147,
      'Cinder',
      'This box went dark three nights ago. The operator was my neighbour. She’s left the timetable set to the hour the first hospital wagon disappeared.',
    ),
    lookInside(
      285,
      'Trace the chalk lines',
      'map',
      'A milk train, a goods train and a passenger service. There’s a fourth line under the chalk. It goes where the passenger train ought to go.',
    ),
    roomBoard(
      795,
      'Work the points',
      railPlan(
        'The missing service',
        'Cinder',
        'Set the three scheduled trains back on their lines. We’ll see which track is missing from the book.',
        ['Milk', 'Freight', 'Passengers'],
        '121',
        '110',
      ),
    ),
    lookInside(
      1350,
      'Read the operator’s note',
      'letter',
      '“They told me to wipe 417 off the board. I’ve put the ticket somewhere the rain won’t get it.”',
    ),
    lastCall(308, 'Look under the board'),
  ],
);
interior(
  'c8.0',
  1,
  'Undelivered names',
  [
    ['Ida', 561],
    ['Lumi', 1222],
  ],
  [
    listenTo(
      561,
      'Ida',
      'I’ve sorted these letters by the name on the envelope. People have been writing to beds instead of houses. Some of these addresses are empty now.',
    ),
    lookInside(
      164,
      'Empty the ward sack',
      'letters',
      'Three letters survived the flood. The ink ran. I can still make out little things about the people they’re for.',
    ),
    roomBoard(
      784,
      'Sort the letters',
      sortPlan(
        'Letters to the ward',
        'Ida',
        'Use the details in each letter to find its reader. Match the three portraits to the envelopes.',
        [1, 2, 0],
        [
          ['Kurt', 'Kurt', 'Carries a tiny wooden train.', '“Your engine lost a wheel.”'],
          ['Greta', 'Greta', 'Keeps the inn by the sea.', '“Save my room upstairs.”'],
          ['Alois', 'Alois', 'Starts work before dawn.', '“The rye has risen.”'],
        ],
        'Seal the letters',
      ),
    ),
    listenTo(
      1222,
      'Lumi',
      'This woman’s letter came back with an extra line. “Erika has moved to the hospital near the coast.” Could you bring me the slips from the sorting tray?',
    ),
    lastCall(698, 'Read the admission slips'),
  ],
);

// II • The people behind the lights.
interior(
  'c6.1',
  3,
  'A light in the window',
  [
    ['Greta', 549, 'calm'],
    ['Bruno', 1122, 'calm'],
  ],
  [
    listenTo(
      549,
      'Greta',
      'The fishing boats are my clock. The last one in draws a little fish in the tide book. Our visitor tipped a pint over that page. Convenient.',
    ),
    lookInside(
      976,
      'Lift the wet pages',
      'book',
      'The last two fish have the same long whiskers. Whoever drew them left enough ink on the bar to print a third.',
    ),
    listenTo(
      1122,
      'Bruno',
      'The twins share everything, including a pen. You want the receipts. Greta pins those to the door and gives the fish to the children.',
    ),
    lookInside(
      223,
      'Take the receipts',
      'list',
      'Low tide at midnight. A crate of plaice, two nets of cockles, and one empty box with a curl of red wool in it.',
    ),
    lookInside(
      1412,
      'Check the moorings',
      'map',
      'There are three berths out there. Only two sets of wet tracks come up from the water.',
    ),
    lastCall(626, 'Compare the signatures'),
  ],
);
interior(
  'c7.0',
  2,
  'Lumi’s night shift',
  [
    ['Lumi', 808, 'calm'],
    ['Tilda', 1210],
  ],
  [
    listenTo(
      1210,
      'Tilda',
      'The lamps will be out from here to the quay. We’ve been sewing shapes into the bags so people can tell them apart by touch.',
    ),
    familyClue(
      155,
      'Find the labels',
      'letter',
      'The stitches are as small and even as the ones on my old school coat. Even the little knot is in the same place.',
    ),
    roomBoard(
      806,
      'Pack the bags',
      sortPlan(
        'A bag for every door',
        'Lumi',
        'Use the embroidered marks to put the right supplies by each door before the lights go out.',
        [2, 0, 3, 1],
        [
          ['lamp', 'Lamp oil', 'Two bright rays', 'The lighthouse'],
          ['case', 'Fresh linen', 'A gull on a wave', 'The fishing quay'],
          ['letter', 'Letters', 'A nib and ink', 'The post office'],
          ['medicine', 'Sealed flasks', 'A heart above a bed', 'The night ward'],
        ],
        'Tie the straps',
      ),
    ),
    listenTo(
      808,
      'Lumi',
      'See the heart? Somebody sewed a green one right through my pillow last night. I woke up with a heart on my cheek.',
      { mood: 'laugh' },
    ),
    lastCall(881, 'Take the last flasks'),
  ],
);
interior(
  'c9.0',
  10,
  'Second Chance',
  [
    ['Ansel', 900],
    ['Evi', 337, 'calm'],
  ],
  [
    listenTo(
      337,
      'Evi',
      'Every time he walks past that boat he touches the rail. He hasn’t put a foot on deck since the night he lost the first one.',
    ),
    lookInside(
      1231,
      'Count the oilskins',
      'list',
      'Ten coats on the rail. A small yellow one with a hood hangs behind the others. Someone has rolled up the cuffs.',
    ),
    listenTo(
      900,
      'Ansel',
      'My daughter’s. She used to sit up on my shoulders and tell me which way the wind was blowing. Usually the wrong way.',
      { mood: 'sad' },
    ),
    lookInside(
      1478,
      'Look back at the harbour',
      'lamp',
      'The light on the breakwater blinks twice and pauses. A third flash from the attic over the inn. They’re waiting for us.',
    ),
    listenTo(
      337,
      'Evi',
      'I’ll be here to take the rope when he comes back. Tell him I made a mess of the cuffs. He can fix them in the morning.',
    ),
    lastCall(900, 'Ask Ansel to sail'),
  ],
);
interior(
  'c10.5',
  2,
  'The beds by the wall',
  [
    ['Marta', 1105],
    ['Lumi', 360, 'calm'],
  ],
  [
    listenTo(
      360,
      'Lumi',
      'She’s been keeping the empty beds made. If an inspector comes, he sees a full ward and goes away.',
    ),
    familyClue(
      561,
      'Lift the pillow',
      'letter',
      'There are letters here. One has my name on it. It still smells of the woodsmoke from our kitchen.',
    ),
    listenTo(
      1105,
      'Marta',
      'You may read it if you like. I wrote it before the first train. About our neighbour’s cat getting into the blackberry jam. Nothing very important.',
    ),
    listenTo(
      1105,
      'Marta',
      'I’ve forgotten how to ask you a very ordinary thing. Did you have a good birthday?',
      {
        answers: ['Pearl found a candle.', 'I missed your cake.'],
        choice: 'birthday',
        mood: 'sad',
      },
    ),
    familyClue(
      1362,
      'Set the lantern by the bed',
      'lamp',
      'I was going to ask if I could sleep here tonight. There’s barely space on the floor between the beds.',
    ),
    lastCall(1105, 'Ask Mama what she needs'),
  ],
);

// III • The names on Otto's work.
interior(
  'c11.2',
  6,
  'The apprentice bench',
  [
    ['Cinder', 555, 'calm'],
    ['Emil', 1174, 'calm'],
  ],
  [
    listenTo(
      555,
      'Cinder',
      'Your father would make us put everything back exactly where we’d found it. Even the shavings, someone once asked. Never seen him so pleased by a question.',
    ),
    lookInside(
      195,
      'Check the tool wall',
      'tools',
      'The wood is worn smooth below a little pair of pliers. His initials are on the tool above them and mine are on the little pair.',
    ),
    roomBoard(
      934,
      'Return the tools',
      sortPlan(
        'A place for everything',
        'Cinder',
        'Match the apprentices’ finished pieces to the tools they borrowed for the exhibition.',
        [3, 1, 0, 2],
        [
          ['watch', 'A clock face', 'Sixty fine marks on a brass disc.', 'A fine-point graver'],
          ['case', 'A leather satchel', 'A long seam of small even stitches.', 'An awl and waxed thread'],
          ['key', 'A cabinet key', 'Fresh grooves in the teeth.', 'A narrow steel file'],
          ['plans', 'A wheel plan', 'Two circles with one centre.', 'A pair of compasses'],
        ],
        'Return the key',
      ),
    ),
    listenTo(
      1174,
      'Emil',
      'Cinder came in the night before and turned his entry face down so the judges wouldn’t see whose work it was. They knew all the same.',
    ),
    lastCall(216, 'Read the prize list'),
  ],
);
interior(
  'c12.2',
  11,
  'The time office',
  [
    ['Emil', 687],
    ['Cinder', 270],
  ],
  [
    listenTo(
      687,
      'Emil',
      'I’ve marked every occupied room on the map. There ought to be twenty-seven people on the night shift. There are twenty-eight lights.',
    ),
    lookInside(
      915,
      'Read the attendance chart',
      'list',
      'The timekeeper wears two coats. One belongs to his father, a retired worker. His name is still on the brass plate.',
    ),
    lookInside(
      1390,
      'Check the foreman’s notes',
      'book',
      'The cleaners clock in after the bell. There’s a note asking for the boiler room to stay open until they’ve finished.',
    ),
    listenTo(
      270,
      'Cinder',
      'I’ll put the call through. Who hasn’t had a warning yet?',
      consider(
        ['The night cleaners', 'The retired worker', 'The morning shift'],
        0,
        'Who comes in after the last regular shift?',
      ),
    ),
    lookInside(
      210,
      'Call the boiler room',
      'phone',
      'Twenty-eight answers. Somebody at the end of the line says, “Thank you for counting us.”',
    ),
    lastCall(814, 'Copy the bell instructions'),
  ],
);
interior(
  'c13.1',
  5,
  'The taller line',
  [
    ['Else', 1305, 'calm'],
    ['Pearl', 523],
  ],
  [
    listenTo(
      1305,
      'Else',
      'Coffee with no sugar and a glass of water. I used to bring him a little plate of biscuits too. He’d slip them into his pockets for you.',
    ),
    familyClue(
      877,
      'Turn the model over',
      'watch',
      'There are crumbs in the little coal wagon. I used to tell him that engines could run on biscuits if you broke them small enough.',
    ),
    listenTo(
      523,
      'Pearl',
      'Mine had a bent wheel. One day I came home and it ran straight. He never said he’d been there.',
      {
        choice: 'model',
        answers: ['Leave it for him to find.', 'Leave a note and take it to the children.'],
      },
    ),
    familyClue(
      198,
      'Unroll the drawings',
      'plans',
      'His ruler has my name on it, down where zero ought to be. The lines along the edge of the door are spaced a year apart.',
    ),
    lastCall(1481, 'Stand against the frame'),
  ],
);
interior(
  'c14.3',
  4,
  'The west bank signal box',
  [
    ['Saffron', 490, 'calm'],
    ['Cinder', 1346],
  ],
  [
    listenTo(
      490,
      'Saffron',
      'The train behind that shipment has twenty families aboard. If we hold them at the same signal they’ll be caught when the patrol comes through.',
    ),
    lookInside(
      207,
      'Read the crossing board',
      'map',
      'The branch on the hill is still clear. The cinder wagons have to stop once to take on water. The families can cross while they wait.',
    ),
    roomBoard(
      782,
      'Separate the trains',
      railPlan(
        'A bridge for the families',
        'Cinder',
        'Give the family train the clear line. Take the freight to the siding and send the coal wagons through their water stop.',
        ['Families', 'Freight', 'Coal'],
        '21212',
        '11010',
        [[2, 0]],
      ),
    ),
    listenTo(
      1346,
      'Cinder',
      'That’s his little brass plate up there. The one that says how much the bridge can carry. Someday I’ll tell him how many went across tonight.',
    ),
    lastCall(927, 'Lock the siding'),
  ],
);
interior(
  'c15.3',
  5,
  'Two cups of coffee',
  [['Pearl', 1392]],
  [
    familyClue(
      512,
      'Feel the coffee cup',
      'letter',
      'It’s still warm. The other one has milk in it. I don’t know if he’s expecting me or if there are always two cups.',
    ),
    listenTo(
      1392,
      'Pearl',
      () =>
        S.story.choices.model === 0
          ? 'He straightened the little engine. Look at the clean mark under the wheels.'
          : 'He’s drawn a station on the back of our note. Look, he wants to know if the children need a second engine.',
      { mood: 'sad' },
    ),
    familyClue(
      267,
      'Open the survey roll',
      'plans',
      'The blue pencil shows the places the railway will reach by winter. It goes right through the village where Pearl was born.',
    ),
    listenTo(
      1392,
      'Pearl',
      'When you see him, don’t tell him I forgive him. Tell him there was a pear tree where he drew that line.',
    ),
    lastCall(950, 'Leave the papers out'),
  ],
);

// IV • People left off the roll.
interior(
  'c16.4',
  9,
  'The classroom',
  [
    ['Kurt', 960],
    ['Heidi', 1336, 'calm'],
  ],
  [
    listenTo(
      1336,
      'Heidi',
      'I’ve got a map of the whole world on that wall. The children would like an expedition as far as the warm side of the room.',
    ),
    lookInside(
      451,
      'Count the dry logs',
      'list',
      'Six seasoned logs and a basket of pinecones. Each cone has a name scratched into it.',
    ),
    listenTo(
      960,
      'Kurt',
      'Those are our passengers. When we find someone a house, we take them off the train. You can have the ones at the front.',
      { mood: 'joy' },
    ),
    lookInside(
      293,
      'Find the empty seats',
      'book',
      'The chalked-over names have roofs drawn above them. One of the roofs has an apple tree. “For Nyx,” it says, “in case he gets tired.”',
    ),
    roomBoard(
      1267,
      'Find each child a bed',
      sortPlan(
        'Three new roofs',
        'Heidi',
        'Take the last passengers off Kurt’s train. Each household has sent a note with directions.',
        [2, 0, 1],
        [
          ['Leni', 'Leni', 'Her aunt runs the mill.', 'The house with a water wheel'],
          ['Nele', 'Nele', 'Her sister tends the bees.', 'The cottage by the hives'],
          ['Max', 'Max', 'His grandmother makes glass.', 'The house beside the kiln'],
        ],
        'Draw three roofs',
      ),
    ),
    lastCall(553, 'Connect the school stove'),
  ],
);
interior(
  'c17.1',
  0,
  'The last man on watch',
  [['Fritz', 1148, 'worried']],
  [
    lookInside(
      167,
      'Check behind the cart',
      'letter',
      '“Tell my brother I turned in my rifle.” The envelope has no address. The flap is damp.',
    ),
    lookInside(
      841,
      'Follow the tracks',
      'map',
      'The boots went as far as the ticket window and back. They’ve made the trip six times.',
    ),
    listenTo(
      1148,
      'Fritz',
      'Don’t come any nearer. I’m supposed to call someone if I see a stranger. Please. There’s still time for you to go.',
    ),
    lookInside(
      672,
      'Set the letter on the bench',
      'letter',
      'I leave the paper where he can see it and go two steps back. He comes three steps forward.',
    ),
    lastCall(1148, 'Wait for Fritz'),
  ],
);
interior(
  'c18.0',
  2,
  'The last hospital',
  [
    ['Marta', 833],
    ['Lumi', 302],
    ['Erika', 1267],
  ],
  [
    listenTo(
      302,
      'Lumi',
      'The carts have gone ahead. Your mother keeps doing the rounds, changing pillowcases. Nobody’s told the patients what’s coming.',
    ),
    listenTo(
      1267,
      'Erika',
      'When my boys were frightened, I made them responsible for something small. A pair of gloves. A rabbit. Could we have a job?',
    ),
    roomBoard(
      540,
      'Pair the travelling companions',
      sortPlan(
        'Travelling in pairs',
        'Marta',
        'Each person has offered to look after somebody on the road. Place their things where the drivers will see them.',
        [3, 0, 1, 2],
        [
          ['Erika', 'Erika', 'Knows how to settle a fretful child.', 'Cart 2 · the twins'],
          ['Lumi', 'Lumi', 'Will stay with the last stretcher.', 'Cart 4 · the rear guard'],
          ['Greta', 'Greta', 'Can guide us through the harbour.', 'Cart 1 · the lead driver'],
          ['Ilse', 'Ilse', 'Promised someone a good breakfast.', 'Cart 3 · the bread baskets'],
        ],
        'Pin up the list',
      ),
    ),
    lookInside(
      1454,
      'Fold up the screen',
      'list',
      'There are pencil marks on the wall behind the screen. All the people who went home have signed their names here.',
    ),
    listenTo(
      833,
      'Marta',
      'I couldn’t stand that bare patch of wall. I thought it would help the next person in the bed if they could see that someone had walked out.',
    ),
    lastCall(833, 'Read the list together'),
  ],
);
interior(
  'c19.3',
  5,
  'The first drawing',
  [
    ['Cinder', 514, 'calm'],
    ['Fritz', 1174],
  ],
  [
    familyClue(
      1483,
      'Pull out the bottom drawer',
      'plans',
      'The paper is the right age. The signature is right too. I can’t see where Dad says that a train has to stop.',
    ),
    listenTo(
      514,
      'Cinder',
      'Have a look at the scale. It says one to a hundred. Your dad always used one to fifty so he could mark the bolts. This is a copy.',
    ),
    lookInside(
      249,
      'Check the drawing board',
      'map',
      'There are four old pinholes in the board and a new set halfway between them. It opens on a hinge.',
    ),
    roomMachine(337, 'Restore the drawing light', 'Cinder', 'lamp'),
    listenTo(
      1174,
      'Fritz',
      'There’s a second sheet behind it. Our unit got the small one, with the red ink. I signed for it. I can tell your father that myself.',
    ),
    lastCall(258, 'Take the full-size drawing'),
  ],
);
interior(
  'c20.6',
  8,
  'Flour on her sleeves',
  [
    ['Marta', 718, 'calm'],
    ['Alois', 1360, 'joy'],
  ],
  [
    listenTo(
      1360,
      'Alois',
      'She’s been standing in front of that oven for ten minutes. I told her the bread was done. She asked if she might stay and listen to it.',
    ),
    familyClue(
      365,
      'Listen to the bread',
      'book',
      'The crust crackles as the loaves cool. She and I used to sit on the counter and count the little pops.',
    ),
    listenTo(
      718,
      'Marta',
      'I would write to you in my head while I walked the wards. Some nights all I could think of was, “I’m at work. It’s raining.” I didn’t think that was enough.',
      {
        choice: 'rain',
        answers: ['I’d have kept every one.', 'I needed to know what was happening.'],
        mood: 'sad',
      },
    ),
    listenTo(718, 'Marta', () =>
      S.story.choices.rain === 0
        ? 'Then I’ll write you one tonight. “My little Nyx, I’m in the kitchen. It smells of bread. You’re sitting right beside me.”'
        : 'You did. There were things I couldn’t write. There were also things I could have told you and didn’t. You can ask me now.',
    ),
    lastCall(716, 'Sit with Mama'),
  ],
);

// V • Work left unfinished, and a way home.
interior(
  'c21.3',
  6,
  'The mountain engine',
  [
    ['Cinder', 450, 'joy'],
    ['Pearl', 1176, 'calm'],
  ],
  [
    listenTo(
      450,
      'Cinder',
      'Your father could tell which wheel was out of true by closing his eyes. I’ve tried it. I walked into a pillar.',
    ),
    familyClue(183, 'Open Otto’s parts drawer', 'tools', () =>
      benefit('tools')
        ? 'The blue wrench from Dad’s toolbox still fits. Cinder has tied a piece of bright red wool to it. He knows how I lose things.'
        : 'There’s a wrench-shaped gap in the velvet. The spare is in the drawer underneath, with a soft rag to wrap round the handle.',
    ),
    familyClue(
      1457,
      'Check the feed gauge',
      'watch',
      'The needle lines up with the brass stud every third turn of the wheel. I remember the same little stud on the engine in Dad’s office.',
    ),
    listenTo(
      1176,
      'Pearl',
      'Is it supposed to sound like an enormous contented cat? Because if it is, we’re ready. Please tell me it is.',
      { mood: 'joy' },
    ),
    lastCall(921, 'Test the mountain engine'),
  ],
);
interior(
  'c22.5',
  7,
  'The abandoned station',
  [
    ['Hanna', 1092],
    ['Cinder', 443, 'calm'],
  ],
  [
    listenTo(
      1092,
      'Hanna',
      'There was a roof here yesterday. The stove’s all right. If the line opens before dark, the children can ride down in the guard’s van.',
    ),
    lookInside(
      177,
      'Clear the snow off the stove',
      'key',
      'A little key tied to the handle with wire. It opens the cupboard marked “For emergencies, or if we run out of tea.”',
    ),
    lookInside(
      1413,
      'Fetch the winter timetable',
      'book',
      'One guard’s van and two ploughs. The first plough has to reach the switch house before anything else can come through.',
    ),
    roomBoard(
      1348,
      'Set the snowbound line',
      railPlan(
        'Through the drifts',
        'Hanna',
        'Bring the two ploughs through the marked stops. Keep the children’s van on the cleared track.',
        ['West plough', 'Children', 'East plough'],
        '121212',
        '101110',
        [
          [1, 1],
          [3, 2],
          [4, 1],
        ],
      ),
    ),
    listenTo(
      443,
      'Cinder',
      'The van is moving. I’ll stay at the stove with Hanna. Give the radiator one more try before you go.',
    ),
    lastCall(211, 'Wake up the heating'),
  ],
);
interior(
  'c23.1',
  7,
  'A door under the snow',
  [['Cinder', 379]],
  [
    listenTo(
      379,
      'Cinder',
      'He’d come here for a week every spring to test the snow brakes. You came once. They had to give you your own book of tickets to keep you busy.',
    ),
    familyClue(
      1150,
      'Look up at the clock',
      'watch',
      'The hands are stuck at ten to two. Dad used to turn it forward when it was time to put me to bed.',
    ),
    lookInside(
      1444,
      'Open the bottom shutter',
      'key',
      'There are two keys. The big one smells of coal. The little one has a drop of blue paint on it.',
    ),
    listenTo(
      379,
      'Cinder',
      'He painted the workshop door the same blue as your bedroom. It was the end of the same tin. Which key?',
      consider(
        ['The heavy key', 'The painted key'],
        1,
        'There’s a speck of bedroom blue left on one of them.',
      ),
    ),
    lastCall(1433, 'Find the visitors’ log'),
  ],
);
interior(
  'c23.3',
  5,
  'A letter never sent',
  [['Pearl', 542]],
  [
    familyClue(
      1490,
      'Check the letter drawer',
      'letters',
      'They’re in date order. He has written my name a little more carefully each time. Some of the envelopes are sealed.',
    ),
    listenTo(
      542,
      'Pearl',
      'You can put them away for later. My mother’s last postcard stayed in my pocket for six months before I turned it over.',
      { mood: 'sad' },
    ),
    familyClue(
      265,
      'Read the first page',
      'letter',
      '“Dear Nyx, the bee is back. I know you said it can’t be the same bee every year. It goes straight for the broken pane.”',
    ),
    familyClue(
      1050,
      'Read the last page',
      'letter',
      '“If I tell you that I have been frightened, will you hear it as an excuse? I want you to hear that I was frightened and did it anyway.”',
    ),
    listenTo(
      542,
      'Pearl',
      () => (mate() ? 'Would you like a little space?' : 'Do you want me to wait outside?'),
      { choice: 'letterroom', answers: ['Stay here with me.', 'Give me a minute.'] },
    ),
    familyClue(
      717,
      'Look under the blotter',
      'letter',
      () =>
        S.story.choices.letterroom === 0
          ? 'We read without speaking. When I reach the empty page, Pearl puts a pencil beside my paw.'
          : (mate()
              ? 'Pearl turns away to give me a moment.'
              : 'Beyond the door I can hear Pearl shuffling her boots.') +
            ' I write the words “Dear Dad” very slowly.',
      { aloneIf: 'letterroom', mood: 'sad' },
    ),
    lastCall(1374, 'Examine the compass case'),
  ],
);
interior(
  'c24.0',
  0,
  'Dresden departures',
  [
    ['Fritz', 1040],
    ['Pearl', 426, 'calm'],
  ],
  [
    listenTo(
      426,
      'Pearl',
      'The stationmaster has kept the train ten minutes late. He’s walking up and down the platform looking for a dog. There is no dog.',
      { mood: 'joy' },
    ),
    lookInside(
      221,
      'Count the crew bags',
      'case',
      'Three sets of overalls. A note in the front pocket says, “You’ll want the short pair. We took in the sleeves.”',
    ),
    roomBoard(
      1421,
      'Prepare the crew list',
      sortPlan(
        'Change of crew',
        'Fritz',
        'The people covering our departure must appear on the right duty sheets.',
        [1, 3, 0, 2],
        [
          ['Fritz', 'Fritz', 'Knows the watch rotation.', 'Barrier duty'],
          ['Cinder', 'Cinder', 'Has soot on every cuff.', 'Engine shed'],
          ['Pearl', 'Pearl', 'Can get up the gantry.', 'Signal maintenance'],
          ['Nyx', 'Nyx', 'Has the engineer’s watch.', 'Timekeeping'],
        ],
        'Stamp the sheets',
      ),
    ),
    lastCall(1040, 'Take the change of crew'),
  ],
);
interior(
  'c25.5',
  9,
  'The temporary shelter',
  [
    ['Otto', 1007],
    ['Kurt', 1426, 'joy'],
  ],
  [
    listenTo(
      1426,
      'Kurt',
      'He asked me to draw the railway on the blackboard. I’ve added another station so nobody has to walk all the way to the houses.',
    ),
    lookInside(
      769,
      'Look at the chalk engine',
      'plans',
      'The cab is enormous. There are three small faces at the window. He’s made room for all of us.',
    ),
    listenTo(
      1007,
      'Otto',
      'Before this war I used to think you would come and work beside me. I had a second stool made. I never once asked you what you wanted.',
    ),
    listenTo(1007, 'Otto', 'Would you tell me now?', {
      choice: 'future',
      answers: ['I want to build something with you.', 'I want to decide for myself.'],
    }),
    lastCall(998, 'Stay until the lights go out'),
  ],
);

// VI • Doing the work together.
interior(
  'c26.4',
  6,
  'Father and son',
  [
    ['Otto', 807, 'calm'],
    ['Cinder', 1144, 'calm'],
  ],
  [
    listenTo(807, 'Otto', () =>
      S.story.choices.future === 0
        ? 'You said you wanted us to make something together. The stool on the right is yours. The drawing is a suggestion. Put a line through anything you don’t like.'
        : 'I put the second stool in the corner. You can take it wherever you like. Cinder’s got the drawings if you decide to lend a paw.',
    ),
    lookInside(
      219,
      'Unfold the new drawing',
      'plans',
      'Two engineers have signed the corner in pencil. There’s the outline of a small apple beside the space for a third name.',
    ),
    listenTo(
      1144,
      'Cinder',
      'I was going to tell him off. I’d been rehearsing it since the mill. Then he came in here and asked if I’d kept my prize.',
    ),
    roomBoard(
      937,
      'Test the emergency siding',
      railPlan(
        'The yard trial',
        'Otto',
        'Run the three model trains past the two safety lamps. Each has to reach its own shed for the new cutout to pass.',
        ['Workshop', 'Ward', 'Kitchen'],
        '121212',
        '111011',
        [
          [2, 2],
          [4, 0],
        ],
      ),
    ),
    listenTo(
      807,
      'Otto',
      'You noticed the loose connection before I did. Remember the day I taught you to listen to the engine? I was making that up. I didn’t know what was wrong with it.',
      { mood: 'joy' },
    ),
    lastCall(1129, 'Build the cutout together'),
  ],
);
interior(
  'c27.0',
  2,
  'The first aid station',
  [
    ['Lumi', 419, 'calm'],
    ['Marta', 997, 'calm'],
    ['Ilse', 1270, 'calm'],
  ],
  [
    listenTo(997, 'Marta', () =>
      S.story.choices.evac === 0
        ? 'I can hear the first bus. Ilse will need somebody to find the way across town on foot.'
        : 'The buses are through to the far streets. Lumi has the frames out. We’ll have to carry the beds ourselves.',
    ),
    listenTo(1270, 'Ilse', () =>
      benefit('bread')
        ? 'Alois sent enough bread for everybody. I saved you the heel. My brother said I could.'
        : 'I’m taking my brother to the school. I still know how to get in through the yards. We used to run that way to the station.',
    ),
    roomBoard(
      218,
      'Make up the field chests',
      sortPlan(
        'Keep the lights on',
        'Lumi',
        'Each team left one item behind. Send it to the right meeting point.',
        [2, 0, 3, 1],
        [
          ['case', 'Blankets', 'The stalls have no walls.', 'Market awning'],
          ['lamp', 'A red lantern', 'Mark the way across the water.', 'East-bank refuge'],
          ['list', 'A class register', 'Every child accounted for.', 'School hall'],
          ['tools', 'A spare wheel', 'For the last trolley.', 'Bridge crew'],
        ],
        'Close the chests',
      ),
    ),
    lastCall(995, 'Join Marta’s team'),
  ],
);
interior(
  'c28.3',
  4,
  'The hilltop relay',
  [['Fritz', 506, 'calm']],
  [
    listenTo(506, 'Fritz', () =>
      S.story.choices.fritz === 0
        ? 'That coat you gave me is still in my bag. My old unit saw it and asked if we had any more. I think they’re coming down.'
        : 'I showed the watch the path I used to get you out. They’re coming through a pair at a time.',
    ),
    lookInside(
      1379,
      'Test the headphones',
      'radio',
      'Three callers talking at once. Under the noise someone is tapping the beat to the waltz from the Copper Minnow.',
    ),
    roomBoard(
      759,
      'Route the last trains',
      railPlan(
        'The last clear line',
        'Fritz',
        'The coast needs the express and the hills need the supply train. Pass the small lettered stops on your way to Berlin.',
        ['Express', 'Supply', 'Wagons'],
        '2121212',
        '1110101',
        [
          [2, 0],
          [3, 2],
          [5, 1],
        ],
      ),
    ),
    lookInside(
      260,
      'Read the last message',
      'letter',
      '“Hill station clear. There is one final request. Ask your father to wait for you before he turns the switch.”',
    ),
    lastCall(1312, 'Restore the relay'),
  ],
);
interior(
  'c29.5',
  11,
  'On the air',
  [['Pearl', 934, 'calm']],
  [
    lookInside(
      209,
      'Pick up the receiver',
      'phone',
      'There’s a little voice asking if the trains are running yet. I tell him we’ll ask the engineer.',
    ),
    listenTo(
      934,
      'Pearl',
      'He left himself a whole speech. There’s a place marked off in pencil where everyone was supposed to clap.',
    ),
    lastCall(1191, 'Switch off the microphone'),
  ],
);
interior(
  'c30.2',
  6,
  'The village workshop',
  [
    ['Otto', 546, 'joy'],
    ['Marta', 1210, 'joy'],
  ],
  [
    listenTo(1210, 'Marta', () =>
      S.story.choices.rain === 0
        ? 'Here’s the letter I promised. You can open it at home. It only took me a minute to write. It’s about the rain.'
        : 'I brought the address book home. When we’ve finished here, we can sit in the garden. Ask me about any of the names.',
    ),
    listenTo(546, 'Otto', () =>
      S.story.choices.future === 0
        ? 'The pump went wrong in the spring. I’ve kept the parts in a biscuit tin in case you wanted to help.'
        : 'I can fit the new pump if you like. Or hold the lamp. It’s your workshop as much as mine.',
    ),
    lookInside(
      201,
      'Lift the lid',
      'tools',
      'One rubber washer, two little brass bolts, a spring for a motorbike, and, right at the bottom, a biscuit wrapped in paper.',
    ),
    lastCall(868, 'Mend the village pump'),
  ],
);

// The side stories have their own rooms. They remain available after the
// credits and can be left half-finished without displacing the main quest.
interior(
  's0.1',
  6,
  'The canteen whistle',
  [
    ['Grete', 1181, 'calm'],
    ['Emil', 327, 'calm'],
  ],
  [
    listenTo(
      327,
      'Emil',
      'Three whistles. One for the morning shift. One for the slow walk back. One for supper. We had a man whose only job was to keep the notes straight.',
    ),
    lookInside(
      851,
      'Check the time cards',
      'list',
      'One mark next to the morning. Two marks next to the afternoon. The third row is covered in a pale orange stain.',
    ),
    listenTo(
      1181,
      'Grete',
      'Carrots. On the last day of the month we did a thick carrot stew. You’ve found the right card. Try looking at it through the light.',
      { mood: 'joy' },
    ),
    lastCall(205, 'Hold the card to the lamp'),
  ],
);
interior(
  's3.1',
  9,
  'The music lesson',
  [['Matthias', 1040, 'calm']],
  [
    lookInside(
      1348,
      'Find the music roll',
      'book',
      'A list of the school’s instruments. It says a violin, two wooden flutes and a triangle loud enough to be heard at the mill.',
    ),
    listenTo(
      1040,
      'Matthias',
      'It was a magnificent triangle. You could play it with a spoon. We brought everything here when the mill flooded. The lid of the piano case stuck.',
    ),
    lookInside(
      475,
      'Look through the felt',
      'violin',
      'A horsehair bow and a card from the children. “You taught us how to listen. We’re sorry about the triangle.”',
    ),
    lastCall(1050, 'Open the piano case'),
  ],
);
interior(
  's9.1',
  3,
  'Bruno’s place',
  [['Hugo', 1191]],
  [
    listenTo(
      1191,
      'Hugo',
      'On a bad night I fill his glass by mistake. On a good night I fill it on purpose. Don’t tell the regulars I said that.',
    ),
    lookInside(
      557,
      'Check the first stool',
      'list',
      'There’s a little sketch of a long-bodied fish in the wood. Somebody has put a crown over it in blue chalk.',
    ),
    lookInside(
      256,
      'Compare the hanging coats',
      'key',
      'The pockets are full of ticket punches. One of the punches makes a hole shaped like a fish.',
    ),
    listenTo(
      1191,
      'Hugo',
      'He used to mend the springs in these stools. See the bit underneath where the seam puckers? His hiding place for the tip money.',
    ),
    lastCall(739, 'Look under Bruno’s seat'),
  ],
);
interior(
  's10.1',
  10,
  'The empty berth',
  [
    ['Inge', 435],
    ['Ansel', 1045, 'calm'],
  ],
  [
    listenTo(
      435,
      'Inge',
      'I can tie that boat with my eyes shut. If he’d been home, both ends would be in the water. One goes to his boat and one to mine.',
    ),
    lookInside(
      933,
      'Inspect the port rail',
      'letter',
      'A jacket folded into a cushion. A flask, still half full. The tide chart has been turned over for tomorrow.',
    ),
    roomBoard(
      237,
      'Trace the three boats',
      sortPlan(
        'The tide book',
        'Ansel',
        'A line for each boat survived in the tide book. Match the boats to where they tied up.',
        [1, 2, 0],
        [
          ['Ansel', 'Second Chance', 'Closest to the net shed.', 'Inner berth'],
          ['Henrik', 'The Minnow', 'The bow faced open water.', 'Outer berth'],
          ['Inge', 'Herring Gull', 'A boat on each side.', 'Middle berth'],
        ],
        'Mark the empty berth',
      ),
    ),
    lastCall(1375, 'Examine the rope'),
  ],
);
interior(
  's15.3',
  10,
  'The biscuit drum',
  [
    ['Evi', 761, 'joy'],
    ['Frida', 1060, 'calm'],
  ],
  [
    listenTo(
      1060,
      'Frida',
      'On the way down to the quay I heard a perfect little march. Can you get the drummer to play it again?',
    ),
    lookInside(
      231,
      'Inspect the drumsticks',
      'tools',
      'Two wooden spoons, polished from years of stirring thick soup. A little nick cut in each handle so Evi can tell them apart in the dark.',
    ),
    listenTo(
      761,
      'Evi',
      'Frida calls that a march? That’s the sound the harbourmaster makes coming down the stairs when somebody’s late.',
      { mood: 'laugh' },
    ),
    lastCall(761, 'Invite Evi to play'),
  ],
);
interior(
  's20.2',
  0,
  'The luggage office',
  [
    ['Bo', 963, 'worried'],
    ['Ida', 1366, 'calm'],
  ],
  [
    listenTo(
      1366,
      'Ida',
      'The returning crew came in by rail. One young woman waited for the room to clear before she handed over her papers.',
    ),
    lookInside(
      211,
      'Check the green trunk',
      'case',
      'It smells of salt. Tucked into the lining is a folded pennant and a picture of a boy trying to make a kite out of it.',
    ),
    listenTo(
      963,
      'Bo',
      'That’s our son. It didn’t fly the first time. My wife had to run with it all the way along the pier. Did she leave me anything?',
    ),
    lastCall(1439, 'Read the crew list'),
  ],
);
interior(
  's22.2',
  10,
  'At Paul’s crossing',
  [
    ['Walter', 881],
    ['Agathe', 346, 'worried'],
  ],
  [
    listenTo(
      346,
      'Agathe',
      'Ask him about the boy who wore his cap the wrong way round. Paul always said he liked the sun on his nose.',
    ),
    lookInside(
      1233,
      'Read the ferry rail',
      'list',
      'The rail is cut with short, careful marks. Twenty-six on the first line. Twenty-seven on the second. Another twenty-six on the third.',
    ),
    listenTo(
      881,
      'Walter',
      'I’ve come down here every evening to try to tell her. It seems wrong to go home and practise those words on my own boy.',
    ),
    lastCall(881, 'Let Walter speak'),
  ],
);
interior(
  's24.1',
  2,
  'The second pocket',
  [
    ['Marta', 857, 'calm'],
    ['Lumi', 327, 'calm'],
  ],
  [
    listenTo(
      327,
      'Lumi',
      'I never knew your mother could sew so quickly. She’d finished the first pocket before I’d threaded the needle.',
    ),
    lookInside(
      1366,
      'Check the screen hem',
      'tools',
      'A red thread runs all the way along the bottom of the screen. Tied into it at intervals are tiny loops for hanging children’s drawings.',
    ),
    listenTo(
      857,
      'Marta',
      'When I came here I needed a place to put the pictures patients handed me. Your father was earning pennies. He spent a week’s wages on a yard of cotton.',
    ),
    lastCall(158, 'Open the sewing basket'),
  ],
);

interior(
  's28.2',
  8,
  'The first loaf',
  [
    ['Alois', 614, 'calm'],
    ['Ilse', 1230],
  ],
  [
    listenTo(
      614,
      'Alois',
      'I can tell how many people are waiting outside by the way the glass steams up. We’d better get the oven hot. Can you lay out the first orders?',
    ),
    roomBoard(
      314,
      'Fill the bread baskets',
      sortPlan(
        'Flour on the counter',
        'Alois',
        'Keep the promises on the order slips. There’s a basket for each stop on the morning round.',
        [2, 0, 3, 1],
        [
          ['Ilse', 'Ilse and her brother', 'They always split the crunchy end.', 'A long crusty loaf'],
          ['Lumi', 'Lumi’s ward', 'Soft food for the children.', 'Little milk buns'],
          ['Cinder', 'The workshop', 'A long shift, with no time to stop.', 'Filled rolls'],
          ['Pearl', 'Pearl’s patrol', 'Something sweet for the walk home.', 'Apple twists'],
        ],
        'Tie up the baskets',
      ),
    ),
    listenTo(
      1230,
      'Ilse',
      'The whole street smells like our house used to smell. My brother says you can smell it all the way to the station.',
    ),
    lookInside(
      1420,
      'Clear the cooling shelf',
      'book',
      'Alois has left a patch of flour beside the scales. A small paw has traced a heart in it.',
    ),
    lastCall(1083, 'Repair the oven'),
  ],
);
interior(
  's29.1',
  1,
  'Letters from home',
  [
    ['Ida', 661, 'calm'],
    ['Alois', 1268, 'calm'],
  ],
  [
    listenTo(
      661,
      'Ida',
      'I’ve been reading these envelopes so often I know the addresses in the dark. If I put them down now, I’ll put them down for good. Help me make one last round.',
    ),
    roomBoard(
      299,
      'Read the postmarks',
      sortPlan(
        'The last round',
        'Ida',
        'Find the addresses that survived in the folds of the letters.',
        [1, 2, 0],
        [
          [
            'Alois',
            'The flour thumbprint',
            'There’s a grain of wheat in the wax.',
            'The baker at the west gate',
          ],
          [
            'Else',
            'The blue ribbon',
            'A drawing of an umbrella under the flap.',
            'The old caretaker, east end',
          ],
          ['Ruth', 'The porch light', 'An address from before the roads had names.', 'The orchard lane'],
        ],
        'Pack the satchel',
      ),
    ),
    lookInside(
      948,
      'Untie the green string',
      'letters',
      'The baker’s letter was sent three times. The little bundle drawn on the envelope grew ears between the second and third attempts.',
    ),
    lastCall(1268, 'Deliver the first letter'),
  ],
);
interior(
  's31.3',
  9,
  'Beside the mill stove',
  [['Pearl', 768, 'worried']],
  [
    familyClue(
      1252,
      'Lay the paper flat',
      'case',
      'The tin has kept out most of the water. A face starts to come through on one side. I can see the shape of Pearl’s nose.',
    ),
    listenTo(
      768,
      'Pearl',
      'I know I must have been happy that afternoon. I wish I could remember what we were all looking at.',
      { mood: 'sad' },
    ),
    lookInside(
      475,
      'Warm the back of the print',
      'lamp',
      'There’s writing on the back. “The photographer fell backwards into a fish pond. Everyone laughing, especially the fish.”',
    ),
    listenTo(
      768,
      'Pearl',
      'I remember the splash! Papa went in after him in his best boots. Oh, Nyx, I remember what his laugh sounded like.',
      { mood: 'laugh' },
    ),
    lastCall(522, 'Turn the photograph over'),
  ],
);
interior(
  's38.1',
  1,
  'The wool exchange',
  [
    ['Ernst', 973, 'calm'],
    ['Ida', 325, 'joy'],
  ],
  [
    listenTo(
      325,
      'Ida',
      'There’s a basket of mittens here, so I’m fairly sure we’ve found your teacher. The return address is underneath the wool.',
    ),
    lookInside(
      1283,
      'Pair up the mittens',
      'case',
      'One pair for a large hand, one for a tiny paw, and three right mittens all the same size.',
    ),
    listenTo(
      973,
      'Ernst',
      'Do you suppose that if I taught her how to do the left one, we’d still have a reason to meet for tea?',
      { mood: 'joy' },
    ),
    lastCall(699, 'Read the change of address'),
  ],
);
interior(
  's43.2',
  9,
  'The school behind the ridge',
  [['Heidi', 1034, 'calm']],
  [
    lookInside(
      199,
      'Look through the wet glass',
      'lamp',
      'A green lamp shines in a cottage under the firs. Between its gate and the school there’s a line of small muddy prints.',
    ),
    listenTo(
      1034,
      'Heidi',
      'We’ve been sending the children up in pairs with their letters. Whoever lives there writes back. Every single time.',
    ),
    lookInside(
      1415,
      'Open the teacher’s drawer',
      'letters',
      'The letters describe the pond before the ice, a fox in the potato field, a hundred ways to get lost and the one green light to look for.',
    ),
    lastCall(234, 'Follow the lantern to the cottage'),
  ],
);
interior(
  's49.2',
  9,
  'Boots in a row',
  [
    ['Berta', 757],
    ['Leni', 1174, 'calm'],
  ],
  [
    listenTo(
      1174,
      'Leni',
      'Berta says if we tuck our feet up on the bench under our coats, our boots will stay warm and we can run home later.',
    ),
    lookInside(
      1412,
      'Find the caretaker’s box',
      'key',
      'It’s covered in stamps from the railway. Inside there’s a warm brass key, wrapped in somebody’s best felt hat.',
    ),
    listenTo(
      757,
      'Berta',
      'Nobody’s leaving until I’ve got them all dry socks. Did the men at the mill give you enough wool?',
    ),
    lastCall(544, 'Reconnect the village boiler'),
  ],
);
interior(
  's50.3',
  7,
  'The quiet station',
  [
    ['Otto', 538, 'worried'],
    ['Hanna', 1251, 'calm'],
  ],
  [
    listenTo(
      1251,
      'Hanna',
      'Tickets for two, please. It’s a very long time since I was last able to say that to your father.',
    ),
    listenTo(
      538,
      'Otto',
      'I told them it was a temporary measure. The word “temporary” was still on the sign when the roof came down. I’d like to take it down myself.',
      { mood: 'sad' },
    ),
    roomBoard(
      1422,
      'Set the local service',
      railPlan(
        'A train for Füssen',
        'Otto',
        'Connect the restored platform. The first train must stop for Hanna at the little station along the way.',
        ['Local', 'Mail', 'Mountain'],
        '212121',
        '011011',
        [
          [2, 1],
          [4, 0],
        ],
      ),
    ),
    lookInside(
      1118,
      'Ring the platform bell',
      'ticket',
      'When the echo dies there’s a little answering whistle from the far side of the mountain. Hanna’s coat is already buttoned.',
    ),
    lastCall(1414, 'Light up the station board'),
  ],
);
interior(
  's52.2',
  3,
  'The hotel gramophone',
  [
    ['Magda', 543, 'calm'],
    ['Berta', 989, 'joy'],
  ],
  [
    listenTo(
      989,
      'Berta',
      'Someone put the records in order of how long they lasted. The shortest ones went nearest the window so that we’d have a chance of getting some air.',
    ),
    lookInside(
      1364,
      'Read the labels',
      'book',
      'A march in four. A polka in two. A blue velvet sleeve with three little white flowers sewn in a circle.',
    ),
    listenTo(
      543,
      'Magda',
      'He used to say “one, two, three” under his breath. When I stopped hearing him I knew it meant he was about to ask a question.',
      { mood: 'joy' },
    ),
    lastCall(1329, 'Slide out the record'),
  ],
);
interior(
  's57.2',
  0,
  'The coat check',
  [
    ['Leni', 919],
    ['Rainer', 463, 'calm'],
  ],
  [
    listenTo(
      463,
      'Rainer',
      'Somebody always thinks they’ll remember which hook is theirs. Nobody remembers. I’m the one with forty little tickets and no idea what to do with them.',
    ),
    roomBoard(
      215,
      'Match the coat pockets',
      sortPlan(
        'Tickets and treasures',
        'Rainer',
        'Identify the owners by the small things they left behind.',
        [3, 0, 1, 2],
        [
          ['Leni', 'Leni', 'Folded boats on a long journey.', 'Yellow coat · folded paper'],
          ['Rainer', 'Rainer', 'Cut the tickets in pairs.', 'Green coat · shears'],
          ['Alois', 'Alois', 'Took a loaf through the rain.', 'Blue coat · rye crumbs'],
          ['Cinder', 'Cinder', 'Never without spare parts.', 'Brown coat · a spring'],
        ],
        'Check the hooks',
      ),
    ),
    lastCall(916, 'Return the yellow coat'),
  ],
);
interior(
  's62.1',
  4,
  'The conductor’s book',
  [['Moritz', 1337, 'calm']],
  [
    listenTo(
      1337,
      'Moritz',
      'He hated ink that showed through to the other side. I used to think it was because he liked things neat.',
    ),
    lookInside(
      259,
      'Check the timetable',
      'list',
      'The morning train has forty seats but only seven names. Somebody has crossed out every name after the first carriage.',
    ),
    roomBoard(
      767,
      'Reconstruct the journey',
      railPlan(
        'The unlisted coaches',
        'Moritz',
        'Follow the three coaches to their platforms and recover the list of stops.',
        ['Morning', 'Noon', 'Evening'],
        '1212121',
        '1101101',
        [
          [2, 2],
          [4, 1],
          [5, 0],
        ],
      ),
    ),
    lastCall(1317, 'Turn the ledger over'),
  ],
);
