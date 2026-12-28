/* Bánh răng SVG: tiêu đề trang Thiết kế cơ khí và biểu tượng ở trang chủ. */

// Răng đầu tiên nằm giữa trục 0 độ.
function gearPath(teeth, outer, root) {
  const step = 2 * Math.PI / teeth;
  const point = (radius, angle) => `${(radius * Math.cos(angle)).toFixed(2)} ${(radius * Math.sin(angle)).toFixed(2)}`;
  return "M" + Array.from({ length: teeth }, (_, index) => {
    const center = index * step;
    return [point(root, center - step * 0.26), point(outer, center - step * 0.11),
      point(outer, center + step * 0.11), point(root, center + step * 0.26)].join("L");
  }).join("L") + "Z";
}

// Mỗi bên tiêu đề có 3 bánh răng ăn khớp: lớn, nhỏ, lớn, trong khung 430 x 100.
// Tâm hai bánh lớn nằm ở mép dưới của khung nên chỉ hiện nửa trên.
function buildTitleGears() {
  const size = 5; // bán kính vòng chia = size * số răng / 2
  const radius = (teeth) => size * teeth / 2;
  const [large, small] = [36, 16];
  const [largeY, smallY] = [100, 50];
  const dx = Math.sqrt((radius(large) + radius(small)) ** 2 - (largeY - smallY) ** 2);
  const angle = Math.atan2(smallY - largeY, dx);
  // Góc ban đầu để răng của bánh này nằm đúng khe của bánh đứng trước (góc theo radian).
  const mesh = (direction, teeth, previousTeeth, previousPhase) =>
    direction + Math.PI - Math.PI / teeth + (direction - previousPhase) * previousTeeth / teeth;
  const smallPhase = mesh(angle, small, large, 0);
  const gears = [
    { teeth: large, x: 215 - dx, y: largeY, phase: 0 },
    { teeth: small, x: 215, y: smallY, phase: smallPhase, reverse: true },
    { teeth: large, x: 215 + dx, y: largeY, phase: mesh(-angle, large, small, smallPhase) },
  ];
  return gears.map(({ teeth, x, y, phase, reverse }) => {
    const r = radius(teeth);
    const count = teeth === small ? 5 : 8;
    const holes = Array.from({ length: count }, (_, index) => {
      const turn = index * 2 * Math.PI / count;
      return `<circle cx="${(r * 0.53 * Math.cos(turn)).toFixed(1)}" cy="${(r * 0.53 * Math.sin(turn)).toFixed(1)}" r="${(r * 0.14).toFixed(1)}"/>`;
    }).join("");
    // Thời gian một vòng tỉ lệ với số răng nên các bánh luôn ăn khớp.
    return `<g transform="translate(${x.toFixed(2)} ${y}) rotate(${(phase * 180 / Math.PI).toFixed(3)})">
      <g class="gear ${reverse ? "reverse" : ""}" style="--turn:${teeth * 0.6}s">
        <path d="${gearPath(teeth, r + size * 0.85, r - size)}"/><circle r="${(r * 0.76).toFixed(1)}"/>${holes}
        <circle r="${(r * 0.24).toFixed(1)}"/><circle r="${(r * 0.1).toFixed(1)}"/></g></g>`;
  }).join("");
}

const titleGears = buildTitleGears();

function renderTitleGears(side) {
  return `<svg class="title-gears ${side}" viewBox="0 0 430 100" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">${titleGears}</svg>`;
}

function renderMechanicalTitle(dept) {
  // Trang được vẽ lại sau mỗi thao tác; --gear-clock giúp bánh răng quay tiếp thay vì bắt đầu lại.
  return `<h1 class="title workspace-title mechanical-title" style="--gear-clock:-${(performance.now() / 1000).toFixed(2)}s">
    ${renderTitleGears("left")}<span>${escapeHtml(dept.name)}</span>${renderTitleGears("right")}</h1>`;
}
