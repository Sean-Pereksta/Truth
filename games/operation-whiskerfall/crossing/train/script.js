'use strict';
// The shooting script contains dialogue and stage directions only. Branches
// are read from the journal. Nothing on these pages grants a reward.
const filmQuestions = {
  confide: ['Show Pearl the whole letter', 'Let Pearl see the schedule first'],
};
function sequence(room, ...beats) {
  return beats
    .filter(Boolean)
    .map(([who, text, action, hold, question]) => ({ room, who, text, action, hold, question }));
}
function screenplay(id, s = S) {
  const t = s.story,
    a = t.choices;
  const facts = filmFacts(id, s),
    helped = (kind) => facts.neighbors?.some((n) => sideStories[n].benefit === kind);
  switch (id) {
    case 'opening':
      return [
        ...sequence(
          'gift',
          ['Otto', 'Hold out your paw. The clean one.', 'offer'],
          ['Nyx', 'You made this?', 'watch'],
          ['Otto', 'It runs a little fast. That way you’ll always be home in time for supper.', 'pass', 5],
          [
            'Marta',
            facts.winner === 0
              ? 'Our champion has earned the first dumpling.'
              : facts.winner === 1
                ? 'Pearl left a note. Apparently there’s a new world champion.'
                : 'Two champions. I think we can spare two dumplings.',
            'kept',
          ],
        ),
        ...sequence(
          'dinner',
          ['Nyx', 'I think this one has a worm in it.', 'tease'],
          ['Marta', 'Then he’ll have to wash his paws, too.', 'laugh'],
          ['', '', 'static', 1.5],
          [
            'General',
            'Citizens, this evening our first units crossed the frontier. A new military operation has begun.',
            'radio',
            6,
          ],
          [
            'General',
            'I ask every family to do its part. Together we will restore our country.',
            'listen',
            6,
          ],
        ),
        ...sequence(
          'years',
          ['', '1939   ·   They asked for engineers first.', 'poster', 4.2],
          ['', '1940   ·   Soldiers took the morning train.', 'march', 4.4],
          ['', '1941   ·   The baker stopped opening his doors.', 'shutters', 4],
          ['', '1942   ·   Mama brought home a uniform. Dad began to wear his at supper.', 'uniform', 5],
        ),
        ...sequence(
          'fight',
          ['Otto', 'Everything I have done has been to give you a future.', 'defend'],
          ['Nyx', 'What about the families who won’t have one because of you?', 'plead'],
          ['Marta', 'Nyx, please. Sit down.', 'reach'],
          ['Otto', 'If you walk through that door, I cannot protect you.', 'warning'],
          ['Nyx', 'Then stop protecting me and start protecting them.', 'stand'],
          ['', '', 'exit', 3.2],
        ),
        ...sequence('road', ['', '', 'rain', 5], ['', '', 'title', 5]),
      ];
    case 'letter':
      return [
        ...sequence(
          'orchard',
          ['', 'Orchard Camp   ·   Spring, 1943', 'camp', 3.4],
          [
            'Pearl',
            'Postman made me promise you’d open this before breakfast. You haven’t had breakfast, have you?',
            'post',
          ],
          ['Nyx', 'That’s Mama’s handwriting.', 'hand'],
        ),
        ...sequence(
          'paper',
          ['Marta', 'My little Nyx,', 'dear', 2.5],
          [
            'Marta',
            'Your father says I shouldn’t write to you anymore. He believes you have made your choice.',
            'dear',
          ],
          ['Marta', 'I still leave the porch light on.', 'lamp', 4],
          ['Marta', 'Wherever you are, please be safe.', 'lamp'],
          ['Marta', 'Love, Mama.', 'lamp', 3.6],
          ['Nyx', 'A military timetable. One destination circled in red.', 'schedule'],
        ),
        ...sequence(
          'orchard',
          [
            'Pearl',
            'You don’t have to read it to me. You don’t have to do this alone, either.',
            'wait',
            0,
            'confide',
          ],
          ['Nyx', 'Cinder will know what these numbers mean.', 'letter'],
        ),
      ];
    case 'lanterns':
      return sequence(
        'plans',
        ['Cinder', 'The Marshal stamped every page. The name on the drawing is Otto’s, though.', 'show'],
        ['Nyx', 'When I was little, he’d let me draw the trees along the line.', 'study'],
        ['Cinder', 'Fold it over. There’s something on the back.', 'flip'],
        ['Marta', 'Find the red lanterns. Trust the nurses.', 'note', 4.8],
        ['Nyx', 'She’s been sending people north, right under their noses.', 'hope'],
      );
    case 'hospital':
      return [
        ...sequence(
          'ward',
          ['', '', 'treat', 3.6],
          ['', '', 'footsteps', 3.3],
          ['Marta', 'Nyx?', 'tray', 3.3],
          ['', '', 'silence', 2.4],
          ['Marta', 'You’ve gotten so thin.', 'approach', 4],
          ['', '', 'embrace', 5.8],
          ['Nyx', 'Come home with me.', 'hold', 3.6],
          ['Marta', 'I can’t.', 'release', 3.6],
          ['Nyx', 'You know what they’re doing.', 'know'],
          ['Marta', 'Yes.', 'nod', 3.4],
          ['Nyx', 'Then why are you still here?', 'why'],
          ['', '', 'look', 2.9],
          ['Marta', 'Because if I leave, who will take care of them?', 'stay', 5.2],
        ),
      ];
    case 'tower':
      return sequence(
        'signal',
        ['', '', 'draw', 2.4],
        ['', '', 'lower', 3.2],
        ['Otto', 'Do you have any idea how long I’ve been looking for you?', 'shock'],
        ['Nyx', 'You could have stopped looking and started listening.', 'still'],
        ['Otto', 'You think I wanted this war?', 'protest'],
        ['Nyx', 'I think you’ve become very good at pretending you don’t have a choice.', 'truth'],
        ['', '', 'desk', 1.4],
        ['Otto', 'I have spent every waking hour trying to keep your mother and you alive!', 'strike'],
        [
          'Nyx',
          'Dad… I don’t need you to keep me alive. I need you to be someone I can look up to again.',
          'plead',
          7.8,
        ],
        ['', '', 'alarm', 2.8],
        ['', '', 'door', 3],
        ['Otto', 'You have thirty seconds.', 'escape', 3.3],
      );
    case 'armband':
      return sequence(
        'clinic',
        [
          'Officer',
          'Orders for the night staff. Leave your civilian patients and report to the platform.',
          'orders',
        ],
        ['Marta', 'There’s a man behind you who needs water.', 'still'],
        ['Officer', 'Nurse, did you hear me?', 'orders'],
        ['Marta', 'I did.', 'remove', 3],
        ['', '', 'putdown', 3.5],
        [
          'Marta',
          'I spent so long telling myself I was helping that I stopped asking who I was helping.',
          'regret',
        ],
        ['Nyx', 'Then help us now.', 'hands', 4.5],
        [
          'Marta',
          facts.doctor
            ? 'Tell the doctor he can have the ward. We’re getting them all out.'
            : 'Lumi will need the green bag. Start with the bed by the window.',
          'help',
        ],
      );
    case 'letters':
      return sequence(
        'desk',
        ['Nyx', 'He’s numbered the envelopes. One for every Sunday.', 'stack'],
        [
          'Otto',
          'Dear Nyx, today I found a screw on the shed floor. It belongs on the clutch. We’d better not tell your mother.',
          'cycle',
        ],
        [
          'Otto',
          'Dear Nyx, the bridge was finished this morning. I waited for the cheering. All I heard was the sound of the river.',
          'bridge',
        ],
        ['Otto', 'Dear Nyx, I have started this letter nine times. I am sorry.', 'sorry', 5.7],
        ['Nyx', 'I would have opened it, Dad.', 'keep', 4.2],
      );
    case 'lever':
      return [
        ...sequence(
          'cab',
          ['Otto', 'If I turn this train around, they’ll call me a traitor.', 'tracks'],
          ['Nyx', 'What will you call yourself if you don’t?', 'ask'],
          ['', '', 'watch', 3.3],
          ['Otto', 'You kept it.', 'see', 3.2],
          ['Nyx', 'Of course I did.', 'answer', 3.4],
          ['Otto', 'I don’t know how to make up for everything I’ve done.', 'cry', 5.7],
          ['Nyx', 'You could start by pulling that lever.', 'point', 4.5],
          ['', '', 'pull', 3.3],
        ),
        ...sequence('junction', ['', '', 'switch', 2.3], ['', '', 'wheels', 4.2], ['', '', 'mountains', 6]),
        ...sequence('cab', ['', '', 'together', 4.4]),
      ];
    case 'table':
      return sequence(
        'reunion',
        ['Marta', 'It’s a little crowded.', 'table'],
        ['Pearl', 'I know. I can always eat outside.', 'shy'],
        ['Otto', 'What I meant to say years ago, Pearl, was that the spare key is yours.', 'key'],
        [
          'Nyx',
          a.confide === 0
            ? 'We opened the letter together. We’ll finish this together.'
            : 'I owe you the rest of a letter. You can read it after supper.',
          'grin',
        ],
        ['Pearl', 'I was going to ask for another chair. I’ll settle for the key.', 'laugh'],
        a.birthday != null && [
          'Marta',
          a.birthday === 0
            ? 'Pearl, I found another candle. I thought we could give him the birthday he missed.'
            : 'Apple cake. Icing a little thin on one side. Just the way you used to steal it.',
          'birthday',
        ],
        a.birthday != null && ['Nyx', a.birthday === 0 ? 'I get a second wish?' : 'You always knew?', 'grin'],
        a.birthday != null && [
          'Marta',
          a.birthday === 0
            ? 'Take your time with this one.'
            : 'Sweetheart, there were little paw prints all over the butter.',
          'birthday',
        ],
        ['Marta', 'Tomorrow the children go first. Otto and I will see to the rest.', 'plan'],
      );
    case 'rollcall':
      return sequence(
        'briefing',
        ['Saffron', 'One last check. Berlin is listening.', 'Saffron'],
        [
          'Lumi',
          helped('doctor')
            ? 'The doctor is at the second station. We have room.'
            : 'Medical stations ready. I’ve marked the doors with red lanterns.',
          'Lumi',
        ],
        [
          'Marta',
          a.evac === 0
            ? 'Hospital buses leaving now. I’ll go back for the families on the hill.'
            : 'The last children are off the hill. I’m going for the ward.',
          'Marta',
        ],
        ['Cinder', 'Current’s steady. I can keep it that way.', 'Cinder'],
        [
          'Otto',
          a.bridge === 0
            ? 'Your bridge is carrying the last relief train. I’ve taken the charges off the circuit.'
            : 'The charges are off the circuit. We’ll use the siding instead.',
          'Otto',
        ],
        [
          'Fritz',
          facts.mercy || helped('deserter')
            ? 'They remember how you treated the others. A whole company just put down its arms.'
            : 'I know these lads. Give me a minute on the loudspeaker.',
          'Fritz',
        ],
        facts.neighbors.length > 0 && [
          'Saffron',
          (facts.neighbors.length === 1 ? 'One call' : facts.neighbors.length + ' calls') +
            ' answered. Every spare cart is on the road.',
          'Saffron',
        ],
        ['Pearl', 'You’re stuck with me to the end, you know.', 'Pearl'],
      );
    case 'general':
      return sequence(
        'office',
        ['General', 'Your mother and father did excellent work. All I asked of them was loyalty.', 'wait'],
        ['Nyx', 'You asked them to stop asking where the trains went.', 'answer'],
        ['General', 'I gave your father a future.', 'turn'],
        ['Otto', 'No. You gave me a title. I chose what I did with it.', 'radio'],
        ['General', 'Then you can all watch what happens to this city without me.', 'alarm'],
        ['Pearl', 'The relays, Nyx!', 'flash', 1.8],
      );
    case 'reunion':
      return [
        ...sequence('surrender', ['', '', 'surrender', 2.68]),
        ...sequence(
          'square',
          ['', '', 'silent', 2.9],
          ['Pearl', 'Nyx. Listen.', 'hear'],
          ['Nyx', 'I can hear the station clock.', 'clock'],
          ['Marta', 'Nyx!', 'run', 2.5],
          ['', '', 'embrace', 3.4],
          ['Otto', 'I can wait here if you’d like a minute.', 'wait'],
          ['Nyx', 'Dad. Give me your paw.', 'reach'],
          ['', '', 'hold', 3.1],
          ['Nyx', 'Can we all go home now?', 'home'],
          ['Marta', 'All of us. Pearl, you too.', 'family'],
          ['', '', 'victory', 6.3],
        ),
      ];
    case 'homecoming': {
      const picture = helped('photo') ? 1 : helped('orchestra') ? 6 : helped('tools') ? 5 : 2;
      const onTheMantel = {
        1: ['Pearl', 'You put my family right beside yours.'],
        2: ['Nyx', 'Look at my feet. I couldn’t even reach the pedals.'],
        5: ['Otto', 'That’s Cinder on his first day. He’d already broken my best spanner.'],
        6: ['Marta', 'Frida sent this one. We were still singing when the sun came up.'],
      };
      return [
        ...sequence('mantel', [...onTheMantel[picture], 'frame']).map((b) => ({ ...b, picture })),
        ...sequence(
          'window',
          a.rain === 0 && ['Nyx', '“My little Nyx. It’s raining. I put the bucket under the leak.”', 'read'],
          a.rain === 0 && ['Nyx', '“I wish you were here to trip over it.”', 'smile'],
          a.rain === 0 && ['Marta', 'I nearly crossed that bit out.', 'reply'],
          a.rain === 1 && ['Nyx', 'Mama, why is there a line through this name?', 'read'],
          a.rain === 1 && [
            'Marta',
            'I turned her away. She came back that evening with a uniform over her dress.',
            'admit',
          ],
          a.rain === 1 && ['Nyx', 'Did you let her in?', 'ask'],
          a.rain === 1 && ['Marta', 'Yes. I should have let her in the first time.', 'reply'],
          a.future != null && ['', '', 'arrive', 2.5],
          a.future === 0 && [
            'Otto',
            helped('station')
              ? 'The platform at our little station could use a bench. Would you draw me one?'
              : 'There’s nowhere to sit outside the ward. Would you help me build a bench?',
            'offerBench',
          ],
          a.future === 0 && [
            'Nyx',
            'Two benches. A low one for the little ones. I’ll show you in the morning.',
            'tomorrow',
          ],
          a.future === 1 && [
            'Otto',
            'I brought your stool over from the workshop. I thought I’d put it…',
            'stool',
          ],
          a.future === 1 && ['Otto', 'Where would you like it?', 'listen'],
          a.future === 1 && ['Nyx', 'Here, by the window. I like to draw in the morning.', 'tomorrow'],
        ),
        ...sequence(
          'dinner',
          ['', '', 'quiet', 4.1],
          ['Otto', 'I don’t expect you to forgive me.', 'sorry', 4.8],
          ['Nyx', 'I’m still angry with you.', 'angry', 4.3],
          ['', '', 'nod', 2.9],
          ['Nyx', 'But I’ve missed you every single day.', 'miss', 5.5],
          ['', '', 'hands', 5],
        ),
        ...sequence(
          'garage',
          ['', '', 'wobble', 3.2],
          ['', '', 'crash', 1.2],
          ['Pearl', 'Everything’s fine!', 'fine', 3.7],
        ),
        ...sequence('dinner', ['', '', 'laugh', 4.5]),
        ...sequence('home', ['', '', 'sunset', 7], ['', '', 'credits', 17]),
      ];
    }
  }
  return [];
}
