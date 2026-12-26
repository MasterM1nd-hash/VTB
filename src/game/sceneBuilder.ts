import * as THREE from 'three';
import type { ChapterDef, EnemyKind } from './types';
import type { ProceduralTextures } from './textures';

export interface DoorVisual {
  id: string;
  leftLeaf: THREE.Object3D;
  rightLeaf: THREE.Object3D;
  openProgress: number;
}

export interface EnemyVisual {
  id: string;
  kind: EnemyKind;
  group: THREE.Group;
  body: THREE.Object3D;
  head: THREE.Object3D;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  telegraphLight?: THREE.Mesh;
  materials: THREE.MeshStandardMaterial[];
  baseColors: THREE.Color[];
}

export interface BuiltChapterScene {
  root: THREE.Group;
  doorVisuals: Map<string, DoorVisual>;
  pickupMeshes: Map<string, THREE.Object3D>;
  noteMeshes: Map<string, THREE.Object3D>;
  flickerLights: { light: THREE.PointLight; bulb: THREE.Mesh; baseIntensity: number; phase: number }[];
  beaconLight?: THREE.PointLight;
  flameMesh?: THREE.Mesh;
  waterMeshes: THREE.Mesh[];
  semaphoreLight?: THREE.Mesh;
  dispose: () => void;
}

function makeShadowDisc(tex: THREE.CanvasTexture, radius: number): THREE.Mesh {
  const geo = new THREE.CircleGeometry(radius, 14);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.85 });
  const m = new THREE.Mesh(geo, mat);
  m.position.y = 0.025;
  return m;
}

/** Concrete utility pole with painted white lower half (exact real Luchesa photo image_3c716df1.png!) */
function addLampPost(
  parent: THREE.Group,
  x: number,
  z: number,
  height: number,
  warm: boolean,
  addLight: boolean,
  flickerList: BuiltChapterScene['flickerLights'],
  phase: number,
  whiteBase = false,
  mintGlobe = false,
) {
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x26292d, roughness: 0.88, metalness: 0.25 });
  const baseMat = new THREE.MeshStandardMaterial({ color: whiteBase ? 0x8d8b84 : 0x1a1c1f, roughness: 0.94 });
  const colorHex = mintGlobe ? 0xc2f2d8 : warm ? 0xe09142 : 0xc0d2e0;
  const g = new THREE.Group();
  g.position.set(x, 0, z);

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, whiteBase ? 1.85 : 0.6, 7), baseMat);
  base.position.y = whiteBase ? 0.92 : 0.3;
  g.add(base);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.095, height, 7), poleMat);
  pole.position.y = height * 0.5;
  g.add(pole);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.07, 0.07), poleMat);
  arm.position.set(0.45, height - 0.14, 0);
  g.add(arm);

  const bulbGeo = mintGlobe ? new THREE.SphereGeometry(0.2, 10, 8) : new THREE.BoxGeometry(0.32, 0.08, 0.18);
  const bulb = new THREE.Mesh(bulbGeo, new THREE.MeshBasicMaterial({ color: colorHex }));
  bulb.position.set(0.88, height - 0.22, 0);
  g.add(bulb);

  if (addLight) {
    const intensity = mintGlobe ? 14 : warm ? 15 : 12;
    const light = new THREE.PointLight(colorHex, intensity, 26, 1.65);
    light.position.set(0.88, height - 0.45, 0);
    g.add(light);
    flickerList.push({ light, bulb, baseIntensity: intensity, phase });
  }
  parent.add(g);
}

function addOverheadWires(parent: THREE.Group, x1: number, z1: number, x2: number, z2: number, y: number, sag = 0.85) {
  const mat = new THREE.MeshBasicMaterial({ color: 0x070809 });
  const curve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(x1, y, z1),
    new THREE.Vector3((x1 + x2) * 0.5, y - sag, (z1 + z2) * 0.5),
    new THREE.Vector3(x2, y, z2),
  );
  parent.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.025, 4, false), mat));
}

/**
 * Gritty Cry of Fear underpass / corridor (combining user refs #1 + 0a5cb909...jpg!):
 * - Deep-bumped olive ceramic tiles + black graffiti + popcorn ceiling
 * - Round frosted wall globe sconces casting harsh gritty dropoff
 * - Glowing emerald-green «ВЫХОД →» sign above dark doorway
 * - Crumpled dirty newspapers & black tied garbage bags on floor
 */
function buildDarkTiledTunnel(
  parent: THREE.Group,
  tex: ProceduralTextures,
  x: number,
  startZ: number,
  length: number,
  flickerList: BuiltChapterScene['flickerLights'],
) {
  const tg = new THREE.Group();
  const width = 6.4;
  const height = 3.55;
  const midZ = startZ - length * 0.5;

  const wallMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.tunnelTile,
    bumpMap: tex.bumpTile,
    bumpScale: 0.28,
    roughness: 0.72,
    metalness: 0.08,
  });
  const grafMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.tunnelTileGraffiti,
    bumpMap: tex.bumpTile,
    bumpScale: 0.28,
    roughness: 0.75,
    metalness: 0.05,
  });
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.tunnelFloor,
    bumpMap: tex.bumpStucco,
    bumpScale: 0.2,
    roughness: 0.68,
    metalness: 0.1,
  });
  const ceilMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.popcornCeiling,
    bumpMap: tex.bumpStucco,
    bumpScale: 0.42,
    roughness: 0.96,
  });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x181a19, roughness: 0.65, metalness: 0.7 });

  const portalMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.stuccoWall,
    bumpMap: tex.bumpStucco,
    bumpScale: 0.35,
    roughness: 0.95,
  });
  const portalL = new THREE.Mesh(new THREE.BoxGeometry(28, 6.2, 1.8), portalMat);
  portalL.position.set(x - width * 0.5 - 14, 3.1, startZ + 0.3);
  const portalR = new THREE.Mesh(new THREE.BoxGeometry(28, 6.2, 1.8), portalMat);
  portalR.position.set(x + width * 0.5 + 14, 3.1, startZ + 0.3);
  const portalTop = new THREE.Mesh(new THREE.BoxGeometry(width + 2.4, 2.7, 1.8), portalMat);
  portalTop.position.set(x, height + 1.35, startZ + 0.3);
  tg.add(portalL, portalR, portalTop);

  const wallL = new THREE.Mesh(new THREE.BoxGeometry(0.4, height, length), wallMat);
  wallL.position.set(x - width * 0.5, height * 0.5, midZ);
  const wallR = new THREE.Mesh(new THREE.BoxGeometry(0.4, height, length), grafMat);
  wallR.position.set(x + width * 0.5, height * 0.5, midZ);

  const endWall = new THREE.Mesh(new THREE.BoxGeometry(width + 0.8, height + 0.2, 0.5), grafMat);
  endWall.position.set(x, height * 0.5, startZ - length);

  // Pitch-dark doorway recess & glowing green «ВЫХОД →» sign (exact 0a5cb909...jpg!)
  const doorRecess = new THREE.Mesh(
    new THREE.BoxGeometry(2.1, 2.6, 0.2),
    new THREE.MeshBasicMaterial({ color: 0x030404 }),
  );
  doorRecess.position.set(x, 1.3, startZ - length + 0.3);
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(2.45, 2.8, 0.14), darkMetal);
  doorFrame.position.set(x, 1.4, startZ - length + 0.25);
  const exitBoard = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 0.44),
    new THREE.MeshBasicMaterial({ map: tex.exitSign }),
  );
  exitBoard.position.set(x, 2.98, startZ - length + 0.36);
  const exitLight = new THREE.PointLight(0x28d66d, 9, 10, 1.8);
  exitLight.position.set(x, 2.85, startZ - length + 1.1);
  tg.add(doorFrame, doorRecess, exitBoard, exitLight);

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(width + 0.4, length + 0.8), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(x, 0.04, midZ);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(width + 0.4, length + 0.8), ceilMat);
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(x, height, midZ);

  const duct = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, length * 0.82, 8), darkMetal);
  duct.rotation.x = Math.PI / 2;
  duct.position.set(x - width * 0.5 + 0.38, height - 0.38, midZ + 1);
  tg.add(wallL, wallR, endWall, floor, ceil, duct);

  // Wall-mounted municipal trash bin (user ref #1)
  const binMat = new THREE.MeshStandardMaterial({ color: 0x5c605e, roughness: 0.86 });
  const binBody = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.72, 0.46), binMat);
  binBody.position.set(x - width * 0.5 + 0.42, 0.92, startZ - 4.8);
  const binHood = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.24, 0.48), new THREE.MeshStandardMaterial({ color: 0x224849, roughness: 0.75 }));
  binHood.position.set(x - width * 0.5 + 0.42, 1.38, startZ - 4.8);
  const binPost = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.65, 0.08), binMat);
  binPost.position.set(x - width * 0.5 + 0.38, 0.35, startZ - 4.8);
  tg.add(binBody, binHood, binPost);

  // Black tied garbage bags huddled against end wall (exact 0a5cb909...jpg!)
  const bagMat = new THREE.MeshStandardMaterial({ color: 0x111214, roughness: 0.42, metalness: 0.15 });
  for (const [bx, bz, bs] of [[x + 1.55, startZ - length + 0.9, 1.0], [x + 2.25, startZ - length + 1.25, 0.82]]) {
    const bag = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45 * bs, 1), bagMat);
    bag.scale.set(1.0, 1.25, 0.95);
    bag.position.set(bx, 0.44 * bs, bz);
    tg.add(bag);
  }

  // Scattered crumpled dirty newspapers & cardboard sheets on damp floor (0a5cb909...jpg!)
  const paperMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex.newspaper, roughness: 0.95, side: THREE.DoubleSide });
  for (let i = 0; i < 6; i++) {
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.74), paperMat);
    sheet.rotation.x = -Math.PI / 2;
    sheet.rotation.z = (i * 1.15) % Math.PI;
    sheet.position.set(x + (Math.sin(i * 2.4) * 2.1), 0.055 + i * 0.002, startZ - 3.0 - i * 2.8);
    tg.add(sheet);
  }
  const board = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.03, 1.9), new THREE.MeshStandardMaterial({ color: 0x4f4331, roughness: 0.96 }));
  board.position.set(x + 1.5, 0.058, startZ - 8.5);
  board.rotation.y = 0.22;
  tg.add(board);

  // Frosted white globe bulkhead wall sconces (matching 0a5cb909...jpg!)
  const lampPositions: [number, number][] = [
    [x + width * 0.5 - 0.26, startZ - 4.0],
    [x + width * 0.5 - 0.26, startZ - 10.5],
    [x + width * 0.5 - 0.26, startZ - 16.5],
    [x - width * 0.5 + 0.26, startZ - 7.5],
  ];
  lampPositions.forEach(([lx, lz], i) => {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.12, 8), darkMetal);
    base.rotation.z = Math.PI / 2;
    base.position.set(lx, 2.38, lz);
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xeef2e0 }),
    );
    bulb.position.set(lx + (lx > x ? -0.14 : 0.14), 2.38, lz);
    tg.add(base, bulb);
    if (i < 3) {
      const pt = new THREE.PointLight(0xe4e8d2, 11.5, 13.5, 1.65);
      pt.position.set(lx + (lx > x ? -0.45 : 0.45), 2.32, lz);
      tg.add(pt);
      flickerList.push({ light: pt, bulb, baseIntensity: 11.5, phase: i * 1.9 + 0.4 });
    }
  });

  parent.add(tg);
}

/**
 * Real Cry of Fear forest trees using layered alpha-cutout spruce branch planes
 * and bare autumn birch/aspen twigs (ZERO flat cardboard cones!!).
 */
function addDenseForest(parent: THREE.Group, tex: ProceduralTextures, positions: [number, number, number][]) {
  const trunkGeo = new THREE.CylinderGeometry(0.16, 0.28, 7.6, 7);
  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.barkDark,
    bumpMap: tex.bumpBark,
    bumpScale: 0.35,
    roughness: 0.96,
  });

  const spruceMat = new THREE.MeshStandardMaterial({
    color: 0xb6c4b0,
    map: tex.spruceBranch,
    alphaTest: 0.28,
    side: THREE.DoubleSide,
    roughness: 0.92,
  });
  const twigMat = new THREE.MeshStandardMaterial({
    color: 0xa69b86,
    map: tex.autumnTwigBranch,
    alphaTest: 0.25,
    side: THREE.DoubleSide,
    roughness: 0.95,
  });

  const cardGeo = new THREE.PlaneGeometry(4.6, 4.4);
  const twigGeo = new THREE.PlaneGeometry(4.4, 5.2);

  for (let i = 0; i < positions.length; i++) {
    const [x, z, sc] = positions[i];
    const isAutumn = i % 3 === 0;
    const tg = new THREE.Group();
    tg.position.set(x, 0, z);
    tg.rotation.y = (i * 2.37) % (Math.PI * 2);

    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.scale.set(sc, sc * (isAutumn ? 1.05 : 1.15), sc);
    trunk.position.y = 3.6 * sc;
    tg.add(trunk);

    if (isAutumn) {
      for (let a = 0; a < 3; a++) {
        const card = new THREE.Mesh(twigGeo, twigMat);
        card.rotation.y = (a / 3) * Math.PI;
        card.position.y = 6.2 * sc;
        card.scale.setScalar(sc);
        tg.add(card);
      }
    } else {
      // 3 crossed vertical spruce tiers + 1 angled outer branch ring matching 1c93ed8e...jpg!
      for (let tier = 0; tier < 3; tier++) {
        const tScale = sc * (1.28 - tier * 0.26);
        const ty = (3.4 + tier * 2.1) * sc;
        for (let a = 0; a < 3; a++) {
          const card = new THREE.Mesh(cardGeo, spruceMat);
          card.rotation.y = (a / 3) * Math.PI + tier * 0.45;
          card.position.y = ty;
          card.scale.setScalar(tScale);
          tg.add(card);
        }
      }
    }
    parent.add(tg);
  }
}

export function buildChapterWorld(
  scene: THREE.Scene,
  chapter: ChapterDef,
  tex: ProceduralTextures,
  isSoftwareGl: boolean,
): BuiltChapterScene {
  const root = new THREE.Group();
  const doorVisuals = new Map<string, DoorVisual>();
  const pickupMeshes = new Map<string, THREE.Object3D>();
  const noteMeshes = new Map<string, THREE.Object3D>();
  const flickerLights: BuiltChapterScene['flickerLights'] = [];
  const waterMeshes: THREE.Mesh[] = [];
  let beaconLight: THREE.PointLight | undefined;
  let flameMesh: THREE.Mesh | undefined;
  let semaphoreLight: THREE.Mesh | undefined;

  // Pitch-dark Cry of Fear atmosphere (sharp flashlight contrast!)
  scene.background = new THREE.Color(chapter.fogHex);
  scene.fog = new THREE.FogExp2(chapter.fogHex, chapter.fogDensity);

  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(155, 22, 14),
    new THREE.MeshBasicMaterial({ map: tex.stormSky, side: THREE.BackSide, fog: false }),
  );
  skyDome.position.y = -8;
  root.add(skyDome);

  const asphaltMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.asphaltWet,
    bumpMap: tex.bumpStucco,
    bumpScale: 0.22,
    roughness: 0.65,
    metalness: 0.1,
  });
  const cobbleMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.cobbleDark,
    bumpMap: tex.bumpCobble,
    bumpScale: 0.36,
    roughness: 0.68,
    metalness: 0.08,
  });
  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.concreteGrime,
    bumpMap: tex.bumpStucco,
    bumpScale: 0.26,
    roughness: 0.92,
  });
  const rustMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex.rustHeavy, roughness: 0.86, metalness: 0.45 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x16181a, roughness: 0.55, metalness: 0.75 });
  const waterMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex.waterBlack, roughness: 0.14, metalness: 0.58 });

  // High-frequency Cry of Fear forest dirt & mud outer ground
  const outerGround = new THREE.Mesh(
    new THREE.PlaneGeometry(240, 240),
    new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex.forestDirt, bumpMap: tex.bumpBallast, bumpScale: 0.26, roughness: 0.96 }),
  );
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.y = -0.05;
  root.add(outerGround);

  // =========================================================================
  // CHAPTER 1: СТАНЦИЯ ЛУЧЁСА (rebuilt using user's actual photo image_3c716df1.png!)
  // =========================================================================
  if (chapter.id === 'luchesa') {
    const g = new THREE.Group();

    const ballast = new THREE.Mesh(
      new THREE.PlaneGeometry(34, 98),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: tex.ballastDark,
        bumpMap: tex.bumpBallast,
        bumpScale: 0.42,
        roughness: 0.96,
      }),
    );
    ballast.rotation.x = -Math.PI / 2;
    ballast.position.set(4, 0, 8);
    g.add(ballast);

    const platform = new THREE.Mesh(new THREE.BoxGeometry(14, 0.28, 66), concreteMat);
    platform.position.set(-10, -0.05, 16);
    g.add(platform);

    const yellowLine = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.02, 65),
      new THREE.MeshStandardMaterial({ color: 0x7a6822, roughness: 0.85 }),
    );
    yellowLine.position.set(-3.3, 0.1, 16);
    g.add(yellowLine);

    // Blue corrugated barrier & dark wrought-iron fence on left side (image_3c716df1.png!)
    const blueBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 1.25, 22),
      new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex.blueBarrier, roughness: 0.65, metalness: 0.35 }),
    );
    blueBar.position.set(-15.5, 0.72, 34);
    g.add(blueBar);
    for (let z = 34; z >= 2; z -= 2.4) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.15, 0.08), darkMetal);
      post.position.set(-3.15, 0.65, z);
      g.add(post);
    }
    const railTop = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 32), darkMetal);
    railTop.position.set(-3.15, 1.18, 18);
    g.add(railTop);

    // Main Luchesa yellow pavilion & dark blue vaulted canopy
    const yellowMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex.yellowSidingGrime, bumpMap: tex.bumpStucco, bumpScale: 0.16, roughness: 0.85 });
    const bluePolyMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: tex.bluePolyDark,
      roughness: 0.5,
      metalness: 0.15,
      envMapIntensity: 0.35,
      transparent: true,
      opacity: 0.94,
      side: THREE.DoubleSide,
    });

    const pav = new THREE.Mesh(new THREE.BoxGeometry(8.0, 4.3, 22.0), yellowMat);
    pav.position.set(-11.5, 2.15, 23);
    g.add(pav);

    const fascia = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.32, 22.4), new THREE.MeshStandardMaterial({ color: 0x132642, roughness: 0.6 }));
    fascia.position.set(-11.5, 4.35, 23);
    g.add(fascia);

    for (let i = 0; i < 5; i++) {
      const mini = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.65, 8.2, 12, 1, true, 0, Math.PI), bluePolyMat);
      mini.rotation.z = Math.PI / 2;
      mini.rotation.y = Math.PI / 2;
      mini.position.set(-11.5, 4.45, 14.5 + i * 4.2);
      g.add(mini);
    }

    const canopy = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.2, 24.5, 18, 1, true, 0, Math.PI), bluePolyMat);
    canopy.rotation.z = Math.PI / 2;
    canopy.rotation.y = Math.PI / 2;
    canopy.position.set(-6.0, 4.5, 23);
    g.add(canopy);
    const lip = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.3, 24.8), darkMetal);
    lip.position.set(-0.8, 4.5, 23);
    g.add(lip);

    for (const cz of [11.5, 17.5, 23.5, 29.5, 34.5]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 4.6, 8), darkMetal);
      col.position.set(-3.2, 2.3, cz);
      g.add(col);
      const rib = new THREE.Mesh(new THREE.TorusGeometry(5.2, 0.09, 6, 16, Math.PI), darkMetal);
      rib.position.set(-6.0, 4.5, cz);
      g.add(rib);
    }

    for (const wz of [15.5, 19.2, 26.8, 30.6]) {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.45, 1.25), new THREE.MeshStandardMaterial({ color: 0x908e86, roughness: 0.78 }));
      frame.position.set(-7.48, 2.1, wz);
      const pane = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.22, 1.02), new THREE.MeshStandardMaterial({ color: 0x07090b, roughness: 0.25, metalness: 0.7 }));
      pane.position.set(-7.48, 2.1, wz);
      g.add(frame, pane);
    }
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.4, 1.45), new THREE.MeshStandardMaterial({ color: 0x162438, roughness: 0.65 }));
    door.position.set(-7.46, 1.2, 23.0);
    g.add(door);

    const sign = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.76, 5.4), new THREE.MeshBasicMaterial({ map: tex.stationSign }));
    sign.position.set(-7.42, 3.85, 22.8);
    g.add(sign);

    const clock = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.6, 1.55), new THREE.MeshBasicMaterial({ map: tex.ledClock0314 }));
    clock.position.set(-7.4, 3.15, 28.4);
    g.add(clock);
    const clockLight = new THREE.PointLight(0xe6201a, 7.5, 12, 1.75);
    clockLight.position.set(-6.6, 3.1, 28.4);
    g.add(clockLight);

    const kiosk = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.0, 1.4), new THREE.MeshStandardMaterial({ color: 0x173157, roughness: 0.55 }));
    kiosk.position.set(-6.5, 1.0, 19.0);
    g.add(kiosk);

    // Three parallel railway tracks with dark sleepers & crisp rails
    const sGeo = new THREE.BoxGeometry(2.45, 0.12, 0.26);
    const sMat = new THREE.MeshStandardMaterial({ color: 0x261f18, bumpMap: tex.bumpBark, bumpScale: 0.22, roughness: 0.96 });
    const sCount = 105 * 3;
    const sleepers = new THREE.InstancedMesh(sGeo, sMat, sCount);
    const dummy = new THREE.Object3D();
    let idx = 0;
    for (const tx of [1.5, 6.2, 11.4]) {
      for (let i = 0; i < 105; i++) {
        dummy.position.set(tx, 0.06, -34 + i * 0.82);
        dummy.rotation.set(0, (Math.random() - 0.5) * 0.03, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        sleepers.setMatrixAt(idx++, dummy.matrix);
      }
      for (const ro of [-0.76, 0.76]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, 90), new THREE.MeshStandardMaterial({ color: 0x5d6166, roughness: 0.36, metalness: 0.88 }));
        rail.position.set(tx + ro, 0.16, 10);
        g.add(rail);
      }
    }
    sleepers.computeBoundingSphere();
    g.add(sleepers);

    // Iconic YELLOW horizontal-ribbed railway post booth with dark hipped slate roof (exact image_3c716df1.png!)
    const boothGroup = new THREE.Group();
    boothGroup.position.set(17.2, 0, 11.5);
    const boothBody = new THREE.Mesh(
      new THREE.BoxGeometry(4.6, 3.1, 4.6),
      new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex.yellowBoothSiding, bumpMap: tex.bumpStucco, bumpScale: 0.14, roughness: 0.76 }),
    );
    boothBody.position.y = 1.55;
    const boothRoof = new THREE.Mesh(
      new THREE.ConeGeometry(3.85, 1.85, 4),
      new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex.slateRoofDark, roughness: 0.6, metalness: 0.25 }),
    );
    boothRoof.rotation.y = Math.PI / 4;
    boothRoof.position.y = 4.02;
    const bWinFrame = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.25, 1.15), new THREE.MeshStandardMaterial({ color: 0xcbcac4, roughness: 0.72 }));
    bWinFrame.position.set(-2.3, 1.75, 0);
    const bWinGlass = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.0, 0.92), new THREE.MeshStandardMaterial({ color: 0x0a0d10, roughness: 0.25 }));
    bWinGlass.position.set(-2.3, 1.75, 0);
    boothGroup.add(boothBody, boothRoof, bWinFrame, bWinGlass);
    g.add(boothGroup);

    // Tall red-and-white striped telecom cell tower rising behind the yellow booth (exact image_3c716df1.png!)
    const towerX = 21.5;
    const towerZ = -1.5;
    for (let seg = 0; seg < 10; seg++) {
      const mat = new THREE.MeshStandardMaterial({ color: seg % 2 === 0 ? 0xa32620 : 0xcbc9c2, roughness: 0.65, metalness: 0.45 });
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.45 - seg * 0.025, 0.48 - seg * 0.025, 3.2, 6), mat);
      cyl.position.set(towerX, 1.6 + seg * 3.2, towerZ);
      g.add(cyl);
    }
    const beaconRed = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff221c }));
    beaconRed.position.set(towerX, 33.8, towerZ);
    g.add(beaconRed);

    // Grey railway relay cabinets between tracks (exact image_3c716df1.png!)
    const cabMat = new THREE.MeshStandardMaterial({ color: 0x62666b, roughness: 0.78, metalness: 0.35 });
    for (const [cx, cz] of [[13.2, 19.5], [13.2, 14.5], [13.6, 4.0]]) {
      const cab = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.65, 0.65), cabMat);
      cab.position.set(cx, 0.85, cz);
      g.add(cab);
    }

    // Multi-head grey 3-round-hood railway signal mast on right track edge (exact image_3c716df1.png!)
    const semPole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 6.8, 7), new THREE.MeshStandardMaterial({ color: 0x707478, roughness: 0.6 }));
    semPole.position.set(14.5, 3.4, 24.5);
    g.add(semPole);
    for (let h = 0; h < 3; h++) {
      const hood = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.55, 8), darkMetal);
      hood.rotation.x = Math.PI / 2;
      hood.position.set(14.15, 6.1 - h * 0.9, 24.5);
      g.add(hood);
    }
    semaphoreLight = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff241c }));
    semaphoreLight.position.set(14.15, 6.1, 24.78);
    g.add(semaphoreLight);

    // Rusted Soviet freight wagons along tracks
    const addWagon = (wx: number, wz: number) => {
      const wg = new THREE.Group();
      wg.position.set(wx, 0, wz);
      const b = new THREE.Mesh(new THREE.BoxGeometry(2.75, 2.9, 13.8), rustMat);
      b.position.y = 2.2;
      const rf = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.28, 14.0), darkMetal);
      rf.position.y = 3.7;
      const ch = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.55, 13.6), darkMetal);
      ch.position.y = 0.65;
      wg.add(b, rf, ch);
      g.add(wg);
    };
    addWagon(-12.0, 41.5);
    addWagon(9.7, -5.5);
    addWagon(-12.0, -14.5);

    // Post ЭЦ brick dispatch building (east side)
    const ec = new THREE.Mesh(new THREE.BoxGeometry(7.5, 4.0, 11.0), concreteMat);
    ec.position.set(19.2, 2.0, -19.5);
    g.add(ec);

    // Distant panel apartment blocks peeking over the far trees (exact image_3c716df1.png!)
    const distPanel = new THREE.Mesh(
      new THREE.BoxGeometry(26, 15, 8),
      new THREE.MeshStandardMaterial({ color: 0x62666b, map: tex.panelWallDark, roughness: 0.94 }),
    );
    distPanel.position.set(22, 7.5, -28);
    g.add(distPanel);

    // Overhead sagging cables
    for (let z = 34; z >= -34; z -= 17) {
      addOverheadWires(g, -3.5, z, 15.5, z, 6.4, 0.72);
      addOverheadWires(g, 1.5, z, 1.5, z - 17, 6.2, 0.45);
      addOverheadWires(g, 6.2, z, 6.2, z - 17, 6.2, 0.45);
    }

    // Real alpha-cutout Cry of Fear spruce & bare autumn birch forest
    const trees: [number, number, number][] = [];
    for (let i = 0; i < 64; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const x = side * (21.5 + (i % 4) * 2.8 + Math.random() * 2.2);
      const z = -34 + Math.random() * 82;
      if (side === 1 && z > -27 && z < -11 && x < 24.5) continue;
      if (side === 1 && z > 6 && z < 16 && x < 22) continue;
      trees.push([x, z, 0.95 + Math.random() * 0.45]);
    }
    addDenseForest(g, tex, trees);

    // Concrete poles with painted white bases!
    addLampPost(g, -3.4, 30.0, 6.2, true, true, flickerLights, 0.4, true);
    addLampPost(g, 4.0, 8.0, 6.2, false, true, flickerLights, 2.2, true, true);
    addLampPost(g, -3.4, -18.0, 6.2, false, true, flickerLights, 4.1, true);
    addLampPost(g, 14.0, -14.0, 5.8, true, false, flickerLights, 1.1, true);

    root.add(g);
  }

  // =========================================================================
  // CHAPTER 2: ПЛОЩАДЬ ПОБЕДЫ «ТРИ ШТЫКА»
  // =========================================================================
  if (chapter.id === 'tri_shtyka') {
    const g = new THREE.Group();

    const plaza = new THREE.Mesh(new THREE.PlaneGeometry(80, 108), asphaltMat);
    plaza.rotation.x = -Math.PI / 2;
    plaza.position.set(0, 0.01, 4);
    g.add(plaza);

    const zebra = new THREE.Mesh(new THREE.PlaneGeometry(14, 5.4), new THREE.MeshStandardMaterial({ map: tex.crosswalk, roughness: 0.72 }));
    zebra.rotation.x = -Math.PI / 2;
    zebra.position.set(0, 0.03, 35);
    g.add(zebra);

    const panelMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex.panelWallDark, bumpMap: tex.bumpStucco, bumpScale: 0.25, roughness: 0.92 });
    const addBlock = (bx: number, bz: number, bw: number, bh: number, bd: number) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), panelMat);
      b.position.set(bx, bh * 0.5, bz);
      g.add(b);
    };
    addBlock(-28.5, 7, 9, 22, 42);
    addBlock(28.5, 3, 9, 22, 42);
    addBlock(-27.5, -29, 11, 18, 18);
    addBlock(27.5, -30, 11, 18, 16);

    const ped1 = new THREE.Mesh(new THREE.CylinderGeometry(5.8, 6.4, 1.8, 12), concreteMat);
    ped1.position.set(0, 0.9, -10.5);
    const ped2 = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 5.4, 1.6, 12), concreteMat);
    ped2.position.set(0, 2.5, -10.5);
    g.add(ped1, ped2);

    const obGeo = new THREE.CylinderGeometry(0.22, 1.65, 32, 4);
    const obMat = new THREE.MeshStandardMaterial({ color: 0x52565a, map: tex.concreteGrime, bumpMap: tex.bumpStucco, bumpScale: 0.3, roughness: 0.88, metalness: 0.14 });
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + Math.PI / 6;
      const ob = new THREE.Mesh(obGeo, obMat);
      ob.position.set(Math.cos(a) * 2.2, 18.0, -10.5 + Math.sin(a) * 2.2);
      ob.rotation.y = a + Math.PI / 4;
      ob.rotation.z = Math.cos(a) * 0.04;
      ob.rotation.x = -Math.sin(a) * 0.04;
      g.add(ob);
    }

    const star = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.6, 0.3, 5), darkMetal);
    star.position.set(0, 0.18, -4.2);
    g.add(star);
    flameMesh = new THREE.Mesh(new THREE.ConeGeometry(0.36, 1.1, 6), new THREE.MeshBasicMaterial({ color: 0xf08224 }));
    flameMesh.position.set(0, 0.72, -4.2);
    g.add(flameMesh);
    const fLight = new THREE.PointLight(0xe0701e, 18, 28, 1.5);
    fLight.position.set(0, 1.4, -4.2);
    g.add(fLight);

    for (const px of [-13.0, 13.0]) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(11.0, 0.6, 28.0), concreteMat);
      curb.position.set(px, 0.3, 12.0);
      const wat = new THREE.Mesh(new THREE.PlaneGeometry(9.8, 26.8), waterMat);
      wat.rotation.x = -Math.PI / 2;
      wat.position.set(px, 0.62, 12.0);
      waterMeshes.push(wat);
      g.add(curb, wat);
    }

    const tailL = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 6), new THREE.MeshBasicMaterial({ color: 0xd92020 }));
    const tailR = tailL.clone();
    tailL.position.set(-19.5, 0.9, -28);
    tailR.position.set(-18.2, 0.9, -28);
    g.add(tailL, tailR);

    for (let z = 32; z >= -26; z -= 19) {
      addOverheadWires(g, -24, z, 24, z, 7.6, 1.1);
    }
    addOverheadWires(g, -2.2, 38, -2.2, -38, 7.1, 0.5);
    addOverheadWires(g, 2.2, 38, 2.2, -38, 7.1, 0.5);

    addLampPost(g, -6.2, 28, 6.8, true, true, flickerLights, 0.7, false, true);
    addLampPost(g, 6.2, 8, 6.8, true, true, flickerLights, 2.4);
    addLampPost(g, -6.2, -26, 6.8, false, true, flickerLights, 4.0, false, true);

    root.add(g);
  }

  // =========================================================================
  // CHAPTER 3: ВИТЕБСКАЯ РАТУША (matching cf0341fd...jpg mint globe lamps + grime cobble!)
  // =========================================================================
  if (chapter.id === 'ratusha') {
    const g = new THREE.Group();

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(76, 102), cobbleMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, 0.01, 2);
    g.add(ground);

    const ratMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex.ratushaWallDark, bumpMap: tex.bumpStucco, bumpScale: 0.28, roughness: 0.88 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex.whiteStuccoDark, bumpMap: tex.bumpStucco, bumpScale: 0.28, roughness: 0.88 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex.slateRoofDark, roughness: 0.65, metalness: 0.35 });

    const ratBody = new THREE.Mesh(new THREE.BoxGeometry(17.5, 11.5, 34), ratMat);
    ratBody.position.set(-18.2, 5.75, -3);
    g.add(ratBody);
    const ratRoof = new THREE.Mesh(new THREE.ConeGeometry(14.5, 4.5, 4), roofMat);
    ratRoof.rotation.y = Math.PI / 4;
    ratRoof.position.set(-18.2, 13.7, -3);
    g.add(ratRoof);

    const t1 = new THREE.Mesh(new THREE.BoxGeometry(6.2, 7.5, 6.2), ratMat);
    t1.position.set(-12.8, 15.0, -3);
    const t2 = new THREE.Mesh(new THREE.BoxGeometry(4.6, 5.6, 4.6), whiteMat);
    t2.position.set(-12.8, 21.5, -3);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(2.4, 10, 8), roofMat);
    dome.scale.set(1, 0.82, 1);
    dome.position.set(-12.8, 25.0, -3);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.32, 4.6, 6), new THREE.MeshStandardMaterial({ color: 0x8d722c, roughness: 0.35, metalness: 0.82 }));
    spire.position.set(-12.8, 28.5, -3);
    g.add(t1, t2, dome, spire);

    const dialGeo = new THREE.CircleGeometry(1.35, 16);
    const dialMat = new THREE.MeshBasicMaterial({ map: tex.ratushaClockDial });
    const dE = new THREE.Mesh(dialGeo, dialMat);
    dE.rotation.y = Math.PI / 2;
    dE.position.set(-10.48, 21.8, -3);
    const dS = new THREE.Mesh(dialGeo, dialMat);
    dS.position.set(-12.8, 21.8, -0.68);
    g.add(dE, dS);

    const eastH = new THREE.Mesh(new THREE.BoxGeometry(17.5, 10.5, 30), whiteMat);
    eastH.position.set(20.2, 5.25, 1);
    const wingW = new THREE.Mesh(new THREE.BoxGeometry(17, 9.5, 14), ratMat);
    wingW.position.set(-20.5, 4.75, -31);
    const wingE = new THREE.Mesh(new THREE.BoxGeometry(17, 9.5, 14), whiteMat);
    wingE.position.set(20.5, 4.75, -31);
    g.add(eastH, wingW, wingE);

    const obBase = new THREE.Mesh(new THREE.BoxGeometry(4.0, 1.4, 4.0), concreteMat);
    obBase.position.set(0, 0.7, -17.5);
    const obShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.95, 15.0, 4), concreteMat);
    obShaft.position.set(0, 8.8, -17.5);
    obShaft.rotation.y = Math.PI / 4;
    g.add(obBase, obShaft);

    const planter = new THREE.Mesh(new THREE.BoxGeometry(4.0, 1.1, 4.0), concreteMat);
    planter.position.set(4.0, 0.55, 3.5);
    g.add(planter);

    const kpBox = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.7, 0.35), darkMetal);
    kpBox.position.set(4.0, 1.5, -38.4);
    const kpLed = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.14), new THREE.MeshBasicMaterial({ color: 0x3ed47e }));
    kpLed.position.set(4.0, 1.62, -38.2);
    g.add(kpBox, kpLed);

    addOverheadWires(g, -9.5, 14, 11.5, 14, 7.2, 0.8);
    addOverheadWires(g, -9.5, -14, 11.5, -14, 7.2, 0.8);
    addLampPost(g, -7.8, 22, 6.4, false, true, flickerLights, 0.6, false, true);
    addLampPost(g, 8.2, 4, 6.4, true, true, flickerLights, 2.7);
    addLampPost(g, -5.8, -28, 6.4, false, true, flickerLights, 4.4, false, true);

    root.add(g);
  }

  // =========================================================================
  // CHAPTER 4: СЛИЯНИЕ ДВИНЫ И ВИТЬБЫ / УСПЕНСКАЯ ГОРКА
  // =========================================================================
  if (chapter.id === 'dvina') {
    const g = new THREE.Group();

    const deck = new THREE.Mesh(new THREE.BoxGeometry(72, 0.35, 96), concreteMat);
    deck.position.set(0, -0.05, -2);
    g.add(deck);

    const dvina = new THREE.Mesh(new THREE.PlaneGeometry(200, 90), waterMat);
    dvina.rotation.x = -Math.PI / 2;
    dvina.position.set(0, -1.8, -94);
    waterMeshes.push(dvina);
    g.add(dvina);

    const wMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex.whiteStuccoDark, bumpMap: tex.bumpStucco, bumpScale: 0.25, roughness: 0.88 });
    const rMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex.slateRoofDark, roughness: 0.68 });
    const house = new THREE.Mesh(new THREE.BoxGeometry(16, 8, 24), wMat);
    house.position.set(-19, 4, 0);
    const hRoof = new THREE.Mesh(new THREE.ConeGeometry(13, 3.6, 4), rMat);
    hRoof.rotation.y = Math.PI / 4;
    hRoof.position.set(-19, 9.8, 0);
    g.add(house, hRoof);

    const hill = new THREE.Mesh(new THREE.CylinderGeometry(12, 18, 9, 10), new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex.forestDirt, bumpMap: tex.bumpBallast, bumpScale: 0.25, roughness: 0.96 }));
    hill.position.set(22, 4.0, -6);
    g.add(hill);
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xa68534, roughness: 0.32, metalness: 0.85 });
    const cath = new THREE.Mesh(new THREE.BoxGeometry(12, 11, 14), wMat);
    cath.position.set(22, 13.5, -6);
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.5, 5, 10), wMat);
    drum.position.set(22, 21.5, -6);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(2.7, 12, 10), goldMat);
    dome.position.set(22, 24.8, -6);
    g.add(cath, drum, dome);

    for (const tz of [-11, -1]) {
      const bt = new THREE.Mesh(new THREE.BoxGeometry(3.2, 16, 3.2), wMat);
      bt.position.set(17, 16, tz);
      const bd = new THREE.Mesh(new THREE.ConeGeometry(1.7, 4.2, 8), goldMat);
      bd.position.set(17, 26, tz);
      g.add(bt, bd);
    }

    const parW = new THREE.Mesh(new THREE.BoxGeometry(25, 1.3, 1.2), concreteMat);
    parW.position.set(-21, 0.65, -49);
    const parE = new THREE.Mesh(new THREE.BoxGeometry(25, 1.3, 1.2), concreteMat);
    parE.position.set(21, 0.65, -49);
    g.add(parW, parE);

    if (chapter.exitBeacon) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.4, 5.2, 8), darkMetal);
      post.position.set(chapter.exitBeacon.x, 2.6, chapter.exitBeacon.z);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.58, 12, 10), new THREE.MeshBasicMaterial({ color: 0xf4cf84 }));
      bulb.position.set(chapter.exitBeacon.x, 5.4, chapter.exitBeacon.z);
      beaconLight = new THREE.PointLight(0xe5b968, 30, 40, 1.3);
      beaconLight.position.set(chapter.exitBeacon.x, 5.5, chapter.exitBeacon.z);
      g.add(post, bulb, beaconLight);
    }

    addLampPost(g, -6.5, 22, 6.2, false, true, flickerLights, 0.5, false, true);
    addLampPost(g, 6.5, -4, 6.2, true, true, flickerLights, 2.1);
    addLampPost(g, -6.5, -28, 6.2, false, true, flickerLights, 3.8, false, true);

    root.add(g);
  }

  if (chapter.tunnelMouth) {
    buildDarkTiledTunnel(root, tex, chapter.tunnelMouth.x, chapter.tunnelMouth.z, chapter.tunnelMouth.length, flickerLights);
  }

  for (const door of chapter.doors) {
    const dg = new THREE.Group();
    dg.position.set(door.x, 0, door.z);
    const leafW = door.width * 0.5;
    const makeLeaf = (side: -1 | 1): THREE.Group => {
      const pivot = new THREE.Group();
      pivot.position.set(side * leafW, 0, 0);
      for (let b = 0; b < 5; b++) {
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 3.4, 6), rustMat);
        bar.position.set(-side * (0.35 + b * 0.62), 1.7, 0);
        pivot.add(bar);
      }
      const r1 = new THREE.Mesh(new THREE.BoxGeometry(leafW, 0.16, 0.16), darkMetal);
      r1.position.set(-side * leafW * 0.5, 3.2, 0);
      const r2 = new THREE.Mesh(new THREE.BoxGeometry(leafW, 0.14, 0.16), darkMetal);
      r2.position.set(-side * leafW * 0.5, 1.35, 0);
      pivot.add(r1, r2);
      return pivot;
    };
    const leftLeaf = makeLeaf(-1);
    const rightLeaf = makeLeaf(1);
    dg.add(leftLeaf, rightLeaf);
    root.add(dg);
    doorVisuals.set(door.id, { id: door.id, leftLeaf, rightLeaf, openProgress: 0 });
  }

  for (const pk of chapter.pickups) {
    const pg = new THREE.Group();
    pg.position.set(pk.x, 0, pk.z);
    pg.add(makeShadowDisc(tex.contactShadow, 0.55));
    const item = new THREE.Group();
    item.position.y = pk.y + 0.2;

    if (pk.kind === 'key') {
      const mat = new THREE.MeshStandardMaterial({ color: 0xcfa242, emissive: 0x5c400d, emissiveIntensity: 0.65, roughness: 0.28, metalness: 0.85 });
      const bow = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.05, 6, 12), mat);
      const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.06), mat);
      shaft.position.y = -0.24;
      const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.07, 0.06), mat);
      tooth.position.set(0.1, -0.38, 0);
      item.add(bow, shaft, tooth);
    } else if (pk.kind === 'pipe') {
      const pipeAs = new THREE.Group();
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.05, 1.2, 8), new THREE.MeshStandardMaterial({ color: 0x7a828a, roughness: 0.36, metalness: 0.86 }));
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.32, 8), new THREE.MeshStandardMaterial({ color: 0x4f1a1a, roughness: 0.85 }));
      grip.position.y = -0.44;
      pipeAs.add(bar, grip);
      pipeAs.rotation.z = Math.PI / 3;
      item.add(pipeAs);
    } else if (pk.kind === 'pistol') {
      const slide = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.09), new THREE.MeshStandardMaterial({ color: 0x2f333a, roughness: 0.35, metalness: 0.85 }));
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.24, 0.085), new THREE.MeshStandardMaterial({ color: 0x472415, roughness: 0.78 }));
      grip.position.set(-0.14, -0.14, 0);
      grip.rotation.z = -0.18;
      item.add(slide, grip);
    } else if (pk.kind === 'ammo') {
      item.add(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.24), new THREE.MeshStandardMaterial({ color: 0x52573f, emissive: 0x1d2015, emissiveIntensity: 0.35, roughness: 0.72 })));
    } else if (pk.kind === 'medkit') {
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.45, 8), new THREE.MeshStandardMaterial({ color: 0xbab6ae, roughness: 0.35 }));
      const liq = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.24, 8), new THREE.MeshStandardMaterial({ color: 0xa82424, emissive: 0x5e0f0f, emissiveIntensity: 0.65, roughness: 0.2 }));
      item.add(body, liq);
      item.rotation.z = Math.PI / 5;
    } else {
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.34, 10), new THREE.MeshStandardMaterial({ color: 0x20477d, emissive: 0x0e1f38, emissiveIntensity: 0.55, roughness: 0.4 }));
      item.add(cyl);
    }

    pg.add(item);
    root.add(pg);
    pickupMeshes.set(pk.id, pg);
  }

  for (const nt of chapter.notes) {
    const ng = new THREE.Group();
    ng.position.set(nt.x, 0, nt.z);
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, nt.y, 0.1), rustMat);
    post.position.y = nt.y * 0.5;
    const sheet = new THREE.Mesh(
      new THREE.BoxGeometry(0.54, 0.68, 0.05),
      new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex.newspaper, emissive: 0x2d261a, emissiveIntensity: 0.35, roughness: 0.92 }),
    );
    sheet.position.y = nt.y + 0.16;
    ng.add(post, sheet);
    root.add(ng);
    noteMeshes.set(nt.id, ng);
  }

  void isSoftwareGl;
  scene.add(root);

  return {
    root,
    doorVisuals,
    pickupMeshes,
    noteMeshes,
    flickerLights,
    beaconLight,
    flameMesh,
    waterMeshes,
    semaphoreLight,
    dispose: () => {
      scene.remove(root);
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).geometry) (obj as THREE.Mesh).geometry.dispose();
        const m = (obj as THREE.Mesh).material;
        if (Array.isArray(m)) m.forEach((mm) => mm.dispose());
        else if (m) m.dispose();
      });
    },
  };
}

/**
 * Unsettling Cry of Fear monsters modeled after user's refs 1c93ed8e...jpg & 0a5cb909...jpg:
 * - stalker: Pale bloody gown figure with long tangled black hair curtains, bare feet & knife!
 * - crawler: Skeletal ribcage quadruped with crimson eyes
 * - lantern: Tall draped silhouette with glowing sodium cage head
 */
export function buildDetailedEnemyVisual(
  id: string,
  kind: EnemyKind,
  tex: ProceduralTextures,
): EnemyVisual {
  const group = new THREE.Group();
  const body = new THREE.Group();
  const head = new THREE.Group();
  const leftArm = new THREE.Group();
  const rightArm = new THREE.Group();
  const leftLeg = new THREE.Group();
  const rightLeg = new THREE.Group();
  const materials: THREE.MeshStandardMaterial[] = [];
  const baseColors: THREE.Color[] = [];
  let telegraphLight: THREE.Mesh | undefined;

  const reg = (hex: number, map?: THREE.CanvasTexture, roughness = 0.85, metalness = 0.1): THREE.MeshStandardMaterial => {
    const m = new THREE.MeshStandardMaterial({
      color: hex,
      ...(map ? { map } : {}),
      roughness,
      metalness,
    });
    materials.push(m);
    baseColors.push(new THREE.Color(hex));
    return m;
  };

  group.add(makeShadowDisc(tex.contactShadow, kind === 'crawler' ? 0.68 : 0.78));

  if (kind === 'stalker') {
    // Cry of Fear bloody hospital-gown ghost woman holding a rusted knife!
    const flesh = reg(0xa89f96, tex.bloodFlesh, 0.92);
    const dress = reg(0xd4cfc7, tex.bloodyDress, 0.96);
    const hairMat = reg(0x090808, undefined, 0.98);
    const bladeMat = reg(0x6e757c, undefined, 0.34, 0.82);

    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.31, 1.02, 10), dress);
    skirt.position.set(0, 0.58, 0.02);
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.19, 0.68, 9), dress);
    torso.position.set(0, 1.28, 0.06);
    torso.rotation.x = 0.22;
    const shoulderCapL = new THREE.Mesh(new THREE.SphereGeometry(0.115, 7, 6), dress);
    shoulderCapL.position.set(-0.22, 1.52, 0.1);
    const shoulderCapR = shoulderCapL.clone();
    shoulderCapR.position.x = 0.22;
    body.add(skirt, torso, shoulderCapL, shoulderCapR);

    head.position.set(0, 1.69, 0.16);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.165, 9, 8), flesh);
    skull.scale.set(0.84, 1.12, 0.9);
    const scalp = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 7), hairMat);
    scalp.position.set(0, 0.06, -0.02);
    // Multi-layered tangled black hair framing face AND cascading down back (1c93ed8e...jpg!)
    for (let h = -3; h <= 3; h++) {
      const fLen = h === 0 ? 0.22 : 0.48 + Math.abs(h) * 0.05;
      const frontStrand = new THREE.Mesh(new THREE.BoxGeometry(0.054, fLen, 0.036), hairMat);
      frontStrand.position.set(h * 0.044, h === 0 ? -0.02 : -0.17, h === 0 ? 0.145 : 0.1);
      frontStrand.rotation.z = h * 0.06;
      head.add(frontStrand);

      const backStrand = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.64 + (3 - Math.abs(h)) * 0.07, 0.042), hairMat);
      backStrand.position.set(h * 0.046, -0.24, -0.13);
      backStrand.rotation.x = 0.1;
      head.add(backStrand);
    }
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x040303 });
    const eL = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 6), eyeMat);
    eL.position.set(-0.052, 0.01, 0.14);
    const eR = eL.clone(); eR.position.x = 0.052;
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.036, 0.02), eyeMat);
    mouth.position.set(0, -0.085, 0.135);
    head.add(skull, scalp, eL, eR, mouth);
    head.rotation.z = 0.2;
    head.rotation.x = 0.08;
    body.add(head);

    leftArm.position.set(-0.24, 1.5, 0.1);
    const lSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.066, 0.28, 7), dress);
    lSleeve.position.y = -0.12;
    const lu = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.044, 0.36, 6), flesh);
    lu.position.y = -0.28;
    const ll = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.03, 0.42, 6), flesh);
    ll.position.set(-0.02, -0.58, 0.1);
    ll.rotation.x = -0.35;
    leftArm.add(lSleeve, lu, ll);

    rightArm.position.set(0.24, 1.5, 0.1);
    const rSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.066, 0.28, 7), dress);
    rSleeve.position.y = -0.12;
    const ru = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.044, 0.36, 6), flesh);
    ru.position.y = -0.28;
    const rl = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.03, 0.42, 6), flesh);
    rl.position.set(0.02, -0.58, 0.12);
    rl.rotation.x = -0.38;
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.16, 0.046), hairMat);
    handle.position.set(0.02, -0.76, 0.22);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.36, 0.068), bladeMat);
    blade.position.set(0.02, -0.8, 0.38);
    blade.rotation.x = Math.PI * 0.42;
    rightArm.add(rSleeve, ru, rl, handle, blade);

    leftLeg.position.set(-0.1, 0.18, 0);
    const lf = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.12, 0.16), flesh);
    lf.position.y = -0.12;
    leftLeg.add(lf);
    rightLeg.position.set(0.1, 0.18, 0);
    const rf = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.12, 0.16), flesh);
    rf.position.y = -0.12;
    rightLeg.add(rf);

    body.add(leftArm, rightArm, leftLeg, rightLeg);
  } else if (kind === 'crawler') {
    const flesh = reg(0x9e8c82, tex.bloodFlesh, 0.8);
    const dark = reg(0x281e1c, undefined, 0.94);

    const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 1.1, 7), flesh);
    spine.rotation.x = Math.PI / 2 - 0.18;
    spine.position.set(0, 0.52, 0);
    body.add(spine);

    for (let r = -0.3; r <= 0.3; r += 0.2) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.032, 5, 10, Math.PI), flesh);
      rib.rotation.x = Math.PI;
      rib.position.set(0, 0.54, r);
      body.add(rib);
    }

    head.position.set(0, 0.64, 0.62);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.18, 7, 6), flesh);
    skull.scale.set(0.85, 0.95, 1.25);
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xcc2220 });
    const eL = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 6), eyeMat);
    eL.position.set(-0.07, 0.02, 0.18);
    const eR = eL.clone(); eR.position.x = 0.07;
    head.add(skull, eL, eR);
    body.add(head);

    const limbGeo = new THREE.CylinderGeometry(0.045, 0.028, 0.66, 6);
    leftArm.position.set(-0.28, 0.56, 0.42);
    const la = new THREE.Mesh(limbGeo, dark); la.position.y = -0.28; la.rotation.z = -0.22; leftArm.add(la);
    rightArm.position.set(0.28, 0.56, 0.42);
    const ra = new THREE.Mesh(limbGeo, dark); ra.position.y = -0.28; ra.rotation.z = 0.22; rightArm.add(ra);
    leftLeg.position.set(-0.26, 0.5, -0.4);
    const ll = new THREE.Mesh(limbGeo, dark); ll.position.y = -0.25; ll.rotation.z = -0.18; leftLeg.add(ll);
    rightLeg.position.set(0.26, 0.5, -0.4);
    const rl = new THREE.Mesh(limbGeo, dark); rl.position.y = -0.25; rl.rotation.z = 0.18; rightLeg.add(rl);

    body.add(leftArm, rightArm, leftLeg, rightLeg);
  } else {
    const robe = reg(0x16181c, undefined, 0.96);
    const cloak = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.52, 2.3, 8), robe);
    cloak.position.y = 1.2;
    body.add(cloak);

    head.position.set(0, 2.75, 0);
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.56, 0.46),
      new THREE.MeshStandardMaterial({ color: 0x3b3d40, wireframe: true, roughness: 0.5 }),
    );
    telegraphLight = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 8), new THREE.MeshBasicMaterial({ color: 0xd98a3b }));
    head.add(frame, telegraphLight);
    body.add(head);

    leftArm.position.set(-0.32, 2.1, 0);
    const la = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.032, 1.35, 6), robe);
    la.position.y = -0.65;
    leftArm.add(la);
    rightArm.position.set(0.32, 2.1, 0);
    const ra = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.032, 1.35, 6), robe);
    ra.position.y = -0.65;
    rightArm.add(ra);
    body.add(leftArm, rightArm);
  }

  group.add(body);
  return {
    id, kind, group, body, head, leftArm, rightArm, leftLeg, rightLeg, telegraphLight, materials, baseColors,
  };
}
