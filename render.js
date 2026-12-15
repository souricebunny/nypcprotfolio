import * as THREE from 'three';
import { makeStation } from './station.js';

const vertex = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0., 1.);
  }
`;

const fragment = `
  varying vec2 vUv;
  uniform sampler2D carriage;
  uniform sampler2D introPoster;
  uniform sampler2D hobbiesPoster;
  uniform sampler2D tunnel;
  uniform float ascent;
  uniform float travel;
  uniform sampler2D foreground;
  uniform sampler2D skyline;
  uniform sampler2D photograph;
  uniform sampler2D farCloud;
  uniform sampler2D nearCloud;
  uniform sampler2D thirdCloud;
  uniform sampler2D skylineMatte;
  uniform sampler2D waveNoise;
  uniform float waterTime;
  uniform bool movingWater;
  uniform vec4 cloudRects[3];
  uniform sampler2D grass;
  uniform vec2 trainFit;
  uniform vec2 harborFit;
  uniform vec2 frontFit;
  uniform vec2 frontPoint;
  uniform float frontZoom;
  uniform vec2 viewPoint;
  uniform vec2 sway;
  uniform vec2 carriageEye;
  uniform float carriageScale;
  uniform vec2 doorwayPoint;
  uniform vec2 doorwayHalfSize;
  uniform float dollyProgress;
  uniform float viewZoom;
  uniform float revealRail;
  uniform float parkAspect;
  uniform float parkTilt;
  uniform float parkWalk;
  uniform float glassLight;
  uniform float arrival;

  vec2 safeUv(vec2 uv) {
    return clamp(uv, vec2(.001), vec2(.999));
  }

  const float PARK_EYE = 1.58;
  const float PARK_LENS = .59;
  const float PAVING_JOIN = PARK_EYE / PARK_LENS;

  vec3 printedInk(vec3 color) {
    float luminance = dot(color, vec3(.2126,.7152,.0722));
    return mix(vec3(luminance), color, .74) * vec3(.88,.85,.78) + vec3(.025,.021,.016);
  }

  vec3 compositeCloud(vec3 under, vec2 uv, vec4 rect, sampler2D layer) {
    vec2 point = (uv - rect.xy) / rect.zw;
    if (any(lessThan(point, vec2(0.))) || any(greaterThan(point, vec2(1.)))) return under;
    vec4 cloud = texture2D(layer, point);
    return mix(under, cloud.rgb, cloud.a);
  }

  vec3 harborSurface(vec2 uv, vec3 original) {
    // The far bank in the panorama sits just above the bottom 17% of the frame.
    // Compress wavelengths with distance, keeping the shoreline and boats still.
    float depth = clamp((.169 - uv.y) / .169, 0., 1.);
    float amount = smoothstep(0., .1, depth);
    float t = waterTime;
    vec2 p = vec2(uv.x * 2560., 116. * log(1. + 3.6 * depth));

    // Two crossing wave trains travel toward the viewer. Bend their crests
    // with a slower current so they don't form parallel stripes.
    vec2 current = texture2D(waveNoise, (p / vec2(78., 29.) - vec2(.13, .19) * t) / 256.).rg - .5;
    vec2 wake = texture2D(waveNoise, (p / vec2(31., 11.) + vec2(.39, -.52) * t) / 256.).rg - .5;
    vec2 phase = vec2(dot(p, vec2(.033, .183)), dot(p, vec2(-.064, .397)))
               + 5. * current + 2. * wake - t * vec2(1.48, 2.17);
    vec2 swell = sin(phase);
    vec2 slope = cos(phase);
    float lift = dot(swell, vec2(.64, .36));
    vec2 wind = p + vec2(4. * current.x, 2.4 * lift) + 1.8 * wake;
    float ripple = texture2D(waveNoise, (wind / vec2(10., 3.) - vec2(.91, 1.44) * t) / 256.).r - .5;
    float chop = texture2D(waveNoise, (wind / vec2(4.6, 1.7) + vec2(1.35, -1.85) * t) / 256.).g - .5;

    // Lift the reflection with each swell and break it up on the smaller facets.
    float tilt = dot(slope, vec2(.21, .16)) + .38 * wake.y + .54 * ripple + .28 * chop;
    vec2 offset = vec2(4. * current.x + 3. * wake.x + 1.4 * ripple,
                       2.5 * lift + 2. * tilt + .85 * chop);
    vec2 reflected = uv + amount * mix(.12, 1., depth) * offset / vec2(2560., 1024.);
    vec3 surface = texture2D(photograph, safeUv(reflected), -.15).rgb;
    surface *= 1. + .45 * tilt;
    surface += vec3(.032, .055, .082) * smoothstep(.09, .6, tilt + .24 * ripple);

    // Short, warm glints track sun-facing facets within the photographed reflection.
    float dx = (uv.x - .391 + .005 * current.x) / (.012 + .022 * depth);
    float glint = smoothstep(.34, .71, tilt + .48 * chop + .14 * lift);
    surface += vec3(.58, .43, .24) * exp(-dx * dx) * glint;
    return mix(original, surface, amount);
  }

  vec3 harborView(vec2 uv) {
    vec2 photoUv = safeUv(uv);
    vec3 original = texture2D(photograph, photoUv, -.22).rgb;
    // Preserve the original cloud bank and fine architecture around One World Trade Center.
    // Only clear the two sky regions where the moving clouds were extracted.
    float outerSky = smoothstep(.115, .165, abs(photoUv.x - .485));
    float clearSky = outerSky * smoothstep(.465, .51, photoUv.y);
    vec3 color = mix(original, texture2D(skyline, photoUv).rgb, clearSky);

    // Deepen the open sky before compositing clouds and the skyline silhouette.
    // Keep the warm haze at the horizon and the light in the original cloud bank.
    float blueSky = smoothstep(.035, .18, color.b - color.r) * smoothstep(.42, .96, photoUv.y);
    color *= mix(vec3(1.), vec3(.30, .82, 1.32), blueSky);

    if (movingWater && uv.y < .169 && uv.y >= 0.) {
      color = harborSurface(photoUv, original);
    }

    if (uv.y > .53 && uv.x >= 0. && uv.x <= 1. && uv.y <= 1.) {
      color = compositeCloud(color, uv, cloudRects[0], farCloud);
      color = compositeCloud(color, uv, cloudRects[1], nearCloud);
      color = compositeCloud(color, uv, cloudRects[2], thirdCloud);
      vec4 buildings = texture2D(skylineMatte, photoUv);
      color = mix(color, original, buildings.a);
    }
    return color;
  }

  vec3 parkSurface(vec2 point) {
    // Continue the pale concrete from the clear strip directly beneath the bench.
    float stripHeight = .045 * frontZoom / frontFit.y;
    float stripDepth = PAVING_JOIN * (1. / (1. - 2. * stripHeight) - 1.);
    float fold = 1. - abs(mod((PAVING_JOIN - point.y) / stripDepth, 2.) - 1.);
    float depth = PAVING_JOIN + stripDepth * fold;
    vec2 reference = vec2(point.x / parkAspect, -PARK_EYE) / (2. * PARK_LENS * depth);
    vec2 pavingUv = frontPoint + reference * frontFit / frontZoom;
    pavingUv.x = 1. - abs(mod(pavingUv.x, 2.) - 1.);
    vec3 concrete = texture2D(foreground, safeUv(pavingUv), -.24).rgb;

    float edge = point.y + .73 - .035 * point.x;
    float softEdge = clamp(fwidth(edge) * .65, .002, .03);
    float curbMask = 1. - smoothstep(-softEdge, softEdge, edge);
    float lawnMask = 1. - smoothstep(-.22 - softEdge, -.22 + softEdge, edge);
    float joint = smoothstep(.006, .023, abs(fract(point.x / .65) - .5) * .65);
    float bevel = smoothstep(-.22, -.19, edge) * (1. - smoothstep(-.019, 0., edge));
    vec3 curbStone = mix(vec3(.48, .45, .43), concrete, .36);
    vec3 curb = curbStone * mix(.67, 1.04, bevel) * mix(.72, 1., joint);
    // Angle the lawn texture so its mirrored edges don't align with the camera or curb.
    vec2 lawnUv = mat2(.883, .469, -.469, .883) * point / 1.42 + vec2(.34, .19);
    vec3 lawn = texture2D(grass, lawnUv).rgb;
    lawn *= mix(.62, 1., smoothstep(0., .19, -.22 - edge));
    return mix(mix(concrete, curb, curbMask), lawn, lawnMask);
  }

  void main() {
    vec2 fromCenter = vUv - .5;
    vec2 ground = vec2(0.);
    bool onGround = false;
    if (parkTilt > 0.) {
      // Rotate the view down from the same harbor frame, then retreat over the path.
      float pitch = 1.18 * parkTilt;
      float c = cos(pitch);
      float s = sin(pitch);
      vec2 lens = 2. * PARK_LENS * vec2(parkAspect, 1.);
      vec2 ray = fromCenter * lens;
      float down = ray.y * c - s;
      float ahead = ray.y * s + c;
      if (down < -.001) {
        ground = vec2(ray.x, ahead) * (PARK_EYE / -down) - vec2(0., 3.65 * parkWalk);
        onGround = ground.y < PAVING_JOIN;
      }
      fromCenter = vec2(ray.x, down) / (lens * max(.05, ahead));
    }

    vec2 harborUv = viewPoint + fromCenter * harborFit / viewZoom;
    // The city and water remain one continuous shot through the open ironwork.
    vec3 view = vec3(0.);
    if (onGround) view = parkSurface(ground);
    else if (ascent > 0.) view = harborView(harborUv);
    if (revealRail > 0. && !onGround) {
      vec2 frontUv = frontPoint + fromCenter * frontFit / frontZoom;
      vec4 rail = texture2D(foreground, safeUv(frontUv), -.24);
      float opacity = smoothstep(.035, .98, rail.a) * step(frontUv.y, 1.);
      view = mix(view, rail.rgb, opacity);
    }
    if (dollyProgress < 1.) {
      // The carriage moves with the gaze. The outside view stays deeper behind the glass.
      float distanceToGlass = pow(.323, dollyProgress);
      float lift = (1. - distanceToGlass) / .677;
      vec2 eye = mix(carriageEye, vec2(.5, .644), lift);
      vec2 trainUv = eye + (fromCenter + sway) * trainFit * carriageScale * distanceToGlass;
      vec3 interior = texture2D(carriage, safeUv(trainUv), -.36).rgb;
      // Each print has its own full-resolution texture, independent of the carriage plate.
      if (trainUv.x > .057 && trainUv.x < .188 && trainUv.y > .450 && trainUv.y < .821) {
        vec2 posterUv = (trainUv - vec2(.057,.450)) / vec2(.131,.371);
        interior = printedInk(texture2D(introPoster, posterUv).rgb);
      }
      if (trainUv.x > .814 && trainUv.x < .945 && trainUv.y > .450 && trainUv.y < .821) {
        vec2 posterUv = (trainUv - vec2(.814,.450)) / vec2(.131,.371);
        interior = printedInk(texture2D(hobbiesPoster, posterUv).rgb);
      }
      float green = interior.g - max(interior.r, interior.b);
      float matte = smoothstep(.03, .36, green) * step(abs(trainUv.x - .5), .251);
      interior.g -= max(0., green) * smoothstep(.02, .14, green);

      // Soft shadows move across the glazed station wall as the train leaves.
      if (ascent < 1.) {
        float grade = sin(ascent * 3.14159);
        float height = vUv.y + ascent * .64 - .028 * grade * fromCenter.x;
        float trackX = fromCenter.x * trainFit.x * carriageScale + (eye.x - .5) * .63;
        vec2 wallUv = vec2(trackX * .57 - travel * 4.45 + .28, height - .025);
        vec3 wall = texture2D(tunnel, wallUv).rgb;
        float cap = smoothstep(.96, .966, height);
        wall = mix(wall, vec3(.095,.083,.072) + .21 * smoothstep(.98,.985,height), cap);
        float shadow = abs(fract(trackX * 1.65 - travel * 16. + .15) - .5);
        wall *= mix(.61, .8, smoothstep(.01, .24, shadow));
        view = mix(wall, view, smoothstep(.986, .993, height));
      }
      float sun = smoothstep(.12, .94, ascent);
      float shaft = 1. - smoothstep(.14, .19, abs(trainUv.x + .16 * trainUv.y - travel * 1.72 + .36));
      interior *= mix(vec3(.79,.80,.82),vec3(.94,.94,.93),sun);
      interior += interior * .025 * sun * shaft;
      float reflection = pow(max(0., 1. - abs(trainUv.x + trainUv.y * .30 - glassLight) * 5.), 5.);
      vec3 glassView = view * .99 + vec3(.018) * reflection;
      vec3 trainView = mix(interior, glassView, matte);
      view = mix(trainView, view, smoothstep(.94, 1., dollyProgress));
    }

    float edgeFalloff = smoothstep(.33, .80, length(vUv - .5));
    // Enter the new view at the projected opening as the door frame passes the camera.
    float visibility = 1.;
    if (arrival < 1.) {
      vec2 expansion = mix(vec2(-.012, -.016), vec2(.13, .15), smoothstep(.23, .86, arrival));
      vec2 edge = abs(fromCenter - doorwayPoint) - doorwayHalfSize - expansion + .018;
      float distanceToDoor = length(max(edge, 0.)) + min(max(edge.x, edge.y), 0.) - .018;
      visibility = (1. - smoothstep(-.013, .013, distanceToDoor)) * smoothstep(0., .17, arrival);
    }
    gl_FragColor = vec4(view * (1. - .14 * edgeFalloff), visibility);
    #include <colorspace_fragment>
  }
`;

const asset = name => new URL(name, import.meta.url).href;
const mix = THREE.MathUtils.lerp;

export async function makeRide(canvas, requestDraw) {
  const renderer = new THREE.WebGLRenderer({canvas, alpha: false, powerPreference: 'low-power'});
  const loader = new THREE.TextureLoader();
  const load = async name => {
    const texture = await loader.loadAsync(asset(name));
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  };

  const stationTiles = load('station-white-tiles.jpg');
  const harborAssets = Promise.all([
    load('exchange-place/skyline.webp'),
    load('exchange-place/far-cloud.webp'),
    load('exchange-place/near-cloud.webp'),
    load('exchange-place/third-cloud.webp'),
    load('exchange-place/buildings.webp')
  ]);
  const [carriage, introPoster, hobbiesPoster, foreground, [skyline, farCloud, nearCloud, thirdCloud, skylineMatte], grass, tunnel, station, dolly] = await Promise.all([
    load('carriage-soft.jpg'),
    load('poster-ruhani.jpg'),
    load('poster-pancakes.jpg'),
    load('harbor-front-detailed.png'),
    harborAssets,
    load('clover-autumn-lawn.jpg'),
    stationTiles,
    makeStation(load, stationTiles, renderer, canvas),
    fetch(asset('camera.json')).then(response => {
      if (!response.ok) throw new Error('The camera path could not be loaded.');
      return response.json();
    })
  ]);

  tunnel.wrapS = THREE.MirroredRepeatWrapping;
  grass.wrapS = grass.wrapT = THREE.MirroredRepeatWrapping;
  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  for (const texture of [carriage, introPoster, hobbiesPoster, foreground, skyline, grass, tunnel]) {
    texture.anisotropy = anisotropy;
  }
  // One small, repeatable noise tile supplies all four wave scales. Mipmaps
  // average distant ripples before they become smaller than a screen pixel.
  const noise = new Uint8Array(256 * 256 * 2);
  let seed = 739;
  for (let i = 0; i < noise.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    noise[i] = seed >>> 24;
  }
  const waveNoise = new THREE.DataTexture(noise, 256, 256, THREE.RGFormat);
  waveNoise.wrapS = waveNoise.wrapT = THREE.RepeatWrapping;
  waveNoise.generateMipmaps = true;
  waveNoise.minFilter = THREE.LinearMipmapLinearFilter;
  waveNoise.magFilter = THREE.LinearFilter;
  waveNoise.needsUpdate = true;

  const cloudLayers = [
    {texture: farCloud, x: .602, top: .128, speed: .00515, width: farCloud.image.width / skyline.image.width},
    {texture: nearCloud, x: .126, top: .231, speed: .00735, width: nearCloud.image.width / skyline.image.width},
    {texture: thirdCloud, x: .513, top: .271, speed: .004, width: .155}
  ].map(layer => {
    const height = layer.width * (skyline.image.width / skyline.image.height) *
      (layer.texture.image.height / layer.texture.image.width);
    return {...layer, bottom: 1 - layer.top - height, height, rect: new THREE.Vector4()};
  });

  const fit = () => ({value: new THREE.Vector2(1, 1)});
  const uniforms = {
    arrival: {value: 1},
    tunnel: {value: tunnel}, travel: {value: 0}, ascent: {value: 0},
    carriage: {value: carriage}, introPoster: {value: introPoster}, hobbiesPoster: {value: hobbiesPoster}, foreground: {value: foreground}, skyline: {value: skyline},
    photograph: {value: skyline},
    grass: {value: grass},
    farCloud: {value: farCloud}, nearCloud: {value: nearCloud}, thirdCloud: {value: thirdCloud},
    skylineMatte: {value: skylineMatte}, waveNoise: {value: waveNoise}, waterTime: {value: 0}, movingWater: {value: false},
    cloudRects: {value: cloudLayers.map(layer => layer.rect)},
    trainFit: fit(), harborFit: fit(), frontFit: fit(), frontPoint: fit(), frontZoom: {value: 1}, viewPoint: fit(), sway: fit(),
    carriageEye: {value: new THREE.Vector2(.5, .5)}, carriageScale: {value: 1},
    doorwayPoint: {value: new THREE.Vector2()},
    doorwayHalfSize: {value: new THREE.Vector2()},
    dollyProgress: {value: 0}, viewZoom: {value: 1}, revealRail: {value: 0}, glassLight: {value: 0},
    parkAspect: {value: 1}, parkTilt: {value: 0}, parkWalk: {value: 0}
  };
  const scene = new THREE.Scene();
  const camera = new THREE.Camera();
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms, vertexShader: vertex, fragmentShader: fragment, depthTest: false, transparent: true
  })));

  // Spread first-use GPU work across idle frames before the doors open.
  const whenIdle = callback => {
    if (window.requestIdleCallback) window.requestIdleCallback(callback, {timeout: 350});
    else requestAnimationFrame(callback);
  };
  const pending = [carriage, introPoster, hobbiesPoster, skyline, foreground, grass,
    farCloud, nearCloud, thirdCloud, skylineMatte, waveNoise];
  function warmTexture() {
    if (renderer.getContext().isContextLost()) return;
    renderer.initTexture(pending.shift());
    if (pending.length) whenIdle(warmTexture);
  }
  whenIdle(() => {
    if (renderer.getContext().isContextLost()) return;
    renderer.compileAsync(scene, camera).catch(error => console.warn('Carriage warmup skipped.', error));
    warmTexture();
  });

  // The station can render while the detailed panorama is still downloading.
  load('exchange-place/manhattan.jpg').then(photo => {
    photo.anisotropy = anisotropy;
    whenIdle(() => {
      if (!renderer.getContext().isContextLost()) renderer.initTexture(photo);
      uniforms.photograph.value = photo;
      requestDraw();
    });
  }).catch(error => console.warn('Using the smaller skyline panorama.', error));

  function resizeTexture(uniform, texture, minimumWidth, aspect) {
    const proportion = aspect / (texture.image.width / texture.image.height);
    uniform.value.set(Math.max(minimumWidth, Math.min(1, proportion)), Math.min(1, 1 / proportion));
  }

  let portrait = false;
  let lastWidth, lastHeight, lastRatio;

  function size() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
    const ratio = Math.min(devicePixelRatio, 2, Math.sqrt(5_760_000 / (width * height)));
    if (width === lastWidth && height === lastHeight && ratio === lastRatio) return;
    lastWidth = width;
    lastHeight = height;
    lastRatio = ratio;
    renderer.setDrawingBufferSize(width, height, ratio);
    station.size();
    const aspect = width / height;
    resizeTexture(uniforms.trainFit, carriage, .31, aspect);
    uniforms.trainFit.value.x = aspect >= 1.5 ? .95 : Math.min(.95, uniforms.trainFit.value.x);
    uniforms.trainFit.value.y = Math.min(.99, uniforms.trainFit.value.y);
    resizeTexture(uniforms.harborFit, skyline, 0, aspect);
    resizeTexture(uniforms.frontFit, foreground, 0, aspect);
    portrait = aspect <= .75;
    uniforms.parkAspect.value = aspect;
  }

  function draw(state) {
    const {crossing, travel, facing, focus, throughWindow, promenade, parkTilt, parkWalk, time, harbor} = state;
    const doorway = crossing < 1 ? station.draw(state) : null;
    const arrival = THREE.MathUtils.smoothstep(crossing, .54, 1);
    if (arrival > 0) {
      uniforms.arrival.value = arrival;
      uniforms.travel.value = travel;
      uniforms.ascent.value = state.ascent;
      if (doorway) {
        uniforms.doorwayPoint.value.copy(doorway.center);
        uniforms.doorwayHalfSize.value.copy(doorway.halfSize);
      }
      // The first window view leaves a slim strip of each print at the edges.
      const entryScale = Math.min(1, .672 / uniforms.trainFit.value.x);
      const scale = mix(mix(entryScale, 1, throughWindow), 1 / 1.5, focus);
      const horizontalMargin = uniforms.trainFit.value.x * scale * .5 + .006;
      const verticalMargin = uniforms.trainFit.value.y * scale * .5;
      // Keep the overhead route strip in view on wider displays.
      const entryEye = Math.max(.5, .99 - verticalMargin);
      const eyeHeight = mix(entryEye, .565, focus);
      uniforms.carriageEye.value.set(
        THREE.MathUtils.clamp(.5 + .375 * facing, horizontalMargin, 1 - horizontalMargin),
        THREE.MathUtils.clamp(eyeHeight, verticalMargin, 1 - verticalMargin)
      );
      uniforms.carriageScale.value = scale;
      renderer.autoClear = crossing === 1;
      drawView(travel, throughWindow, promenade, parkTilt, parkWalk, time, harbor);
      renderer.autoClear = true;
    }
    if (!renderer.getContext().isContextLost()) canvas.classList.add('ready');
  }

  function drawView(travel, throughWindow, promenade, parkTilt, parkWalk, time, harbor) {
    const sample = throughWindow * (dolly.length - 1);
    const dollyDepth = mix(dolly[Math.floor(sample)], dolly[Math.ceil(sample)], sample % 1);
    const framing = uniforms.harborFit.value;
    // Widen gently as the promenade enters so the whole skyline stays in view.
    const viewZoom = mix(1.10, 1.015, dollyDepth) - .014 * promenade;
    const spanY = framing.y / viewZoom;
    const spanX = framing.x / viewZoom;
    const centerY = .55 - .05 * dollyDepth - .035 * promenade;
    const viewX = mix(portrait ? .50 : .55, portrait ? .485 : .48,
      THREE.MathUtils.smoothstep(travel, .26, 1)) - .008 * promenade;
    // The near plane travels farther than the horizon. Start entirely below frame.
    const frontZoom = Math.min(1.01 + .035 * promenade, uniforms.frontFit.value.x / .41);
    const halfY = uniforms.frontFit.value.y / (2 * frontZoom);
    uniforms.frontZoom.value = frontZoom;
    uniforms.frontPoint.value.set(.5, halfY + .012 + .72 * (1 - promenade));
    uniforms.viewPoint.value.set(
      THREE.MathUtils.clamp(viewX, spanX * .5, 1 - spanX * .5),
      THREE.MathUtils.clamp(centerY, spanY * .5 - .024 * promenade, 1 - spanY * .5)
    );
    uniforms.viewZoom.value = viewZoom;
    uniforms.revealRail.value = promenade;
    uniforms.dollyProgress.value = dollyDepth;
    uniforms.parkTilt.value = parkTilt;
    uniforms.parkWalk.value = parkWalk;
    // Frame the three opening clouds within a tall phone's narrower view of the photo.
    const cloudSpan = portrait ? spanX : 1;
    const cloudStart = portrait ? uniforms.viewPoint.value.x - spanX * .5 : 0;
    for (const {x, width, bottom, height, speed, rect} of cloudLayers) {
      const scale = Math.sqrt(cloudSpan);
      const shownWidth = width * scale;
      const shownHeight = height * scale;
      const center = (x + width * .5 + harbor.time * speed) * cloudSpan;
      const offset = (center + shownWidth * .5) % (cloudSpan + shownWidth);
      rect.set(cloudStart + offset - shownWidth, bottom + (height - shownHeight) * .5, shownWidth, shownHeight);
    }
    uniforms.waterTime.value = harbor.time;
    uniforms.movingWater.value = harbor.playing;
    // Anchor the suspension to the track so reverse scrolling retraces the ride.
    const roll = Math.sin(travel * 32) + .28 * Math.sin(travel * 73);
    const weight = (1 - throughWindow) * THREE.MathUtils.smoothstep(travel, 0, .10);
    uniforms.sway.value.set(
      (.0042 * roll + .00065 * Math.sin(time * 1.05)) * weight,
      (.0025 * Math.sin(travel * 51) + .0005 * Math.sin(time * 1.4)) * weight
    );
    uniforms.glassLight.value = .36 + travel * .53;
    renderer.render(scene, camera);
  }

  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    canvas.classList.remove('ready');
  });
  size();
  return {size, draw, canDraw: () => !renderer.getContext().isContextLost()};
}
