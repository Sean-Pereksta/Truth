'use strict';
// One conversation can open on arrival, one when a personal errand is
// finished, and another after a turning point. All are optional. Only a
// chosen reply is kept. The same authored lines appear in the journal.
function evening(id, friend, after, setting, title, question, left, right) {
  return { id, friend, after, setting, title, question, replies: [left, right] };
}
const campMoments = [
  evening(
    'pins',
    0,
    2,
    'command',
    'The first pin',
    'We’ve run out of red pins. Every dot on that map is a place we lost. I found a box of blue ones. What shall we mark?',
    ['The people who made it out.', 'Then this one goes here. That’s where I found you.', 'joy'],
    [
      'Homes we’ll go back to.',
      'I’ll need a second map. Good. I was dreading having to take the first one down.',
    ],
  ),
  evening(
    'watch',
    0,
    20,
    'fire',
    'Off duty',
    'Your mother asked me to sit with her for ten minutes. I asked what the emergency was. Apparently I’m the emergency.',
    [
      'I’ll take the watch.',
      'Wake me at six. If I’m not awake by seven, find out what she put in the tea.',
      'laugh',
    ],
    [
      'She used to sit with me, too.',
      'Does she still count the stars? We started three times. I think I kept falling asleep.',
      'joy',
    ],
  ),
  evening(
    'unarmed',
    0,
    'personal',
    'command',
    'The new orders',
    'Our runners want to make another trip. If I have to listen to them arguing about football all the way into town, I might walk.',
    [
      'Take a ball along.',
      'We could play the children for the last sack of potatoes. I’ll bring a whistle.',
      'joy',
    ],
    ['Which side are you on?', 'It’s complicated. The goalkeeper on the other side is my sister.', 'laugh'],
  ),
  evening(
    'warm',
    1,
    3,
    'ward',
    'A cup going cold',
    'I’ve made the same patient three cups of tea. Each time I go back it’s cold and she’s still holding it. What am I missing?',
    [
      'Take two cups in.',
      'I see. One for me, too. I’ve been running in and out of that room all day.',
      'joy',
    ],
    [
      'Ask her about the cup.',
      'There’s a blue bird painted inside. She said her husband used to make them. I sat with her while she told me how.',
    ],
  ),
  evening(
    'stitches',
    1,
    10,
    'fire',
    'The neat stitches',
    'Your mother sews the last stitch twice. I’d know her work anywhere. There’s a pocket in my coat she mended before the war.',
    [
      'She taught me. Want to see?',
      'That’s it. The same little knot. Do you think she knows how many of us carry a piece of her?',
      'joy',
    ],
    [
      'I wanted her to leave with us.',
      'So did I. I counted the beds in the ward afterwards. I understood why she stayed.',
    ],
  ),
  evening(
    'window',
    1,
    'personal',
    'ward',
    'Visiting hours',
    'The patient by the window is keeping a list of every bird he sees. He wants a prize for spotting twenty. He’s at nineteen.',
    [
      'Make it a medal.',
      'An old button, a bit of ribbon. I can do that. Would you mind pinning it on him?',
      'joy',
    ],
    ['Does the weather vane count?', 'That was number three. We had a long discussion about it.', 'laugh'],
  ),
  evening(
    'lesson',
    2,
    11,
    'shed',
    'The bent spanner',
    'I ruined this on my first day. Your dad hung it up where I had to see it every morning. I thought he was making fun of me.',
    [
      'Why’d you keep it?',
      'He said, “That’s the last time you’ll make that mistake.” He was right. I made dozens of new ones.',
      'laugh',
    ],
    [
      'He kept my first drawing, too.',
      'I know. It took me a year to realise the big green things weren’t signals. They were trees.',
      'joy',
    ],
  ),
  evening(
    'door',
    2,
    15,
    'fire',
    'Thirty seconds',
    'I fitted that maintenance lock myself. It sticks in the wet. If your father opened it that quickly, he’d just oiled it.',
    ['You think he was expecting me?', 'I think he was hoping. There’s a difference.'],
    [
      'He could’ve come with me.',
      'Yes. He could have. I’m glad you said it. I’ve been thinking that all day.',
    ],
  ),
  evening(
    'tools',
    2,
    'personal',
    'shed',
    'An empty drawer',
    'Every tool is back in its own drawer. Except one. He’d left a space beside the brass rule. I’ve finally remembered why.',
    ['For his sandwiches?', 'That was the drawer above. He thought we didn’t know.', 'laugh'],
    [
      'For a second set?',
      'For me. He used to measure the handle against my paw every Friday. I’m going to do that for the next apprentice.',
      'joy',
    ],
  ),
  evening(
    'dishes',
    3,
    2,
    'fire',
    'The orchard cup',
    () =>
      filmFacts('opening').winner === 0
        ? 'I still owe you the washing up from the day you won the orchard cup. I’ve been very careful not to mention it until now.'
        : filmFacts('opening').winner === 1
          ? 'I’m claiming my prize from that race. The one we ran through the orchard before your father gave you the watch.'
          : 'Remember the orchard cup? I can still see your face when your father brought out the watch.',
    [
      'I’ll wash. You dry.',
      'Like old times. Give me the plate with the chip. I know where to put my thumb.',
      'joy',
    ],
    [
      'Best two out of three?',
      'I was hoping you’d say that. I’ve been practicing that turn at the gate.',
      'laugh',
    ],
  ),
  evening(
    'names',
    3,
    8,
    'fire',
    'The list',
    () =>
      S.story.choices.pearl === 0
        ? 'You stayed while I read every name. I was scared I’d find theirs. I was scared I wouldn’t.'
        : 'When you left me alone with that list, I read it three times. The fourth time I wanted you to be there.',
    [
      'Tell me about them.',
      'Mama sang out of tune on purpose. If Dad couldn’t sleep she’d sing until he got up to correct her.',
      'joy',
    ],
    [
      'We can sit here for a bit.',
      'Would you? I don’t think I can listen to anyone tell me it’ll be all right again tonight.',
      'sad',
    ],
  ),
  evening(
    'scarf',
    3,
    'personal',
    'kitchen',
    'A crooked knot',
    'My father could tie a boat up in a gale. Ask him to tie a scarf and that’s what happened. Where should I keep the photograph?',
    [
      'On the mantel with ours.',
      'Will you put it up for me? Leave enough room beside it. One day I want a picture of the two of us.',
      'joy',
    ],
    [
      'I’ll make you a copy to carry.',
      'Two, please. I want you to have one as well. The original can stay safe at your house.',
      'joy',
    ],
  ),
  evening(
    'coat',
    4,
    17,
    'fire',
    'Two sizes too big',
    () =>
      S.story.choices.fritz === 0
        ? 'That coat you gave me is enormous. I put both arms through one sleeve on my first night here.'
        : 'I keep waking up at the time they used to call the roll. This morning I even answered.',
    ['You can sit watch with me.', 'I’ll bring a blanket. We can share the coat if it gets cold.', 'joy'],
    ['Have you written home?', 'I’ve got as far as “I’m alive”. I think I’ll send that bit now.'],
  ),
  evening(
    'first',
    4,
    28,
    'command',
    'On the air',
    'I know some of the voices on that channel. If I call them by name, they’ll know who I am. What do I say?',
    ['Tell them how scared you were.', 'I still am. That part should come out all right.'],
    [
      'Tell them who’s waiting.',
      'Their mothers have a habit of finding out before we do. I’ll let the lads know.',
      'joy',
    ],
  ),
  evening(
    'boots',
    4,
    'personal',
    'fire',
    'Barefoot',
    'The boy we took home has sent his boots back. There’s a beetle living in one of them. I think it might be his pet.',
    ['We’ll have to take it back.', 'I’ll tell his mother it’s here on leave.', 'laugh'],
    ['Make it comfortable.', 'I’ve given it the bottom bunk. I’ll have to tell Cinder.', 'joy'],
  ),
  evening(
    'supper',
    5,
    20,
    'kitchen',
    'The tin on the high shelf',
    'I finally found the cinnamon. Your father put it away with the tools. I’ve made your favorite. Do you still like the same ones?',
    [
      'The ones with the burnt edges.',
      'I’ve set two aside. Your father thought the pan was faulty. I never told him I did it on purpose.',
      'joy',
    ],
    [
      'Extra cinnamon, please.',
      'There. That’s the amount you used to tip out when you thought I wasn’t looking.',
      'laugh',
    ],
  ),
  evening(
    'pocket',
    5,
    'personal',
    'ward',
    'The old pocket',
    'There’s a little tear where the sweet was. All those years I spent sewing people up and I never found time to mend this.',
    [
      'Will you teach me?',
      'Here. Come and sit on my left so you can see. I used to do that with my mother.',
      'joy',
    ],
    [
      'Let’s leave it.',
      'Yes. I remember your paw working away at that seam during the long train rides.',
      'joy',
    ],
  ),
  evening(
    'answers',
    5,
    30,
    'fire',
    'An envelope with no stamp',
    () =>
      S.story.choices.rain === 0
        ? 'I’ve got another letter to post. Your father says I can just walk across the orchard and tell you. He doesn’t understand the good part.'
        : 'One of the families in my address book has written back. They want to talk about the night I turned them away.',
    ['Shall I come with you?', 'We can walk to the gate together. You can wait for me there.', 'joy'],
    ['Take your time.', 'I’ll sit here until the sun comes up. I’ve missed seeing it with you.', 'joy'],
  ),
  evening(
    'bike',
    6,
    25,
    'bike',
    'The old motorcycle',
    'I keep looking for a spring that rolled under the bench. I found it an hour ago. I was hoping you’d stop by.',
    [
      'I can hold the lamp.',
      'A little higher. There. You used to stand on my boots to get it that high.',
      'joy',
    ],
    [
      'I’m not ready to fix it together.',
      'All right. I’ll put the spring in the tin. You don’t have to sit here for my sake.',
      'sad',
    ],
  ),
  evening(
    'timetable',
    6,
    'personal',
    'shed',
    'The first ticket',
    'We sold our first ticket this morning. The passenger was seven. She made me swear the train would bring her back.',
    ['Where did she go?', 'One stop. Her grandfather was waiting with a paper bag of cherries.', 'joy'],
    [
      'What did you tell her?',
      'I showed her the return train. And I told her who to ask for if I broke my word.',
    ],
  ),
  evening(
    'inquiry',
    6,
    30,
    'fire',
    'Thursday morning',
    () =>
      S.story.choices.evidence === 0
        ? 'I took the names you read me to the inquiry. When it came to the orders I’d signed, I nearly said “we”.'
        : 'They asked me who checked the figures on the order. The question you asked me. This time I told them exactly what I signed.',
    [
      'What did you say?',
      'I told them I’d known enough to ask. And that I was afraid of what I’d have to do once I knew.',
      'sad',
    ],
    [
      'Do you have to go back?',
      'Thursday. They want me to listen to the families. I asked for a seat at the front.',
    ],
  ),
];
const momentById = Object.fromEntries(campMoments.map((m) => [m.id, m]));
function pendingMoment(n) {
  if (!availableFriend(n)) return;
  return campMoments.find(
    (m) =>
      m.friend === n &&
      !Object.hasOwn(S.story.conversations, m.id) &&
      (m.after === 'personal' ? sideFinished(personalQuest(n).id) : mainFinished(m.after)),
  );
}
function wantsToTalk(n) {
  return !!pendingMoment(n) || S.story.greetings['chat' + n] == null;
}
function savedConversations(n) {
  return campMoments
    .filter((m) => m.friend === n && Object.hasOwn(S.story.conversations, m.id))
    .map((m) => {
      const reply = m.replies[S.story.conversations[m.id]];
      return `<div class="evidence"><small>${m.title}</small><p class="written">“${reply[0]}”</p><p>${friendNames[n]} · ${reply[1]}</p></div>`;
    })
    .join('');
}
function conversationNotes(n) {
  const notes = savedConversations(n);
  return (
    (pendingMoment(n)
      ? `<div class="bookReward"><small>ORCHARD CAMP</small><p>✦ ${friendNames[n]} has something to tell you.</p></div>`
      : '') + (notes ? '<h3>At the fire</h3>' + notes : '')
  );
}
function talkAtCamp(m, at) {
  const who = friendNames[m.friend],
    t = S.story,
    player = playerMenu,
    listener =
      player &&
      mate() &&
      m.friend < 5 &&
      m.friend !== 3 &&
      !['watch', 'lesson', 'door', 'stitches'].includes(m.id)
        ? 'Pearl'
        : 'Nyx';
  const back = () => {
    playerMenu = player;
    show('camp', at);
  };
  const scene = { m, listener, time: 0, answer: null };
  const opts = { live: true, campScene: scene, cancel: back };
  const line = typeof m.question === 'string' ? m.question : m.question();
  speak(
    who,
    m.title,
    line,
    m.replies.map((r) => r[0]),
    (i) => {
      if (Object.hasOwn(t.conversations, m.id) || t !== S.story) return back();
      t.conversations[m.id] = i;
      const tag = 'chat' + m.friend;
      t.greetings[tag] = min(1000000, (t.greetings[tag] || 0) + 1);
      if (m.id === 'supper') shareMeal(true);
      save();
      scene.answer = i;
      scene.beat = scene.time;
      const q = personalQuest(m.friend);
      speak(
        who,
        m.title,
        m.replies[i][1],
        ['Back to camp', sideFinished(q.id) ? 'Remember together' : 'Personal quest'],
        (idx) => {
          if (idx === 0) return back();
          playerMenu = player;
          show('journal');
          openJournalTab(1, q.id);
          refresh();
        },
        opts,
      );
    },
    opts,
  );
}
