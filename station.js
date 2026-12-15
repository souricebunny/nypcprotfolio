import * as THREE from 'three';

const {lerp, smoothstep} = THREE.MathUtils;

function floorPanel(stage, material, width, depth, y, z) {
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), material);
  panel.rotation.x = -Math.PI / 2;
  panel.position.set(0, y, z);
  stage.add(panel);
  return panel;
}

function paint(color) {
  return new THREE.MeshBasicMaterial({color});
}

function safetyStrip(stage) {
  const yellow = paint(0xd89a36);
  floorPanel(stage, yellow, 40, .46, .005, -4.80);
  floorPanel(stage, paint(0xe8be6c), 40, .023, .007, -5.02);
  floorPanel(stage, paint(0x584532), 40, .016, .006, -4.56);
  const bumps = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(.012, .016, .009, 8), paint(0xffc55c), 2800
  );
  const matrix = new THREE.Matrix4();
  for (let row = 0; row < 7; row++) {
    for (let col = 0; col < 400; col++) {
      matrix.makeTranslation((col - 200) * .06, .011, -4.98 + row * .06);
      bumps.setMatrixAt(row * 400 + col, matrix);
    }
  }
  stage.add(bumps);
}

// Sink the wheel assemblies behind the platform, leaving the upper quarter visible.
const trainDrop = .22;

function trainBody(stage, texture) {
  const plateHeight = 4.3;
  const roof = .90;
  const height = plateHeight * roof;
  const plateWidth = plateHeight * texture.image.width / texture.image.height;
  const geometry = new THREE.PlaneGeometry(72, height);
  const uv = geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, .5 + (uv.getX(i) - .5) * 72 / plateWidth, uv.getY(i) * roof);
  }
  const body = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({map:texture}));
  body.position.set(0, -.58 - trainDrop + height / 2, -5.8);
  stage.add(body);
  return body;
}

export async function makeStation(load, stationTiles, renderer, canvas) {
  const [mosaic, cement, train, tiles, signTexture] = await Promise.all([
    load('ruhani-mosaic.jpg'), load('cement.jpg'), load('train-clean-open-doors.jpg'), stationTiles,
    load('platform-sign.svg')
  ]);
  const stage = new THREE.Scene();
  stage.background = new THREE.Color(0x121c1c);
  const camera = new THREE.PerspectiveCamera(60, 1, .025, 65);
  const doorBottom = new THREE.Vector3();
  const doorTop = new THREE.Vector3();
  const doorway = {center: new THREE.Vector2(), halfSize: new THREE.Vector2()};
  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  for (const texture of [mosaic, cement, train, tiles]) texture.anisotropy = anisotropy;
  cement.wrapS = cement.wrapT = THREE.RepeatWrapping;
  cement.repeat.set(10, 3);
  floorPanel(stage, new THREE.MeshBasicMaterial({map:cement, color:0xd6cdba}), 40, 12.55, 0, 1.225);
  const mosaicBedTexture = tiles.clone();
  mosaicBedTexture.wrapS = mosaicBedTexture.wrapT = THREE.RepeatWrapping;
  const mosaicBed = floorPanel(stage, new THREE.MeshBasicMaterial({map:mosaicBedTexture, color:0xd1c8b5}), 1, 1, .001, 0);
  const inlay = floorPanel(stage, new THREE.MeshBasicMaterial({map:mosaic}), 1, 1, .003, 0);
  safetyStrip(stage);
  // The platform edge naturally occludes the lower wheel and equipment assemblies.
  const platformFace = new THREE.Mesh(
    new THREE.BoxGeometry(40, .42, .06), paint(0x67655f)
  );
  platformFace.position.set(0, -.21, -5.035);
  stage.add(platformFace);
  train.wrapS = THREE.MirroredRepeatWrapping;
  const body = trainBody(stage, train);
  const sign = new THREE.Group();
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, .6), new THREE.MeshBasicMaterial({map:signTexture})
  );
  face.position.z = .041;
  sign.add(face, new THREE.Mesh(new THREE.BoxGeometry(1.5, .6, .08), paint(0x211f1b)));
  for (const x of [-.62, .62]) {
    const hanger = new THREE.Mesh(new THREE.BoxGeometry(.032, 2, .04), paint(0x252421));
    hanger.position.set(x, 1.3, 0);
    sign.add(hanger);
  }
  stage.add(sign);
  const wallWidth = 52;
  const wallHeight = 5.4;
  const wallGeometry = new THREE.PlaneGeometry(wallWidth, wallHeight);
  const wallUv = wallGeometry.attributes.uv;
  const wallRepeat = wallWidth / (wallHeight * tiles.image.width / tiles.image.height);
  for (let i = 0; i < wallUv.count; i++) {
    wallUv.setX(i, .5 + (wallUv.getX(i) - .5) * wallRepeat);
  }
  const wall = new THREE.Mesh(
    wallGeometry, new THREE.MeshBasicMaterial({map:tiles, color:0xdeddd9})
  );
  wall.position.set(0, 2.1, -7.6);
  stage.add(wall);
  floorPanel(stage, paint(0x181a18), 40, 2, -.59, -5.45);
  for (const z of [-4.78, -5.5]) {
    floorPanel(stage, paint(0x8f8170), 40, .075, -.52, z);
  }
  function size() {
    camera.aspect = canvas.clientWidth / canvas.clientHeight;
    camera.updateProjectionMatrix();
    // Center the platform sign on narrow screens.
    const landscape = camera.aspect > 1.2;
    const left = Math.min(2.1, camera.aspect * 1.9 - .75);
    sign.scale.setScalar(landscape ? 1 : .63);
    sign.position.set(landscape ? -left : 0, landscape ? 2.84 : 2.82, -4.86);
    const height = 2 * 1.637 * Math.tan(Math.PI / 6);
    const width = height * camera.aspect;
    const mosaicAspect = mosaic.image.width / mosaic.image.height;
    // Cover the opening, capping the crop so the lettering fits on narrow phones.
    const tileWidth = Math.min(Math.max(width, height * mosaicAspect), width * 1.57);
    const tileHeight = tileWidth / mosaicAspect;
    inlay.scale.set(tileWidth, tileHeight, 1);
    mosaicBed.visible = tileHeight < height;
    if (mosaicBed.visible) {
      // Continue the station tiles beyond the brass bands. Match the loading still.
      const bedWidth = width * 1.01;
      const bedHeight = height * 1.01;
      const repeatX = bedWidth / (width * .52);
      const repeatY = bedHeight / (width * .32);
      mosaicBed.scale.set(bedWidth, bedHeight, 1);
      mosaicBedTexture.repeat.set(repeatX, repeatY);
      mosaicBedTexture.offset.set((1 - repeatX) / 2, (1 - repeatY) / 2);
    }
  }

  function draw({rise, departure, crossing}) {
    // Align with the doorway before moving straight along the boarding axis.
    const offset = lerp(1.55, 3.45, smoothstep(camera.aspect, .5, 1.45));
    const tracking = departure * departure * 1.12;
    body.position.x = offset * (1 - departure) - tracking;
    const approach = lerp(1.76, 2.20, smoothstep(camera.aspect, .7, 1.5));

    camera.position.set(-tracking, 1.64,
      -1.14 * rise - approach * crossing - .48 * crossing ** 2 - .85 * crossing ** 4);
    camera.rotation.set(lerp(-Math.PI / 2, -.115 * (1 - departure), rise), 0, 0);
    renderer.render(stage, camera);
    if (crossing === 0) return null;
    // Project the open center door of the train plate into the boarding shot.
    doorBottom.set(body.position.x - 1.01, .19 - trainDrop, body.position.z).project(camera);
    doorTop.set(body.position.x + 1.01, 2.84 - trainDrop, body.position.z).project(camera);
    doorway.center.set((doorBottom.x + doorTop.x) * .25, (doorBottom.y + doorTop.y) * .25);
    doorway.halfSize.set((doorTop.x - doorBottom.x) * .25, (doorTop.y - doorBottom.y) * .25);
    return doorway;
  }
  return {size, draw};
}
