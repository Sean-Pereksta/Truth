'use strict';
// The stage is 1600 by 900. It is independent from the map camera so that
// walking indoors, watching memories and quitting never overwrite field positions.
const cutouts = {
  cycle: [0, 96, 419, 265],
  bench: [426, 26, 399, 371],
  tree: [836, 3, 418, 399],
  basket: [0, 442, 355, 353],
  table: [362, 429, 518, 388],
  watch: [890, 423, 364, 377],
  bed: [0, 860, 440, 352],
  lever: [453, 819, 343, 412],
  medicine: [832, 854, 421, 362],
};
function stageProp(id, x, y, width, shadow = true) {
  const [sx, sy, w, h] = cutouts[id],
    height = (width * h) / w;
  if (shadow) oval(x, y - height * 0.036, width * 0.51, width * 0.052, '#26182566');
  c.drawImage(art['story-props'], sx, sy, w, h, x - width / 2, y - height, width, height);
}
function railwayProp(id, x, y, width, mirror = false) {
  const sheet = art.stations,
    span = sheet.width / 3;
  c.save();
  c.translate(x, y);
  if (mirror) c.scale(-1, 1);
  oval(0, -3, width * 0.46, width * 0.076, '#1a132644');
  c.drawImage(
    sheet,
    (id % 3) * span + 4,
    floor(id / 3) * span + 4,
    span - 8,
    span - 8,
    -width / 2,
    -width,
    width,
    width,
  );
  c.restore();
}
function backdrop(place = 'porch') {
  if (place === 'porch') c.drawImage(art.porch, 0, 0, 1600, 900);
  else {
    const pic = art.interiors,
      w = floor(pic.width / 2),
      h = floor(pic.height / 2);
    const i = ['kitchen', 'hospital', 'tower', 'alps'].indexOf(place);
    c.drawImage(pic, (i % 2) * w + 2, floor(i / 2) * h + 3, w - 5, h - 6, 0, 0, 1600, 900);
  }
}
function setStage(x = 800, y = 450, z = 1) {
  c = ctx;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.fillStyle = '#111b25';
  c.fillRect(0, 0, W, H);
  c.save();
  c.translate(W * 0.5, H * 0.5);
  c.scale(z, z);
  c.translate(-x, -y);
  c.lineJoin = c.lineCap = 'round';
}
function daylight(t, mode = 'summer', alpha = 1) {
  c.save();
  c.globalAlpha = alpha;
  const summer = mode === 'summer',
    storm = mode === 'rain';
  if (summer) {
    glow(173, 61, 415, '255,201,66', 0.27);
    for (let i = 1; i <= 46; i++) {
      const x = mod(73 * i * i + 20 * t, 1620),
        y = 97 + mod(121 * i - 12 * t, 740) + 24 * sin(i + t * 0.72);
      oval(x, y, 2, 2, 'rgba(255,252,151,' + (0.39 + 0.35 * sin(3 * t + i)) + ')');
    }
  } else {
    c.fillStyle = storm ? '#080f32af' : '#11205064';
    c.fillRect(0, 0, 1600, 900);
    if (mode === 'snow' || storm) {
      for (let i = 0; i < (storm ? 285 : 120); i++) {
        const sp = storm ? 1.25 : (i % 3) * 0.11 + 0.24;
        const x = mod(281 * i - t * 79 + 28 * sin(2 * sp * t + 3 * i), 1650) - 25,
          y = mod(i * 177 + 420 * t * sp, 932) - 32;
        if (storm) line(x, y, x - 6, y + 35, '#dcf4ff48', 1.8);
        else oval(x, y, 2 + (i % 3), 2 + (i % 3), '#fafffec5');
      }
    }
  }
  c.restore();
}
function darkCorners(strength = 0.4) {
  const g = c.createRadialGradient(W * 0.5, H * 0.48, min(W, H) * 0.22, W * 0.5, H * 0.5, hypot(W, H) * 0.55);
  g.addColorStop(0, '#1c0e1600');
  g.addColorStop(1, 'rgba(24,14,32,' + strength + ')');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
}
