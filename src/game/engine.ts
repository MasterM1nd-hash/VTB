import * as THREE from 'three';
import type {
  ChapterDef,
  ChapterId,
  DoorDef,
  EndSnapshot,
  EnemyState,
  GameMode,
  HudPrompt,
  HudSnapshot,
  KeyId,
  NoteDef,
  PickupDef,
  PlayerState,
  SmsMessage,
} from './types';
import {
  CHAPTER_ORDER,
  ENEMY_SPECS,
  EYE_HEIGHT,
  KEY_LABELS,
  KEYPAD_CODE,
  PLAYER_RADIUS,
  WEAPON_STATS,
} from './types';
import { createChapterMap, getChapterMeta, STORY_SMS } from './maps';
import { createProceduralTextures, type ProceduralTextures } from './textures';
import {
  buildChapterWorld,
  buildDetailedEnemyVisual,
  type BuiltChapterScene,
  type EnemyVisual,
} from './sceneBuilder';
import { HorrorAudio } from './audio';
import {
  applyPlayerDamage,
  applyReload,
  canUnlockDoor,
  checkKeypadCode,
  clamp,
  countActiveTokens,
  dist2D,
  findMeleeTargets,
  getObjectiveForChapter,
  hasLineOfSight,
  hasReachedChapterExit,
  isInsideTunnelTrigger,
  MAX_ATTACK_TOKENS,
  moveWithCollisions,
  normalizeAngle,
  rayHitEnemy,
  useMedkit,
} from './rules';

const BEST_TIME_STORAGE_KEY = 'vitebsk_0314_best_time_v2';
const MAX_PARTICLES = 64;

interface ParticleSlot {
  active: boolean;
  life: number;
  maxLife: number;
  px: number;
  py: number;
  pz: number;
  vx: number;
  vy: number;
  vz: number;
  scale: number;
  color: THREE.Color;
}

interface ActiveBolt {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  life: number;
  damage: number;
}

function detectSoftwareGl(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (!ext) return false;
    const renderer = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
    return /swiftshader|llvmpipe|software|mesa offscreen|subzero/i.test(renderer);
  } catch {
    return false;
  }
}

export class VitebskGameEngine {
  private container: HTMLElement;
  private onHudUpdate: (snap: HudSnapshot) => void;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: ProceduralTextures;
  private audio = new HorrorAudio();

  private chapter: ChapterDef;
  private world: BuiltChapterScene | null = null;
  private enemies: EnemyState[] = [];
  private enemyVisuals = new Map<string, EnemyVisual>();
  private unlockedGateIds = new Set<string>();
  private collectedPickupIds = new Set<string>();
  private readNoteIds = new Set<string>();
  private bolts: ActiveBolt[] = [];

  // Lighting & Camera rigs
  private ambientLight: THREE.HemisphereLight;
  private moonLight: THREE.DirectionalLight;
  private flashlight: THREE.SpotLight;
  private flashlightTarget: THREE.Object3D;
  private phoneGroup: THREE.Group;
  private phoneBasePos = new THREE.Vector3(-0.41, -0.1, -0.56);
  private phoneLight: THREE.PointLight;
  private pipeView: THREE.Group;
  private pistolView: THREE.Group;
  private muzzleLight: THREE.PointLight;
  private muzzleTimer = 0;

  // Rain/ash atmospheric motes
  private rainPoints: THREE.Points;
  private rainGeo: THREE.BufferGeometry;

  // Zero-GC pooled impact particles
  private particleMesh: THREE.InstancedMesh;
  private particles: ParticleSlot[] = [];
  private particleCursor = 0;
  private tmpMatrix = new THREE.Matrix4();
  private tmpPos = new THREE.Vector3();
  private tmpQuat = new THREE.Quaternion();
  private tmpScale = new THREE.Vector3();

  // Core game state
  private mode: GameMode = 'title';
  private player: PlayerState;
  private smsMessages: SmsMessage[] = [];
  private unreadSms = false;
  private activeNote: NoteDef | null = null;
  private activeDoorId: string | null = null;
  private keypadInput = '';
  private keypadError: string | null = null;
  private prompt: HudPrompt | null = null;
  private toast: string | null = null;
  private toastTimer = 0;
  private endSnapshot: EndSnapshot | null = null;
  private elapsedSec = 0;
  private clockTime = 0;
  private hitstopTimer = 0;
  private shakeTimer = 0;
  private shakeIntensity = 0;
  private damagePulse = 0;
  private stepAccum = 0;

  // Chapter transition state
  private transitionTarget: ChapterId | null = null;
  private transitionPhase: 'out' | 'hold' | 'in' = 'out';
  private transitionProgress = 0;
  private transitionHoldTimer = 0;
  private transitionTargetName = '';
  private transitionTargetNumber = '';

  // Input state
  private keysDown = new Set<string>();
  private draggingLook = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private disposed = false;
  private loopId = 0;
  private fenceTimer: number | null = null;
  private lastFrameMs = 0;
  private lastHudEmitMs = 0;

  // Optional initial test parameters (no visible UI)
  private initParams: URLSearchParams;

  constructor(container: HTMLElement, onHudUpdate: (snap: HudSnapshot) => void, autostart = false) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.initParams = new URLSearchParams(window.location.search);
    this.isSoftwareGl = detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.75));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.24;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(68, this.getAspect(), 0.08, 380);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);

    this.resize();
    this.container.appendChild(this.renderer.domElement);

    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());

    // Bleak overcast lighting rig (low enough for harsh Cry of Fear flashlight contrast!)
    this.ambientLight = new THREE.HemisphereLight(0x52606f, 0x141516, 0.42);
    this.scene.add(this.ambientLight);

    this.moonLight = new THREE.DirectionalLight(0x748698, 0.48);
    this.moonLight.position.set(-28, 48, 32);
    this.scene.add(this.moonLight);

    // Gritty cold-white Cry of Fear LED flashlight (starts ahead of viewmodels so pistol/phone aren't blown out!)
    this.flashlight = new THREE.SpotLight(0xe6edf4, 42, 44, Math.PI / 4.8, 0.44, 1.55);
    this.flashlight.position.set(0.12, -0.04, -0.68);
    this.flashlightTarget = new THREE.Object3D();
    this.flashlightTarget.position.set(0, -0.12, -10);
    this.camera.add(this.flashlight);
    this.camera.add(this.flashlightTarget);
    this.flashlight.target = this.flashlightTarget;

    // Left-hand Sony Ericsson W610i cellphone (matching user ref #3!)
    const phoneRig = this.buildHandheldPhone();
    this.phoneGroup = phoneRig.group;
    this.phoneLight = phoneRig.light;
    this.camera.add(this.phoneGroup);

    // Right-hand viewmodels (Pipe & PM Pistol)
    this.pipeView = this.buildPipeViewmodel();
    this.pistolView = this.buildPistolViewmodel();
    this.muzzleLight = new THREE.PointLight(0xffb563, 0, 12, 1.8);
    this.muzzleLight.position.set(0.28, -0.15, -0.95);
    this.camera.add(this.pipeView);
    this.camera.add(this.pistolView);
    this.camera.add(this.muzzleLight);

    // Subtle falling dark drizzle / ash motes
    const rain = this.buildDrizzleParticles();
    this.rainPoints = rain.points;
    this.rainGeo = rain.geo;
    this.scene.add(this.rainPoints);

    // Pooled instanced impact particles
    const pGeo = new THREE.BoxGeometry(0.08, 0.08, 0.08);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, MAX_PARTICLES);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.frustumCulled = false;
    this.scene.add(this.particleMesh);
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        life: 0,
        maxLife: 0.4,
        px: 0,
        py: -50,
        pz: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        scale: 0,
        color: new THREE.Color(0xffffff),
      });
      this.tmpMatrix.makeScale(0, 0, 0);
      this.particleMesh.setMatrixAt(i, this.tmpMatrix);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;

    this.chapter = createChapterMap('luchesa');
    this.player = this.createInitialPlayer(this.chapter);
    this.resetRunState(this.getInitialChapterFromUrl(), autostart);

    this.bindEvents();
    this.lastFrameMs = performance.now();
    this.emitHud(true);
    this.scheduleNextFrame();
  }

  private getInitialChapterFromUrl(): ChapterId {
    const ch = this.initParams.get('chapter');
    if (ch && (CHAPTER_ORDER as string[]).includes(ch)) {
      return ch as ChapterId;
    }
    return 'luchesa';
  }

  private getAspect(): number {
    const w = this.container.clientWidth || window.innerWidth || 1280;
    const h = this.container.clientHeight || window.innerHeight || 720;
    return w / Math.max(1, h);
  }

  private resize = () => {
    const w = this.container.clientWidth || window.innerWidth || 1280;
    const h = this.container.clientHeight || window.innerHeight || 720;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
  };

  private buildHandheldPhone(): { group: THREE.Group; light: THREE.PointLight } {
    const g = new THREE.Group();
    g.position.copy(this.phoneBasePos);
    g.rotation.set(0.06, 0.34, 0.04);
    g.scale.setScalar(0.68);

    // Matte pitch-black graphite W610i body (doesn't turn bright orange!)
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x0d0f12, roughness: 0.84, metalness: 0.12 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.225, 0.028), bodyMat);
    g.add(body);

    // Dark brushed trim
    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(0.121, 0.205, 0.014),
      new THREE.MeshStandardMaterial({ color: 0x202429, roughness: 0.68, metalness: 0.4 }),
    );
    g.add(trim);

    // Pale green-gray backlit LCD screen (exact ref #3 feel!)
    const lcd = new THREE.Mesh(
      new THREE.PlaneGeometry(0.092, 0.106),
      new THREE.MeshBasicMaterial({ map: this.textures.phoneScreenTex }),
    );
    lcd.position.set(0, 0.045, 0.0155);
    g.add(lcd);

    // Photo-accurate backlit Sony Ericsson W610i keypad plane (exact 0a5cb909...jpg!)
    const keypad = new THREE.Mesh(
      new THREE.PlaneGeometry(0.104, 0.104),
      new THREE.MeshBasicMaterial({ map: this.textures.phoneKeypadTex }),
    );
    keypad.position.set(0, -0.056, 0.0156);
    g.add(keypad);

    // Subtle dark gloved thumb tucked behind lower left corner
    const thumb = new THREE.Mesh(
      new THREE.SphereGeometry(0.017, 7, 6),
      new THREE.MeshStandardMaterial({ color: 0x0c0a09, roughness: 0.96 }),
    );
    thumb.scale.set(0.85, 1.55, 0.95);
    thumb.position.set(-0.056, -0.052, 0.002);
    thumb.rotation.z = -0.22;
    g.add(thumb);

    // Subtle localized orange keypad spill (kept far enough not to tint the black bezel orange)
    const light = new THREE.PointLight(0xe07b22, 0.012, 0.7, 2.2);
    light.position.set(0, -0.04, 0.24);
    g.add(light);

    return { group: g, light };
  }

  private buildPipeViewmodel(): THREE.Group {
    const g = new THREE.Group();
    g.position.set(0.36, -0.3, -0.52);
    g.rotation.set(0.28, -0.22, -0.24);
    const bar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.026, 0.68, 8),
      new THREE.MeshStandardMaterial({ color: 0x767f88, roughness: 0.36, metalness: 0.85 }),
    );
    const grip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.028, 0.19, 8),
      new THREE.MeshStandardMaterial({ color: 0x4b1a1a, roughness: 0.86 }),
    );
    grip.position.y = -0.26;
    g.add(bar, grip);
    g.visible = false;
    return g;
  }

  private buildPistolViewmodel(): THREE.Group {
    const g = new THREE.Group();
    g.position.set(0.32, -0.26, -0.48);
    g.rotation.set(0.04, 0.14, 0);
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x383e46,
      emissive: 0x101318,
      roughness: 0.62,
      metalness: 0.35,
    });
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.054, 0.24), steelMat);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.06, 8), steelMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.012, -0.14);
    const sightRear = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.014, 0.014), steelMat);
    sightRear.position.set(0, 0.032, 0.095);
    const sightFront = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.014, 0.012), steelMat);
    sightFront.position.set(0, 0.032, -0.105);
    const grip = new THREE.Mesh(
      new THREE.BoxGeometry(0.038, 0.13, 0.058),
      new THREE.MeshStandardMaterial({ color: 0x2e170e, roughness: 0.92 }),
    );
    grip.position.set(0, -0.072, 0.08);
    grip.rotation.x = 0.24;
    g.add(slide, barrel, sightRear, sightFront, grip);
    g.visible = false;
    return g;
  }

  private buildDrizzleParticles(): { points: THREE.Points; geo: THREE.BufferGeometry } {
    const count = this.isSoftwareGl ? 110 : 280;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 44;
      positions[i * 3 + 1] = Math.random() * 16;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 44;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xbac6d0,
      size: 0.07,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    return { points, geo };
  }

  private createInitialPlayer(chapter: ChapterDef): PlayerState {
    return {
      x: chapter.spawn.x,
      y: EYE_HEIGHT,
      z: chapter.spawn.z,
      yaw: chapter.spawn.yaw,
      pitch: chapter.spawn.pitch,
      hp: 100,
      maxHp: 100,
      ghostHp: 100,
      stamina: 100,
      maxStamina: 100,
      battery: 100,
      flashlightOn: true,
      phoneRaised: false,
      weapon: 'pipe',
      hasPipe: false,
      hasPistol: false,
      magAmmo: WEAPON_STATS.pistol.magSize,
      magSize: WEAPON_STATS.pistol.magSize,
      reserveAmmo: 8,
      medkits: 1,
      keys: [],
      readNotes: [],
      unlockedDoors: [],
      reloading: false,
      reloadTimer: 0,
      attackCooldown: 0,
      attackTimer: 0,
      damageTaken: 0,
      kills: 0,
      isMoving: false,
      isSprinting: false,
      headBobPhase: 0,
      pointerLocked: false,
    };
  }

  private resetRunState(chapterId: ChapterId, startPlaying: boolean) {
    this.unlockedGateIds.clear();
    this.collectedPickupIds.clear();
    this.readNoteIds.clear();
    this.smsMessages = [];
    this.unreadSms = false;
    this.activeNote = null;
    this.activeDoorId = null;
    this.keypadInput = '';
    this.keypadError = null;
    this.prompt = null;
    this.toast = null;
    this.toastTimer = 0;
    this.endSnapshot = null;
    this.elapsedSec = 0;
    this.damagePulse = 0;
    this.hitstopTimer = 0;
    this.shakeTimer = 0;
    this.transitionTarget = null;
    this.transitionProgress = 0;

    const chapter = createChapterMap(chapterId);
    this.player = this.createInitialPlayer(chapter);

    // Give weapon immediately on later chapters loaded directly via query param
    if (chapterId !== 'luchesa') {
      this.player.hasPipe = true;
      this.player.hasPistol = true;
      this.player.weapon = 'pistol';
      this.player.reserveAmmo = 16;
    }

    this.loadChapter(chapterId, true);

    // Optional verification viewpoints (no visible debug UI)
    if (this.initParams.get('spawn') === 'tunnel' && this.chapter.tunnelMouth) {
      this.unlockedGateIds.add('door_luchesa');
      this.unlockedGateIds.add('door_embankment');
      this.player.x = this.chapter.tunnelMouth.x - 0.15;
      this.player.z = this.chapter.tunnelMouth.z - 1.2;
      this.player.yaw = 0.04;
      this.player.pitch = -0.02;
    } else if (this.initParams.get('spawn') === 'booth' && this.chapter.id === 'luchesa') {
      this.player.x = 5.4;
      this.player.z = 26.5;
      this.player.yaw = -0.68;
      this.player.pitch = 0.08;
    } else if (this.initParams.get('spawn') === 'ghost' && this.chapter.id === 'luchesa') {
      this.player.x = 2.6;
      this.player.z = 9.2;
      this.player.yaw = -0.2;
      this.player.pitch = -0.04;
    }

    this.mode = startPlaying ? 'playing' : 'title';
    if (startPlaying && this.initParams.get('mode') === 'phone') {
      this.mode = 'phone';
      this.player.phoneRaised = true;
    }
    this.audio.setAmbientIntensity(startPlaying);
    this.emitHud(true);
  }

  private loadChapter(chapterId: ChapterId, initialLoad: boolean) {
    // Cleanup previous world, enemies, bolts
    if (this.world) {
      this.world.dispose();
      this.world = null;
    }
    for (const vis of this.enemyVisuals.values()) {
      this.scene.remove(vis.group);
    }
    this.enemyVisuals.clear();
    for (const b of this.bolts) {
      this.scene.remove(b.mesh);
      b.mesh.geometry.dispose();
      (b.mesh.material as THREE.Material).dispose();
    }
    this.bolts = [];

    this.chapter = createChapterMap(chapterId);
    this.world = buildChapterWorld(this.scene, this.chapter, this.textures, this.isSoftwareGl);
    this.ambientLight.intensity = this.chapter.ambientIntensity;

    // Position player at chapter spawn
    this.player.x = this.chapter.spawn.x;
    this.player.z = this.chapter.spawn.z;
    this.player.yaw = this.chapter.spawn.yaw;
    this.player.pitch = this.chapter.spawn.pitch;
    this.player.y = EYE_HEIGHT;

    // Spawn enemies for this chapter
    this.enemies = this.chapter.enemies.map((sp, i) => {
      const spec = ENEMY_SPECS[sp.kind];
      const vis = buildDetailedEnemyVisual(sp.id, sp.kind, this.textures);
      vis.group.position.set(sp.x, 0, sp.z);
      vis.group.rotation.y = sp.patrolYaw;
      this.scene.add(vis.group);
      this.enemyVisuals.set(sp.id, vis);
      return {
        id: sp.id,
        kind: sp.kind,
        x: sp.x,
        z: sp.z,
        yaw: sp.patrolYaw,
        hp: spec.hp,
        maxHp: spec.hp,
        speed: spec.speed,
        attackRange: spec.attackRange,
        detectRange: spec.detectRange,
        damage: spec.damage,
        phase: 'idle',
        phaseTimer: 0,
        hitFlash: 0,
        koTimer: 0,
        stride: Math.random() * 6,
        twitch: Math.random() * 10,
        hasToken: false,
        flankSign: i % 2 === 0 ? 1 : -1,
        cooldown: 0.4,
        homeX: sp.x,
        homeZ: sp.z,
      };
    });

    // Deliver chapter story SMS to handheld phone
    const msg = STORY_SMS.find((m) => m.chapter === chapterId);
    if (msg && !this.smsMessages.some((s) => s.id === msg.id)) {
      this.smsMessages.push(msg);
      this.textures.updatePhoneScreen(msg.sender, msg.text, msg.time, Math.round(this.player.battery));
      if (!initialLoad) {
        this.unreadSms = true;
        this.audio.playSmsBeep();
        this.showToast(`Новое SMS от: ${msg.sender} [Tab]`, 3.6);
      } else {
        this.unreadSms = true;
      }
    }

    this.syncCameraToPlayer(0);
  }

  public startNewGame() {
    this.audio.unlock();
    this.resetRunState('luchesa', true);
    this.requestPointerLockSafe();
    this.showToast('Найдите ключ дежурного у поста ЭЦ за дальними вагонами', 3.4);
  }

  public resumeGame() {
    if (this.mode === 'paused' || this.mode === 'keypad' || this.mode === 'note' || this.mode === 'phone') {
      this.mode = 'playing';
      this.activeDoorId = null;
      this.activeNote = null;
      this.keypadError = null;
      this.player.phoneRaised = false;
      this.audio.setAmbientIntensity(true);
      this.emitHud(true);
    }
  }

  public togglePause() {
    if (this.mode === 'playing') {
      this.mode = 'paused';
      this.exitPointerLockSafe();
      this.audio.setAmbientIntensity(false);
      this.audio.setLowHp(false);
      this.emitHud(true);
    } else if (this.mode === 'paused') {
      this.resumeGame();
    }
  }

  public togglePhone() {
    if (this.mode === 'playing') {
      this.mode = 'phone';
      this.unreadSms = false;
      this.player.phoneRaised = true;
      this.exitPointerLockSafe();
      const latest = this.smsMessages[this.smsMessages.length - 1];
      if (latest) {
        this.textures.updatePhoneScreen(latest.sender, latest.text, latest.time, Math.round(this.player.battery));
      }
      this.emitHud(true);
    } else if (this.mode === 'phone') {
      this.resumeGame();
    }
  }

  public closeNote() {
    if (this.mode === 'note') {
      this.mode = 'playing';
      this.activeNote = null;
      this.emitHud(true);
    }
  }

  public returnToTitle() {
    this.exitPointerLockSafe();
    this.resetRunState('luchesa', false);
  }

  public toggleMute() {
    this.audio.unlock();
    this.audio.setMuted(!this.audio.muted);
    this.emitHud(true);
  }

  public keypadPress(key: string) {
    if (this.mode !== 'keypad' || !this.activeDoorId) return;
    this.audio.unlock();
    if (key === 'clear') {
      this.keypadInput = '';
      this.keypadError = null;
      this.audio.playBeep(false);
    } else if (key === 'enter') {
      if (checkKeypadCode(this.keypadInput, KEYPAD_CODE)) {
        const door = this.chapter.doors.find((d) => d.id === this.activeDoorId);
        if (door) {
          this.unlockDoor(door);
        }
        this.mode = 'playing';
        this.activeDoorId = null;
        this.keypadInput = '';
        this.keypadError = null;
        this.showToast('Ворота открыты. Идите в тёмный переход.', 3.2);
      } else {
        this.keypadError = 'Неверный код';
        this.keypadInput = '';
        this.audio.playBeep(true);
      }
    } else if (/^\d$/.test(key) && this.keypadInput.length < 4) {
      this.keypadInput += key;
      this.keypadError = null;
      this.audio.playBeep(false);
    }
    this.emitHud(true);
  }

  private unlockDoor(door: DoorDef) {
    door.unlocked = true;
    this.unlockedGateIds.add(door.id);
    if (!this.player.unlockedDoors.includes(door.id)) {
      this.player.unlockedDoors.push(door.id);
    }
    this.audio.playDoorUnlock();
  }

  private showToast(msg: string, dur = 2.6) {
    this.toast = msg;
    this.toastTimer = dur;
    this.emitHud(true);
  }

  private spawnBurst(x: number, y: number, z: number, hex: number, count = 8, speed = 3.2) {
    const col = new THREE.Color(hex);
    for (let i = 0; i < count; i++) {
      const slot = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;
      slot.active = true;
      slot.life = 0;
      slot.maxLife = 0.25 + Math.random() * 0.28;
      slot.px = x;
      slot.py = y;
      slot.pz = z;
      slot.vx = (Math.random() - 0.5) * speed;
      slot.vy = 0.6 + Math.random() * speed * 0.7;
      slot.vz = (Math.random() - 0.5) * speed;
      slot.scale = 0.6 + Math.random() * 0.9;
      slot.color.copy(col);
    }
  }

  private requestPointerLockSafe() {
    try {
      const el = this.renderer.domElement;
      if (document.pointerLockElement !== el && typeof el.requestPointerLock === 'function') {
        const p = el.requestPointerLock() as unknown as Promise<void> | undefined;
        if (p && typeof p.catch === 'function') p.catch(() => {});
      }
    } catch {
      // Ignored inside restricted iframes
    }
  }

  private exitPointerLockSafe() {
    try {
      if (document.pointerLockElement && typeof document.exitPointerLock === 'function') {
        document.exitPointerLock();
      }
    } catch {
      // Ignored
    }
  }

  private bindEvents() {
    window.addEventListener('resize', this.resize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    const dom = this.renderer.domElement;
    dom.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('mousemove', this.onMouseMove);
  }

  private onPointerLockChange = () => {
    this.player.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.emitHud(true);
  };

  private onKeyDown = (e: KeyboardEvent) => {
    const code = e.code;
    if (code === 'Tab') {
      e.preventDefault();
      if (this.mode === 'playing' || this.mode === 'phone') {
        this.togglePhone();
      }
      return;
    }

    if (code === 'Space' || code === 'ArrowUp' || code === 'ArrowDown' || code === 'ArrowLeft' || code === 'ArrowRight') {
      e.preventDefault();
    }

    this.keysDown.add(code);

    if (this.mode === 'title') {
      if (code === 'Enter' || code === 'Space') this.startNewGame();
      return;
    }
    if (this.mode === 'note') {
      if (code === 'Escape' || code === 'KeyE' || code === 'Enter') this.closeNote();
      return;
    }
    if (this.mode === 'phone') {
      if (code === 'Escape') this.resumeGame();
      return;
    }
    if (this.mode === 'keypad') {
      if (code === 'Escape') this.resumeGame();
      else if (code === 'Enter') this.keypadPress('enter');
      else if (code === 'Backspace' || code === 'KeyC') this.keypadPress('clear');
      else if (/^Digit\d$/.test(code)) this.keypadPress(code.slice(5));
      return;
    }
    if (this.mode === 'paused') {
      if (code === 'Escape' || code === 'KeyP') this.resumeGame();
      return;
    }
    if (this.mode === 'gameover') {
      if (code === 'Enter' || code === 'KeyR') this.startNewGame();
      return;
    }
    if (this.mode !== 'playing') return;

    this.audio.unlock();
    if (code === 'Escape' || code === 'KeyP') {
      this.togglePause();
    } else if (code === 'KeyF') {
      if (this.player.battery > 1) {
        this.player.flashlightOn = !this.player.flashlightOn;
        this.audio.playFlashlightClick();
        this.emitHud(true);
      }
    } else if (code === 'KeyE') {
      this.tryInteract();
    } else if (code === 'Digit1' && this.player.hasPipe) {
      this.player.weapon = 'pipe';
      this.player.reloading = false;
      this.emitHud(true);
    } else if (code === 'Digit2' && this.player.hasPistol) {
      this.player.weapon = 'pistol';
      this.emitHud(true);
    } else if (code === 'KeyR') {
      this.startReload();
    } else if (code === 'KeyH') {
      if (useMedkit(this.player)) {
        this.audio.playPickup(false);
        this.showToast('Использован шприц с морфином (+45 HP)', 2.0);
      }
    } else if (code === 'Space') {
      this.tryAttack();
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keysDown.delete(e.code);
  };

  private onMouseDown = (e: MouseEvent) => {
    if (this.mode !== 'playing') return;
    this.audio.unlock();
    if (e.button === 0) {
      this.draggingLook = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      if (!this.player.pointerLocked) {
        this.requestPointerLockSafe();
      }
      this.tryAttack();
    }
  };

  private onMouseUp = () => {
    this.draggingLook = false;
  };

  private onMouseMove = (e: MouseEvent) => {
    if (this.mode !== 'playing') return;
    if (this.player.pointerLocked) {
      this.player.yaw -= e.movementX * 0.0024;
      this.player.pitch = clamp(this.player.pitch - e.movementY * 0.0021, -0.78, 0.78);
    } else if (this.draggingLook) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.player.yaw -= dx * 0.004;
      this.player.pitch = clamp(this.player.pitch - dy * 0.0035, -0.78, 0.78);
    }
  };

  private startReload() {
    if (this.player.weapon !== 'pistol' || !this.player.hasPistol) return;
    if (this.player.reloading || this.player.magAmmo >= this.player.magSize || this.player.reserveAmmo <= 0) return;
    this.player.reloading = true;
    this.player.reloadTimer = WEAPON_STATS.pistol.reloadSec;
    this.audio.playReload();
    this.emitHud(true);
  }

  private tryAttack() {
    const p = this.player;
    if (p.attackCooldown > 0 || p.reloading) return;

    if (p.weapon === 'pistol' && p.hasPistol) {
      if (p.magAmmo <= 0) {
        this.startReload();
        return;
      }
      p.magAmmo -= 1;
      p.attackCooldown = WEAPON_STATS.pistol.cooldown;
      p.attackTimer = 0.14;
      this.muzzleTimer = 0.06;
      this.shakeTimer = 0.08;
      this.shakeIntensity = 0.032;
      this.audio.playPistolShot();

      const hit = rayHitEnemy(
        p.x,
        p.z,
        p.yaw,
        WEAPON_STATS.pistol.range,
        this.enemies,
        this.chapter.colliders,
        this.unlockedGateIds,
      );
      if (hit) {
        this.damageEnemy(hit.enemy, WEAPON_STATS.pistol.damage, WEAPON_STATS.pistol.hitstop);
      }
      this.emitHud(true);
      return;
    }

    if (p.hasPipe) {
      if (p.stamina < WEAPON_STATS.pipe.staminaCost) return;
      p.stamina = Math.max(0, p.stamina - WEAPON_STATS.pipe.staminaCost);
      p.attackCooldown = WEAPON_STATS.pipe.cooldown;
      p.attackTimer = 0.24;
      const targets = findMeleeTargets(p.x, p.z, p.yaw, WEAPON_STATS.pipe.range, this.enemies);
      this.audio.playPipeSwing(targets.length > 0);
      if (targets.length > 0) {
        this.shakeTimer = 0.1;
        this.shakeIntensity = 0.04;
        for (const e of targets) {
          this.damageEnemy(e, WEAPON_STATS.pipe.damage, WEAPON_STATS.pipe.hitstop);
        }
      }
      this.emitHud(true);
    }
  }

  private damageEnemy(e: EnemyState, dmg: number, hitstop: number) {
    e.hp -= dmg;
    e.hitFlash = 0.14;
    this.hitstopTimer = Math.max(this.hitstopTimer, hitstop);

    // Knockback away from player
    const dx = e.x - this.player.x;
    const dz = e.z - this.player.z;
    const len = Math.max(0.01, Math.hypot(dx, dz));
    const moved = moveWithCollisions(
      e.x,
      e.z,
      (dx / len) * 0.45,
      (dz / len) * 0.45,
      ENEMY_SPECS[e.kind].radius,
      this.chapter.colliders,
      this.unlockedGateIds,
    );
    e.x = moved.x;
    e.z = moved.z;

    this.spawnBurst(e.x, e.kind === 'crawler' ? 0.55 : 1.25, e.z, 0x8f1616, 10, 3.6);

    if (e.hp <= 0) {
      e.hp = 0;
      e.phase = 'ko';
      e.koTimer = 0.001;
      e.hasToken = false;
      this.player.kills += 1;
    } else if (e.phase !== 'attack') {
      e.phase = 'stagger';
      e.phaseTimer = 0.3;
    }
  }

  private findNearbyInteractable(): {
    pickup?: PickupDef;
    note?: NoteDef;
    door?: DoorDef;
    prompt: HudPrompt;
  } | null {
    const p = this.player;
    for (const pk of this.chapter.pickups) {
      if (this.collectedPickupIds.has(pk.id)) continue;
      if (dist2D(p.x, p.z, pk.x, pk.z) <= 2.35) {
        return { pickup: pk, prompt: { label: pk.label, sublabel: 'E' } };
      }
    }
    for (const nt of this.chapter.notes) {
      if (dist2D(p.x, p.z, nt.x, nt.z) <= 2.55) {
        return { note: nt, prompt: { label: `Записка: ${nt.title}`, sublabel: 'E' } };
      }
    }
    for (const door of this.chapter.doors) {
      if (door.unlocked || this.unlockedGateIds.has(door.id)) continue;
      if (dist2D(p.x, p.z, door.x, door.z) <= 4.1) {
        return { door, prompt: { label: door.label, sublabel: 'E' } };
      }
    }
    return null;
  }

  private tryInteract() {
    const found = this.findNearbyInteractable();
    if (!found) return;

    if (found.pickup) {
      const pk = found.pickup;
      this.collectedPickupIds.add(pk.id);
      const mesh = this.world?.pickupMeshes.get(pk.id);
      if (mesh) mesh.visible = false;

      if (pk.kind === 'pipe') {
        this.player.hasPipe = true;
        this.player.weapon = 'pipe';
        this.audio.playPickup(true);
        this.showToast('Взята стальная труба [ЛКМ / Пробел]');
      } else if (pk.kind === 'pistol') {
        this.player.hasPistol = true;
        this.player.weapon = 'pistol';
        this.audio.playPickup(true);
        this.showToast('Взят пистолет ПМ 9мм [2]');
      } else if (pk.kind === 'ammo') {
        this.player.reserveAmmo += pk.amount ?? 8;
        this.audio.playPickup(false);
        this.showToast(`+${pk.amount ?? 8} патронов 9мм`);
      } else if (pk.kind === 'medkit') {
        this.player.medkits += pk.amount ?? 1;
        this.audio.playPickup(false);
        this.showToast('Подобран шприц с морфином [H]');
      } else if (pk.kind === 'battery') {
        this.player.battery = Math.min(100, this.player.battery + (pk.amount ?? 50));
        this.audio.playPickup(false);
        this.showToast('Заряд фонарика пополнен');
      } else if (pk.kind === 'key' && pk.keyId) {
        if (!this.player.keys.includes(pk.keyId)) {
          this.player.keys.push(pk.keyId);
        }
        this.audio.playPickup(true);
        this.showToast(`Найден предмет: ${KEY_LABELS[pk.keyId]}`, 3.4);
      }
      this.emitHud(true);
      return;
    }

    if (found.note) {
      this.activeNote = found.note;
      this.readNoteIds.add(found.note.id);
      if (!this.player.readNotes.includes(found.note.id)) {
        this.player.readNotes.push(found.note.id);
      }
      this.mode = 'note';
      this.exitPointerLockSafe();
      this.emitHud(true);
      return;
    }

    if (found.door) {
      const check = canUnlockDoor(found.door, this.player.keys);
      if (check.ok) {
        this.unlockDoor(found.door);
        this.showToast('Решётка открыта. Спускайтесь в тёмный переход.', 3.2);
      } else if (check.reason === 'needs_code') {
        this.activeDoorId = found.door.id;
        this.keypadInput = '';
        this.keypadError = null;
        this.mode = 'keypad';
        this.exitPointerLockSafe();
      } else {
        const missing = (found.door.requiresKeys || [])
          .filter((k) => !this.player.keys.includes(k))
          .map((k) => KEY_LABELS[k])
          .join(', ');
        this.audio.playBeep(true);
        this.showToast(`Нужно: ${missing}`, 3.0);
      }
      this.emitHud(true);
    }
  }

  private beginChapterTransition(target: ChapterId) {
    if (this.mode === 'transition') return;
    const meta = getChapterMeta(target);
    this.mode = 'transition';
    this.transitionTarget = target;
    this.transitionTargetNumber = meta.numberLabel;
    this.transitionTargetName = meta.name;
    this.transitionPhase = 'out';
    this.transitionProgress = 0;
    this.transitionHoldTimer = 0;
    this.keysDown.clear();
    this.audio.playTransitionSting();
    this.emitHud(true);
  }

  private finishGame(outcome: 'victory' | 'defeat') {
    this.mode = 'gameover';
    this.exitPointerLockSafe();
    this.audio.setAmbientIntensity(false);
    this.audio.setLowHp(false);
    let best: number | null = null;
    try {
      const prev = localStorage.getItem(BEST_TIME_STORAGE_KEY);
      if (prev) best = parseFloat(prev);
      if (outcome === 'victory' && (best === null || this.elapsedSec < best)) {
        best = this.elapsedSec;
        localStorage.setItem(BEST_TIME_STORAGE_KEY, String(best));
      }
    } catch {
      // Storage unavailable
    }

    if (outcome === 'victory') this.audio.playVictory();
    this.endSnapshot = {
      outcome,
      clearTimeSec: this.elapsedSec,
      kills: this.player.kills,
      keysFound: this.player.keys.length,
      damageTaken: Math.round(this.player.damageTaken),
      notesRead: this.player.readNotes.length,
      chapterReached: this.chapter.name,
      bestTimeSec: best,
    };
    this.emitHud(true);
  }

  private stepSimulation(rawDt: number) {
    const dt = Math.min(rawDt, 0.05);
    this.clockTime += dt;

    // Subtle rain/ash fall around camera
    this.updateDrizzle(dt);

    if (this.mode === 'title') {
      // Bleak atmospheric orbiting hero shot of Luchesa Station & forest at 03:14
      const t = this.clockTime;
      this.camera.position.set(
        3.6 + Math.sin(t * 0.14) * 2.2,
        2.9 + Math.sin(t * 0.23) * 0.16,
        39.5 + Math.cos(t * 0.12) * 1.4,
      );
      this.camera.lookAt(-6.2, 2.7, 22.8);
      this.phoneGroup.visible = false;
      this.pipeView.visible = false;
      this.pistolView.visible = false;
      this.flashlight.intensity = 10;
      this.updateWorldEffects(dt);
      return;
    }

    if (this.mode === 'transition') {
      this.updateWorldEffects(dt);
      if (this.transitionPhase === 'out') {
        this.transitionProgress = Math.min(1, this.transitionProgress + dt * 0.95);
        if (this.transitionProgress >= 1) {
          this.transitionPhase = 'hold';
          this.transitionHoldTimer = 1.15;
          if (this.transitionTarget) {
            this.loadChapter(this.transitionTarget, false);
          }
        }
      } else if (this.transitionPhase === 'hold') {
        this.transitionHoldTimer -= dt;
        if (this.transitionHoldTimer <= 0) {
          this.transitionPhase = 'in';
        }
      } else {
        this.transitionProgress = Math.max(0, this.transitionProgress - dt * 1.1);
        if (this.transitionProgress <= 0) {
          this.mode = 'playing';
        }
      }
      this.emitHud(true);
      return;
    }

    if (this.mode !== 'playing') {
      this.syncCameraToPlayer(dt);
      this.updateWorldEffects(dt);
      return;
    }

    this.elapsedSec += dt;
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toast = null;
    }
    this.damagePulse = Math.max(0, this.damagePulse - dt * 1.8);
    this.player.ghostHp += (this.player.hp - this.player.ghostHp) * Math.min(1, dt * 2.8);
    this.audio.setLowHp(this.player.hp < 35);

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.syncCameraToPlayer(dt);
      return;
    }

    this.updatePlayer(dt);
    this.updateEnemies(dt);
    this.updateBolts(dt);
    this.updateParticles(dt);
    this.updateWorldEffects(dt);
    this.syncCameraToPlayer(dt);

    // Check dark tunnel transition into next Vitebsk chapter
    if (isInsideTunnelTrigger(this.chapter, this.player.x, this.player.z, this.unlockedGateIds)) {
      const target = this.chapter.tunnelTrigger?.targetChapter;
      if (target) {
        this.beginChapterTransition(target);
        return;
      }
    }

    // Check final victory beacon at Dvina confluence
    if (hasReachedChapterExit(this.chapter, this.player.x, this.player.z)) {
      this.finishGame('victory');
      return;
    }

    const near = this.findNearbyInteractable();
    this.prompt = near ? near.prompt : null;
    this.emitHud(false);
  }

  private updatePlayer(dt: number) {
    const p = this.player;
    // Arrow keys look fallback
    if (this.keysDown.has('ArrowLeft')) p.yaw += 2.0 * dt;
    if (this.keysDown.has('ArrowRight')) p.yaw -= 2.0 * dt;
    if (this.keysDown.has('ArrowUp')) p.pitch = clamp(p.pitch + 1.15 * dt, -0.78, 0.78);
    if (this.keysDown.has('ArrowDown')) p.pitch = clamp(p.pitch - 1.15 * dt, -0.78, 0.78);

    let f = 0;
    let r = 0;
    if (this.keysDown.has('KeyW')) f += 1;
    if (this.keysDown.has('KeyS')) f -= 1;
    if (this.keysDown.has('KeyD')) r += 1;
    if (this.keysDown.has('KeyA')) r -= 1;

    p.isMoving = f !== 0 || r !== 0;
    const wantsSprint = (this.keysDown.has('ShiftLeft') || this.keysDown.has('ShiftRight')) && p.isMoving && f > 0;
    p.isSprinting = wantsSprint && p.stamina > 2;

    if (p.isSprinting) p.stamina = Math.max(0, p.stamina - 22 * dt);
    else p.stamina = Math.min(p.maxStamina, p.stamina + 14 * dt);

    if (p.isMoving) {
      const len = Math.hypot(f, r);
      f /= len;
      r /= len;
      const speed = p.isSprinting ? 6.2 : 3.9;
      const fx = -Math.sin(p.yaw);
      const fz = -Math.cos(p.yaw);
      const rx = Math.cos(p.yaw);
      const rz = -Math.sin(p.yaw);
      const dx = (fx * f + rx * r) * speed * dt;
      const dz = (fz * f + rz * r) * speed * dt;

      const moved = moveWithCollisions(p.x, p.z, dx, dz, PLAYER_RADIUS, this.chapter.colliders, this.unlockedGateIds);
      p.x = moved.x;
      p.z = moved.z;

      p.headBobPhase += dt * (p.isSprinting ? 11.2 : 7.6);
      this.stepAccum += speed * dt;
      if (this.stepAccum >= 2.05) {
        this.stepAccum = 0;
        const onGravel = this.chapter.id === 'luchesa' && p.x > -3.2;
        this.audio.playFootstep(onGravel);
      }
    } else {
      p.headBobPhase += dt * 1.4;
    }

    // Slow battery drain when flashlight is on
    if (p.flashlightOn) {
      p.battery = Math.max(0, p.battery - 0.55 * dt);
      if (p.battery <= 0) p.flashlightOn = false;
    }

    if (p.attackCooldown > 0) p.attackCooldown = Math.max(0, p.attackCooldown - dt);
    if (p.attackTimer > 0) p.attackTimer = Math.max(0, p.attackTimer - dt);
    if (this.muzzleTimer > 0) this.muzzleTimer = Math.max(0, this.muzzleTimer - dt);
    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);

    if (p.reloading) {
      p.reloadTimer -= dt;
      if (p.reloadTimer <= 0) {
        applyReload(p);
        this.emitHud(true);
      }
    }
  }

  private updateEnemies(dt: number) {
    const p = this.player;
    for (const e of this.enemies) {
      const vis = this.enemyVisuals.get(e.id);
      if (!vis) continue;
      e.twitch += dt * 9.5;
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.cooldown > 0) e.cooldown = Math.max(0, e.cooldown - dt);

      if (e.phase === 'ko') {
        e.koTimer = Math.min(1, e.koTimer + dt * 2.2);
        vis.body.rotation.x = -e.koTimer * (Math.PI * 0.48);
        vis.body.position.y = -e.koTimer * 0.25;
        if (vis.telegraphLight) vis.telegraphLight.visible = false;
        this.applyEnemyFlash(vis, e.hitFlash > 0);
        continue;
      }

      const d = dist2D(e.x, e.z, p.x, p.z);
      const spec = ENEMY_SPECS[e.kind];
      const los = hasLineOfSight(e.x, e.z, p.x, p.z, this.chapter.colliders, this.unlockedGateIds);
      const targetYaw = Math.atan2(-(p.x - e.x), -(p.z - e.z));

      if (e.phase === 'stagger') {
        e.phaseTimer -= dt;
        if (e.phaseTimer <= 0) e.phase = 'chase';
      } else if (e.phase === 'idle') {
        if (d < e.detectRange && los) e.phase = 'chase';
      } else if (e.phase === 'chase') {
        e.yaw = normalizeAngle(e.yaw + normalizeAngle(targetYaw - e.yaw) * Math.min(1, dt * 5.2));
        if (d <= e.attackRange && los && e.cooldown <= 0 && countActiveTokens(this.enemies) < MAX_ATTACK_TOKENS) {
          e.phase = 'windup';
          e.phaseTimer = spec.windup;
          e.hasToken = true;
          this.audio.playEnemyTelegraph(e.kind);
        } else if (d > 1.2) {
          const mx = (p.x - e.x) / Math.max(0.01, d);
          const mz = (p.z - e.z) / Math.max(0.01, d);
          const moved = moveWithCollisions(
            e.x,
            e.z,
            mx * e.speed * dt,
            mz * e.speed * dt,
            spec.radius,
            this.chapter.colliders,
            this.unlockedGateIds,
          );
          e.x = moved.x;
          e.z = moved.z;
          e.stride += dt * e.speed * 3.4;
        }
      } else if (e.phase === 'windup') {
        e.yaw = targetYaw;
        e.phaseTimer -= dt;
        if (e.phaseTimer <= 0) {
          e.phase = 'attack';
          e.phaseTimer = spec.attackDur;
          if (e.kind === 'lantern') {
            this.spawnLanternBolt(e);
          } else if (dist2D(e.x, e.z, p.x, p.z) <= e.attackRange + 0.65) {
            this.hurtPlayer(e.damage);
          }
        }
      } else if (e.phase === 'attack') {
        e.phaseTimer -= dt;
        if (e.phaseTimer <= 0) {
          e.phase = 'chase';
          e.hasToken = false;
          e.cooldown = spec.cooldown;
        }
      }

      // Unsettling twisted Cry of Fear posture animation
      vis.group.position.set(e.x, 0, e.z);
      vis.group.rotation.y = e.yaw;
      const sway = Math.sin(e.stride);
      const tw = Math.sin(e.twitch) * Math.sin(e.twitch * 0.37);
      if (e.kind === 'stalker') {
        vis.body.rotation.x = e.phase === 'windup' ? -0.18 : 0.14 + Math.abs(sway) * 0.08;
        vis.head.rotation.z = 0.28 + tw * 0.18;
        vis.leftLeg.rotation.x = sway * 0.45;
        vis.rightLeg.rotation.x = -sway * 0.45;
        vis.rightArm.rotation.x = e.phase === 'windup' ? -1.4 : e.phase === 'attack' ? 0.85 : -0.25 + sway * 0.25;
        vis.leftArm.rotation.x = -sway * 0.25;
      } else if (e.kind === 'crawler') {
        vis.body.position.y = Math.abs(sway) * 0.08;
        vis.head.rotation.z = tw * 0.25;
        vis.leftArm.rotation.x = sway * 0.7;
        vis.rightArm.rotation.x = -sway * 0.7;
        vis.leftLeg.rotation.x = -sway * 0.7;
        vis.rightLeg.rotation.x = sway * 0.7;
      } else {
        vis.body.position.y = Math.sin(this.clockTime * 1.9 + e.homeX) * 0.06;
        vis.leftArm.rotation.x = e.phase === 'windup' ? -0.9 : -0.15;
        vis.rightArm.rotation.x = e.phase === 'windup' ? -0.9 : -0.15;
        if (vis.telegraphLight) {
          const s = e.phase === 'windup' ? 1.45 + Math.sin(this.clockTime * 28) * 0.3 : 1.0;
          vis.telegraphLight.scale.set(s, s, s);
        }
      }
      this.applyEnemyFlash(vis, e.hitFlash > 0);
    }
  }

  private applyEnemyFlash(vis: EnemyVisual, flash: boolean) {
    for (let i = 0; i < vis.materials.length; i++) {
      if (flash) {
        vis.materials[i].color.setHex(0xffffff);
        vis.materials[i].emissive.setHex(0x881414);
        vis.materials[i].emissiveIntensity = 0.85;
      } else {
        vis.materials[i].color.copy(vis.baseColors[i]);
        vis.materials[i].emissive.setHex(0x000000);
        vis.materials[i].emissiveIntensity = 0;
      }
    }
  }

  private spawnLanternBolt(e: EnemyState) {
    const dx = this.player.x - e.x;
    const dz = this.player.z - e.z;
    const len = Math.max(0.01, Math.hypot(dx, dz));
    const speed = 10.5;
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xe68b2e }),
    );
    mesh.position.set(e.x, 1.5, e.z);
    this.scene.add(mesh);
    this.bolts.push({
      mesh,
      x: e.x,
      y: 1.5,
      z: e.z,
      vx: (dx / len) * speed,
      vz: (dz / len) * speed,
      life: 3.0,
      damage: e.damage,
    });
  }

  private updateBolts(dt: number) {
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.x += b.vx * dt;
      b.z += b.vz * dt;
      b.life -= dt;
      b.mesh.position.set(b.x, b.y, b.z);

      let remove = b.life <= 0;
      if (!remove && dist2D(b.x, b.z, this.player.x, this.player.z) < 0.72) {
        this.hurtPlayer(b.damage);
        this.spawnBurst(b.x, b.y, b.z, 0xe68b2e, 7, 2.8);
        remove = true;
      }
      if (remove) {
        this.scene.remove(b.mesh);
        b.mesh.geometry.dispose();
        (b.mesh.material as THREE.Material).dispose();
        this.bolts.splice(i, 1);
      }
    }
  }

  private hurtPlayer(amount: number) {
    const dead = applyPlayerDamage(this.player, amount);
    this.damagePulse = 1;
    this.shakeTimer = 0.18;
    this.shakeIntensity = 0.075;
    this.audio.playPlayerHurt();
    this.emitHud(true);
    if (dead) this.finishGame('defeat');
  }

  private updateParticles(dt: number) {
    let dirty = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const s = this.particles[i];
      if (!s.active) continue;
      dirty = true;
      s.life += dt;
      if (s.life >= s.maxLife) {
        s.active = false;
        this.tmpMatrix.makeScale(0, 0, 0);
        this.particleMesh.setMatrixAt(i, this.tmpMatrix);
        continue;
      }
      s.vy -= 9.5 * dt;
      s.px += s.vx * dt;
      s.py += s.vy * dt;
      s.pz += s.vz * dt;
      const k = (1 - s.life / s.maxLife) * s.scale;
      this.tmpPos.set(s.px, s.py, s.pz);
      this.tmpScale.set(k, k, k);
      this.tmpMatrix.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
      this.particleMesh.setMatrixAt(i, this.tmpMatrix);
      this.particleMesh.setColorAt(i, s.color);
    }
    if (dirty) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    }
  }

  private updateDrizzle(dt: number) {
    const attr = this.rainGeo.getAttribute('position') as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    const cx = this.camera.position.x;
    const cz = this.camera.position.z;
    for (let i = 0; i < attr.count; i++) {
      arr[i * 3 + 1] -= 7.2 * dt;
      if (arr[i * 3 + 1] < 0) {
        arr[i * 3] = cx + (Math.random() - 0.5) * 42;
        arr[i * 3 + 1] = 14 + Math.random() * 4;
        arr[i * 3 + 2] = cz + (Math.random() - 0.5) * 42;
      }
    }
    attr.needsUpdate = true;
  }

  private updateWorldEffects(dt: number) {
    if (!this.world) return;
    // Animate iron gate leaves swinging open
    for (const [id, dv] of this.world.doorVisuals) {
      const target = this.unlockedGateIds.has(id) ? 1 : 0;
      if (dv.openProgress !== target) {
        dv.openProgress += (target - dv.openProgress) * Math.min(1, dt * 4.5);
        dv.leftLeaf.rotation.y = dv.openProgress * 1.48;
        dv.rightLeaf.rotation.y = -dv.openProgress * 1.48;
      }
    }

    // Subtle flicker on grim sodium lamps & tunnel bulkhead sconces
    for (const fl of this.world.flickerLights) {
      const wave = Math.sin(this.clockTime * 7.5 + fl.phase) * Math.sin(this.clockTime * 19.3 + fl.phase * 0.7);
      const dip = wave > 0.78 ? 0.35 : 0.9 + Math.sin(this.clockTime * 1.6 + fl.phase) * 0.08;
      fl.light.intensity = fl.baseIntensity * dip;
    }

    if (this.world.flameMesh) {
      const s = 0.88 + Math.sin(this.clockTime * 11) * 0.16;
      this.world.flameMesh.scale.set(s, 0.9 + Math.sin(this.clockTime * 15) * 0.2, s);
    }

    if (this.world.semaphoreLight) {
      const pulse = Math.sin(this.clockTime * 2.2) > 0 ? 0xff2b22 : 0x6b0f0c;
      (this.world.semaphoreLight.material as THREE.MeshBasicMaterial).color.setHex(pulse);
    }

    if (this.world.beaconLight) {
      this.world.beaconLight.intensity = 24 + Math.sin(this.clockTime * 2.6) * 6;
    }

    // Gently float uncollected pickups
    for (const [id, mesh] of this.world.pickupMeshes) {
      if (!mesh.visible) continue;
      mesh.rotation.y += dt * 1.1;
      mesh.position.y = Math.sin(this.clockTime * 2.2 + id.length) * 0.06;
    }
  }

  private syncCameraToPlayer(dt: number) {
    const p = this.player;
    const bobY = p.isMoving ? Math.sin(p.headBobPhase) * (p.isSprinting ? 0.065 : 0.04) : Math.sin(p.headBobPhase) * 0.008;
    const shakeX = this.shakeTimer > 0 ? (Math.random() - 0.5) * this.shakeIntensity : 0;
    const shakeY = this.shakeTimer > 0 ? (Math.random() - 0.5) * this.shakeIntensity : 0;

    this.camera.position.set(p.x + shakeX, p.y + bobY + shakeY, p.z);
    this.camera.rotation.y = p.yaw;
    this.camera.rotation.x = p.pitch;

    // Flashlight flicker at low battery (strong harsh Cry of Fear white LED beam!)
    const lowBatFlicker = p.battery < 22 && Math.sin(this.clockTime * 23) > 0.72 ? 0.25 : 1;
    this.flashlight.intensity = p.flashlightOn && p.battery > 0 ? 86 * lowBatFlicker : 0;

    // Left-hand Sony Ericsson W610i phone rig (hidden while zoomed-in SMS modal is open)
    this.phoneGroup.visible = this.mode === 'playing';
    const raiseT = p.phoneRaised ? 1 : 0;
    const bobX = p.isMoving ? Math.cos(p.headBobPhase * 0.5) * 0.01 : 0;
    const targetX = raiseT ? -0.1 : this.phoneBasePos.x + bobX;
    const targetY = raiseT ? -0.08 : this.phoneBasePos.y + bobY * 0.55;
    const targetZ = raiseT ? -0.34 : this.phoneBasePos.z;
    this.phoneGroup.position.x += (targetX - this.phoneGroup.position.x) * Math.min(1, dt * 10 || 1);
    this.phoneGroup.position.y += (targetY - this.phoneGroup.position.y) * Math.min(1, dt * 10 || 1);
    this.phoneGroup.position.z += (targetZ - this.phoneGroup.position.z) * Math.min(1, dt * 10 || 1);
    this.phoneLight.intensity = this.unreadSms && Math.sin(this.clockTime * 4) > 0 ? 0.14 : 0.06;

    // Right-hand weapon viewmodels
    const showPipe = this.mode === 'playing' && p.weapon === 'pipe' && p.hasPipe;
    const showPistol = this.mode === 'playing' && p.weapon === 'pistol' && p.hasPistol;
    this.pipeView.visible = showPipe;
    this.pistolView.visible = showPistol;

    if (showPipe) {
      const swing = p.attackTimer > 0 ? Math.sin((p.attackTimer / 0.24) * Math.PI) : 0;
      this.pipeView.rotation.x = 0.28 + swing * 1.15;
      this.pipeView.rotation.y = -0.22 + swing * 0.48;
      this.pipeView.position.y = -0.3 + bobY * 0.5 + swing * 0.06;
    }
    if (showPistol) {
      const recoil = p.attackTimer > 0 ? p.attackTimer / 0.14 : 0;
      const reloadDrop = p.reloading ? Math.sin((p.reloadTimer / WEAPON_STATS.pistol.reloadSec) * Math.PI) * 0.18 : 0;
      this.pistolView.position.z = -0.48 + recoil * 0.06;
      this.pistolView.position.y = -0.26 + bobY * 0.35 - reloadDrop;
      this.pistolView.rotation.x = 0.04 + recoil * 0.18;
    }
    this.muzzleLight.intensity = this.muzzleTimer > 0 ? 18 : 0;
  }

  private emitHud(force: boolean) {
    const now = performance.now();
    if (!force && now - this.lastHudEmitMs < 80) return;
    this.lastHudEmitMs = now;

    this.onHudUpdate({
      mode: this.mode,
      chapterId: this.chapter.id,
      chapterLabel: this.chapter.numberLabel,
      chapterName: this.chapter.name,
      chapterSubtitle: this.chapter.subtitle,
      transitionTargetName: this.transitionTargetName,
      transitionTargetNumber: this.transitionTargetNumber,
      transitionProgress: this.transitionProgress,
      hp: Math.round(this.player.hp),
      maxHp: this.player.maxHp,
      ghostHp: Math.round(this.player.ghostHp),
      stamina: Math.round(this.player.stamina),
      battery: Math.round(this.player.battery),
      flashlightOn: this.player.flashlightOn,
      weapon: this.player.weapon,
      hasPipe: this.player.hasPipe,
      hasPistol: this.player.hasPistol,
      magAmmo: this.player.magAmmo,
      magSize: this.player.magSize,
      reserveAmmo: this.player.reserveAmmo,
      medkits: this.player.medkits,
      keys: [...this.player.keys] as KeyId[],
      reloading: this.player.reloading,
      prompt: this.prompt,
      toast: this.toast,
      activeNote: this.activeNote,
      activeDoorId: this.activeDoorId,
      keypadInput: this.keypadInput,
      keypadError: this.keypadError,
      objective: getObjectiveForChapter(this.chapter, this.player.keys, this.unlockedGateIds),
      smsMessages: [...this.smsMessages],
      unreadSms: this.unreadSms,
      muted: this.audio.muted,
      pointerLocked: this.player.pointerLocked,
      elapsedSec: this.elapsedSec,
      kills: this.player.kills,
      endSnapshot: this.endSnapshot,
      damagePulse: this.damagePulse,
      playerX: this.player.x,
      playerZ: this.player.z,
      playerYaw: this.player.yaw,
    });
  }

  private scheduleNextFrame() {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.fenceTimer = window.setTimeout(this.tick, 80);
    } else {
      this.loopId = window.requestAnimationFrame(this.tick);
    }
  }

  private afterDraw(cb: () => void) {
    if (!this.isSoftwareGl) {
      this.scheduleNextFrame();
      return;
    }
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const status = sync ? gl.clientWaitSync(sync, 0, 0) : gl.ALREADY_SIGNALED;
        if (status === gl.ALREADY_SIGNALED || status === gl.CONDITION_SATISFIED || status === gl.WAIT_FAILED) {
          if (sync) gl.deleteSync(sync);
          this.fenceTimer = window.setTimeout(cb, 80);
        } else {
          this.fenceTimer = window.setTimeout(poll, 16);
        }
      };
      this.fenceTimer = window.setTimeout(poll, 12);
    } else {
      this.fenceTimer = window.setTimeout(cb, 80);
    }
  }

  private tick = () => {
    if (this.disposed) return;
    const now = performance.now();
    const dt = (now - this.lastFrameMs) / 1000;
    this.lastFrameMs = now;

    this.stepSimulation(dt);
    this.renderer.render(this.scene, this.camera);
    this.afterDraw(this.tick);
  };

  public dispose() {
    this.disposed = true;
    window.cancelAnimationFrame(this.loopId);
    if (this.fenceTimer !== null) window.clearTimeout(this.fenceTimer);
    window.removeEventListener('resize', this.resize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    const dom = this.renderer.domElement;
    dom.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('mousemove', this.onMouseMove);

    this.exitPointerLockSafe();
    this.audio.dispose();
    if (this.world) this.world.dispose();
    this.textures.disposeAll();
    this.rainGeo.dispose();
    this.particleMesh.geometry.dispose();
    (this.particleMesh.material as THREE.Material).dispose();
    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
