const paths = {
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
  club:'M3 19l7-8 3-6 5-3 4 4-3 5-6 3-8 8zM7 15l2 2M10 11l3 3m0-9 6 6M11 9l4 4',
  list:'M3 5h1m4 0h13M3 12h1m4 0h13M3 19h1m4 0h13',
  pause:'M6 4h3v16H6zM15 4h3v16h-3z',
  aim:'M21 12a9 9 0 1 0-18 0 9 9 0 0 0 18 0M12 1v6m0 10v6M1 12h6m10 0h6M12 12h.1',
  close:'M5 5l14 14M5 19 19 5',check:'M4 12l5 5L20 6'
};
export function icon(name) {
  return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+(paths[name]||paths.combat)+'"/></svg>';
}
export function decorate(root=document) {
  for (const el of root.querySelectorAll('[data-icon]')) el.innerHTML=icon(el.dataset.icon);
}
