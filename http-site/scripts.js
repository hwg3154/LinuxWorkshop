const canvas = document.getElementById("c");
const ctx = canvas.getContext("2d");

let W, H;
function resize() {
  W = canvas.width = window.innerWidth;
  H = canvas.height = window.innerHeight;
}
resize();
window.addEventListener("resize", resize);

// Mouse state
const mouse = { x: W / 2, y: H / 2, vx: 0, vy: 0, active: false };
let prevMouse = { x: mouse.x, y: mouse.y };

document.addEventListener("mousemove", (e) => {
  mouse.vx = e.clientX - mouse.x;
  mouse.vy = e.clientY - mouse.y;
  prevMouse.x = mouse.x;
  prevMouse.y = mouse.y;
  mouse.x = e.clientX;
  mouse.y = e.clientY;
  mouse.active = true;
});

document.addEventListener("mouseleave", () => { mouse.active = false; });

// Touch support
document.addEventListener("touchmove", (e) => {
  e.preventDefault();
  const t = e.touches[0];
  mouse.vx = t.clientX - mouse.x;
  mouse.vy = t.clientY - mouse.y;
  mouse.x = t.clientX;
  mouse.y = t.clientY;
  mouse.active = true;
}, { passive: false });

// Grid of particles
const GAP = 14;
const INFLUENCE = 200;
const SPRING = 0.0008;
const FRICTION = 0.92;
const FORCE = 18;

let cols, rows;
let points = [];

function initGrid() {
  cols = Math.ceil(W / GAP) + 1;
  rows = Math.ceil(H / GAP) + 1;
  points = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      points.push({
        ox: x * GAP,
        oy: y * GAP,
        x: x * GAP,
        y: y * GAP,
        vx: 0,
        vy: 0,
      });
    }
  }
}
initGrid();
window.addEventListener("resize", initGrid);

// HSL helper
function hsl(h, s, l, a = 1) {
  return `hsla(${h}, ${s}%, ${l}%, ${a})`;
}

let time = 0;

function draw() {
  time += 0.005;

  // Fade background for subtle trails
  ctx.fillStyle = "rgba(0, 0, 0, 0.15)";
  ctx.fillRect(0, 0, W, H);

  const speed = Math.sqrt(mouse.vx ** 2 + mouse.vy ** 2);

  for (let i = 0; i < points.length; i++) {
    const p = points[i];

    // Distance to mouse
    const dx = p.x - mouse.x;
    const dy = p.y - mouse.y;
    const dist = Math.sqrt(dx * dx + dy * dy);

    if (dist < INFLUENCE && mouse.active) {
      const force = (1 - dist / INFLUENCE) * FORCE;
      const angle = Math.atan2(dy, dx);
      // Push away + add tangential swirl
      const swirl = 0.6;
      p.vx += Math.cos(angle + Math.PI / 2 * swirl) * force * 0.3 + Math.cos(angle) * force * 0.7;
      p.vy += Math.sin(angle + Math.PI / 2 * swirl) * force * 0.3 + Math.sin(angle) * force * 0.7;
      // Inject cursor momentum
      p.vx += mouse.vx * (1 - dist / INFLUENCE) * 0.15;
      p.vy += mouse.vy * (1 - dist / INFLUENCE) * 0.15;
    }

    // Spring back to origin
    p.vx += (p.ox - p.x) * SPRING;
    p.vy += (p.oy - p.y) * SPRING;

    // Waves of ambient motion
    p.vx += Math.sin(p.oy * 0.01 + time * 2) * 0.02;
    p.vy += Math.cos(p.ox * 0.01 + time * 2) * 0.02;

    p.vx *= FRICTION;
    p.vy *= FRICTION;
    p.x += p.vx;
    p.y += p.vy;
  }

  // Draw connections as flowing lines
  ctx.lineWidth = 0.8;

  const STRIDE = 2;
  for (let y = 0; y < rows - 1; y += STRIDE) {
    for (let x = 0; x < cols - 1; x += STRIDE) {
      const i = y * cols + x;
      const p0 = points[i];
      const p1 = points[i + STRIDE];
      const p2 = points[i + cols * STRIDE];
      const p3 = points[i + cols * STRIDE + STRIDE];

      if (!p0 || !p1 || !p2 || !p3) continue;

      const disp0 = Math.sqrt((p0.x - p0.ox) ** 2 + (p0.y - p0.oy) ** 2);
      const disp1 = Math.sqrt((p1.x - p1.ox) ** 2 + (p1.y - p1.oy) ** 2);
      const disp2 = Math.sqrt((p2.x - p2.ox) ** 2 + (p2.y - p2.oy) ** 2);
      const disp3 = Math.sqrt((p3.x - p3.ox) ** 2 + (p3.y - p3.oy) ** 2);
      const avgDisp = (disp0 + disp1 + disp2 + disp3) / 4;

      const maxDisp = 60;
      const intensity = Math.min(avgDisp / maxDisp, 1);

      // Color: deep blue-purple base → hot cyan-magenta at peak
      const hue = 220 + intensity * 160 + Math.sin(time + p0.ox * 0.005) * 20;
      const sat = 60 + intensity * 40;
      const light = 8 + intensity * 55;
      const alpha = 0.1 + intensity * 0.85;

      ctx.strokeStyle = hsl(hue, sat, light, alpha);

      // Curved quad
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.quadraticCurveTo(
        (p0.x + p1.x) / 2 + p1.vx * 0.5,
        (p0.y + p1.y) / 2 + p1.vy * 0.5,
        p1.x, p1.y
      );
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.quadraticCurveTo(
        (p0.x + p2.x) / 2 + p2.vx * 0.5,
        (p0.y + p2.y) / 2 + p2.vy * 0.5,
        p2.x, p2.y
      );
      ctx.stroke();

      // Diagonal for extra fluid feel
      if (intensity > 0.15) {
        ctx.strokeStyle = hsl(hue + 30, sat, light * 0.7, alpha * 0.3);
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p3.x, p3.y);
        ctx.stroke();
      }
    }
  }

  // Draw bright particles at high-displacement points
  for (let i = 0; i < points.length; i += STRIDE) {
    const p = points[i];
    const disp = Math.sqrt((p.x - p.ox) ** 2 + (p.y - p.oy) ** 2);
    if (disp < 3) continue;

    const intensity = Math.min(disp / 50, 1);
    const hue = 260 + intensity * 100 + Math.sin(time * 3 + p.oy * 0.01) * 15;

    ctx.beginPath();
    ctx.arc(p.x, p.y, 0.5 + intensity * 1.5, 0, Math.PI * 2);
    ctx.fillStyle = hsl(hue, 90, 60 + intensity * 30, intensity * 0.8);
    ctx.fill();
  }

  // Cursor glow
  if (mouse.active) {
    const grad = ctx.createRadialGradient(mouse.x, mouse.y, 0, mouse.x, mouse.y, 120 + speed * 1.5);
    const cursorHue = (time * 50) % 360;
    grad.addColorStop(0, hsl(cursorHue, 100, 80, 0.35));
    grad.addColorStop(0.3, hsl(cursorHue + 40, 100, 50, 0.12));
    grad.addColorStop(1, "transparent");
    ctx.fillStyle = grad;
    ctx.fillRect(mouse.x - 300, mouse.y - 300, 600, 600);

    // Small bright core
    ctx.beginPath();
    ctx.arc(mouse.x, mouse.y, 2 + speed * 0.05, 0, Math.PI * 2);
    ctx.fillStyle = hsl(cursorHue, 100, 95, 0.9);
    ctx.fill();
  }

  requestAnimationFrame(draw);
}

// Auto-drag after a moment to show the effect
setTimeout(() => {
  if (!mouse.active) {
    const cx = W / 2, cy = H / 2;
    let angle = 0;
    function autoMove() {
      angle += 0.015;
      const radius = Math.min(W, H) * 0.2;
      const nx = cx + Math.cos(angle) * radius;
      const ny = cy + Math.sin(angle * 1.7) * radius * 0.6;
      mouse.vx = nx - mouse.x;
      mouse.vy = ny - mouse.y;
      mouse.x = nx;
      mouse.y = ny;
      mouse.active = true;
      requestAnimationFrame(autoMove);
    }
    autoMove();
  }
}, 500);

draw();
