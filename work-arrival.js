// A timed fade always clears, even if the visitor stops scrolling at the boundary.
export function introduceLawn(card, reducedMotion, setLawnExpanded, jumpTo) {
  const veil = document.createElement('div');
  veil.className = 'scene-fade';
  veil.setAttribute('aria-hidden', 'true');
  document.body.append(veil);

  let animation;
  let destination;
  let armed = true;
  let entering = false;
  let firstFrame = true;

  function clear() {
    if (animation) {
      animation.onfinish = null;
      animation.cancel();
      animation = undefined;
    }
    destination = undefined;
    if (entering) {
      entering = false;
      card.style.opacity = '';
    }
  }

  function reveal() {
    clear();
    animation = veil.animate([{opacity: 1}, {opacity: 0}], {
      duration: 460, delay: 55, easing: 'cubic-bezier(.3,0,.25,1)', fill: 'both'
    });
    animation.onfinish = clear;
  }

  function fade(target) {
    const opacity = animation ? Number(getComputedStyle(veil).opacity) : 0;
    clear();
    destination = target;
    entering = !target;
    animation = veil.animate([{opacity}, {opacity: 1}], {
      duration: 300 * (1 - opacity), easing: 'ease-in-out', fill: 'both'
    });
    animation.onfinish = () => {
      if (target) jumpTo(target);
      reveal();
    };
  }

  for (const link of document.querySelectorAll('footer nav a[href^="#"], .skip')) {
    link.addEventListener('click', event => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey ||
          event.ctrlKey || event.shiftKey || event.altKey || reducedMotion.matches) return;
      const target = document.getElementById(link.hash.slice(1));
      if (!target) return;
      event.preventDefault();
      // The skip link already covers the arrival. Avoid a second fade on scroll.
      if (target.id === 'work') armed = false;
      fade(target);
    });
  }

  window.addEventListener('popstate', clear);
  window.addEventListener('pagehide', clear);
  reducedMotion.addEventListener('change', () => {
    if (destination) jumpTo(destination);
    clear();
  });

  return function update(top, height) {
    const motion = !reducedMotion.matches;
    setLawnExpanded(motion && top <= height * .6);
    if (top >= height && !destination) armed = true;
    if (armed && top <= height * .86 && !destination) {
      armed = false;
      if (motion) {
        if (firstFrame) reveal();
        else fade();
      }
    }
    firstFrame = false;
    // Keep the heading off the grass until the frame is black.
    const opacity = motion && (armed || entering) ? '0' : '';
    if (card.style.opacity !== opacity) card.style.opacity = opacity;
  };
}
