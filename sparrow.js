const between = (low, high) => low + Math.random() * (high - low);

export function visitEdge(layer, sprite) {
  const bounds = layer.getBoundingClientRect();
  const size = Math.min(60, Math.max(36, bounds.width * .05), bounds.width * .13);
  const top = Math.max(0, -bounds.top) + size * 1.32;
  const bottom = Math.min(innerHeight, bounds.bottom) - bounds.top - size * .25;
  if (bottom < top) return null;

  const lane = document.createElement('div');
  lane.className = Math.random() < .5 ? 'bird-edge' : 'bird-edge right';
  lane.style.top = between(top, bottom) + 'px';
  lane.style.fontSize = size + 'px';
  const bird = document.createElement('div');
  bird.className = 'lawn-bird';
  bird.append(sprite);
  lane.append(bird);
  layer.append(lane);

  // All distances use a 120-unit reference width. Mirror the entire lane on the right.
  const first = between(36, 49);
  const rest = Math.min(between(88, 125), bounds.width * .18 * 120 / size - 60);
  const inspect = between(440, 870);
  const turn = 650 + inspect;
  const end = turn + between(510, 665);
  const duration = end + 470;
  const frames = [];

  function pose(time, x, height, pitch, bend) {
    const facing = time < turn ? 1 : -1;
    frames.push({
      offset: time / duration,
      transform: `translate3d(${(x - 60) * size / 120}px, ${-height * size / 120}px, 0) rotate(${pitch * facing}deg) scaleY(${1 - bend / 125})`
    });
  }

  // Sample each ballistic arc with uniform horizontal velocity. Feet compress on contact.
  function hop(start, flight, from, to, peak) {
    pose(start, from, 0, 3, 4);
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      pose(start + 44 + flight * t, from + (to - from) * t,
        4 * peak * t * (1 - t), 11 * t - 7, -2);
    }
    pose(start + flight + 76, to, 0, 5, 5);
    pose(start + flight + 135, to, 0, 0, 0);
  }

  hop(0, 202, -88, first, 27);
  hop(375, 140, first, rest, 15);
  hop(turn - 132, 176, rest, rest, 20);
  hop(end - 275, 140, rest, first, 16);
  hop(end + 65, 220, first, -88, 29);
  pose(duration, -88, 0, 0, 0);

  const options = {duration, fill: 'both'};
  const travel = bird.animate(frames, options);
  // The original photograph faces left. Turn it at the apex of the stationary hop.
  const facing = sprite.animate([
    {offset: 0, transform: 'scaleX(-1)', easing: 'steps(1, end)'},
    {offset: turn / duration, transform: 'scaleX(1)'},
    {offset: 1, transform: 'scaleX(1)'}
  ], options);

  return {
    travel,
    remove() {
      travel.cancel();
      facing.cancel();
      lane.remove();
    }
  };
}
