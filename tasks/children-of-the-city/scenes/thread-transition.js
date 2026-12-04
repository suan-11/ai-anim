import { H, W, wash } from './drawing.js';

export function followThread(c, amount, [x, y, angle], heading, maxZoom, draw) {
  if (amount <= 0) {
    draw(c);
    return;
  }
  wash(c, 0, H, ['#1c2f36', '#3e5658', '#283f45']);
  const zoom = 1 + (maxZoom - 1) * amount;
  c.save();
  c.translate(W * 0.5, H * 0.5);
  c.scale(zoom, zoom);
  c.rotate((heading - angle) * amount);
  c.translate(-W * 0.5 - (x - W * 0.5) * amount, -H * 0.5 - (y - H * 0.5) * amount);
  draw(c);
  c.restore();
}
