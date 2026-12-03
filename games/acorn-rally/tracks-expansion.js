(function (root, build) {
  const api = build();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.AcornExpansion = api;
    root.RallyData.tracks.push(...api.courses.map(course => course.menu));
  }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  const firstIndex = 8;
  const courses = [
    {
      name: 'Lumen Hollow', line: ['Lumen', 'Hollow'], region: 'The Underwood', place: 'Glowworm mines, the Underwood',
      surface: 'Glowstone & rail ties', length: 1200, level: 'Advanced',
      feature: 'Weave through dripstone teeth, swing wide around the geode chamber, then take the left rail shelf above the glowworm rift.',
      anchors: [[-96,-48],[-96,-16],[-82,4],[-58,12],[-65,30],[-53,47],[-30,42],[-14,52],[-3,73],
        [23,78],[47,68],[51,48],[34,32],[44,17],[71,24],[91,13],[94,-13],[81,-33],[53,-37],
        [25,-31],[5,-47],[-5,-68],[-32,-77],[-50,-63],[-67,-72],[-87,-69]],
      // Distance around the lap, deck height, and half-width. Both ends are the same start apron.
      section: [[0,6,6.2],[.08,5,5.2],[.17,5.8,4.2],[.27,7.5,4.5],[.34,5,6],[.45,4.8,6.1],
        [.53,7.4,5.3],[.62,10,5.25],[.71,7,4.6],[.80,12.5,4.3],[.89,14,4.55],[.96,7,5.3],[1,6,6.2]],
      fork: [.52,.70,15,3.7,2.9], bridge: .86, drops: [[.745,.91]],
      hazard: {style:5,name:'Ore lift',u:.38,side:-1,period:9.1,warn:2.3,live:3.7,offset:1.15,width:1.34,length:1.12,speed:.61,push:3.7,hop:.17},
      obstacles: [
        {style:12,key:81,name:'Mine cart crossing',u:.139,side:-1,period:13.2,warn:1.25,live:6.6,offset:2.7,width:.88,length:20,speed:0,push:4.4,hop:.43},
        {style:12,key:82,name:'Geode freight cart',u:.465,side:1,period:14.7,warn:1.25,live:6.8,offset:8.15,width:.88,length:22,speed:0,push:4.4,hop:.43}
      ],
      tip: 'Watch the crossing lights and give loaded mine carts a full lane. Pass the ore lift on the left while its basket is down.',
      ramps: [{id:'geode-trestle',name:'Mine rail lip',style:'trestle',branch:true,u:.622,lane:0,halfWidth:2.10,
        landingWidth:2.60,runup:8.3,rise:1.65,gap:2.2,landingRise:.88,landingLength:31,minSpeed:6}]
    },
    {
      name: 'Kitewire Crossing', line: ['Kitewire','Crossing'], region: 'The Upper Air', place: 'Kite post, the Upper Air',
      surface: 'Rope & sky planks', length: 1270, level: 'Expert',
      feature: 'Leave the mooring platform for open-sided suspension bridges. Brake for the kite towers and center the kart before the narrow summit span.',
      anchors: [[-106,-53],[-106,-15],[-91,18],[-58,48],[-34,69],[-8,72],[10,56],[2,32],[-19,18],
        [-13,4],[17,7],[47,33],[71,61],[93,61],[111,41],[101,20],[82,5],[67,-15],[85,-32],
        [83,-53],[60,-66],[35,-52],[14,-27],[-11,-22],[-37,-43],[-60,-68],[-87,-69]],
      section: [[0,21,6.5],[.055,24,4.8],[.12,32,4.25],[.22,23,3.85],[.30,28,4.7],
        [.36,30,5.15],[.43,26,4.7],[.50,23,5],[.61,31,5],[.70,33,4.4],[.765,38,3.35],
        [.835,35,3.55],[.91,26,4.45],[.963,22,5.3],[1,21,6.5]],
      fork: [.49,.69,14.8,2.4,3.0], bridge: .765, drops: [[.045,.975]],
      hazard: {style:1,name:'Signal boom',u:.345,side:-1,period:8.4,warn:2.4,live:3.25,offset:2.4,width:.46,length:.57,speed:.68,push:3.4},
      tip: 'Watch the signal boom at the tower. Leave room on the left, then bring the kart back to the center of the bridge.'
    },
    {
      name: 'Orrery Outpost', line: ['Orrery','Outpost'], region: 'The Acorn Belt', place: 'Orbital dock, the Acorn Belt',
      surface: 'Lunar alloy', length: 1340, level: 'Expert',
      feature: 'Dodge freeze beams around the observatory’s stacked figure eight. The left launch spur trades a narrow landing for a faster route through low gravity.',
      // Both passes through (0, 0) have independent heights. Progress stays on its own deck.
      anchors: [[-86,-54],[-99,-27],[-98,9],[-84,40],[-58,58],[-34,54],[-16,29],[0,0],[16,-28],
        [42,-54],[72,-59],[96,-38],[103,-9],[88,17],[67,25],[53,49],[32,54],[15,34],[0,0],
        [-19,-21],[-43,-17],[-57,-31],[-57,-52],[-70,-66]],
      section: [[0,13,6.2],[.12,16,5.6],[.23,22,5.0],[.30,25,4.75],[.40,21,5.7],[.53,15,5.7],
        [.62,11,4.8],[.70,9,4.6],[.79,8.5,4.9],[.87,10,5.45],[.95,14,5.7],[1,13,6.2]],
      fork: [.37,.54,16,2.8,3.0], bridge: .30, drops: [[.11,.325],[.595,.74],[.825,.93]],
      hazard: {style:3,name:'Meteor fragment',u:.76,side:-1,period:8.5,warn:2.45,live:3.2,offset:1.6,width:.90,length:.96,speed:.59,push:4.1,hop:.41},
      obstacles: [
        {style:11,key:'orrery-beam-1',name:'Alien freeze beam',u:.195,side:-1,period:10.6,warn:2.05,live:.94,offset:1.3,width:1.40,length:1.40,lane:1.9,height:12.0},
        {style:11,key:'orrery-beam-2',name:'Alien freeze beam',u:.590,side:1,period:11.7,warn:2.05,live:1.04,offset:5.6,width:1.53,length:1.53,lane:2.1,height:13.6},
        {style:11,key:'orrery-beam-3',name:'Alien freeze beam',u:.930,side:-1,period:12.3,warn:2.15,live:1.0,offset:7.0,width:1.38,length:1.38,lane:1.75,height:11.6}
      ],
      tip: 'Leave the saucer’s marked lane before its beam locks you in place for one second. Watch the meteor shadow at the docking bend.',
      ramps: [{id:'orbital-launch',name:'Low-gravity launch spur',style:'chalk',branch:true,u:.445,lane:0,halfWidth:2.22,
        landingWidth:2.65,runup:10,rise:2.05,gap:2.75,landingRise:1.03,landingLength:46,minSpeed:6},
        {id:'lunar-kicker',name:'Observatory kicker',style:'chalk',branch:false,u:.865,lane:-1.85,halfWidth:2.05,
        landingWidth:2.52,runup:9,rise:1.63,gap:2.1,landingRise:.85,landingLength:39,minSpeed:6}]
    },
    {
      name: 'Cinder Crown', line: ['Cinder','Crown'], region: 'The Ember Isles', place: 'Caldera rim, the Ember Isles',
      surface: 'Obsidian & clinker', length: 1390, level: 'Expert',
      feature: 'Climb the switchbacks beneath the lava guardian’s fireballs, choose the low lava-tube bypass, then link the downhill basalt esses.',
      anchors: [[-90,-57],[-94,-29],[-73,-8],[-44,0],[-43,13],[-66,16],[-78,32],[-65,45],[-38,40],
        [-22,47],[-21,65],[0,78],[31,77],[62,63],[85,40],[91,12],[75,-10],[50,-18],[24,-10],
        [9,-24],[22,-43],[52,-51],[56,-69],[34,-81],[9,-74],[-11,-51],[-31,-44],[-46,-64],[-69,-76]],
      section: [[0,5,6.35],[.08,7,5.2],[.18,16,4.65],[.265,22,4.45],[.335,29,4.85],[.425,32,5.65],
        [.52,26,5.45],[.62,22,5.45],[.705,18,4.85],[.795,10,4.7],[.88,5,4.5],[.955,4,5.4],[1,5,6.35]],
      fork: [.53,.70,16,-5.0,3.1], bridge: .42, drops: [[.32,.505],[.74,.845]],
      hazard: {style:4,name:'Fracturing caldera crust',u:.40,side:1,period:10.0,warn:2.4,live:4.5,offset:1.8,width:1.65,length:3.15,speed:.63,push:2.8,slip:.62,hop:.15},
      obstacles: [
        {style:10,key:'cinder-fire-1',name:'Lava guardian fireball',u:.305,side:-1,period:18,warn:2.3,live:.66,offset:2.0,width:1.64,length:1.64,lane:1.85,arc:28,speed:.48,push:5.3,hop:.78},
        {style:10,key:'cinder-fire-2',name:'Lava guardian fireball',u:.490,side:1,period:18,warn:2.45,live:.72,offset:14.0,width:1.83,length:1.83,lane:2.05,arc:25,speed:.44,push:5.7,hop:.87},
        {style:10,key:'cinder-fire-3',name:'Lava guardian fireball',u:.768,side:-1,period:18,warn:2.5,live:.66,offset:8.0,width:1.57,length:1.57,lane:1.85,arc:37,speed:.48,push:5.2,hop:.76}
      ],
      tip: 'Move away from the guardian’s glowing impact markers. Take the solid right lane when the caldera crust starts to split.'
    },
    {
      name: 'Prism Parade', line: ['Prism','Parade'], region: 'Festival Special', place: 'Aurora fairground',
      surface: 'Spectrum glass', length: 1320, level: 'Expert',
      feature: 'Ride a seven-color ribbon through the aurora. Link the prism bends, try the fountain balcony, and catch the last sweeping descent to the lantern arch.',
      anchors: [[-104,-49],[-102,-16],[-81,7],[-65,36],[-43,57],[-22,48],[-7,27],[10,31],[21,55],
        [39,69],[62,62],[77,36],[60,14],[45,-2],[50,-20],[69,-29],[89,-16],[107,-20],[112,-41],
        [94,-62],[66,-72],[32,-63],[9,-45],[-16,-43],[-41,-58],[-69,-71],[-90,-65]],
      section: [[0,16,6.45],[.08,18,5.4],[.15,24,5.1],[.23,31,4.75],[.30,25,5.15],[.385,20,4.4],
        [.46,18,5.4],[.56,23,5.45],[.65,22,5.15],[.73,29,4.4],[.80,23,4.35],[.86,30,4.65],
        [.94,18,5.55],[1,16,6.45]],
      fork: [.46,.65,13.2,4.8,2.85], bridge: .855, drops: [[.145,.275],[.50,.61],[.68,.92]],
      hazard: {style:2,name:'Festival fountain',u:.588,side:1,period:8.8,warn:2.35,live:3.45,offset:2.5,width:1.22,length:3,speed:.75,push:4.3,slip:.60,branch:true},
      tip: 'The fountain sweeps the left balcony. Stay on the main ribbon or hug the right side of the spray.',
      ramps: [{id:'prism-lip',name:'Prism balcony step',style:'trestle',branch:true,u:.520,lane:0,halfWidth:2.13,
        landingWidth:2.5,runup:8,rise:1.55,gap:2.0,landingRise:.82,landingLength:30,minSpeed:6}]
    },
    {
      name:'Otterworks Spillway',line:['Otterworks','Spillway'],region:'Riverworks',place:'Otterworks reservoir',
      level:'Advanced',surface:'Brick & sluice timber',length:1250,
      feature:'Build speed on the dam, dodge falling timber around the pump house, then choose the lower service cut before the riverside esses.',
      anchors:[[-112,-54],[-111,0],[-107,43],[-89,60],[-68,67],[-45,47],[-37,22],[-19,18],[-7,35],[16,63],[49,66],[68,48],[65,23],[53,5],[68,-18],[89,-10],[112,-27],[119,-55],[97,-74],[62,-69],[26,-48],[-4,-54],[-38,-72],[-75,-73],[-97,-70]],
      section:[[0,13,6.6],[.11,15,6.1],[.22,12,5.25],[.29,7,5.6],[.36,5,5.25],[.47,5.8,5.7],[.57,9.5,5.25],[.64,12,5.1],[.72,16.2,6],[.81,19,6.4],[.93,16,6.25],[1,13,6.6]],
      fork:[.41,.60,14,-3.2,3.0],bridge:.60,drops:[[.62,.71]],
      hazard:{style:2,name:'Spillway release',u:.62,side:1,period:9.8,warn:2.2,live:3.5,offset:2.9,width:1.6,length:3.1,speed:.68,push:3.9,slip:.45},
      obstacles:[
        {style:9,key:'mill-log',name:'Falling mill log',u:.24,side:-1,period:10.2,warn:1.95,live:3.1,offset:1.4,width:.44,length:.55,reach:5.7,speed:.48,push:5.6,slip:.41,hop:.21},
        {style:9,key:'boom-log',name:'Falling boom log',u:.82,side:1,period:11.4,warn:2.15,live:3.6,offset:5.7,width:.40,length:.51,reach:6.3,speed:.51,push:5.1,slip:.36,hop:.20}
      ],
      tip:'Take the open lane away from a shaking log. At the lower bend, steer clear when the sluice starts to spray.'
    },
    {
      name:'Mooncap Marsh',line:['Mooncap','Marsh'],region:'The Mooncap Fens',place:'Mooncap Fens',
      level:'Advanced',surface:'Boardwalk & peat',length:1280,
      feature:'Drift across boardwalks above the muddy fens, watch for hopping bullfrogs, and carry speed into the last turn.',
      anchors:[[-96,-68],[-115,-42],[-107,-16],[-83,-7],[-64,15],[-77,38],[-51,64],[-19,55],[-11,28],[9,14],[34,22],[42,48],[72,59],[101,36],[94,6],[66,-3],[51,-24],[60,-51],[39,-73],[13,-72],[-8,-50],[-31,-43],[-53,-61],[-76,-75]],
      section:[[0,7.4,6.4],[.09,5.7,5.6],[.18,7,4.95],[.25,10,4.8],[.34,8,5.35],[.43,5.5,5.25],[.53,8.3,4.75],[.64,9.9,4.7],[.73,5.6,5.0],[.83,4.8,5.65],[.94,6,6.15],[1,7.4,6.4]],
      fork:[.36,.53,13,3.8,2.9],bridge:.53,drops:[[.32,.47],[.57,.68]],
      hazard:{style:2,name:'Marsh geyser',u:.706,side:-1,period:8.8,warn:2.15,live:3.3,offset:1.7,width:1.5,length:2.6,speed:.58,push:3.1,slip:.55,hop:.25},
      obstacles:[
        {style:8,key:'frog-reed-bank',name:'Reed-bank bullfrog',u:.224,side:1,period:11.7,warn:1.6,live:3.5,offset:4.8,width:.73,length:.74,push:5.7,hop:.23},
        {style:8,key:'frog-crossing',name:'Bullfrog crossing',u:.555,side:-1,period:10.8,warn:1.75,live:3.75,offset:1.2,width:.76,length:.75,push:5.9,hop:.24},
        {style:8,key:'frog-mud-bank',name:'Mud-bank bullfrog',u:.869,side:-1,period:12.6,warn:1.7,live:3.8,offset:7.4,width:.78,length:.79,push:6.0,hop:.25}
      ],
      tip:'Bullfrogs can knock you backward. Watch their marked landing spots and steer clear of the final geyser.'
    },
    {
      name:'Tempest Treetops',line:['Tempest','Treetops'],region:'The Stormwood',place:'Stormwood canopy',
      level:'Expert',surface:'Timber trestle & slate',length:1420,
      feature:'Climb the zigzag trestle above the lower loop and dodge lightning on the exposed decks.',
      anchors:[[-108,-66],[-116,-31],[-93,0],[-66,21],[-32,15],[0,0],[33,-18],[53,-43],[77,-58],[109,-42],[116,-9],[104,21],[78,48],[42,66],[18,53],[9,25],[0,0],[-12,-29],[-38,-34],[-49,-63],[-80,-80]],
      section:[[0,20,6.2],[.13,25,5.2],[.22,36,4.65],[.31,37,4.9],[.41,30,5.2],[.51,23,5.4],[.63,17,4.9],[.72,12,4.5],[.80,11,5],[.88,15,5.1],[.96,19,6],[1,20,6.2]],
      fork:[.41,.59,13,4.3,2.8],bridge:.22,drops:[[.11,.34],[.40,.65],[.73,.84]],
      hazard:{style:1,name:'Storm signal arm',u:.575,side:1,period:8.5,warn:2.2,live:3.2,offset:2.4,width:.58,length:.9,speed:.68,push:3.8},
      obstacles:[
        {style:13,key:'tempest-upper-bolt',name:'Lightning strike',u:.181,side:-1,period:11.4,warn:1.16,live:.39,offset:1.1,width:1.64,length:1.83,lane:1.55,speed:.49,push:3.3,hop:.31},
        {style:13,key:'tempest-descent-bolt',name:'Lightning strike',u:.679,side:1,period:11.4,warn:1.16,live:.39,offset:4.9,width:1.78,length:1.97,lane:1.72,speed:.49,push:3.2,hop:.30},
        {style:13,key:'tempest-lower-bolt',name:'Lightning strike',u:.845,side:-1,period:11.4,warn:1.16,live:.39,offset:8.7,width:1.62,length:1.82,lane:1.58,speed:.49,push:3.3,hop:.31}
      ],
      tip:'Steer away from the amber rings before lightning hits. Watch the swinging signal arm on the high deck.',
      ramps:[{id:'tempest-trestle',name:'Trestle lip',style:'trestle',branch:true,u:.49,lane:0,halfWidth:2.1,landingWidth:2.55,runup:8.2,rise:1.55,gap:2,landingRise:.88,landingLength:31,minSpeed:6}]
    }
  ];

  // Mythos Cup. Keep every spring's approach and landing clear of timed hazards.
  // Fork widths refer to the isolated ribbon, after it separates from the main road.
  courses.push(
    {
      name:'Somnimbus Sound',line:['Somnimbus','Sound'],region:'The Sleeping Sea',place:'Over the Sleeping Sea',
      level:'Master',length:1560,surface:'Starlit satin & cloud silk',
      feature:'Spiral beneath the whale road, bounce across its missing span, then climb through the same opening on the upper deck. A narrow silk ribbon splits off above the cloud sea.',
      anchors:[[-106,-70],[-106,-36],[-102,-10],[-82,0],[-66,-13],[-60,-35],[-40,-53],
        [-13,-55],[10,-36],[18,-6],[6,16],[-20,23],[-40,11],[-41,-8],[-25,-18],[-3,-10],
        [14,9],[35,27],[66,60],[99,63],[122,42],[122,12],[109,0],[91,8],[75,24],[57,21],
        [49,6],[62,-9],[91,-22],[105,-41],[90,-64],[63,-66],[40,-55],[20,-59],[-7,-84],[-42,-88],[-73,-75]],
      // The spiral crosses itself at .260 and .410, with 23 units of headroom.
      section:[[0,19,6.4],[.062,21,5.7],[.125,12,4.5],[.178,14,4.75],[.212,15,4.65],
        [.252,15,4.8],[.29,17,4.35],[.34,25,3.9],[.39,37,4.55],[.425,38,4.7],
        [.475,38,4.75],[.529,34,5.2],[.592,26,4.2],[.655,20,4.5],[.713,27,3.95],
        [.78,32,4.55],[.848,21,4.2],[.924,15,5],[.97,18,5.9],[1,19,6.4]],
      fork:[.375,.522,13,4,3.65],bridge:.410,drops:[[.069,.177],[.184,.292],[.32,.523],[.56,.808]],
      hazard:{style:14,key:'dream-wake',name:'Dreamtide Leviathan',u:.127,side:-1,
        width:1,length:1.9,period:10.8,warn:1.9,live:2.65,offset:1.2,speed:.53,push:4.2,hop:.28},
      obstacles:[
        {style:15,key:'dream-hart',name:'Constellation Hart',u:.545,side:1,
          width:.95,length:1.5,period:8.6,warn:1.6,live:2.1,offset:3.7,speed:.56,push:3.6,hop:.22},
        {style:14,key:'dream-ebb',name:'Dreamtide Leviathan',u:.817,side:1,
          width:1,length:1.9,period:11.4,warn:1.85,live:2.8,offset:6.3,speed:.52,push:4.15,hop:.29}
      ],
      ramps:[
        {id:'dream-pillow',name:'Cloud pillow',style:'trampoline',branch:false,u:.217,lane:0,
          halfWidth:3.2,landingWidth:3.85,runup:7,rise:.8,gap:10,landingRise:.55,landingLength:34,minSpeed:7},
        {id:'dream-silk',name:'Silk sling',style:'trampoline',branch:true,u:.449,lane:0,
          halfWidth:2.5,landingWidth:3.05,runup:6,rise:.78,gap:10.5,landingRise:.6,landingLength:32,minSpeed:8}
      ],
      tip:'Pass behind the breaching leviathan. Center up on the cloud pillow before the spiral and take the upper silk fork for a second bounce.'
    },
    {
      name:'Thistledown Court',line:['Thistledown','Court'],region:'The Fairy Demesne',place:'The Fairy Queen’s garden',
      level:'Master',length:1620,surface:'Veined leaves & petal silk',
      feature:'Race a three-lobed flower crown. Each petal folds into a tight turn at its stem. Cross the torn leaf on a flower spring, then choose the narrow calyx fork near the finish.',
      anchors:[[-107,-55],[-110,-20],[-104,5],[-87,16],[-70,10],[-61,-4],[-48,-1],[-48,17],
        [-68,40],[-71,66],[-56,86],[-29,87],[-13,67],[-17,41],[-13,24],[2,25],[12,47],
        [12,69],[33,91],[60,86],[74,63],[63,43],[44,32],[38,16],[52,6],[74,17],
        [98,23],[120,8],[118,-15],[99,-32],[70,-31],[53,-48],[36,-57],[23,-43],
        [9,-29],[-9,-39],[-24,-63],[-48,-73],[-68,-57],[-82,-49],[-95,-68]],
      section:[[0,12,6.35],[.06,13,5.4],[.124,10,4.2],[.192,22,4.55],[.254,29,4.35],
        [.318,14,4.05],[.348,9,3.95],[.403,25,4.4],[.461,32,4.45],[.518,21,4.25],
        [.565,15,4.05],[.589,16,4.65],[.633,16,4.75],[.68,23,4.4],[.754,10,4.3],
        [.813,17,4.1],[.877,21,5.05],[.903,22,4.8],[.953,22,4.7],[.978,15,5.55],[1,12,6.35]],
      fork:[.866,.978,12,3.6,3.55],bridge:.453,drops:[[.164,.314],[.376,.542],[.579,.716],[.85,.968]],
      hazard:{style:16,key:'court-glasswing',name:'Glasswing Moth',u:.193,side:1,
        width:1.55,length:1,period:8.7,warn:1.7,live:2.75,offset:2.7,speed:.58,push:3.9,slip:.34},
      obstacles:[
        {style:17,key:'court-orchid',name:'Slipper Orchid',u:.354,side:-1,
          width:1.3,length:1.3,period:8.3,warn:1.65,live:2.35,offset:1.1,speed:.48,push:4.05,hop:.26},
        {style:16,key:'court-veils',name:'Glasswing Moth',u:.774,side:-1,
          width:1.55,length:1,period:9.4,warn:1.7,live:2.65,offset:5.2,speed:.56,push:4,slip:.36}
      ],
      ramps:[
        {id:'court-corolla',name:'Corolla spring',style:'trampoline',branch:false,u:.598,lane:.25,
          halfWidth:2.95,landingWidth:3.65,runup:6.7,rise:.82,gap:11,landingRise:.6,landingLength:34,minSpeed:7.5},
        {id:'court-calyx',name:'Calyx spring',style:'trampoline',branch:true,u:.924,lane:0,
          halfWidth:2.45,landingWidth:3,runup:6,rise:.8,gap:10,landingRise:.55,landingLength:31,minSpeed:8}
      ],
      tip:'Watch the moth’s low wing and the orchid’s marked lane. Unwind your steering as you enter the flower spring, before the leaf tears away.'
    },
    {
      name:'The Maw Between',line:['The Maw','Between'],region:'The Waking Dark',place:'The gate of bad dreams',
      level:'Master',length:1650,surface:'Black glass & fossil bone',
      feature:'Thread two opposing rows of teeth, clear the broken jaw, then plunge into the lower mouth. A shorter passage splits off beside the last claw strike.',
      anchors:[[-116,-68],[-117,-38],[-122,1],[-112,31],[-92,50],[-76,44],[-74,22],[-80,7],
        [-71,-4],[-54,10],[-51,39],[-35,59],[-12,68],[-2,56],[-12,30],[-3,14],[17,24],
        [29,54],[58,66],[88,61],[109,42],[107,21],[87,6],[62,1],[46,-14],[52,-34],
        [72,-44],[92,-48],[104,-65],[86,-80],[61,-80],[33,-61],[11,-57],[-8,-76],
        [-31,-82],[-54,-62],[-68,-43],[-84,-42],[-101,-66]],
      section:[[0,19,6.3],[.065,12,5.25],[.125,21,4.25],[.189,12,3.9],[.239,23,4.15],
        [.267,24,4.35],[.316,24,4.45],[.366,13,3.85],[.43,25,4.15],[.493,32,4.25],
        [.546,13,4.55],[.605,7,4.3],[.661,14,4.05],[.718,22,4.6],[.759,20,4.65],
        [.812,20,4.7],[.852,15,4.45],[.91,11,3.95],[.958,17,5.25],[1,19,6.3]],
      fork:[.702,.851,12.5,-4.5,3.55],bridge:.493,drops:[[.108,.218],[.239,.432],[.448,.624],[.707,.86],[.888,.935]],
      hazard:{style:18,key:'maw-sentry',name:'Three-Mouthed Hound',u:.163,side:1,
        width:1,length:1.9,period:8.8,warn:1.65,live:2.4,offset:1.4,speed:.47,push:4.35,slip:.32},
      obstacles:[
        {style:19,key:'maw-watcher',name:'Watcher’s Talon',u:.412,side:-1,
          width:1.25,length:1.25,period:7.9,warn:1.6,live:2.2,offset:5.1,speed:.48,push:4.2,hop:.28},
        {style:18,key:'maw-keeper',name:'Three-Mouthed Hound',u:.59,side:-1,
          width:1,length:1.9,period:9.2,warn:1.65,live:2.4,offset:4.4,speed:.47,push:4.35,slip:.32},
        {style:19,key:'maw-gate',name:'Watcher’s Talon',u:.764,side:1,
          width:1.25,length:1.25,period:8.6,warn:1.6,live:2.3,offset:2.8,speed:.46,push:4.2,hop:.3}
      ],
      ramps:[
        {id:'maw-jaw',name:'Jawbone spring',style:'trampoline',branch:false,u:.279,lane:0,
          halfWidth:2.85,landingWidth:3.55,runup:6.6,rise:.85,gap:11.5,landingRise:.65,landingLength:35,minSpeed:8},
        {id:'maw-sinew',name:'Sinew sling',style:'trampoline',branch:true,u:.776,lane:0,
          halfWidth:2.35,landingWidth:2.95,runup:6.4,rise:.87,gap:11,landingRise:.55,landingLength:32,minSpeed:8}
      ],
      tip:'Brake at the tips of the teeth and take the open side of a lunging hound. The lower fork skips the final talon and has a narrow sling landing.'
    },
    {
      name:'Aegis Ascent',line:['Aegis','Ascent'],region:'Mount Olympus',place:'The terraces of Olympus',
      level:'Master',length:1800,surface:'Veined marble & chased bronze',
      feature:'Climb four marble terraces to a broken causeway above the clouds. Link two shield springs at the summit, then race the bronze eagle down the outside of the mountain.',
      anchors:[[-119,-91],[-122,-62],[-114,-42],[-91,-30],[-56,-25],[-37,-16],[-39,-4],[-59,2],
        [-91,0],[-109,14],[-103,31],[-76,38],[-45,35],[-24,46],[-24,61],[-46,71],
        [-74,70],[-82,84],[-65,98],[-27,98],[5,84],[37,68],[72,65],[101,75],[123,62],
        [120,40],[101,24],[77,25],[67,11],[79,-4],[102,-9],[117,-27],[110,-47],
        [84,-53],[56,-45],[41,-29],[22,-26],[15,-42],[29,-65],[24,-83],[6,-96],
        [-23,-91],[-46,-71],[-62,-65],[-81,-75],[-100,-97]],
      section:[[0,14,6.4],[.056,16,5.2],[.109,21,4.5],[.146,23,3.9],[.194,29,4.1],
        [.243,32,4.45],[.291,38,4.05],[.348,42,3.95],[.397,47,4.75],[.487,47,4.8],
        [.539,44,4.45],[.595,30,4.3],[.633,25,3.85],[.686,24,4.65],[.708,23,4.7],
        [.768,23,4.65],[.806,15,4.1],[.853,20,3.95],[.91,12,4.4],[.965,14,5.15],[1,14,6.4]],
      fork:[.66,.794,13,4,3.6],bridge:.451,drops:[[.082,.213],[.247,.515],[.545,.65],[.68,.79],[.821,.911]],
      hazard:{style:20,key:'aegis-guardian',name:'Talos Heel',u:.165,side:1,
        width:1.45,length:2,period:9.6,warn:1.85,live:2.35,offset:1.8,speed:.43,push:4.45,hop:.35},
      obstacles:[
        {style:21,key:'aegis-summit',name:'Aetos Eagle',u:.322,side:-1,
          width:1.55,length:1.4,period:8.5,warn:1.75,live:2.25,offset:3.1,speed:.52,push:4.15,slip:.3},
        {style:20,key:'aegis-step',name:'Talos Heel',u:.589,side:-1,
          width:1.45,length:2,period:10.2,warn:1.85,live:2.45,offset:5.8,speed:.44,push:4.45,hop:.33},
        {style:21,key:'aegis-descent',name:'Aetos Eagle',u:.858,side:1,
          width:1.55,length:1.4,period:8.9,warn:1.65,live:2.3,offset:1.2,speed:.50,push:4.15,slip:.32}
      ],
      ramps:[
        {id:'aegis-first-shield',name:'First shield spring',style:'trampoline',branch:false,u:.423,lane:-.45,
          halfWidth:3,landingWidth:3.65,runup:7,rise:.88,gap:11,landingRise:.55,landingLength:32,minSpeed:8},
        {id:'aegis-second-shield',name:'Second shield spring',style:'trampoline',branch:false,u:.458,lane:.65,
          halfWidth:2.65,landingWidth:3.45,runup:6.3,rise:.92,gap:12,landingRise:.65,landingLength:33,minSpeed:8.5},
        {id:'aegis-aerie',name:'Eagle aerie spring',style:'trampoline',branch:true,u:.729,lane:0,
          halfWidth:2.35,landingWidth:2.95,runup:6.2,rise:.87,gap:11.5,landingRise:.6,landingLength:32,minSpeed:8}
      ],
      tip:'At the summit, launch just left of center, then move right on the little terrace for the second shield. Leave the marked lane before Talos plants his foot.'
    }
  );


  // Standalone Ultra circuit. Times are staggered so groups along a sector
  // enter their warning and strike phases independently.
  const hauntTypes={
    22:{name:'Lantern Procession',width:1.10,length:1.40,warn:1.95,live:3.7,speed:.55,push:3.8,slip:.32},
    23:{name:'Gravehand Gate',width:1.30,length:1.24,warn:1.65,live:2.8,speed:.48,push:3.2},
    24:{name:'Mourning Bell',width:1.00,length:1.06,warn:1.85,live:3.15,speed:.50,push:4.9,hop:.28},
    25:{name:'Pale Huntress',width:.90,length:1.40,warn:1.75,live:2.65,speed:.46,push:4.3,slip:.32}
  };
  function haunt(style,key,u,side,period,offset){
    return {...hauntTypes[style],style,key,u,side,period,offset};
  }
  courses.push({
    name:'Realm of Darkness',line:['Realm of','Darkness'],region:'The Black Belltower',place:'The Black Belltower, Beyond the Veil',
    level:'Ultra',length:2160,surface:'Funerary basalt & lantern glass',
    feature:'Thread the belltower three times on stacked roads. Follow its broken spiral past the graves, jump the drowned crypt, then descend from the lantern bridge while the Huntress stalks the turns.',
    anchors:[[-144,-99],[-148,-63],[-134,-39],[-112,-44],[-104,-70],[-82,-82],[-61,-64],[-61,-40],[-45,-22],[-22,-10],[0,0],
      [24,11],[46,27],[51,55],[34,83],[11,100],[-9,94],[-11,74],[3,59],[4,44],[-15,41],[-35,57],[-59,68],[-80,58],[-80,39],[-59,23],[-29,12],[0,0],
      [28,-14],[43,-36],[48,-67],[70,-85],[91,-77],[94,-57],[81,-42],[70,-23],[80,-10],[101,-12],[118,-35],[137,-52],[154,-38],[153,-13],[136,13],[116,19],
      [95,34],[94,55],[111,72],[133,79],[140,99],[123,115],[99,109],[79,87],[73,66],[57,61],[39,72],[23,78],[5,66],[-4,42],[-3,21],[0,0],
      [2,-23],[-9,-41],[-28,-48],[-35,-68],[-21,-83],[0,-83],[13,-101],[7,-118],[-15,-127],[-38,-113],[-56,-102],[-75,-108],[-93,-123],[-114,-122],[-129,-106]],
    // At (0,0) the undercroft, gallows and lantern bridge cross at three different elevations.
    section:[[0,22,6.5],[.028,25,5.6],[.047,25,4.95],[.082,19,4.65],[.112,13,4.45],
      [.126,12.5,4.8],[.158,12.5,4.8],[.184,16,4.4],[.219,21,4.95],[.244,25,4.5],
      [.268,28,4.35],[.294,24,4.25],[.319,28,4.85],[.349,36.5,5.1],[.402,36.5,5.1],
      [.425,31,4.5],[.451,21,4.85],[.484,14,4.3],[.509,16,4.7],[.548,22,4.25],
      [.569,27,4.65],[.602,21,4.45],[.629,25,4.5],[.657,34,4.8],[.686,39,4.25],
      [.71,45,4.8],[.744,53,4.55],[.774,60,4.4],[.787,61.5,4.75],[.817,61.5,4.75],
      [.845,53,4.45],[.866,44,4.6],[.896,35,4.13],[.919,27,4.7],[.949,19,4.35],[.979,19.5,5.35],[1,22,6.5]],
    fork:[.320,.423,13.2,4.6,3.55],bridge:.808,
    drops:[[.062,.109],[.115,.169],[.184,.219],[.241,.316],[.327,.429],[.488,.557],[.588,.682],[.716,.845],[.857,.927]],
    hazard:haunt(22,'dark-lantern-graves',.044,1,10.1,.55),
    obstacles:[
      haunt(23,'dark-gate-undercroft',.083,-1,8.3,3.8),
      haunt(24,'dark-bell-vestry',.192,1,9.6,2.4),
      haunt(25,'dark-hunt-choir',.246,-1,8.9,6.2),
      haunt(23,'dark-gate-spiral',.302,1,8.35,5.15),
      haunt(24,'dark-bell-gallows',.369,-1,9.3,4.0),
      haunt(22,'dark-lantern-caravan',.448,1,10.6,7.8),
      haunt(23,'dark-gate-ossuary',.516,-1,8.45,.6),
      haunt(25,'dark-hunt-coffins',.575,1,8.1,3.9),
      haunt(24,'dark-bell-sanctum',.643,-1,9.7,6.75),
      haunt(22,'dark-lantern-choir',.713,1,10.2,1.25),
      haunt(25,'dark-hunt-descent',.857,-1,8.55,6.9),
      haunt(24,'dark-bell-last-toll',.923,1,9.2,2.3),
      haunt(23,'dark-gate-last-rites',.965,-1,8.7,4.8)
    ],
    ramps:[
      {id:'crypt-vault',name:'Crypt vault spring',style:'trampoline',branch:false,u:.130,lane:.1,
        halfWidth:2.85,landingWidth:3.55,runup:7.3,rise:.84,gap:11.6,landingRise:.60,landingLength:34,minSpeed:8},
      {id:'gallows-sling',name:'Gallows sling',style:'trampoline',branch:true,u:.367,lane:0,
        halfWidth:2.50,landingWidth:3.0,runup:6.4,rise:.84,gap:11.3,landingRise:.59,landingLength:32,minSpeed:8},
      {id:'lantern-span',name:'Lantern bridge spring',style:'trampoline',branch:false,u:.793,lane:-.30,
        halfWidth:2.75,landingWidth:3.5,runup:7,rise:.89,gap:12,landingRise:.64,landingLength:33,minSpeed:8}
    ],
    tip:'Lanterns reveal the procession lane. At the middle crossing, take the gallows fork to skip the swinging bell or stay low to avoid its narrow jump. Center up before the final lantern bridge.'
  });
  // These two standalone circuits share launch hardware. Keep the approach,
  // far bank and racing line together when moving a jump along the spline.
  function spring(id,name,u,lane,gap,branch=false){
    return {id,name,u,lane,gap,branch,style:'trampoline',halfWidth:branch?2.85:3.55,
      landingWidth:branch?3.35:4.25,runup:7.4,rise:.93,landingRise:.56,landingLength:43,minSpeed:8};
  }
  function kicker(id,name,u,lane){
    return {id,name,u,lane,branch:false,style:'trestle',halfWidth:2.25,landingWidth:2.8,
      runup:8.8,rise:1.88,gap:3.2,landingRise:.84,landingLength:34,minSpeed:6};
  }
  function strips(rows){
    return rows.map(([u,lane,branch=false,halfWidth=1.85])=>({u,lane,branch,halfWidth,halfLength:2.7}));
  }
  const machinery={
    1:{name:'Pit barrier',width:.46,length:.57,speed:.72,push:4.4,live:3.5},
    3:{name:'Falling basalt',width:.81,length:.84,speed:.57,push:4.1,hop:.46,live:3.35},
    5:{name:'Suspended tire stack',width:1.26,length:1.09,speed:.59,push:3.8,hop:.17,live:4.05},
    12:{name:'Ore train crossing',width:.88,length:18,speed:0,push:4.4,hop:.43,live:6.6}
  };
  function obstacle(style,key,u,side,offset,name=machinery[style].name){
    return {...machinery[style],style,key,u,side,offset,name,warn:1.85,period:machinery[style].live+4.65+(key%4)*.32};
  }
  courses.push({
    name:'Crownring Speedway',line:['Crownring','Speedway'],region:'Crownring Motor Park',place:'Grandstand Circuit, Crownring Motor Park',
    level:'Expert',length:1520,surface:'Racing asphalt',
    feature:'Launch down the grandstand straight, slalom past pit barriers and race the elevated express lane. Save room to line up the last jump before the flag.',
    anchors:[[-105,-78],[-105,-35],[-105,10],[-104,56],[-98,86],[-80,103],[-51,107],[-25,95],
      [-14,76],[-19,56],[-12,38],[10,36],[31,53],[47,82],[64,93],[86,91],
      [105,72],[110,44],[110,0],[110,-41],[108,-78],[93,-102],[68,-112],[42,-106],
      [28,-86],[29,-59],[17,-42],[-7,-45],[-26,-64],[-40,-91],[-60,-106],[-88,-102]],
    section:[[0,14,7],[.13,14,6.5],[.19,16,5.6],[.25,19,5.7],[.32,14,5.15],[.38,19,6],
      [.445,19,6],[.495,15,6],[.54,17,5.65],[.63,17,5.65],[.69,13,5.5],[.752,15,6],
      [.80,14,5.25],[.862,18,6],[.932,18,6],[.976,14,6.3],[1,14,7]],
    fork:[.496,.668,17,2.5,3.6],bridge:.58,drops:[[.09,.126],[.39,.43],[.555,.613],[.877,.917]],
    boosts:strips([[.024,-2.6],[.024,2.6],[.061,0],[.087,0,false,3],[.166,2.6],[.206,-1.8],
      [.272,2.2],[.318,-2.25],[.366,1.6],[.388,.6,false,3],[.452,-2.4],[.534,1.9],
      [.544,0,true],[.567,0,true,2.6],[.622,0,true],[.618,-2.4],[.682,2.3],[.723,-1.6],
      [.78,2.25],[.846,-2.3],[.874,-.55,false,3],[.942,2.1],[.982,0]]),
    hazard:obstacle(1,2101,.048,-1,2.3),
    obstacles:[obstacle(5,2102,.185,1,4),obstacle(1,2103,.265,-1,.9),obstacle(1,2104,.300,1,5.6),
      obstacle(5,2105,.346,-1,3.8),obstacle(1,2106,.475,1,1.2),obstacle(5,2107,.598,1,6),
      obstacle(1,2108,.648,-1,2.7),obstacle(5,2109,.702,1,4.1),obstacle(1,2110,.799,-1,.5),
      obstacle(5,2111,.853,1,5.1),obstacle(1,2112,.963,-1,2.2)],
    ramps:[spring('crown-grid','Grandstand leap',.100,0,13),kicker('crown-apex','Apex kicker',.219,-1.8),
      spring('crown-infield','Infield trench',.401,.6,15),kicker('crown-low','Pit lane ramp',.548,1.9),
      spring('crown-high','Express lane vault',.580,0,14,true),kicker('crown-bend','Hairpin kicker',.736,-1.6),
      spring('crown-flag','Finish chute leap',.887,-.55,14)],
    tip:'Follow the broad boost strips into the spring pads. Watch the pit barriers and swinging tire stacks. The raised back straight trades an extra jump for three boosts.'
  },{
    name:'Emberdeep Tunnels',line:['Emberdeep','Tunnels'],region:'Emberdeep Mines',place:'Crystal workings, Emberdeep Mines',
    level:'Master',length:1730,surface:'Basalt & mine decking',
    feature:'Descend through crystal galleries, cross live ore lines and spring over molten fissures. The upper mine spur jumps a fourth gap above the freight road.',
    anchors:[[-128,-79],[-130,-50],[-112,-29],[-83,-22],[-67,-3],[-71,21],[-94,33],[-122,47],
      [-128,68],[-115,92],[-84,101],[-51,95],[-22,79],[-5,59],[-4,35],[13,21],[38,29],
      [53,57],[76,79],[103,83],[123,65],[130,38],[130,8],[129,-24],[126,-60],[112,-80],
      [86,-89],[65,-78],[56,-54],[39,-39],[21,-47],[7,-71],[-13,-99],[-37,-108],[-59,-95],
      [-70,-74],[-88,-64],[-104,-82],[-118,-90]],
    section:[[0,33,6.6],[.042,27,5.4],[.088,26,5.45],[.133,18,5.25],[.188,18,5.9],[.238,13,5.1],
      [.27,17,5.35],[.325,17,5.65],[.37,24,4.9],[.436,30,5.4],[.483,31,5.35],[.53,24,5.6],
      [.567,23,5.45],[.643,23,5.45],[.689,16,5.15],[.748,14,5.05],[.789,20,5.65],
      [.848,20,5.6],[.88,25,5.45],[.923,27,5.3],[.957,31,5.2],[1,33,6.6]],
    fork:[.526,.674,17,2.5,3.6],bridge:.60,drops:[[.149,.19],[.282,.32],[.576,.632],[.798,.843]],
    boosts:strips([[.024,1.9],[.051,-1.65],[.109,2.15],[.148,-.45,false,2.95],[.197,-2.1],
      [.248,2.15],[.28,.5,false,3],[.338,-2.2],[.381,2.05],[.437,-1.55],[.484,2.15],
      [.555,1.6],[.564,0,true],[.590,0,true,2.65],[.636,0,true],[.641,-2.15],[.693,2.1],
      [.763,-2.05],[.799,0,false,3],[.857,2.15],[.884,-1.6],[.94,2.05],[.981,0]]),
    hazard:obstacle(3,2201,.038,1,2.1),
    obstacles:[obstacle(12,2202,.098,-1,3.6),obstacle(3,2203,.125,1,5.3),obstacle(5,2204,.217,-1,.7,'Ore lift'),
      obstacle(3,2205,.256,-1,4.25),obstacle(12,2206,.359,1,7.4),obstacle(3,2207,.413,1,1.4),
      obstacle(5,2208,.503,-1,5.2,'Crystal hoist'),obstacle(12,2209,.616,1,1.9),
      obstacle(3,2210,.682,1,3.7),obstacle(5,2211,.723,-1,4.6,'Ore lift'),
      obstacle(3,2212,.774,1,2.8),obstacle(12,2213,.866,-1,8.1),obstacle(3,2214,.953,-1,.9)],
    ramps:[kicker('ember-mouth','Mine entrance ramp',.063,-1.65),spring('ember-fault','Basalt fault',.160,-.45,14),
      spring('ember-rift','Crystal rift',.292,.5,16),kicker('ember-gallery','Gallery ramp',.449,-1.55),
      kicker('ember-freight','Freight ramp',.567,1.6),spring('ember-spur','High spur spring',.602,0,14,true),
      spring('ember-furnace','Furnace leap',.811,0,15),kicker('ember-exit','Lift shaft ramp',.896,-1.6)],
    pickupRows:[.119,.329,.491,.743,.929],
    tip:'Watch the crossing signals and rockfall marks. Aim for the center of each spring to clear the lava. Take the upper spur to avoid the freight cart below.'
  });
  // Broad takeoffs narrow into exposed ribbons between the four crossings.
  // Each lip has a straight approach and a gently graded catch shelf.
  function skyLaunch(id,name,u,gap,branch=false){
    return {id:'sky-'+id,name,u,branch,gap,style:'trampoline',sky:true,lane:0,
      halfWidth:branch?2.95:3.65,landingWidth:branch?3.05:4.05,runup:24,rise:5.6,
      landingRise:1.1,landingLength:55,minSpeed:10};
  }
  const gulls=[.044,.167,.211,.269,.302,.340,.438,.482,.522,.623,.656,.704,.754,.816,.854,.968,.346,.436]
    .map((u,i)=>({style:26,key:2300+i,name:'Diving gull',u,branch:i>=16,side:i%2?-1:1,
      offset:(i*3.17)%7,period:7.3+(i%4)*.48,warn:1.9,live:2.65,width:1.22,length:.85,
      speed:.69,push:4.15,hop:.28}));
  courses.push({
    name:'Aurora Cloudfall',line:['Aurora','Cloudfall'],region:'The Polar Sky',place:'Cloud sea, the Polar Sky',
    level:'Ultra',length:2700,surface:'Cloud banks',
    feature:'Climb the sunlit cloud banks, dive beneath the northern lights and spring across open sky. The high fork is faster but its landing is narrow.',
    anchors:[[-145,-75],[-145,-25],[-145,25],[-145,75],[-132,101],[-105,111],[-76,94],[-68,59],
      [-46,42],[-17,43],[18,53],[53,63],[88,73],[122,81],[143,64],[145,30],[145,-5],[145,-40],
      [131,-63],[110,-66],[89,-54],[80,-30],[57,-18],[36,-26],[21,-54],[9,-83],[-6,-106],
      [-33,-113],[-64,-113],[-95,-113],[-125,-108]],
    section:[[0,66,7],[.027,78,6],[.049,55,5],[.083,102,5.3],[.092,105,4.8],[.119,103,4.75],
      [.142,108,5.3],[.181,51,3.8],[.206,61,5.1],[.235,93,2.12],[.249,94,2.12],[.282,47,4.7],
      // Shallow shared grades keep the overlapping roads flush while the
      // bypass turns away from the main ribbon and again where they merge.
      [.312,99,6.2],[.345,105,5],[.368,114,4.8],[.38,114,4.8],[.411,113,4.8],[.433,101,5],
      [.468,95,5.8],[.481,95,4.6],[.498,75,2.28],[.509,67,2.28],[.54,105,5.4],[.555,107,4.85],
      [.583,103,4.75],[.603,101,5.05],[.647,39,4.5],[.674,72,3.4],[.706,45,4.5],[.733,86,5.1],
      [.771,47,2.05],[.783,48,2.05],[.815,96,4.8],[.849,137,4.35],[.88,148,5.5],[.891,148,4.7],
      [.925,143,4.85],[.941,140,5.25],[.981,74,4.35],[1,66,7]],
    fork:[.31,.47,26,14,3.35],bridge:.39,drops:[[0,1]],
    boosts:strips([[.015,-2.6],[.015,2.6],[.053,0],[.071,-1.5],[.080,0,false,3.2],[.146,1.6],
      [.193,-1.3],[.224,0,false,1.45],[.267,1.35],[.296,-1.7],[.331,1.3],[.348,-1.45],
      [.366,0,false,3.1],[.328,0,true],[.353,0,true],[.364,0,true,2.6],[.429,0,true],
      [.448,0,true],[.458,-1.6],[.484,0,false,1.4],[.529,1.55],[.543,0,false,3.2],
      [.609,-1.5],[.637,1.4],[.681,0,false,1.55],[.715,-1.4],[.751,0,false,1.55],
      [.797,0],[.833,1.6],[.861,-1.6],[.879,0,false,3.15],[.951,1.55],[.989,0]]),
    ramps:[skyLaunch('dawn','Sunrise launch',.092,51),skyLaunch('shelf','Low cloud leap',.378,54),
      skyLaunch('spire','High cloud leap',.376,66,true),skyLaunch('curtain','Aurora vault',.555,61),
      skyLaunch('polar','Polar plunge',.891,74)],
    pickupRows:[.036,.151,.292,.459,.536,.616,.728,.829,.958],
    hazard:gulls[0],obstacles:gulls.slice(1),
    tip:'Watch the gull shadows and pass on the clear side. Center up on each spring, then make small steering corrections in flight. Slow before the narrow cloud ridges.'
  });
  // Project the real Catmull-Rom loop into the menu badge. Equivalent cubic
  // Bézier handles keep the tight hairpins and the orbital crossover visible.
  function outline(anchors) {
    const count = anchors.length;
    const xs = anchors.map(p => p[0]), zs = anchors.map(p => p[1]);
    const minX = Math.min(...xs), maxX = Math.max(...xs);
    const minZ = Math.min(...zs), maxZ = Math.max(...zs);
    const scale = Math.min(80 / (maxX - minX), 39 / (maxZ - minZ));
    const point = ([x,z]) => [(48+(x-(maxX+minX)/2)*scale).toFixed(2),(27-(z-(maxZ+minZ)/2)*scale).toFixed(2)].join(' ');
    let path = 'M'+point(anchors[0]);
    for (let i=0; i<count; i++) {
      const a=anchors[(i+count-1)%count], b=anchors[i], c=anchors[(i+1)%count], d=anchors[(i+2)%count];
      path += ' C'+point([b[0]+(c[0]-a[0])/6,b[1]+(c[1]-a[1])/6])+' '+point([c[0]-(d[0]-b[0])/6,c[1]-(d[1]-b[1])/6])+' '+point(c);
    }
    return path+' Z';
  }
  courses.forEach((c,i) => {
    c.index = firstIndex+i;
    const {name,line,region,place,level,length,surface,feature} = c;
    c.menu = {name,line,region,place,level,length,surface,feature,shape:outline(c.anchors)};
  });
  function section(course,u) {
    const end = course.section.findIndex(stop => stop[0] > u);
    if (end < 1) return course.section[0].slice(1);
    const a=course.section[end-1], b=course.section[end];
    const t=(u-a[0])/(b[0]-a[0]), blend=t*t*(3-2*t);
    return [a[1]+(b[1]-a[1])*blend, a[2]+(b[2]-a[2])*blend];
  }
  function exposed(index,u) {
    const course=courses[index-firstIndex];
    return !!course && course.drops.some(([start,end]) => u>=start && u<=end);
  }
  return {firstIndex,courses,section,exposed};
});

