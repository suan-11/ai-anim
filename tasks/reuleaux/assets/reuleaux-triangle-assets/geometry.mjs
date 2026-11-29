const lerp = (a, b, t) => a + (b - a) * t;

const SIXTH_TURN = Math.PI / 3;
const HALF_ARC = Math.PI / 6;
const SHAPE_PERIOD = 2 * SIXTH_TURN;

function polar(radius, angle) {
  return { x: radius * Math.cos(angle), y: radius * Math.sin(angle) };
}

function add(a, b) {
  return { x: a.x + b.x, y: a.y + b.y };
}

function mixPoint(a, b, progress) {
  return { x: lerp(a.x, b.x, progress), y: lerp(a.y, b.y, progress) };
}

function rotate(point, angle) {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return { x: point.x * cos - point.y * sin, y: point.x * sin + point.y * cos };
}

function wrap(index, count) {
  return ((index % count) + count) % count;
}

// 正方形先绕自身的一条水平轴倾斜，再俯视并旋转。openingSide 指有效净开口。
export function squareProjection(side, yaw, tilt = 0, openingSide = side) {
  const half = side / 2;
  const tiltedHalf = half * Math.cos(tilt);
  const vertices = [
    { x: half, y: tiltedHalf }, { x: -half, y: tiltedHalf },
    { x: -half, y: -tiltedHalf }, { x: half, y: -tiltedHalf },
  ].map((point) => rotate(point, yaw));
  const spanX = 2 * Math.max(...vertices.map(({ x }) => Math.abs(x)));
  const spanY = 2 * Math.max(...vertices.map(({ y }) => Math.abs(y)));
  return {
    vertices, spanX, spanY,
    diagonal: side * Math.SQRT2,
    openingDiagonal: openingSide * Math.SQRT2,
    clearance: openingSide - Math.max(spanX, spanY),
  };
}

// 坐标 y 向上，姿态角逆时针为正，角度使用弧度。
export function reuleauxGeometry(width = 1) {
  if (!Number.isFinite(width) || width <= 0) throw new RangeError('width must be positive and finite');

  const radius = width / Math.sqrt(3);
  const half = width / 2;
  const vertices = [
    { x: 0, y: radius }, { x: -half, y: -radius / 2 }, { x: half, y: -radius / 2 },
  ];

  function arc(index) {
    return {
      center: { ...vertices[index] }, radius: width,
      start: -Math.PI / 2 + index * SHAPE_PERIOD - HALF_ARC,
      sweep: SIXTH_TURN,
    };
  }

  function arcPoint(index, progress, bulge = 1) {
    const { center, start, sweep } = arc(index);
    const onArc = add(center, polar(width, start + progress * sweep));
    const onChord = mixPoint(vertices[(index + 1) % 3], vertices[(index + 2) % 3], progress);
    return mixPoint(onChord, onArc, bulge);
  }

  function supportPoint(normalAngle, rotation = 0) {
    // 外法线每隔 60° 交替落在一个尖顶的法线扇区或一段圆弧上。
    const sector = Math.round((normalAngle - rotation - Math.PI / 2) / SIXTH_TURN);
    if (sector % 2 === 0) return rotate(vertices[wrap(sector / 2, 3)], rotation);
    const center = rotate(vertices[wrap((sector + 3) / 2, 3)], rotation);
    return add(center, polar(width, normalAngle));
  }

  function parallelSupports(normalAngle, rotation = 0) {
    const normal = polar(1, normalAngle);
    const positive = supportPoint(normalAngle, rotation);
    const negative = supportPoint(normalAngle + Math.PI, rotation);
    return {
      normal, positive, negative,
      max: positive.x * normal.x + positive.y * normal.y,
      min: negative.x * normal.x + negative.y * normal.y,
      separation: width,
    };
  }

  function circleToReuleauxPoint(normalAngle, progress, rotation = 0) {
    return mixPoint(polar(half, normalAngle), supportPoint(normalAngle, rotation), progress);
  }

  // 先积分一个 60° 圆弧接触段，再积分一个 60° 顶点接触段。
  function rollDistancePrimitive(clockwiseAngle) {
    const phase = clockwiseAngle + HALF_ARC;
    const periods = Math.floor(phase / SHAPE_PERIOD);
    const remainder = phase - periods * SHAPE_PERIOD;
    const base = periods * width * SIXTH_TURN;
    if (remainder <= SIXTH_TURN) {
      return base + width * remainder - radius * (Math.sin(remainder - HALF_ARC) + 0.5);
    }
    const arcDistance = width * SIXTH_TURN - radius;
    return base + arcDistance + radius * (Math.sin(remainder - SIXTH_TURN - HALF_ARC) + 0.5);
  }

  const rollOriginX = rollDistancePrimitive(0);

  function rollPose(clockwiseAngle) {
    const rotation = -clockwiseAngle;
    const bottom = supportPoint(-Math.PI / 2, rotation);
    const center = { x: rollDistancePrimitive(clockwiseAngle) - rollOriginX, y: -bottom.y };
    const contactX = center.x + bottom.x;
    return {
      rotation, center,
      groundContact: { x: contactX, y: 0 },
      boardContact: { x: contactX, y: width },
      boardHeight: width,
      boardTravel: width * clockwiseAngle,
    };
  }

  function squarePose(rotation) {
    const right = supportPoint(0, rotation);
    const top = supportPoint(Math.PI / 2, rotation);
    const center = { x: half - right.x, y: half - top.y };
    return {
      rotation, center,
      vertices: vertices.map((point) => add(center, rotate(point, rotation))),
      contacts: {
        right: add(center, right), top: add(center, top),
        left: add(center, supportPoint(Math.PI, rotation)),
        bottom: add(center, supportPoint(-Math.PI / 2, rotation)),
      },
    };
  }

  function squareSweepCorner(index, progress) {
    // 右上方的顶点朝向从 30° 转到 60°，其余三个角按 90° 旋转对称。
    const angle = progress * HALF_ARC;
    const point = { x: width * Math.cos(angle) - half, y: width * Math.sin(angle + SIXTH_TURN) - half };
    return rotate(point, index * Math.PI / 2);
  }

  return {
    width, vertices: vertices.map((point) => ({ ...point })), arc, arcPoint,
    supportPoint, parallelSupports, circleToReuleauxPoint,
    rollPose, squarePose, squareSweepCorner,
    squareCoverage: 2 * Math.sqrt(3) + Math.PI / 6 - 3,
  };
}
