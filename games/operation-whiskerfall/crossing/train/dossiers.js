'use strict';
// The fifteen field commanders are keyed by their original drop ids.
// Clues are read in the street or filed with the quartermaster afterwards.
const commanderFiles = [
  [
    'Hedda designed the factory’s first daylight shift. Now she runs the presses all night on copies of Otto’s plans. Workers are locked in until the last car leaves.',
    'A time card punched six times in a single night. Someone has drawn a little bed on the back.',
    'I keep this place running. What will you feed them when the machines stop?',
    'The night shift walks home in daylight. One press now stamps out tin bowls.',
  ],
  [
    'Admiral Roemer learned to read tide tables on a lifeboat. His blockade keeps the fishing boats tied up, even when the hospital lamps flash for help.',
    'A damp signal book. The code for a medical launch has been crossed out.',
    'I know how many fit in that boat. I know how many won’t.',
    'The harbor bell rings twice for an ambulance boat. Nobody fires.',
  ],
  [
    'Lotte used to run parcels along the coast for her aunt. She gets paid by weight for every box of medicine she intercepts.',
    'A crate marked “bandages”. The inner wrapping has been weighed and priced.',
    'I’ll give you a fair rate for that satchel, little courier.',
    'The first intact shipment reaches the surgery at Signal Pier.',
  ],
  [
    'A former census clerk knows every back door in the valley. The Ghost has started matching old family addresses to Marta’s missing patients.',
    'Carbon paper. Under the last name on the list a thumb has smudged the address away.',
    'Your mother always did write such a clear hand.',
    'Lumi burns the address cards. The nurses can sleep in their own beds again.',
  ],
  [
    'Once a ticket collector, the Marshal built a career by deciding who was allowed to leave Berlin. He holds the engineering orders for the new military line.',
    'Confiscated tickets pinned in pairs. Each bears the same mark as the timetable in Mama’s envelope.',
    'Your father reserved you a seat. You chose the wrong side of the gate.',
    'Passenger gates open. Trains call at the old platforms and the grappling hook reaches the roofs.',
  ],
  [
    'Fritz’s first instructor taught the recruits to mend one another’s boots. Now he sends them after deserters, two by two, so nobody can turn back.',
    'Two pairs of boots, one with the laces cut. Fritz’s unit number is on the tongue.',
    'A recruit who walks away leaves someone else to fill the line.',
    'The search parties turn in their rifles. Fritz’s friends walk out in pairs.',
  ],
  [
    'The Huntsman guided lost hikers off the ridge for twenty years. The army pays him to follow small footprints through the snow to the refugee camp.',
    'An old trail marker turned to point into a ravine. A mitten hangs from a nail.',
    'Little paws, deep prints. I could follow you in my sleep.',
    'The carved arrows point home. Children follow them down to the winter market.',
  ],
  [
    'The pass keeper learned where the mountain gives way by digging his brother out of a slide. He uses that knowledge to seal the road to Otto’s train.',
    'A chalk line across the map follows the roofs of the houses below the ridge.',
    'I warned them to move before the first frost.',
    'The road crews hang a copper bell over the pass. Its sound carries for miles.',
  ],
  [
    'The Conductor gave Otto his first railway whistle. He can stop every train in the highlands with one signal from the tower.',
    'A page of handwritten departure times. Someone has left space at the foot for one last train.',
    'Otto never missed a connection. Are you sure you want him to start now?',
    'Local crews take turns at the tower. The signal lamps change from red to green.',
  ],
  [
    'Bruno was chosen by the apprentices to speak for them. When the army arrived he traded their names for a contract and a warm office.',
    'A petition stamped over with a payroll seal. Twelve signatures, eleven wages.',
    'You can’t put a petition in a furnace and get steel out.',
    'The apprentices share the furnace again. The first casting is a new school bell.',
  ],
  [
    'Old Rudi carried children to school for a penny. He now raises the price at every crossing. Families are stranded on either bank.',
    'A fare board with nine prices written over one another. A penny is wedged in a crack.',
    'Everyone pays their way across. Even me.',
    'There is a new sign on the pier. Children cross free.',
  ],
  [
    'A coastal spotter sold her racing pigeons to the army. Every flight gives away another boat sheltering in the inlets.',
    'The brass ring from a pigeon’s leg. A speck of red wax still clings to the message tube.',
    'I can see the lantern you’re hiding from here.',
    'The lighthouse keepers fly the birds with weather reports again.',
  ],
  [
    'A clock repairer was hired to synchronize the village sirens. He sets them a few minutes late so the evacuation lines miss the last boat.',
    'A watch sealed in a pay packet. The small hand is seven minutes ahead of the square clock.',
    'You still have time to turn back. About seven minutes.',
    'Every clock in the valley chimes together. The ferry waits for the last family.',
  ],
  [
    'For years the city gave its spare keys to Ida. Now she bolts the shelters from outside and charges for a place inside.',
    'A row of duplicate keys labeled with the names of schools and cellars.',
    'Your key won’t turn any more. Try it.',
    'The shelter wardens hang the keys just inside the door, low enough for a kitten.',
  ],
  [
    'A gliding champion spots the white flags of surrender from his lookout. His reports send the Iron Commander straight to the frightened recruits.',
    'A drawing of a white handkerchief, with orders to report every sighting.',
    'Put the flag down. There’s no one left to see it but me.',
    'A white flag goes up over the road. The patrol lets the whole column through.',
  ],
].map(([history, clue, voice, after]) => ({ history, clue, voice, after }));
