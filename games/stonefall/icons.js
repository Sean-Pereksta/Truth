const paths = {
  sun:'M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0M12 1v4m0 14v4M1 12h4m14 0h4M4 4l3 3m10 10 3 3M4 20l3-3M17 7l3-3',
  wave:'M2 9c4 3 5-5 10-2s6 2 10-1M2 14c4 3 5-5 10-2s6 2 10-1M2 19c4 3 5-5 10-2s6 2 10-1',
  eclipse:'M18 4a9 9 0 1 0 2 14A10 10 0 0 1 18 4ZM18 8v6m-3-3h6',
  feather:'M3 21 16 8M7 17Q3 3 21 3l-1 7-5 2h4l-4 5-8 1ZM10 14V9',
  scarab:'M9 5Q12 0 15 5M5 12q1-6 7-6t7 6q0 7-7 10-7-3-7-10ZM5 11h14m-7 0v10M2 4l4 4m16-4-4 4M5 15l-3 4m17-4 3 4M1 12h2m18 0h2',
  moon:'M12 2 20 9 17 18 12 22 7 18 4 9ZM4 9h16M12 2 9 9l3 13 3-13z',
  empty:'M12 2 22 12 12 22 2 12ZM8 12h8',
  heart:'M12 21 3 12C-2 4 8 0 12 7c4-7 14-3 9 5zM6 12h3l2-3 2 6 2-3h3',
  compass:'M21 12a9 9 0 1 0-18 0 9 9 0 0 0 18 0ZM8 16l2-6 6-2-2 6Z',
  edit:'M4 16 16 4l4 4L8 20l-5 1zM13 7l4 4M4 16l4 4',
  reset:'M3 4v6h6M3.5 10a9 9 0 1 1 1 7',
  star:'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z',
  next:'M9 5l7 7-7 7',prev:'M15 5l-7 7 7 7',arrow:'M3 12h17m-7-7 7 7-7 7',
  up:'M5 17l7-7 7 7M5 10l7-7 7 7M6 21h12',
  tune:'M3 6h4m4 0h10M3 12h11m4 0h3M3 18h4m4 0h10M7 4h4v4H7zM14 10h4v4h-4zM7 16h4v4H7z',
  settings:'M10 2h4l.6 3 2 .9 2.5-1.5 2.1 3.7-2.1 2V14l2.1 2-2.1 3.7-2.5-1.5-2 .9L14 22h-4l-.6-2.9-2-.9-2.5 1.5L2.8 16l2.1-2v-4L2.8 8.1l2.1-3.7 2.5 1.5 2-.9ZM15.5 12a3.5 3.5 0 1 0-7 0 3.5 3.5 0 1 0 7 0',
  people:'M14 8a4 4 0 1 0-8 0 4 4 0 0 0 8 0M2 20q.5-6 8-6t8 6H2M17 5q5 3 0 6m1 3q4 1 4 6',
  team:'M12 6l6 2v5q0 5-6 9-6-4-6-9V8ZM3 15Q1 11 1 5l6-3 5 2 5-2 6 3q0 6-2 10M12 10v8',
  ffa:'M3 10q0-8 9-8t9 8l-1 5-4 2-1 5H9l-1-5-4-2ZM6 10l4 2-3 1Zm12 0-4 2 3 1ZM12 16v1m0 3v2',
  combat:'M4 21l5-5M3 13l8 8m2-12 5-6 4-1-1 4-5 6m-3 4L3 6 2 2l4 1 10 10m-3 8 8-8m-5 3 5 5M9 13l-3 3',
  gun:'M12 2l9 5-9 5-9-5ZM3 12l9 5 9-5M3 17l9 5 9-5M12 6v2',
  hill:'M2 21l7-9 3 4 2-2 8 7ZM10 11V2l11 3-11 4',
  rock:'M2 13l5-8 8-2 7 8-3 8-10 2-6-3ZM2 13l8 1 5-11m-5 11-1 7m1-7 12-3',
  sling:'M6 4q-7 9 2 13l12 4M7 4l4-2 4 3-1 5-5 1-3-3zM15 6q4 8 5 15M9 11l11 10',
  spear:'M2 22 15 9m-3 1 2 2M6 16l2 2M14 10l1-5 7-3-3 7-5 1zm0 0 5-5',
  club:'M3 19l7-8 3-6 5-3 4 4-3 5-6 3-8 8zM7 15l2 2M10 11l3 3m0-9 6 6M11 9l4 4',
  shard:'M3 20 8 7 21 2l-4 14-10 6ZM3 20 13 12 21 2M8 7l5 5 4 4',
  heavySling:'M3 5q-3 13 17 16M5 9V4l5-2 5 3v5l-5 3zM9 4l1 9m7-8q4 4 4 13M12 12l9 7',
  warClub:'M2 19l9-9 1-5 5-3 5 5-3 5-5 1-9 9zM7 14l3 3m-1-5 3 3M12 5l7 7M9 6l3-1m7 7-1 3M14 3l7 7',
  sunDisc:'M21 12a9 9 0 1 0-18 0 9 9 0 1 0 18 0ZM12 5l2 5 5 2-5 2-2 5-2-5-5-2 5-2ZM3 6l-1 4M21 18l1-4',
  stormSling:'M5 3C-1 12 6 20 17 21M19 3q5 5 1 17M14 2 7 11h5l-2 6 7-9h-5z',
  dawnMaul:'M2 19l9-9 3 3-9 9zM7 7l5-5 10 10-5 5zM9 5l10 10M6 15l3 3M2 10h2M3 4l2 1m13 14 2 2',
  frostOrb:'M22 12a10 10 0 1 0-20 0 10 10 0 1 0 20 0ZM12 5v14M6 8l12 8M6 16l12-8M10 6l2 2 2-2m-4 12 2-2 2 2',
  twinComets:'M8 11a3 3 0 1 0-6 0 3 3 0 1 0 6 0ZM4 8l8-6M8 11l7-8M17 18a3 3 0 1 0-6 0 3 3 0 1 0 6 0ZM12 16l10-9m-5 11 5-8',
  tidebreaker:'M3 19l7-8 3 3-8 8zM7 7q4-8 12-3c-5-1-8 5-3 6 3 0 3-4 0-3 4-4 8 3 3 7l-3 2ZM7 15l2 2',
  emberSeed:'M13 22C1 22-1 9 9 5l-1 6c5-2 3-6 5-10 3 5 10 6 8 14-1 4-4 7-8 7ZM8 20l1-5 4-2 2-4 2 8-3 5M9 15l-4-2',
  whisperSling:'M12 22l-3-9Q1 12 2 3l5 3 2 6 3 5 3-6Q15 5 22 2l-1 6-3 2h2l-5 3-3 9ZM9 8l3-5 3 5-3 4z',
  thornScepter:'M3 21l9-9M4 16l3 2 3 2M8 12l5 4M10 14 8 5l5 4 2-5 7-2-2 7-5 2 4 5zM13 9l2 2 7-9',
  starfall:'M12 1l2 7 5-3-3 5 7 2-7 2 3 5-5-3-2 7-2-7-5 3 3-5-7-2 7-2-3-5 5 3zM12 9l2 3-2 3-2-3z',
  daybreakSling:'M4 10q1 6 8 11 7-5 8-11M5 12h14M8 11a4 4 0 0 1 8 0M12 1v3M4 4l2 2m14-2-2 2M9 16h6',
  eclipseHammer:'M2 19l9-9 3 3-9 9zM7 6l4-4q3 6 11 11l-4 4Q13 9 7 6ZM16 3a5 5 0 1 0 5 5 4 4 0 0 1-5-5Z',
  list:'M3 5h1m4 0h13M3 12h1m4 0h13M3 19h1m4 0h13',
  pause:'M6 4h3v16H6zM15 4h3v16h-3z',
  aim:'M21 12a9 9 0 1 0-18 0 9 9 0 0 0 18 0M12 1v6m0 10v6M1 12h6m10 0h6M12 12h.1',
  close:'M5 5l14 14M5 19 19 5',check:'M4 12l5 5L20 6'
};
const weaponIcons=['rock','sling','club','shard','heavySling','warClub','sunDisc','stormSling','dawnMaul','frostOrb','twinComets',
  'tidebreaker','emberSeed','whisperSling','thornScepter','starfall','daybreakSling','eclipseHammer','spear'];
export function weaponIcon(id){return weaponIcons[id]??'rock';}
export function icon(name) {
  return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+(paths[name]||paths.combat)+'"/></svg>';
}
export function decorate(root=document) {
  for (const el of root.querySelectorAll('[data-icon]')) el.innerHTML=icon(el.dataset.icon);
}
