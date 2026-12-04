import { rect, skyline } from './drawing.js';

export function whiteCloth(c, x, y, width, height) {
  rect(c, '#ffffff', x, y, width, height);
  for (let u = 8; u < width; u += 12) {
    rect(c, '#e7ebeb', x + u, y, 1, height);
  }
  for (let v = 9; v < height; v += 12) {
    rect(c, '#e1e6e6', x, y + v, width, 1);
  }
  rect(c, '#f1f3f3', x, y + 4, width, 2);
  rect(c, '#f1f3f3', x, y + height - 6, width, 2);
}

const glyphStrokes = [
  [[0, 0], [1, 0], [2, 1]], [[1, 0], [1, 2], [0, 2]], [[2, 0], [2, 1], [1, 2]],
  [[0, 0], [0, 2], [2, 2]], [[0, 1], [2, 1]], [[0, 2], [1, 1], [2, 2]],
  [[0, 0], [1, 1], [2, 0]], [[2, 1], [1, 1], [1, 0]], [[0, 1], [1, 2], [2, 1]],
];

export function prescriptGlyphs(c, x, y, width, height, t, progress = 1) {
  const columns = 16;
  const rows = 2;
  const spacingX = width / columns;
  const spacingY = height / rows;
  const grid = Math.min(spacingX * 0.235, spacingY * 0.37);
  const reveal = progress * columns;
  const pulse = 0.81 + 0.19 * Math.sin(t * 5.2) ** 2;
  const activeColumn = Math.floor(t * 9) % columns;
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.beginPath();
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < columns; col++) {
      if (col >= reveal - row * 0.52 || (col === 4 && row === 1) || (col === 10 && row === 0)) continue;
      const phase = col === activeColumn ? Math.floor(t * 5) : 0;
      const [a, b, d] = skyline[(col * 11 + row * 31 + phase) % skyline.length];
      const index = Math.floor(a * glyphStrokes.length);
      const paths = [glyphStrokes[index], glyphStrokes[(index + 2 + Math.floor(d * 4)) % glyphStrokes.length]];
      const gx = x + col * spacingX + spacingX * 0.19;
      const gy = y + row * spacingY + spacingY * (0.14 + b * 0.085);
      for (const path of paths) {
        for (let point = 0; point < path.length; point++) {
          const [px, py] = path[point];
          if (point === 0) c.moveTo(gx + px * grid, gy + py * grid);
          else c.lineTo(gx + px * grid, gy + py * grid);
        }
      }
    }
  }
  c.globalAlpha *= pulse;
  c.shadowColor = '#00a8ff';
  c.shadowBlur = grid * 1.6;
  c.strokeStyle = '#4dc5ff';
  c.lineWidth = Math.max(1.8, grid * 0.7);
  c.stroke();
  c.shadowBlur = 0;
  c.strokeStyle = '#1554f1';
  c.lineWidth = Math.max(1.6, grid * 0.34);
  c.stroke();
  c.restore();
}
