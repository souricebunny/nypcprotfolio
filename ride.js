import {addLawnEffects} from './lawn.js';
import {introduceLawn} from './work-arrival.js';
import {showCredit} from './credits.js?v=4';
import {flyJet} from './flight.js';
import {placeSocials} from './socials.js?v=2';
import {makeHarborMotion} from './harbor.js';

const journey = document.querySelector('.journey');
const scene = document.querySelector('#city');
const fallback = document.querySelector('#fallback');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const updateHarbor = makeHarborMotion();
const lawn = document.querySelector('.work-scene');
const workCard = lawn.querySelector('.work-inner');
const setLawnExpanded = addLawnEffects(lawn, reduceMotion);
const updateLawn = introduceLawn(workCard, reduceMotion, setLawnExpanded, jumpTo);
const clamp = value => Math.min(1, Math.max(0, value));
const interval = (value, from, to) => clamp((value - from) / (to - from));
const ease = value => value * value * (3 - 2 * value);
const phase = (value, from, to) => ease(interval(value, from, to));

function cameraPhase(value, from, to) {
  const t = interval(value, from, to);
  return t * t * t * (t * (t * 6 - 15) + 10);
}

let ride;
let running = false;
let progress;
let lastStop = -1;
let time = 0;
let lastFrame;
let lastDistance = 0;
let lastTarget = 0;
let workOffset = 0;
let idleFrame;

function jumpTo(target) {
  const hash = '#' + target.id;
  if (location.hash !== hash) history.pushState(null, '', hash);
  // Render the selected camera position on the first frame under the black veil.
  progress = undefined;
  target.scrollIntoView({block: 'start', behavior: 'instant'});
  target.focus({preventScroll: true});
  requestDraw();
}

function requestDraw() {
  clearTimeout(idleFrame);
  if (!running && !document.hidden) {
    running = true;
    requestAnimationFrame(render);
  }
}

function render(now) {
  running = false;
  const height = scene.clientHeight;
  if (!height) return;
  const distance = journey.offsetHeight - height;
  const bounds = journey.getBoundingClientRect();
  const target = clamp(-bounds.top / Math.max(1, distance));
  lastDistance = distance;
  lastTarget = target;
  workOffset = -bounds.bottom / height;
  updateLawn(bounds.bottom, height);
  const motion = !reduceMotion.matches;
  const elapsed = Math.min(50, now - (lastFrame ?? now - 16.7));
  lastFrame = now;
  time += elapsed / 1000;
  // Smooth wheel steps without replaying the whole route on a jump to an anchor.
  if (motion && progress !== undefined && Math.abs(target - progress) > .0001) {
    const lag = Math.max(-.036, Math.min(.036, target - progress));
    progress = target - lag * Math.exp(-elapsed / 58);
  } else {
    progress = target;
  }
  // Keep the earlier stops in place, with extra room for the final camera move.
  const route = progress * 10.2;
  const rideDistance = Math.min(3.2, Math.max(0, route - 2.49));
  const park = interval(route, 8.06, 10.2);
  const story = motion ? Math.min(.81, (route - rideDistance) / 6) + .19 * park : progress;
  const stop = story < .12 ? 0 : story < .36 ? 1 : story < .575 ? 2 :
    story < .715 ? 3 : story < (motion ? .969 : .915) ? 4 : 5;
  if (lastStop !== stop) {
    fallback.dataset.stop = stop;
    lastStop = stop;
  }
  showCredit(route, stop, motion, workOffset);

  const parkTilt = motion ? phase(park, .02, .60) : Number(stop >= 5);
  const parkWalk = motion ? phase(park, .57, .99) : Number(stop >= 5);
  const harborVisible = route > 5.78 && parkTilt < 1;
  const canDraw = bounds.bottom > 0 && Boolean(ride?.canDraw());
  const harbor = updateHarbor(elapsed / 1000, harborVisible, motion && canDraw);

  const promenade = motion ? phase(story, .635, .79) : Number(stop >= 4);
  placeSocials({route, stop, motion, promenade, parkTilt, width: scene.clientWidth, height, canDraw});
  const flying = flyJet(elapsed, motion, scene.clientWidth, height);
  if (canDraw) {
    const rise = motion ? phase(story, .004, .205) : Number(stop > 0);
    const departure = motion ? phase(route, .92, 1.78) : Number(stop > 1);
    const crossing = motion ? cameraPhase(story, .292, .415) : Number(stop > 1);
    const travel = motion ? interval(route, 2.08, 6.96) : Number(stop >= 3);
    const ascent = motion ? phase(route, 4.04, 5.81) : Number(stop >= 3);
    // Approach the left print, slide across at the same magnification, then recenter.
    const facing = motion ? (2 * cameraPhase(route, 3.35, 4.60) - 1) *
      cameraPhase(route, 2.65, 3.18) * (1 - cameraPhase(route, 4.90, 5.58)) : 0;
    const focus = motion ? cameraPhase(route, 2.65, 3.18) *
      (1 - cameraPhase(route, 4.90, 5.58)) : 0;
    const throughWindow = motion ? interval(route, 5.95, 6.97) : Number(stop >= 3);
    ride.draw({rise, departure, crossing, travel, ascent, facing, focus, throughWindow, promenade, parkTilt, parkWalk, time: motion ? time : 0, harbor});
  }
  const ridingTrain = route > 2.18 && route < 6.97;
  if (progress !== target || harbor.playing || flying) requestDraw();
  else if (motion && canDraw && ridingTrain) {
    // Idle carriage sway can run more slowly. Input still draws on the next frame.
    idleFrame = setTimeout(requestDraw, 24);
  }
}

addEventListener('scroll', requestDraw, {passive: true});
addEventListener('resize', () => {
  const distance = journey.offsetHeight - scene.clientHeight;
  if (lastDistance && distance !== lastDistance) {
    // Keep the same camera position when rotating a phone or resizing the preview.
    const top = lastTarget < 1 ? lastTarget * distance : journey.offsetHeight + workOffset * scene.clientHeight;
    window.scrollTo({top, behavior: 'instant'});
  }
  ride?.size();
  requestDraw();
});
document.addEventListener('visibilitychange', () => {
  lastFrame = undefined;
  if (document.hidden) clearTimeout(idleFrame);
  else requestDraw();
});
reduceMotion.addEventListener('change', () => {
  if (lastStop >= 0 && lastTarget < 1) {
    const anchors = ['top', 'platform', 'board', 'harbor', 'promenade', 'work'];
    document.getElementById(anchors[lastStop]).scrollIntoView({behavior: 'instant'});
  }
  requestDraw();
});
scene.addEventListener('webglcontextrestored', requestDraw);
scene.addEventListener('webglcontextlost', requestDraw);
requestDraw();

import('./render.js').then(({makeRide}) => makeRide(scene, requestDraw)).then(graphics => {
  ride = graphics;
  requestDraw();
}).catch(error => console.warn('Using stills for this ride.', error));
