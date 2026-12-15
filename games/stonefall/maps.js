// The same footprint data drives collision, navigation and the rendered masonry.
// Rotational symmetry gives both teams the same opening routes to the plaza.
export function getMap(id = 'citadel') {
  const harbor = id === 'harbor';
  const blocks = [];
  function pair(kind, x, z, w, d, h) {
    for (const s of [1, -1]) blocks.push({kind, x:s*x, z:s*z, w, d, h});
  }
  if (harbor) {
    // Two staggered markets. Outer quays flank the busy central cargo lane.
    pair('obelisk', 4.3, 3.1, 1.8, 1.8, 5.9);
    pair('cargo', -4.6, 3.8, 3.4, 2.1, 1.35);
    pair('cargo', 3.4, 10.5, 4.6, 2.5, 2.7);
    pair('store', -7.1, 13, 6.7, 5.6, 5.8);
    pair('awning', 13.4, 13, 5.5, 7.3, 3.5);
    pair('cargo', -15.5, 17.3, 3.8, 2.5, 1.35);
    pair('cargo', 19.5, 8.2, 2.5, 4.9, 2.7);
    pair('store', 11.6, 1.7, 5.6, 6.2, 4.8);
    pair('bench', -18.6, 0.4, 4.6, 1.3, 1.2);
    pair('cargo', -12.9, 5, 4.5, 2.3, 1.35);
    pair('cargo', 5.2, 18.1, 3.6, 2.5, 1.35);
    pair('bench', -1, 16.7, 3.6, 1.6, 1.2);
  } else {
    // Central colonnade, two cross lanes and four covered shrine courtyards.
    pair('column', 4.9, 3.6, 1.8, 1.8, 5.6);
    pair('column', -4.9, 3.6, 1.8, 1.8, 5.6);
    pair('bench', 8.7, 0, 1.6, 4.2, 1.2);
    pair('shrine', 13.1, 11.1, 5.4, 5.9, 5.5);
    pair('shrine', -13.1, 11.1, 5.4, 5.9, 4.6);
    pair('wall', 4.5, 13.8, 2.4, 6.1, 2.7);
    pair('bench', -5, 12, 4.6, 1.5, 1.2);
    pair('bench', 0, 7.5, 5.7, 1.45, 1.2);
    pair('wall', 17.1, 3.6, 5.8, 1.7, 2.8);
    pair('column', -18.3, 2.6, 1.8, 1.8, 5.3);
    pair('bench', 19.6, 13.5, 1.6, 4.5, 1.25);
    pair('bench', -15.2, 18.3, 5, 1.55, 1.2);
    pair('column', 10, 18.5, 1.85, 1.85, 5.4);
  }
  const starts = [[-21,21],[-16,21],[-10,20.5],[-5,21.5],[0,20],[6,21.5],[13,21],[19,20.5]];
  const spawns = [1,-1].flatMap(s => starts.map(([x,z]) => ({x:x*s,z:z*s})));
  return {id:harbor ? 'harbor' : 'citadel', size:48, blocks, spawns, zone:{x:0,z:0}};
}
