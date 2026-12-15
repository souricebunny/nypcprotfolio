// The plane and its contrails share one local, gently inclined flight path.
const path = document.querySelector('.flight');
const jet = path.querySelector('.jet');
const canvas = path.querySelector('canvas');
const ctx = canvas.getContext('2d');
const sky = path.parentElement;
let span = 0, w, h, phase, lastCenter, seconds = 0;
let held = false, focused = false;
jet.addEventListener('pointerenter', e => { held = e.pointerType === 'mouse'; });
jet.addEventListener('pointerleave', () => { held = false; });
jet.addEventListener('focus', () => { focused = jet.matches(':focus-visible'); });
jet.addEventListener('blur', () => { focused = false; });

// Reuse a soft-edged puff. The older portions spread and shear in the wind.
const puff = document.createElement('canvas');
puff.width = puff.height = 64;
const brush = puff.getContext('2d');
const mist = brush.createRadialGradient(32,32,0,32,32,32);
mist.addColorStop(0, '#fff');
mist.addColorStop(.36, '#f8fcffd0');
mist.addColorStop(1, '#edf7ff00');
brush.fillStyle = mist;
brush.fillRect(0,0,64,64);

function resize(width, height) {
  lastCenter = undefined;
  w = width;
  h = height;
  span = Math.max(110, Math.min(w * .156, h * .248, 252));
  jet.style.width = span + 'px';
  path.style.transform = 'rotate(' + Math.atan(Math.min(.055, .038 * h / w)) + 'rad)';
  const ratio = Math.min(2, devicePixelRatio);
  const strip = Math.ceil(span * .56);
  canvas.width = Math.ceil(w * 1.04 * ratio);
  canvas.height = Math.ceil(strip * ratio);
  canvas.style.height = strip + 'px';
  ctx.setTransform(ratio, 0, 0, ratio, .02 * w * ratio, strip * .5 * ratio);
}

function trail(engineX, y, side, length) {
  const start = Math.max(0, -engineX - 30);
  if (start >= length) return;
  // Sample at fixed sky coordinates so the wake stays behind the jet.
  const step = Math.max(1, length / 400);
  const end = Math.min(w * 1.02 + 24, engineX + length);
  for (let x = Math.ceil((engineX + start) / step) * step; x < end; x += step) {
    const distance = x - engineX;
    const age = distance / length;
    // Condensation takes a moment to form. Keep the fresh streams fine and straight.
    const formation = Math.min(1, Math.max(0, (distance / span - .18) / .29));
    if (!formation) continue;
    const u = x / span;
    const wind = Math.sin(4.2 * u + .12 * seconds) + .48 * Math.sin(9 * u - .17 * seconds);
    const eddy = Math.sin(21 * u + .24 * seconds + side) +
      .55 * Math.sin(45 * u - .32 * seconds) + .28 * Math.sin(91 * u + side);
    const spread = span * age * (.016 + .073 * age);
    const drift = spread * (.31 * wind + .18 * eddy - .17);
    const center = y + drift + side * span * .007 * formation;
    const fade = formation * (1 - age * age) ** 2;
    // Two white cores stay distinct until the wake is well behind the tail.
    const core = Math.max(1.4, span * .009) + spread * (.44 + .08 * eddy);
    const width = Math.max(step * 1.9, core * 1.7);
    ctx.globalAlpha = fade * (1 - age) * 1.74 * step / width;
    ctx.drawImage(puff, x - width, center - core, 2 * width, 2 * core);

    // The diffuse layer expands and separates into windblown wisps.
    const mistRadius = core * 2 + spread * (.53 + .2 * eddy);
    const mistWidth = Math.max(step * 2, mistRadius * 1.6);
    const density = .23 + age * (.87 + .29 * wind + .28 * eddy);
    ctx.globalAlpha = fade * density * step / mistWidth;
    ctx.drawImage(puff, x - mistWidth, center + drift * .65 - mistRadius, 2 * mistWidth, 2 * mistRadius);
  }
}

export function flyJet(elapsed, motion, width, height) {
  if (sky.hidden) {
    phase = undefined;
    held = false;
    return false;
  }
  if (width !== w || height !== h) resize(width, height);
  const cycle = w + span * 1.1;
  const initial = (w * .60 + span * .55) / cycle;
  if (phase === undefined || !motion) phase = initial;
  if (motion && !held && !focused) {
    seconds += elapsed / 1000;
    phase = (phase + elapsed / (w < 640 ? 37000 : 56000)) % 1;
  }
  let center = w + span * .55 - cycle * phase;
  if (focused) center = Math.max(span * .55, Math.min(w - span * .55, center));
  // Keep listening for a resume even when the harbor's WebGL animation is off.
  if (center === lastCenter) return motion;
  lastCenter = center;
  jet.style.transform = 'translateX(' + center + 'px)';
  ctx.clearRect(-w * .03, -span, w * 1.06, span * 2);
  const length = Math.min(cycle * .88, Math.max(w * .92, span * 3.8));
  // At wraparound the previous pass still has vapor dispersing on the left.
  for (const x of [center, center - cycle]) {
    trail(x + span * .04, span * .061, -1, length);
    trail(x - span * .065, span * .086, 1, length);
  }
  return motion;
}
