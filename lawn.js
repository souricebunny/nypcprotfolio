import {visitEdge} from './sparrow.js';

const spriteUrl = name => new URL(`lawn-assets/${name}.webp`, import.meta.url).href;
const leafNames = ['maple', 'oak', 'birch', 'elm'];
const between = (min, max) => min + Math.random() * (max - min);

function effectLayer(surface, className) {
  const layer = document.createElement('div');
  layer.className = className;
  layer.setAttribute('aria-hidden', 'true');
  surface.prepend(layer);
  return layer;
}

function leafTrail(surface, reducedMotion) {
  const layer = effectLayer(surface, 'lawn-effects');
  const leaves = new Set();
  let active = false;
  let previous;
  let remainder = 0;

  function resetTrail() {
    previous = undefined;
    remainder = 0;
  }

  function removeLeaf(leaf) {
    leaves.delete(leaf);
    leaf.remove();
  }

  function dropLeaf(x, y, bounds, offset) {
    const left = x + offset * between(-1, 1);
    const top = y + offset * between(-1, 1);
    if (left < 0 || left > bounds.width || top < 0 || top > bounds.height) return;

    const leaf = document.createElement('span');
    leaf.className = 'lawn-leaf';
    leaf.style.left = `${100 * left / bounds.width}%`;
    leaf.style.top = `${100 * top / bounds.height}%`;
    leaf.style.width = `${between(13, 28)}px`;
    const sprite = new Image();
    sprite.alt = '';
    sprite.src = spriteUrl(leafNames[Math.floor(between(0, leafNames.length))]);
    const angle = between(0, 360);
    const squash = between(.71, 1);
    const settled = `rotate(${angle}deg) scaleY(${squash})`;
    const drifting = `translate(${between(-5, 5)}px, -7px) rotate(${angle - 19}deg) scale(.94, ${.88 * squash})`;
    const opacity = between(.82, .99);
    leaf.append(sprite);
    layer.append(leaf);
    leaves.add(leaf);

    const animation = sprite.animate([
      {opacity: 0, transform: reducedMotion.matches ? settled : drifting, easing: 'cubic-bezier(.23,1,.32,1)'},
      {opacity, transform: settled, offset: .083},
      {opacity, transform: settled, offset: .63, easing: 'ease-in-out'},
      {opacity: 0, transform: settled}
    ], {duration: between(3500, 5100), fill: 'both'});
    animation.onfinish = () => removeLeaf(leaf);
    if (leaves.size > 144) {
      const oldest = leaves.values().next().value;
      oldest.firstElementChild.getAnimations().forEach(animation => animation.cancel());
      removeLeaf(oldest);
    }
  }

  function onPointer(event) {
    if (!active || !event.isPrimary || event.target.closest('.project-print, .project-copy, #work-heading, footer') ||
        (event.pointerType !== 'mouse' && !event.buttons && event.type !== 'pointerdown')) {
      resetTrail();
      return;
    }
    const bounds = surface.getBoundingClientRect();
    const x = event.clientX - bounds.left;
    const y = event.clientY - bounds.top;
    if (event.type !== 'pointermove' || !previous) {
      dropLeaf(x, y, bounds, 2);
      if (event.type === 'pointerdown') dropLeaf(x, y, bounds, 13);
      resetTrail();
    } else {
      const dx = x - previous.x;
      const dy = y - previous.y;
      const length = Math.hypot(dx, dy);
      // Fill the gaps between pointer events on fast sweeps.
      const step = Math.max(17, length / 24);
      const carry = step === 17 ? remainder : 0;
      for (let along = step - carry; along <= length; along += step) {
        const progress = along / length;
        const x = previous.x + dx * progress;
        const y = previous.y + dy * progress;
        dropLeaf(x, y, bounds, 9);
        if (Math.random() < .31) dropLeaf(x, y, bounds, 19);
      }
      remainder = step === 17 ? (length + carry) % step : 0;
    }
    previous = {x, y};
  }

  for (const type of ['pointerenter', 'pointermove', 'pointerdown']) surface.addEventListener(type, onPointer);
  for (const type of ['pointerleave', 'pointercancel']) surface.addEventListener(type, resetTrail);
  surface.addEventListener('pointerup', event => {
    if (event.pointerType !== 'mouse') resetTrail();
  });
  return open => {
    active = open;
    if (!open) resetTrail();
  };
}

export function addLawnEffects(surface, reducedMotion) {
  const setTrailActive = leafTrail(surface, reducedMotion);
  const layer = effectLayer(surface, 'lawn-visitors');
  for (const name of leafNames) new Image().src = spriteUrl(name);

  const sprite = new Image();
  sprite.alt = '';
  sprite.src = spriteUrl('sparrow');
  let ready = false;
  sprite.decode().then(() => {
    ready = true;
    sync();
  }).catch(() => {});

  let expanded = false;
  let visible = false;
  let timer;
  let bird;
  const canVisit = () => ready && expanded && visible && !document.hidden && !reducedMotion.matches;

  function visit() {
    timer = undefined;
    if (!canVisit()) return;
    bird = visitEdge(layer, sprite);
    if (!bird) return;
    bird.travel.onfinish = () => {
      bird.remove();
      bird = undefined;
      if (canVisit()) timer = setTimeout(visit, between(1350, 3100));
    };
  }

  function sync() {
    if (canVisit()) {
      if (!bird && timer === undefined) timer = setTimeout(visit, between(460, 930));
      return;
    }
    clearTimeout(timer);
    bird?.remove();
    timer = bird = undefined;
  }

  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(surface);
  // A resize can move the right edge. Restart outside the newly sized lane.
  let width = layer.clientWidth;
  new ResizeObserver(() => {
    if (width === layer.clientWidth) return;
    width = layer.clientWidth;
    bird?.remove();
    bird = undefined;
    sync();
  }).observe(layer);
  document.addEventListener('visibilitychange', sync);
  reducedMotion.addEventListener('change', sync);

  return nextExpanded => {
    if (expanded !== nextExpanded) {
      expanded = nextExpanded;
      setTrailActive(expanded);
      sync();
    }
  };
}
