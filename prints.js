const camera = document.querySelector('.film-camera');
const gallery = document.querySelector('#prints');
const roll = gallery.querySelector('.print-roll');
const controls = gallery.querySelector('.print-controls');
const [previous, next] = controls.querySelectorAll('button');
const counter = controls.querySelector('output');
const count = roll.children.length;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

// Only the narrow layout scrolls. Equal end gutters center the outer prints.
function currentIndex() {
  const range = roll.scrollWidth - roll.clientWidth;
  return range ? Math.round(roll.scrollLeft * (count - 1) / range) : 0;
}

function step(direction) {
  const index = (currentIndex() + direction + count) % count;
  roll.scrollTo({
    left: index * (roll.scrollWidth - roll.clientWidth) / (count - 1),
    behavior: reducedMotion.matches ? 'instant' : 'smooth'
  });
}

camera.addEventListener('click', () => {
  const rect = camera.getBoundingClientRect();
  gallery.style.setProperty('--lens-x', rect.left + rect.width * .48 + 'px');
  gallery.style.setProperty('--lens-y', rect.top + rect.height * .31 + 'px');
  gallery.showModal();
  roll.scrollLeft = 0;
  counter.value = '1 / ' + count;
});
gallery.querySelector('.close-prints').addEventListener('click', () => gallery.close());
gallery.addEventListener('click', event => {
  if (event.target === roll || event.target === gallery) gallery.close();
});
gallery.addEventListener('close', () => camera.focus({preventScroll:true}));
roll.addEventListener('scroll', () => {
  const value = (currentIndex() + 1) + ' / ' + count;
  if (counter.value !== value) counter.value = value;
});
previous.addEventListener('click', () => step(-1));
next.addEventListener('click', () => step(1));
gallery.addEventListener('keydown', event => {
  if (!controls.offsetWidth || !['ArrowRight','ArrowLeft'].includes(event.key)) return;
  event.preventDefault();
  step(event.key === 'ArrowRight' ? 1 : -1);
});
