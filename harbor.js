export function makeHarborMotion() {
  let time = 0;
  let wasPlaying = false;

  return function update(elapsed, visible, canPlay) {
    const playing = visible && canPlay;
    if (!visible) time = 0;
    else if (playing && wasPlaying) time += elapsed;
    wasPlaying = playing;
    return {time, playing};
  };
}
