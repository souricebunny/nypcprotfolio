const sky = document.querySelector('.sky-links');
const bench = document.querySelector('.bench-links');
const card = document.querySelector('.postcard');
function fade(node, opacity) {
  node.hidden = opacity <= 0;
  node.inert = opacity < .5;
  node.style.opacity = opacity;
}
const ramp = t => Math.max(0, Math.min(1, t));

// Start over the pavement as the rail clears. Deriving the arc from the
// camera position lets the print retrace its flight when scrolling back up.
function placePostcard(route, stop, motion, width, height) {
  const t = motion ? ramp((route - 8.95) / .68) : Number(stop === 5);
  fade(card, motion ? ramp(t * 5) * ramp((10.2 - route) / .12) : t);
  if (card.hidden) return;

  const lift = (1 - t) ** 2;
  const flutter = Math.sin(t * Math.PI * 2) * (1 - t);
  const x = width * (lift - .085 * Math.sin(Math.PI * t) ** 2);
  const y = height * (-.31 * lift + .12 * flutter);
  const roll = -24 * lift + 19 * flutter;
  card.style.transform = `translate3d(${x}px,${y}px,0) perspective(1000px)
    rotateZ(${roll}deg) rotateX(${28 * flutter + 20 * lift}deg)
    rotateY(${-32 * lift}deg) scale(${1 + .13 * lift})`;
  card.style.filter = `drop-shadow(${-2 - 16 * lift}px ${4 + 46 * lift}px ${3 + 22 * lift}px #271b145c)`;
}

let previous;
export function placeSocials({route, stop, motion, promenade, parkTilt, width, height, canDraw}) {
  if (previous && previous.route === route && previous.motion === motion &&
      previous.width === width && previous.height === height && previous.canDraw === canDraw) return;
  previous = {route, motion, width, height, canDraw};

  const harbor = motion ? ramp((route - 6.84) / .15) : Number(stop >= 3);
  fade(sky, harbor * ramp(1 - parkTilt * 4));
  sky.style.translate = '0 ' + (-100 * parkTilt) + '%';

  // Project the seat through the same foreground framing and lens as render.js.
  const aspect = width / height;
  const ratio = aspect / (1671 / 941);
  const fit = Math.min(1, 1 / ratio);
  const zoom = Math.min(1.01 + .035 * promenade, Math.min(1, ratio) / .41);
  const foregroundY = y => (y - .012 - .72 * (1 - promenade)) * zoom / fit - .5;
  const seat = foregroundY(.218);
  const pitch = 1.18 * parkTilt;
  const cos = Math.cos(pitch), sin = Math.sin(pitch);
  const depth = y => cos - 1.18 * y * sin;
  const project = y => height * (.5 + (y * cos + sin / 1.18) / depth(y));
  const fallbackWidth = aspect <= .75 ? width * 2.44 : Math.max(width, height * 1671 / 941);
  const planeWidth = canDraw ? zoom * Math.max(width, height * 1671 / 941) / depth(seat) : fallbackWidth;
  const base = canDraw ? project(seat) : fallbackWidth * .218 * 941 / 1671;
  fade(bench, (canDraw ? ramp((promenade - .62) / .18) : Number(stop === 4)) * ramp((.48 - parkTilt) / .18));
  if (!bench.hidden) {
    bench.style.width = planeWidth * .276 + 'px';
    bench.style.bottom = base + 'px';
  }
  placePostcard(route, stop, motion, width, height);
}
