const cues = new Map([...document.querySelectorAll('[data-cue]')].map(el => [el.dataset.cue, el]));
const stills = ['opening', 'platform', 'subway', 'sky', 'bench', 'mail'];
let current;
let dismiss;
function cueFor(route) {
  if (route < .27) return 'opening';
  if (route < .88) return;
  if (route < 2.13) return 'platform';
  if (route < 2.35) return;
  if (route < 5.24) return 'subway';
  if (route < 6.82) return;
  if (route < 7.68) return 'sky';
  if (route < 8.60) return 'bench';
  if (route < 9.30) return;
  if (route < 10.12) return 'mail';
}

// Start the clock once per scene. Keep the current cue after it fades so
// a stationary camera or small wheel movement won't replay it.
export function showCredit(route, stop, motion, workOffset) {
  const scene = workOffset > -.6 ? 'work' : motion ? cueFor(route) : stills[stop];
  const next = cues.get(scene);
  if (current === next) return;
  clearTimeout(dismiss);
  if (current) current.inert = true;
  current = next;
  if (!next) return;
  next.inert = false;
  next.classList.remove('expired');
  dismiss = setTimeout(() => next.classList.add('expired'), 3800);
}
