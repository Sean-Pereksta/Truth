'use strict';
// Keep the contents of each field desk beside the story data. The clue cards
// can be read in any order and revisited after the desk has been packed up.
const objectNames = [
  'letter',
  'ticket',
  'book',
  'lamp',
  'watch',
  'map',
  'case',
  'key',
  'medicine',
  'list',
  'plans',
  'tools',
  'phone',
  'radio',
  'violin',
  'letters',
];
const fieldDesks = {
  'c1.2': {
    question: 'Which train did Mama circle on the schedule?',
    options: ['Train 471', 'Train 417', 'Train 147'],
    answer: 1,
    clues: [
      [
        'letter',
        'Red circle',
        'Under Mama’s red pencil I can make out “Berlin North”. There’s a tea stain over the number.',
      ],
      [
        'watch',
        'Departure',
        'The note inside the envelope says, “A quarter past eleven. When your father used to come off shift.”',
      ],
      [
        'ticket',
        'Timetable',
        '11.00  ·  471  ·  Berlin North\n11.15  ·  147  ·  Berlin East\n11.15  ·  417  ·  Berlin North',
      ],
    ],
    hint: 'Find the train that leaves Berlin North at 11.15.',
  },
  'c4.3': {
    question: 'Where did the porter put the child’s things?',
    clues: [
      [
        'case',
        'Suitcase',
        'Inside there’s a brass button, a wooden toy train and a small ticket tucked into its chimney.',
      ],
      ['ticket', 'Claim ticket', 'Three birds in a row. Someone drew the feet a little too long.'],
      [
        'list',
        'Locker guide',
        'Blue for luggage. Green for toys. The porter draws a bird for each shelf, counting up from one.',
      ],
    ],
    hint: 'Count the birds and look up the colour for toys.',
  },
  'c6.4': {
    question: 'Which key holder could have signalled from the pier?',
    clues: [
      [
        'book',
        'Tide book',
        'Midnight, low tide. Ansel and both twins signed the catch certificate aboard the Nettie, a mile offshore.',
      ],
      [
        'lamp',
        'Dry wick',
        'The lookout saw the lamp wink twice from inside the locked booth at midnight. Even the wick was dry.',
      ],
      [
        'key',
        'Key register',
        'The only keys are with Ansel, the twins and Solveig. No key can leave the pier without a signed receipt.',
      ],
    ],
    hint: 'The three signatories were still aboard the fishing boat.',
  },
  'c8.3': {
    question: 'Which admission slip belongs to Erika’s family?',
    clues: [
      [
        'medicine',
        'Ward seal',
        'Two long wings, a short tail. Erika’s bottle has the gull seal of the sailors’ clinic.',
      ],
      [
        'list',
        'Bed slips',
        'A mother with two boys. The youngest needs a bed by the door, so he can see her come back.',
      ],
      ['map', 'Home address', 'On the map Erika drew a cross beside the birch trees at the city gate.'],
    ],
    hint: 'A gull for the clinic, three beds for the family.',
  },
  'c12.3': {
    question: 'How can we clear the factory before stopping production?',
    clues: [
      [
        'plans',
        'Wiring plan',
        'The door bolts are electric. Kill the power while they’re closed and the workers can’t get out.',
      ],
      ['book', 'Night watch', 'One long bell locks the floor until the foreman returns.'],
      [
        'phone',
        'Shift call',
        '“Three quick rings, just like a fire drill. Give the press room a moment. It’s hard to hear in there.”',
      ],
    ],
    hint: 'Sound the fire drill while the locks still have power.',
  },
  'c13.3': {
    question: 'What number opens Dad’s keepsake box?',
    clues: [
      [
        'key',
        'Lock plate',
        'A tiny inscription. “First the passengers, then the wheels on our old motorcycle.”',
      ],
      [
        'letter',
        'My drawing',
        'Two grown cats and a kitten looking out of the train window. I’ve given everybody the same moustache.',
      ],
      [
        'tools',
        'Workshop',
        'A note on the spanner. “Tighten both axles. Teach Nyx to balance on two wheels by next summer.”',
      ],
    ],
    hint: 'Three passengers. Count the motorcycle wheels second.',
  },
  'c17.6': {
    question: 'What do the chalk stars on the houses mean?',
    options: ['Homes to evacuate', 'Rooms for soldiers', 'Buildings to destroy'],
    answer: 2,
    clues: [
      [
        'letter',
        'Standing order',
        '“On withdrawal, clear every marked structure. No exceptions, even for an occupied ward.”',
      ],
      [
        'map',
        'Marked map',
        'There’s a star over the school, both ends of the bridge and every house on Fritz’s street.',
      ],
      [
        'radio',
        'Engineer’s reply',
        '“I’ve allocated enough charges to bring them all down. Do you expect us to wait for the families?” There’s no reply.',
      ],
    ],
    hint: 'The engineers have been given demolition charges.',
  },
  'c19.4': {
    question: 'Which safety stop did the army reverse?',
    clues: [
      [
        'plans',
        'Original plan',
        'Dad labelled the lines H for the hospital, F for the foundry and R for the return signal.',
      ],
      [
        'list',
        'Test sheet',
        'An order to stop came through on all three lines. Both the foundry and the return signal went dark.',
      ],
      ['phone', 'Ward call', '“The red light stayed on by the beds. I wrote the hour down. Does that help?”'],
    ],
    hint: 'The only red light still on was in the hospital.',
  },
  'c23.3': {
    question: 'Where did Dad leave the key to his letters?',
    options: ['In his toolbox', 'Inside the compass', 'Under the clock'],
    answer: 1,
    clues: [
      [
        'letters',
        'Blue thread',
        'A thread caught in the cabinet lock. Dad winds blue wool around things he doesn’t want to lose.',
      ],
      [
        'tools',
        'Work bench',
        'The spanners lie in order, the clock is bolted down. An old visitor’s badge says “Nyx, assistant”.',
      ],
      [
        'map',
        'Compass case',
        'There’s a little blue tail poking through the seam of the compass case. It rattles when I shake it.',
      ],
    ],
    hint: 'Look for the piece of wool in the compass case.',
  },
  'c25.1': {
    question: 'Which line can get the passengers to safety?',
    clues: [
      [
        'map',
        'Produce route',
        'The old fruit train ran up behind the farm. Even the longest passenger cars used to fit on its siding.',
      ],
      [
        'book',
        'Signal key',
        'A black star means headquarters. A white bar closes a spur. The apple is a stop for produce.',
      ],
      [
        'radio',
        'Saffron',
        '“We’re at the orchard. I’ve got every last cart and truck in the valley. Bring them to us.”',
      ],
    ],
    hint: 'Head for the fruit siding where Saffron is waiting.',
  },
  'c28.4': {
    question: 'In what order should the districts call in?',
    clues: [
      [
        'radio',
        'First call',
        '“The coast opens the channel. You’ll hear the port call sign twice before the others.”',
      ],
      ['phone', 'Second call', '“The hills reply to the coast. Berlin cuts the signal last.”'],
      ['book', 'Call signs', 'Berlin  ·  Apple\nCoast  ·  Gull\nHills  ·  Pine'],
    ],
    hint: 'Start with the coast, then the hills, then Berlin.',
  },
};

function cluePicture(id) {
  const n = objectNames.indexOf(id);
  return `<span class="clueArt" aria-hidden="true" style="background-position:${((n % 4) * 100) / 3}% ${(floor(n / 4) * 100) / 3}%"></span>`;
}
function layOutDesk(desk, title, step, done, who) {
  const { question, options, answer, clues, hint } = desk;
  speak(who || step.who || 'Nyx', title, question, options || step.answers, done, {
    correct: answer ?? step.answer,
    again: hint,
    clues,
    clue: 0,
    seen: [0],
  });
}
function deskView(e) {
  const [, title, line] = e.clues[e.clue];
  return `<div class="clueShelf">${e.clues
    .map(([id, label], n) =>
      btn(
        'inspect:' + n,
        cluePicture(id) + '<span>' + (e.seen.includes(n) ? '✓ ' : '') + label + '</span>',
        e.clue === n ? 'heldClue' : '',
      ),
    )
    .join('')}</div>
    <div class="noteSlip" role="status"><small>${title}</small><span>${line}</span></div>`;
}
function filedClues(token) {
  const room = interiors[token];
  const extra =
    room?.tasks.filter((x) => x.object && !x.who && typeof x.line === 'string' && !x.answers) ?? [];
  const pages = extra.length
    ? `<div class="filedClues">${extra
        .map((x) => `<div>${cluePicture(x.object)}<span><b>${x.action}</b>${x.line}</span></div>`)
        .join('')}</div>`
    : '';
  const desk = fieldDesks[token];
  if (!desk) return pages;
  return (
    pages +
    `<div class="filedClues">${desk.clues
      .map(([id, title, line]) => `<div>${cluePicture(id)}<span><b>${title}</b>${line}</span></div>`)
      .join('')}</div>`
  );
}
function evidenceProp(id, x, y, size = 45, shadow = true) {
  const sheet = art.evidence,
    n = objectNames.indexOf(id),
    w = sheet.width / 4;
  if (shadow) oval(x, y, 21, 7, '#120f2068');
  c.drawImage(
    sheet,
    (n % 4) * w + 4,
    floor(n / 4) * w + 4,
    w - 8,
    w - 8,
    x - size / 2,
    y - size + 4,
    size,
    size,
  );
}
function foundObject(step) {
  const s = step.text.toLowerCase();
  for (const [id, pattern] of [
    ['violin', /violin|music/],
    ['case', /case|bag|luggage/],
    ['tools', /tools|spanner|wrench/],
    ['ticket', /ticket|timetable|stub|passenger/],
    ['book', /book|records|diary/],
    ['lamp', /lamp|lantern|light/],
    ['watch', /time|watch|clock/],
    ['phone', /telephone|call/],
    ['radio', /radio|signal|microphone/],
    ['medicine', /bottle|medicine|treatment/],
    ['plans', /plans|office|drawing|relay|blueprint/],
    ['key', /key|lock/],
    ['map', /map|route|location|trail/],
    ['list', /card|slip|names|order|list|registry/],
    ['letters', /letters|mail|paper/],
  ])
    if (pattern.test(s)) return id;
  return 'letter';
}
