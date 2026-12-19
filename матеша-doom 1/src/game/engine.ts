import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ANCIENT_MAX_HP,
  ANCIENT_RADIUS,
  BARRACKS_BLUEPRINTS,
  BARRACKS_MAX_HP_MELEE,
  BARRACKS_MAX_HP_RANGED,
  BARRACKS_RADIUS,
  CAMP_RESPAWN_INTERVAL,
  CREEP_RADIUS,
  CREEP_WAVE_INTERVAL,
  DIRE_ANCIENT_POS,
  DIRE_FOUNTAIN,
  FOUNTAIN_HEAL_RADIUS,
  HERO_CLASSES,
  HERO_CLASS_ORDER,
  HERO_RADIUS,
  HIGH_GROUND_PLATEAUS,
  ITEMS,
  ITEMS_BY_ID,
  LANE_WAYPOINTS,
  MAP_HALF,
  MAX_LEVEL,
  NEUTRAL_CAMPS,
  NeutralCampBlueprint,
  NeutralCampTier,
  PASSIVE_GOLD_PER_SEC,
  RADIANT_ANCIENT_POS,
  RADIANT_FOUNTAIN,
  RUNE_META,
  RUNE_SPAWN_INTERVAL,
  RUNE_SPOTS,
  TEAM_COLORS,
  TOWER_ATTACK_RANGE,
  TOWER_BLUEPRINTS,
  TOWER_DAMAGE_T1,
  TOWER_DAMAGE_T2,
  TOWER_MAX_HP_T1,
  TOWER_MAX_HP_T2,
  TOWER_RADIUS,
  XP_TABLE,
  groundHeightAt,
} from './constants';
import {
  AbilityDef,
  BarracksKind,
  CreepTier,
  GamePhase,
  HeroClassId,
  HudSnapshot,
  KillAnnouncement,
  LaneId,
  RuneType,
  Team,
  Vec2,
} from './types';
import { createProceduralTextures, ProceduralTextureSet } from './textures';
import {
  AnimatedModelParts,
  InteractiveTree,
  buildAncientModel,
  buildArenaEnvironment,
  buildBarracksModel,
  buildCreepModel,
  buildHeroModel,
  buildNeutralModel,
  buildRuneModel,
  buildTowerModel,
} from './models';
import { soundEngine } from './audio';
import { voiceEngine } from './voices';

// Module-scoped reusable math helpers (zero GC inside render loop)
const _vec3 = new THREE.Vector3();
const _vec3b = new THREE.Vector3();
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _raycaster = new THREE.Raycaster();
const _mouseNdc = new THREE.Vector2();

type EntityKind = 'hero' | 'creep' | 'tower' | 'barracks' | 'ancient' | 'neutral';
type EntityTeam = Team | 'neutral';

interface Entity {
  id: string;
  kind: EntityKind;
  team: EntityTeam;
  name: string;
  x: number;
  z: number;
  y: number;
  vx: number;
  vz: number;
  rotation: number;
  radius: number;
  hp: number;
  maxHp: number;
  armor: number;
  damage: number;
  attackRange: number;
  attackCooldown: number;
  attackTimer: number;
  isRanged: boolean;
  projectileSpeed: number;
  moveSpeed: number;
  alive: boolean;
  targetId: string | null;
  moveDest: Vec2 | null;
  attackMoveDest: Vec2 | null;
  stunTimer: number;
  rootTimer: number;
  slowTimer: number;
  slowFactor: number;
  hitFlash: number;
  walkPhase: number;
  attackAnim: number;
  model: AnimatedModelParts;
  // Creep fields
  lane?: LaneId;
  waypointIdx?: number;
  isRangedCreep?: boolean;
  isSiegeCreep?: boolean;
  goldReward?: number;
  xpReward?: number;
  creepSlotAngle?: number;
  laneRankOffset?: number;
  laneLateralOffset?: number;
  creepAggroTimer?: number;
  creepAggroCooldown?: number;
  lastTowerHitTime?: number;
  stuckTimer?: number;
  sidestepSign?: number;
  // Neutral jungle camp fields
  campId?: string;
  homeX?: number;
  homeZ?: number;
  neutralTier?: NeutralCampTier;
  aggro?: boolean;
  leashRadius?: number;
  aggroRadius?: number;
  // Tower & barracks fields
  tier?: 1 | 2;
  barracksKind?: BarracksKind;
  // Hero fields
  classId?: HeroClassId;
  isPlayer?: boolean;
  level?: number;
  xp?: number;
  mana?: number;
  maxMana?: number;
  hpRegen?: number;
  manaRegen?: number;
  shield?: number;
  shieldTimer?: number;
  gold?: number;
  kills?: number;
  deaths?: number;
  assists?: number;
  cs?: number;
  respawnTimer?: number;
  skillPoints?: number;
  abilityLevels?: [number, number, number, number];
  abilityCooldowns?: [number, number, number, number];
  items?: (string | null)[];
  hasteTimer?: number;
  damageBuffTimer?: number;
  regenBuffTimer?: number;
  atkSpeedBuffTimer?: number;
  tangoBuffTimer?: number;
  aiLane?: LaneId;
  aiState?: 'push' | 'retreat' | 'fight';
  lastDamagedByHeroId?: string | null;
  lastDamagedByTime?: number;
  assistHeroIds?: Map<string, number>;
  streak?: number;
  lastKillTime?: number;
  multiKillCount?: number;
}

interface Projectile {
  id: number;
  team: EntityTeam;
  sourceId: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  targetId?: string;
  speed: number;
  damage: number;
  color: number;
  radius: number;
  mesh: THREE.Mesh;
  aoeRadius?: number;
  stunDuration?: number;
  slowDuration?: number;
  pierce?: boolean;
  hitIds?: Set<string>;
  life: number;
  isSpell?: boolean;
}

interface SpellZone {
  id: number;
  team: EntityTeam;
  sourceId: string;
  x: number;
  z: number;
  radius: number;
  mesh: THREE.Group;
  kind: 'wrath' | 'meteor' | 'storm' | 'snare' | 'ring_fx' | 'move_marker';
  timer: number;
  duration: number;
  tickTimer: number;
  damage: number;
  triggered?: boolean;
  meteorCount?: number;
}

interface Particle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale0: number;
  gravity: number;
}

interface RuneEntity {
  id: string;
  type: RuneType;
  spotIdx: number;
  x: number;
  z: number;
  mesh: THREE.Group;
}

interface FloatingText {
  x: number;
  y: number;
  z: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  size: number;
}

interface BeamFx {
  line: THREE.Line;
  life: number;
  maxLife: number;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
}

const HERO_NAMES_DIRE: Record<HeroClassId, string> = {
  paladin: 'Тёмный Рыцарь',
  mage: 'Маг Бури',
  ranger: 'Кровавый Лучник',
  berserker: 'Палач Бездны',
  assassin: 'Тень Клинка',
  warlock: 'Повелитель Пепла',
};

const isSoftwareGl = (() => {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
})();

export class MobaEngine {
  private container: HTMLElement;
  private overlayCanvas: HTMLCanvasElement;
  private overlayCtx: CanvasRenderingContext2D;
  private minimapCanvas: HTMLCanvasElement | null = null;
  private callbacks: EngineCallbacks;

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private sunLight!: THREE.DirectionalLight;
  private textures!: ProceduralTextureSet;
  private waterMesh: THREE.Mesh | null = null;
  private ambientPoints: THREE.Points | null = null;
  private webglError: string | null = null;

  private phase: GamePhase = 'title';
  private selectedClass: HeroClassId = 'paladin';
  private matchTime = 0;
  private waveTimer = 1.5;
  private waveCount = 0;
  private runeTimer = 18;
  private entitySeq = 1;
  private fxSeq = 1;

  // Interactive destructible forest state
  private trees: InteractiveTree[] = [];
  private stumpMesh: THREE.InstancedMesh | null = null;
  private treeGrid: Map<number, InteractiveTree[]> = new Map();
  private zeroMatrix = new THREE.Matrix4().makeScale(0, 0, 0);
  private tangoPending = false;
  private tangoCooldown = 0;
  private readonly TANGO_COOLDOWN_TOTAL = 14;

  private entities: Map<string, Entity> = new Map();
  private projectiles: Projectile[] = [];
  private zones: SpellZone[] = [];
  private particles: Particle[] = [];
  private runes: RuneEntity[] = [];
  private floats: FloatingText[] = [];
  private beams: BeamFx[] = [];
  private campRespawnTimers: Map<string, number> = new Map();
  private playerHeroId = '';

  private radiantKills = 0;
  private direKills = 0;
  private firstBloodTaken = false;
  private announcement: KillAnnouncement | null = null;
  private announcementSeq = 1;

  // Camera state
  private camTarget = new THREE.Vector3(-22, 0, 22);
  private camDesiredTarget = new THREE.Vector3(-22, 0, 22);
  private camZoom = 48;
  private camDesiredZoom = 48;
  private camLocked = false;
  private titleAngle = 0;
  private screenShake = 0;

  // Input state
  private keys = new Set<string>();
  private mouseClient = { x: 0, y: 0 };
  private pointerInsideWindow = false;
  private mouseWorld: Vec2 = { x: 0, z: 0 };
  private pendingAbilityKey: 'Q' | 'W' | 'E' | 'R' | null = null;
  private pendingAttackMove = false;
  private isMiddleDragging = false;
  private lastDrag = { x: 0, y: 0 };

  // Shared transient geometries/materials for particles & projectiles
  private sharedSphereGeo = new THREE.SphereGeometry(0.32, 8, 6);
  private sharedBoxGeo = new THREE.BoxGeometry(0.28, 0.28, 0.28);
  private towerTargetLine: THREE.Line | null = null;

  // Loop management
  private frameId = 0;
  private lastTime = 0;
  private hudEmitAccum = 0;
  private minimapAccum = 0;
  private disposed = false;
  private pendingStartVoiceTimeout: number | null = null;

  constructor(container: HTMLElement, overlayCanvas: HTMLCanvasElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.overlayCanvas = overlayCanvas;
    this.overlayCtx = overlayCanvas.getContext('2d')!;
    this.callbacks = callbacks;

    this.initRenderer();
    if (!this.webglError) {
      this.initScene();
      this.bindEvents();
      this.spawnPreviewWorld('paladin');
      this.lastTime = performance.now();
      this.emitHud();
      this.tick();
    } else {
      this.emitHud();
    }
  }

  public setMinimapCanvas(canvas: HTMLCanvasElement | null) {
    this.minimapCanvas = canvas;
    if (canvas) {
      this.drawMinimap();
    }
  }

  private initRenderer() {
    try {
      const renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 0.86;
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.setSize(this.container.clientWidth || window.innerWidth, this.container.clientHeight || window.innerHeight);

      renderer.domElement.style.display = 'block';
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        this.webglError = 'Контекст WebGL потерян. Попробуйте обновить страницу.';
        this.emitHud();
      });
      renderer.domElement.addEventListener('webglcontextrestored', () => {
        this.webglError = null;
        this.emitHud();
      });

      this.container.innerHTML = '';
      this.container.appendChild(renderer.domElement);
      this.renderer = renderer;
    } catch {
      this.webglError = 'Не удалось инициализировать 3D-ускорение WebGL.';
    }
  }

  private initScene() {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1f282e);
    scene.fog = new THREE.FogExp2(0x212a30, 0.0036);
    this.scene = scene;

    // Softened studio reflections so metal & crystals look grounded, never blinding
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.34;
    pmremGenerator.dispose();

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const camera = new THREE.PerspectiveCamera(40, w / h, 0.5, 580);
    this.camera = camera;

    // Resize 2D overlay canvas
    this.resizeOverlay();

    // Calm overcast outdoor lighting (easy on the eyes for long matches)
    const hemi = new THREE.HemisphereLight(0x90aec2, 0x2c3627, 0.64);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xf0dac0, 1.42);
    sun.position.set(-28, 52, 34);
    sun.castShadow = !isSoftwareGl;
    sun.shadow.mapSize.set(2048, 2048);
    const d = 66;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.camera.near = 10;
    sun.shadow.camera.far = 175;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.03;
    scene.add(sun);
    scene.add(sun.target);
    this.sunLight = sun;

    // Soft cool rim backlight for silhouette separation without glare
    const rim = new THREE.DirectionalLight(0x7ca0bd, 0.42);
    rim.position.set(42, 26, -38);
    scene.add(rim);

    // Muted warm glow lights perched above Radiant & Dire Ancients
    const radGlow = new THREE.PointLight(0x52a880, 9, 26, 1.5);
    radGlow.position.set(RADIANT_ANCIENT_POS.x, groundHeightAt(RADIANT_ANCIENT_POS.x, RADIANT_ANCIENT_POS.z) + 6.5, RADIANT_ANCIENT_POS.z);
    scene.add(radGlow);

    const dirGlow = new THREE.PointLight(0xc46144, 10, 26, 1.5);
    dirGlow.position.set(DIRE_ANCIENT_POS.x, groundHeightAt(DIRE_ANCIENT_POS.x, DIRE_ANCIENT_POS.z) + 6.5, DIRE_ANCIENT_POS.z);
    scene.add(dirGlow);

    // Generate procedural textures & build arena
    const maxAniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    this.textures = createProceduralTextures(maxAniso);
    const { water, ambientPoints, trees, stumpMesh } = buildArenaEnvironment(scene, this.textures);
    this.waterMesh = water;
    this.ambientPoints = ambientPoints;
    this.trees = trees;
    this.stumpMesh = stumpMesh;
    this.treeGrid.clear();
    for (const tr of trees) {
      const key = this.treeCellKey(Math.floor(tr.x / 8), Math.floor(tr.z / 8));
      let list = this.treeGrid.get(key);
      if (!list) {
        list = [];
        this.treeGrid.set(key, list);
      }
      list.push(tr);
    }

    // Tower warning laser line
    const lineGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
    const lineMat = new THREE.LineBasicMaterial({ color: 0xff4444, transparent: true, opacity: 0.78 });
    this.towerTargetLine = new THREE.Line(lineGeo, lineMat);
    this.towerTargetLine.visible = false;
    scene.add(this.towerTargetLine);

    if (!isSoftwareGl) {
      this.renderer.compile(scene, camera);
    }
  }

  private clearDynamicEntities() {
    for (const ent of this.entities.values()) {
      this.scene.remove(ent.model.root);
    }
    this.entities.clear();

    for (const p of this.projectiles) this.scene.remove(p.mesh);
    this.projectiles = [];

    for (const z of this.zones) this.scene.remove(z.mesh);
    this.zones = [];

    for (const pt of this.particles) this.scene.remove(pt.mesh);
    this.particles = [];

    for (const r of this.runes) this.scene.remove(r.mesh);
    this.runes = [];

    for (const b of this.beams) this.scene.remove(b.line);
    this.beams = [];

    this.floats = [];
    this.campRespawnTimers.clear();
    this.radiantKills = 0;
    this.direKills = 0;
    this.firstBloodTaken = false;
    this.announcement = null;
    this.pendingAbilityKey = null;
    this.pendingAttackMove = false;
    this.tangoPending = false;
    this.tangoCooldown = 0;
    this.waveCount = 0;
    this.restoreAllTrees();
    if (this.pendingStartVoiceTimeout !== null) {
      clearTimeout(this.pendingStartVoiceTimeout);
      this.pendingStartVoiceTimeout = null;
    }
    voiceEngine.clear();
  }

  private treeCellKey(cx: number, cz: number): number {
    return ((cx + 512) << 10) | (cz + 512);
  }

  private restoreAllTrees() {
    if (!this.stumpMesh || this.trees.length === 0) return;
    const dirtyMeshes = new Set<THREE.InstancedMesh>();
    for (const tr of this.trees) {
      if (!tr.alive) {
        tr.alive = true;
        tr.regrowTimer = 0;
        for (const m of tr.meshes) {
          m.setMatrixAt(tr.instanceIdx, tr.baseMatrix);
          dirtyMeshes.add(m);
        }
        this.stumpMesh.setMatrixAt(tr.stumpIdx, this.zeroMatrix);
      }
    }
    dirtyMeshes.forEach((m) => {
      m.instanceMatrix.needsUpdate = true;
    });
    this.stumpMesh.instanceMatrix.needsUpdate = true;
  }

  private destroyTree(tree: InteractiveTree, withFx = true) {
    if (!tree.alive) return;
    tree.alive = false;
    tree.regrowTimer = 65; // Classic Dota tree regrowth (scaled for fast matches)
    for (const m of tree.meshes) {
      m.setMatrixAt(tree.instanceIdx, this.zeroMatrix);
      m.instanceMatrix.needsUpdate = true;
    }
    if (this.stumpMesh) {
      this.stumpMesh.setMatrixAt(tree.stumpIdx, tree.stumpMatrix);
      this.stumpMesh.instanceMatrix.needsUpdate = true;
    }
    if (withFx) {
      const leafColor = tree.isRad ? 0x4ade80 : 0xd97706;
      this.spawnBurst(tree.x, tree.y + 2.2, tree.z, leafColor, 11, 6.2);
      this.spawnBurst(tree.x, tree.y + 0.9, tree.z, tree.isRad ? 0x7c5332 : 0x3b2c26, 6, 4.2);
    }
  }

  private destroyTreesInRadius(x: number, z: number, radius: number) {
    const minCx = Math.floor((x - radius) / 8);
    const maxCx = Math.floor((x + radius) / 8);
    const minCz = Math.floor((z - radius) / 8);
    const maxCz = Math.floor((z + radius) / 8);
    const rSq = radius * radius;
    const dirtyMeshes = new Set<THREE.InstancedMesh>();
    let anyCut = false;
    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cz = minCz; cz <= maxCz; cz++) {
        const list = this.treeGrid.get(this.treeCellKey(cx, cz));
        if (!list) continue;
        for (const tr of list) {
          if (!tr.alive) continue;
          const dx = tr.x - x;
          const dz = tr.z - z;
          if (dx * dx + dz * dz <= rSq) {
            tr.alive = false;
            tr.regrowTimer = 65;
            for (const m of tr.meshes) {
              m.setMatrixAt(tr.instanceIdx, this.zeroMatrix);
              dirtyMeshes.add(m);
            }
            if (this.stumpMesh) {
              this.stumpMesh.setMatrixAt(tr.stumpIdx, tr.stumpMatrix);
            }
            this.spawnBurst(tr.x, tr.y + 2.0, tr.z, tr.isRad ? 0x4ade80 : 0xd97706, 8, 5.4);
            anyCut = true;
          }
        }
      }
    }
    if (anyCut) {
      dirtyMeshes.forEach((m) => {
        m.instanceMatrix.needsUpdate = true;
      });
      if (this.stumpMesh) this.stumpMesh.instanceMatrix.needsUpdate = true;
      soundEngine.playTreeChop();
    }
  }

  private updateTrees(dt: number) {
    const dirtyMeshes = new Set<THREE.InstancedMesh>();
    let anyRegrown = false;
    for (const tr of this.trees) {
      if (tr.alive) continue;
      tr.regrowTimer -= dt;
      if (tr.regrowTimer <= 0) {
        tr.alive = true;
        tr.regrowTimer = 0;
        for (const m of tr.meshes) {
          m.setMatrixAt(tr.instanceIdx, tr.baseMatrix);
          dirtyMeshes.add(m);
        }
        if (this.stumpMesh) {
          this.stumpMesh.setMatrixAt(tr.stumpIdx, this.zeroMatrix);
        }
        anyRegrown = true;
      }
    }
    if (anyRegrown) {
      dirtyMeshes.forEach((m) => {
        m.instanceMatrix.needsUpdate = true;
      });
      if (this.stumpMesh) this.stumpMesh.instanceMatrix.needsUpdate = true;
    }
  }

  private findNearestTree(x: number, z: number, maxRange: number): InteractiveTree | null {
    const minCx = Math.floor((x - maxRange) / 8);
    const maxCx = Math.floor((x + maxRange) / 8);
    const minCz = Math.floor((z - maxRange) / 8);
    const maxCz = Math.floor((z + maxRange) / 8);
    let best: InteractiveTree | null = null;
    let bestDistSq = maxRange * maxRange;
    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cz = minCz; cz <= maxCz; cz++) {
        const list = this.treeGrid.get(this.treeCellKey(cx, cz));
        if (!list) continue;
        for (const tr of list) {
          if (!tr.alive) continue;
          const dx = tr.x - x;
          const dz = tr.z - z;
          const dSq = dx * dx + dz * dz;
          if (dSq < bestDistSq) {
            bestDistSq = dSq;
            best = tr;
          }
        }
      }
    }
    return best;
  }

  private chopTreeWithTango(player: Entity, tree: InteractiveTree) {
    if (!tree.alive || this.tangoCooldown > 0) return;
    this.destroyTree(tree, true);
    soundEngine.playTreeChop();
    this.tangoCooldown = this.TANGO_COOLDOWN_TOTAL;
    this.tangoPending = false;
    player.tangoBuffTimer = 8.0;
    this.addFloat(player.x, player.y + 3.2, player.z, '+22/с Танго', '#4ade80', 14);
    this.emitHud();
  }

  public toggleTangoMode() {
    if (this.phase !== 'playing') return;
    const p = this.getPlayer();
    if (!p || !p.alive) return;
    if (this.tangoCooldown > 0) {
      this.addFloat(p.x, p.y + 3.0, p.z, 'Перезарядка', '#94a3b8', 12);
      return;
    }
    this.tangoPending = !this.tangoPending;
    if (this.tangoPending) {
      this.pendingAbilityKey = null;
      this.pendingAttackMove = false;
    }
    this.emitHud();
  }

  private spawnStructures() {
    // Ancients
    const radAncModel = buildAncientModel('radiant', this.textures);
    const ry = groundHeightAt(RADIANT_ANCIENT_POS.x, RADIANT_ANCIENT_POS.z);
    radAncModel.root.position.set(RADIANT_ANCIENT_POS.x, ry, RADIANT_ANCIENT_POS.z);
    this.scene.add(radAncModel.root);
    this.entities.set('rad-ancient', {
      id: 'rad-ancient',
      kind: 'ancient',
      team: 'radiant',
      name: 'Трон Света',
      x: RADIANT_ANCIENT_POS.x,
      z: RADIANT_ANCIENT_POS.z,
      y: ry,
      vx: 0,
      vz: 0,
      rotation: 0,
      radius: ANCIENT_RADIUS,
      hp: ANCIENT_MAX_HP,
      maxHp: ANCIENT_MAX_HP,
      armor: 10,
      damage: 0,
      attackRange: 0,
      attackCooldown: 1,
      attackTimer: 0,
      isRanged: false,
      projectileSpeed: 0,
      moveSpeed: 0,
      alive: true,
      targetId: null,
      moveDest: null,
      attackMoveDest: null,
      stunTimer: 0,
      rootTimer: 0,
      slowTimer: 0,
      slowFactor: 1,
      hitFlash: 0,
      walkPhase: 0,
      attackAnim: 0,
      model: radAncModel,
    });

    const dirAncModel = buildAncientModel('dire', this.textures);
    const dy = groundHeightAt(DIRE_ANCIENT_POS.x, DIRE_ANCIENT_POS.z);
    dirAncModel.root.position.set(DIRE_ANCIENT_POS.x, dy, DIRE_ANCIENT_POS.z);
    this.scene.add(dirAncModel.root);
    this.entities.set('dir-ancient', {
      id: 'dir-ancient',
      kind: 'ancient',
      team: 'dire',
      name: 'Трон Тьмы',
      x: DIRE_ANCIENT_POS.x,
      z: DIRE_ANCIENT_POS.z,
      y: dy,
      vx: 0,
      vz: 0,
      rotation: 0,
      radius: ANCIENT_RADIUS,
      hp: ANCIENT_MAX_HP,
      maxHp: ANCIENT_MAX_HP,
      armor: 10,
      damage: 0,
      attackRange: 0,
      attackCooldown: 1,
      attackTimer: 0,
      isRanged: false,
      projectileSpeed: 0,
      moveSpeed: 0,
      alive: true,
      targetId: null,
      moveDest: null,
      attackMoveDest: null,
      stunTimer: 0,
      rootTimer: 0,
      slowTimer: 0,
      slowFactor: 1,
      hitFlash: 0,
      walkPhase: 0,
      attackAnim: 0,
      model: dirAncModel,
    });

    // Defense Towers
    for (const tb of TOWER_BLUEPRINTS) {
      const m = buildTowerModel(tb.team, tb.tier, this.textures);
      const y = groundHeightAt(tb.pos.x, tb.pos.z);
      m.root.position.set(tb.pos.x, y, tb.pos.z);
      this.scene.add(m.root);
      const maxHp = tb.tier === 2 ? TOWER_MAX_HP_T2 : TOWER_MAX_HP_T1;
      const dmg = tb.tier === 2 ? TOWER_DAMAGE_T2 : TOWER_DAMAGE_T1;
      this.entities.set(tb.id, {
        id: tb.id,
        kind: 'tower',
        team: tb.team,
        name: tb.team === 'radiant' ? `Башня Света Т${tb.tier}` : `Башня Тьмы Т${tb.tier}`,
        x: tb.pos.x,
        z: tb.pos.z,
        y,
        vx: 0,
        vz: 0,
        rotation: 0,
        radius: TOWER_RADIUS,
        hp: maxHp,
        maxHp,
        armor: 9 + tb.tier * 2,
        damage: dmg,
        attackRange: TOWER_ATTACK_RANGE,
        attackCooldown: 1.3,
        attackTimer: 0,
        isRanged: true,
        projectileSpeed: 26,
        moveSpeed: 0,
        alive: true,
        targetId: null,
        moveDest: null,
        attackMoveDest: null,
        stunTimer: 0,
        rootTimer: 0,
        slowTimer: 0,
        slowFactor: 1,
        hitFlash: 0,
        walkPhase: 0,
        attackAnim: 0,
        model: m,
        lane: tb.lane,
        tier: tb.tier,
      });
    }

    // Destructible Dota 2 Barracks (Melee + Ranged × 3 Lanes × 2 Teams)
    for (const bp of BARRACKS_BLUEPRINTS) {
      const m = buildBarracksModel(bp.team, bp.kind, this.textures);
      const y = groundHeightAt(bp.pos.x, bp.pos.z);
      m.root.position.set(bp.pos.x, y, bp.pos.z);
      m.root.rotation.y = bp.rotation;
      this.scene.add(m.root);
      const maxHp = bp.kind === 'melee' ? BARRACKS_MAX_HP_MELEE : BARRACKS_MAX_HP_RANGED;
      const teamLabel = bp.team === 'radiant' ? 'Света' : 'Тьмы';
      const kindLabel = bp.kind === 'melee' ? 'мечников' : 'магов';
      this.entities.set(bp.id, {
        id: bp.id,
        kind: 'barracks',
        team: bp.team,
        name: `Казармы ${kindLabel} ${teamLabel}`,
        x: bp.pos.x,
        z: bp.pos.z,
        y,
        vx: 0,
        vz: 0,
        rotation: bp.rotation,
        radius: BARRACKS_RADIUS,
        hp: maxHp,
        maxHp,
        armor: bp.kind === 'melee' ? 12 : 8,
        damage: 0,
        attackRange: 0,
        attackCooldown: 1,
        attackTimer: 0,
        isRanged: false,
        projectileSpeed: 0,
        moveSpeed: 0,
        alive: true,
        targetId: null,
        moveDest: null,
        attackMoveDest: null,
        stunTimer: 0,
        rootTimer: 0,
        slowTimer: 0,
        slowFactor: 1,
        hitFlash: 0,
        walkPhase: 0,
        attackAnim: 0,
        model: m,
        lane: bp.lane,
        barracksKind: bp.kind,
      });
    }
  }

  private createHeroEntity(
    classId: HeroClassId,
    team: Team,
    isPlayer: boolean,
    spawnPos: Vec2,
    aiLane: LaneId,
  ): Entity {
    const cfg = HERO_CLASSES[classId];
    const model = buildHeroModel(classId, team, this.textures.contactShadow, isPlayer);
    const y = groundHeightAt(spawnPos.x, spawnPos.z);
    model.root.position.set(spawnPos.x, y, spawnPos.z);
    this.scene.add(model.root);

    const id = `hero-${team}-${classId}-${this.entitySeq++}`;
    const entity: Entity = {
      id,
      kind: 'hero',
      team,
      name: team === 'radiant' ? cfg.name : HERO_NAMES_DIRE[classId],
      x: spawnPos.x,
      z: spawnPos.z,
      y,
      vx: 0,
      vz: 0,
      rotation: team === 'radiant' ? Math.PI * 0.75 : -Math.PI * 0.25,
      radius: HERO_RADIUS,
      hp: cfg.maxHp,
      maxHp: cfg.maxHp,
      armor: cfg.armor,
      damage: cfg.damage,
      attackRange: cfg.attackRange,
      attackCooldown: cfg.attackCooldown,
      attackTimer: 0,
      isRanged: cfg.isRanged,
      projectileSpeed: cfg.projectileSpeed,
      moveSpeed: cfg.moveSpeed,
      alive: true,
      targetId: null,
      moveDest: null,
      attackMoveDest: null,
      stunTimer: 0,
      rootTimer: 0,
      slowTimer: 0,
      slowFactor: 1,
      hitFlash: 0,
      walkPhase: 0,
      attackAnim: 0,
      model,
      classId,
      isPlayer,
      level: 1,
      xp: 0,
      mana: cfg.maxMana,
      maxMana: cfg.maxMana,
      hpRegen: cfg.hpRegen,
      manaRegen: cfg.manaRegen,
      shield: 0,
      shieldTimer: 0,
      gold: 625, // Classic Dota starting gold!
      kills: 0,
      deaths: 0,
      assists: 0,
      cs: 0,
      respawnTimer: 0,
      skillPoints: 1, // Level 1 starts with 1 skill point ready
      abilityLevels: [isPlayer ? 0 : 1, 0, 0, 0],
      abilityCooldowns: [0, 0, 0, 0],
      items: [null, null, null, null, null, null],
      hasteTimer: 0,
      damageBuffTimer: 0,
      regenBuffTimer: 0,
      atkSpeedBuffTimer: 0,
      aiLane,
      aiState: 'push',
      lastDamagedByHeroId: null,
      lastDamagedByTime: -999,
      assistHeroIds: new Map(),
      streak: 0,
      lastKillTime: -999,
      multiKillCount: 0,
    };

    // Give AI heroes automatic first ability point used
    if (!isPlayer) {
      entity.skillPoints = 0;
    }

    this.entities.set(id, entity);
    return entity;
  }

  public spawnPreviewWorld(classId: HeroClassId) {
    this.selectedClass = classId;
    this.clearDynamicEntities();
    this.spawnStructures();

    // Place 5v5 hero showcase on the mid river bridge for the live title backdrop
    const hero = this.createHeroEntity(classId, 'radiant', true, { x: -4.5, z: 4.5 }, 'mid');
    this.playerHeroId = hero.id;
    const otherClasses = HERO_CLASS_ORDER.filter((c) => c !== classId);
    this.createHeroEntity(otherClasses[0], 'radiant', false, { x: -9.5, z: 8.5 }, 'top');
    this.createHeroEntity(otherClasses[1], 'radiant', false, { x: -1.5, z: 10.5 }, 'bot');
    this.createHeroEntity(otherClasses[2], 'radiant', false, { x: -12.5, z: 3.5 }, 'top');
    this.createHeroEntity(otherClasses[3], 'radiant', false, { x: -6.5, z: 12.5 }, 'bot');

    this.createHeroEntity('paladin', 'dire', false, { x: 4.5, z: -4.5 }, 'mid');
    this.createHeroEntity('mage', 'dire', false, { x: 10.5, z: -1.5 }, 'top');
    this.createHeroEntity('ranger', 'dire', false, { x: 1.5, z: -10.5 }, 'bot');
    this.createHeroEntity('berserker', 'dire', false, { x: 7.5, z: -11.5 }, 'top');
    this.createHeroEntity('warlock', 'dire', false, { x: 12.5, z: -6.5 }, 'bot');
    this.spawnAllNeutralCamps();
    this.spawnRune(0, 'damage');
    this.spawnRune(1, 'regen');
    this.camTarget.set(0, 0, 0);
  }

  public selectHeroClass(classId: HeroClassId) {
    soundEngine.unlock();
    voiceEngine.unlock();
    this.selectedClass = classId;
    if (this.phase === 'title') {
      this.spawnPreviewWorld(classId);
    }
    voiceEngine.playHeroLine(classId, 'select', 'radiant', true);
  }

  public startMatch(classId?: HeroClassId) {
    soundEngine.unlock();
    voiceEngine.unlock();
    if (classId) this.selectedClass = classId;
    this.clearDynamicEntities();
    this.spawnStructures();

    this.matchTime = 0;
    this.waveTimer = 3.0;
    this.runeTimer = 45;

    // Spawn full 5v5 teams across 3 lanes!
    const player = this.createHeroEntity(
      this.selectedClass,
      'radiant',
      true,
      { x: RADIANT_ANCIENT_POS.x + 8, z: RADIANT_ANCIENT_POS.z - 8 },
      'mid',
    );
    this.playerHeroId = player.id;

    const allies = HERO_CLASS_ORDER.filter((c) => c !== this.selectedClass);
    this.createHeroEntity(allies[0], 'radiant', false, { x: RADIANT_ANCIENT_POS.x - 2, z: RADIANT_ANCIENT_POS.z - 10 }, 'top');
    this.createHeroEntity(allies[1], 'radiant', false, { x: RADIANT_ANCIENT_POS.x + 10, z: RADIANT_ANCIENT_POS.z + 2 }, 'bot');
    this.createHeroEntity(allies[2], 'radiant', false, { x: RADIANT_ANCIENT_POS.x - 7, z: RADIANT_ANCIENT_POS.z - 4 }, 'top');
    this.createHeroEntity(allies[3], 'radiant', false, { x: RADIANT_ANCIENT_POS.x + 4, z: RADIANT_ANCIENT_POS.z + 7 }, 'bot');

    this.createHeroEntity('paladin', 'dire', false, { x: DIRE_ANCIENT_POS.x - 8, z: DIRE_ANCIENT_POS.z + 8 }, 'mid');
    this.createHeroEntity('mage', 'dire', false, { x: DIRE_ANCIENT_POS.x - 10, z: DIRE_ANCIENT_POS.z - 2 }, 'top');
    this.createHeroEntity('ranger', 'dire', false, { x: DIRE_ANCIENT_POS.x + 2, z: DIRE_ANCIENT_POS.z + 10 }, 'bot');
    this.createHeroEntity('berserker', 'dire', false, { x: DIRE_ANCIENT_POS.x + 7, z: DIRE_ANCIENT_POS.z + 4 }, 'top');
    this.createHeroEntity('warlock', 'dire', false, { x: DIRE_ANCIENT_POS.x - 4, z: DIRE_ANCIENT_POS.z - 7 }, 'bot');

    // Initial wave & jungle camps spawn right away for instant action
    this.spawnCreepWave();
    this.spawnAllNeutralCamps();
    this.spawnRune(0, 'regen');
    this.spawnRune(1, 'damage');

    this.camLocked = false;
    this.camZoom = 48;
    this.camDesiredZoom = 48;
    this.camTarget.set(player.x, 0, player.z);
    this.camDesiredTarget.set(player.x, 0, player.z);

    this.phase = 'playing';
    this.showAnnouncement('БИТВА НАЧАЛАСЬ!', 'Выберите навык (Q) и отправляйтесь на линию', 'neutral', 3.6);
    soundEngine.playMatchHorn();
    voiceEngine.playAnnouncer('Битва началась!', 'neutral');
    const selectedHeroId = this.selectedClass;
    const startLineText = voiceEngine.prefetchHeroStartLine(selectedHeroId);
    this.pendingStartVoiceTimeout = window.setTimeout(() => {
      this.pendingStartVoiceTimeout = null;
      if (!this.disposed && this.phase === 'playing') {
        voiceEngine.playHeroText(selectedHeroId, startLineText, 'radiant', true);
      }
    }, 2400);
    this.emitHud();
  }

  public togglePause() {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.emitHud();
    } else if (this.phase === 'paused') {
      this.phase = 'playing';
      this.lastTime = performance.now();
      this.emitHud();
    }
  }

  public returnToTitle() {
    if (this.pendingStartVoiceTimeout !== null) {
      clearTimeout(this.pendingStartVoiceTimeout);
      this.pendingStartVoiceTimeout = null;
    }
    voiceEngine.clear();
    this.phase = 'title';
    this.spawnPreviewWorld(this.selectedClass);
    this.emitHud();
  }

  public toggleMute() {
    soundEngine.setMuted(!soundEngine.isMuted());
    voiceEngine.setMuted(soundEngine.isMuted());
    this.emitHud();
  }

  public toggleCameraLock() {
    this.camLocked = !this.camLocked;
    if (this.camLocked) {
      const p = this.getPlayer();
      if (p) {
        this.camDesiredTarget.set(p.x, 0, p.z);
      }
    }
    this.emitHud();
  }

  public centerCameraOnHero() {
    const p = this.getPlayer();
    if (p) {
      this.camDesiredTarget.set(p.x, 0, p.z);
    }
  }

  public triggerAbilityFromUi(idx: number) {
    if (this.phase !== 'playing') return;
    const p = this.getPlayer();
    if (!p || !p.alive || !p.classId) return;
    const cfg = HERO_CLASSES[p.classId];
    const ab = cfg.abilities[idx];
    if (!ab) return;
    if ((p.abilityLevels?.[idx] ?? 0) === 0) return;
    if ((p.abilityCooldowns?.[idx] ?? 0) > 0) return;
    if ((p.mana ?? 0) < ab.manaCost) return;

    if (ab.targetType === 'self') {
      this.castAbility(p, idx, { x: p.x, z: p.z });
    } else {
      this.pendingAbilityKey = ab.key;
      this.pendingAttackMove = false;
    }
  }

  public levelUpAbility(idx: number) {
    const p = this.getPlayer();
    if (!p || !p.classId || (p.skillPoints ?? 0) <= 0) return;
    const ab = HERO_CLASSES[p.classId].abilities[idx];
    const cur = p.abilityLevels![idx];
    if (cur >= ab.maxLevel) return;
    // Ultimates unlock at level 6
    if (idx === 3 && (p.level ?? 1) < 6 && cur === 0) return;
    p.abilityLevels![idx] = cur + 1;
    p.skillPoints = (p.skillPoints ?? 1) - 1;
    soundEngine.playCoin();
    this.emitHud();
  }

  public buyItem(itemId: string) {
    const p = this.getPlayer();
    if (!p || this.phase !== 'playing') return;
    const item = ITEMS_BY_ID[itemId];
    if (!item) return;
    if ((p.gold ?? 0) < item.cost) return;
    const emptySlot = p.items!.findIndex((s) => s === null);
    if (emptySlot === -1) return;

    p.gold! -= item.cost;
    p.items![emptySlot] = itemId;
    this.recalcHeroStats(p);
    if (item.bonuses.maxHp) p.hp = Math.min(p.maxHp, p.hp + item.bonuses.maxHp);
    if (item.bonuses.maxMana) p.mana = Math.min(p.maxMana!, p.mana! + item.bonuses.maxMana);
    soundEngine.playCoin();
    if (p.classId) voiceEngine.playHeroLine(p.classId, 'buy', 'radiant');
    this.addFloat(p.x, p.y + 3.2, p.z, `+ ${item.name}`, '#facc15', 14);
    this.emitHud();
  }

  public sellItem(slotIdx: number) {
    const p = this.getPlayer();
    if (!p || this.phase !== 'playing') return;
    const id = p.items?.[slotIdx];
    if (!id) return;
    const item = ITEMS_BY_ID[id];
    p.items![slotIdx] = null;
    p.gold! += Math.floor(item.cost * 0.7);
    this.recalcHeroStats(p);
    soundEngine.playCoin();
    this.emitHud();
  }

  private getPlayer(): Entity | undefined {
    return this.entities.get(this.playerHeroId);
  }

  private recalcHeroStats(h: Entity) {
    if (!h.classId || !h.level) return;
    const cfg = HERO_CLASSES[h.classId];
    const lvlMinus = h.level - 1;

    let maxHp = cfg.maxHp + lvlMinus * cfg.hpPerLevel;
    let maxMana = cfg.maxMana + lvlMinus * cfg.manaPerLevel;
    let damage = cfg.damage + lvlMinus * cfg.damagePerLevel;
    let armor = cfg.armor + lvlMinus * cfg.armorPerLevel;
    let moveSpeed = cfg.moveSpeed;
    let hpRegen = cfg.hpRegen + lvlMinus * 0.35;
    let manaRegen = cfg.manaRegen + lvlMinus * 0.25;
    let atkSpeedBonus = lvlMinus * 0.035;

    for (const id of h.items || []) {
      if (!id) continue;
      const it = ITEMS_BY_ID[id];
      if (!it) continue;
      if (it.bonuses.maxHp) maxHp += it.bonuses.maxHp;
      if (it.bonuses.maxMana) maxMana += it.bonuses.maxMana;
      if (it.bonuses.damage) damage += it.bonuses.damage;
      if (it.bonuses.armor) armor += it.bonuses.armor;
      if (it.bonuses.moveSpeed) moveSpeed += it.bonuses.moveSpeed;
      if (it.bonuses.hpRegen) hpRegen += it.bonuses.hpRegen;
      if (it.bonuses.manaRegen) manaRegen += it.bonuses.manaRegen;
      if (it.bonuses.attackSpeed) atkSpeedBonus += it.bonuses.attackSpeed;
    }

    if ((h.atkSpeedBuffTimer ?? 0) > 0) atkSpeedBonus += 0.65;

    const hpPct = h.maxHp > 0 ? h.hp / h.maxHp : 1;
    const mpPct = (h.maxMana ?? 1) > 0 ? (h.mana ?? 0) / (h.maxMana ?? 1) : 1;

    h.maxHp = Math.round(maxHp);
    h.hp = Math.min(h.maxHp, Math.max(1, hpPct * h.maxHp));
    h.maxMana = Math.round(maxMana);
    h.mana = Math.min(h.maxMana, mpPct * h.maxMana);
    h.damage = Math.round(damage);
    h.armor = Number(armor.toFixed(1));
    h.moveSpeed = moveSpeed;
    h.hpRegen = hpRegen;
    h.manaRegen = manaRegen;
    h.attackCooldown = Math.max(0.28, cfg.attackCooldown / (1 + atkSpeedBonus));
  }

  private getHeroCritAndLifesteal(h: Entity): { critChance: number; lifesteal: number } {
    let critChance = 0;
    let lifesteal = 0;
    for (const id of h.items || []) {
      if (!id) continue;
      const it = ITEMS_BY_ID[id];
      if (!it) continue;
      if (it.bonuses.critChance) critChance = Math.min(0.65, critChance + it.bonuses.critChance);
      if (it.bonuses.lifesteal) lifesteal = Math.min(0.5, lifesteal + it.bonuses.lifesteal);
    }
    return { critChance, lifesteal };
  }

  private spawnCreepWave() {
    this.waveCount++;
    const spawnSiege = this.waveCount % 2 === 0;
    const lanes: LaneId[] = ['mid', 'top', 'bot'];
    for (const lane of lanes) {
      const wps = LANE_WAYPOINTS[lane];
      (['radiant', 'dire'] as Team[]).forEach((team) => {
        const enemyTeam: Team = team === 'radiant' ? 'dire' : 'radiant';
        let enemyMeleeAlive = false;
        let enemyRangedAlive = false;
        let enemyBarracksTotal = 0;
        for (const ent of this.entities.values()) {
          if (ent.kind === 'barracks' && ent.alive && ent.team === enemyTeam) {
            enemyBarracksTotal++;
            if (ent.lane === lane) {
              if (ent.barracksKind === 'melee') enemyMeleeAlive = true;
              else if (ent.barracksKind === 'ranged') enemyRangedAlive = true;
            }
          }
        }
        const isMega = enemyBarracksTotal === 0;
        const superMelee = !isMega && !enemyMeleeAlive;
        const superRanged = !isMega && !enemyRangedAlive;

        const start = team === 'radiant' ? wps[0] : wps[wps.length - 1];
        const dir = team === 'radiant' ? 1 : -1;
        const unitCount = spawnSiege ? 5 : 4;
        // 3 melee + 1 ranged (+1 Dota 2 Siege Catapult every 2nd wave!)
        for (let i = 0; i < unitCount; i++) {
          const isSiege = i === 4;
          const isRanged = i === 3 || isSiege;
          const creepTier: CreepTier = isMega
            ? 'mega'
            : isSiege
              ? superMelee && superRanged
                ? 'super'
                : 'normal'
              : isRanged && superRanged
                ? 'super'
                : !isRanged && superMelee
                  ? 'super'
                  : 'normal';

          const jitterX = (i - (unitCount - 1) / 2) * 1.3;
          const jitterZ = (i % 2 === 0 ? -1 : 1) * (isSiege ? 2.1 : 0.95) * dir;
          const x = start.x + jitterX;
          const z = start.z + jitterZ;
          const y = groundHeightAt(x, z);
          const model = buildCreepModel(
            team,
            isRanged,
            this.textures.contactShadow,
            creepTier,
            isSiege ? 'siege' : isRanged ? 'ranged' : 'melee',
          );
          const scale = isSiege
            ? isMega
              ? 1.18
              : 1.04
            : isMega
              ? isRanged
                ? 1.24
                : 1.34
              : creepTier === 'super'
                ? isRanged
                  ? 1.16
                  : 1.22
                : 1.0;
          if (scale !== 1.0) model.root.scale.setScalar(scale);
          model.root.position.set(x, y, z);
          this.scene.add(model.root);

          const id = `creep-${team}-${lane}-${this.entitySeq++}`;
          const maxHp = isSiege
            ? isMega
              ? 680
              : creepTier === 'super'
                ? 560
                : 430
            : isMega
              ? isRanged
                ? 480
                : 720
              : isRanged
                ? superRanged
                  ? 360
                  : 210
                : superMelee
                  ? 560
                  : 340;
          const damage = isSiege
            ? isMega
              ? 68
              : creepTier === 'super'
                ? 56
                : 44
            : isMega
              ? isRanged
                ? 60
                : 52
              : isRanged
                ? superRanged
                  ? 44
                  : 24
                : superMelee
                  ? 38
                  : 21;
          const armor = isSiege
            ? isMega
              ? 5.0
              : 3.0
            : isMega
              ? isRanged
                ? 3.5
                : 5.5
              : isRanged
                ? superRanged
                  ? 2.5
                  : 1
                : superMelee
                  ? 4.5
                  : 2.5;
          const name = isSiege
            ? isMega
              ? 'Мега-катапульта'
              : 'Катапульта'
            : isMega
              ? isRanged
                ? 'Мега-маг'
                : 'Мега-воин'
              : isRanged
                ? superRanged
                  ? 'Супер-маг'
                  : 'Маг-крип'
                : superMelee
                  ? 'Супер-воин'
                  : 'Воин-крип';

          this.entities.set(id, {
            id,
            kind: 'creep',
            team,
            name,
            x,
            z,
            y,
            vx: 0,
            vz: 0,
            rotation: 0,
            radius: isSiege ? 1.15 : CREEP_RADIUS * (scale > 1.2 ? 1.15 : 1.0),
            hp: maxHp,
            maxHp,
            armor,
            damage,
            attackRange: isSiege ? 13.5 : isRanged ? 9.5 : 2.1,
            attackCooldown: isSiege ? 2.65 : isRanged ? 1.48 : 1.28,
            attackTimer: Math.random() * 0.4,
            isRanged,
            projectileSpeed: isSiege ? 14 : 17,
            moveSpeed: isSiege ? 2.95 : 3.2,
            alive: true,
            targetId: null,
            moveDest: null,
            attackMoveDest: null,
            stunTimer: 0,
            rootTimer: 0,
            slowTimer: 0,
            slowFactor: 1,
            hitFlash: 0,
            walkPhase: Math.random() * 6,
            attackAnim: 0,
            model,
            lane,
            waypointIdx: team === 'radiant' ? 1 : wps.length - 2,
            isRangedCreep: isRanged,
            isSiegeCreep: isSiege,
            goldReward: isSiege ? 68 : isMega ? 24 : superMelee || superRanged ? 32 : isRanged ? 48 : 38,
            xpReward: isSiege ? 76 : isMega ? 30 : superMelee || superRanged ? 38 : isRanged ? 52 : 42,
            creepSlotAngle: ((i * 2.15 + (dir > 0 ? 0 : Math.PI)) % (Math.PI * 2)),
            laneRankOffset: isSiege ? -4.4 : isRanged ? -2.2 : 1.1,
            laneLateralOffset: isSiege ? 0 : isRanged ? 0 : (i - 1) * 1.9,
            creepAggroTimer: 0,
            creepAggroCooldown: 0,
            lastTowerHitTime: -99,
            stuckTimer: 0,
            sidestepSign: i % 2 === 0 ? 1 : -1,
          });
        }
      });
    }
  }

  private spawnRune(spotIdx: number, forcedType?: RuneType) {
    // Replace if spot already has rune
    const existing = this.runes.findIndex((r) => r.spotIdx === spotIdx);
    if (existing !== -1) {
      this.scene.remove(this.runes[existing].mesh);
      this.runes.splice(existing, 1);
    }
    const spot = RUNE_SPOTS[spotIdx];
    const pool: RuneType[] = ['haste', 'damage', 'regen'];
    const type = forcedType ?? pool[Math.floor(Math.random() * pool.length)];
    const mesh = buildRuneModel(type);
    const y = Math.max(-0.56, groundHeightAt(spot.x, spot.z)) + 0.25;
    mesh.position.set(spot.x, y, spot.z);
    this.scene.add(mesh);
    this.runes.push({
      id: `rune-${this.fxSeq++}`,
      type,
      spotIdx,
      x: spot.x,
      z: spot.z,
      mesh,
    });
  }

  // Handle minimap mouse interactions
  public handleMinimapPointer(normX: number, normY: number, isRightClick: boolean) {
    const wx = (normX - 0.5) * MAP_HALF * 2;
    const wz = (normY - 0.5) * MAP_HALF * 2;
    if (isRightClick && this.phase === 'playing') {
      const p = this.getPlayer();
      if (p && p.alive) {
        p.targetId = null;
        p.attackMoveDest = null;
        p.moveDest = { x: wx, z: wz };
        this.spawnMoveMarker(wx, wz, 0x34d399);
      }
    } else {
      this.camLocked = false;
      this.camDesiredTarget.set(wx, 0, wz);
    }
  }

  private bindEvents() {
    const dom = this.renderer.domElement;

    const updateMouseWorld = (clientX: number, clientY: number) => {
      this.mouseClient.x = clientX;
      this.mouseClient.y = clientY;
      const rect = dom.getBoundingClientRect();
      _mouseNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      _mouseNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      _raycaster.setFromCamera(_mouseNdc, this.camera);
      _groundPlane.constant = 0;
      if (_raycaster.ray.intersectPlane(_groundPlane, _vec3)) {
        const elev = groundHeightAt(_vec3.x, _vec3.z);
        if (Math.abs(elev) > 0.2) {
          _groundPlane.constant = -elev;
          _raycaster.ray.intersectPlane(_groundPlane, _vec3);
          _groundPlane.constant = 0;
        }
        this.mouseWorld.x = THREE.MathUtils.clamp(_vec3.x, -MAP_HALF + 2, MAP_HALF - 2);
        this.mouseWorld.z = THREE.MathUtils.clamp(_vec3.z, -MAP_HALF + 2, MAP_HALF - 2);
      }
    };

    const pickEnemyNearPoint = (wx: number, wz: number, team: EntityTeam): Entity | null => {
      let best: Entity | null = null;
      let bestDist = 3.2;
      for (const ent of this.entities.values()) {
        if (!ent.alive || ent.team === team) continue;
        const d = Math.hypot(ent.x - wx, ent.z - wz) - ent.radius * 0.65;
        if (d < bestDist) {
          bestDist = d;
          best = ent;
        }
      }
      return best;
    };

    const onPointerMove = (e: PointerEvent) => {
      this.pointerInsideWindow = true;
      updateMouseWorld(e.clientX, e.clientY);
      if (this.isMiddleDragging && this.phase === 'playing') {
        const dx = e.clientX - this.lastDrag.x;
        const dy = e.clientY - this.lastDrag.y;
        this.lastDrag.x = e.clientX;
        this.lastDrag.y = e.clientY;
        this.camLocked = false;
        // Direct due-north Dota 2 camera grip drag: right = +X, down = +Z
        const scale = this.camZoom * 0.0024;
        this.camDesiredTarget.x -= dx * scale * 1.15;
        this.camDesiredTarget.z -= dy * scale * 1.45;
      }
    };

    const onPointerLeave = () => {
      this.pointerInsideWindow = false;
    };

    const onPointerDown = (e: PointerEvent) => {
      soundEngine.unlock();
      voiceEngine.unlock();
      if (this.phase !== 'playing') return;
      updateMouseWorld(e.clientX, e.clientY);

      if (e.button === 1) {
        this.isMiddleDragging = true;
        this.lastDrag.x = e.clientX;
        this.lastDrag.y = e.clientY;
        e.preventDefault();
        return;
      }

      const p = this.getPlayer();
      if (!p || !p.alive) return;

      // Right-click: Move or Attack (classic Dota!)
      if (e.button === 2) {
        this.pendingAbilityKey = null;
        this.pendingAttackMove = false;
        this.tangoPending = false;
        const enemy = pickEnemyNearPoint(this.mouseWorld.x, this.mouseWorld.z, p.team);
        if (enemy) {
          p.targetId = enemy.id;
          p.moveDest = null;
          p.attackMoveDest = null;
          this.spawnMoveMarker(enemy.x, enemy.z, 0xef4444);
          if (p.classId) voiceEngine.playHeroLine(p.classId, 'attack', 'radiant');
        } else {
          p.targetId = null;
          p.attackMoveDest = null;
          p.moveDest = { x: this.mouseWorld.x, z: this.mouseWorld.z };
          this.spawnMoveMarker(this.mouseWorld.x, this.mouseWorld.z, 0x34d399);
          if (p.classId) voiceEngine.playHeroLine(p.classId, 'move', 'radiant');
        }
        return;
      }

      // Left-click: chop tree (Tango), cast pending ability, attack-move, or attack enemy directly
      if (e.button === 0) {
        if (this.tangoPending) {
          const tree = this.findNearestTree(this.mouseWorld.x, this.mouseWorld.z, 4.5);
          if (tree) {
            if (Math.hypot(tree.x - p.x, tree.z - p.z) <= 16.5) {
              this.chopTreeWithTango(p, tree);
            } else {
              this.addFloat(tree.x, tree.y + 3.0, tree.z, 'Слишком далеко', '#fde047', 13);
            }
          } else {
            this.tangoPending = false;
          }
          return;
        }
        if (this.pendingAbilityKey && p.classId) {
          const idx = ['Q', 'W', 'E', 'R'].indexOf(this.pendingAbilityKey);
          if (idx !== -1) {
            this.castAbility(p, idx, this.mouseWorld);
          }
          this.pendingAbilityKey = null;
          return;
        }
        if (this.pendingAttackMove) {
          this.pendingAttackMove = false;
          const enemy = pickEnemyNearPoint(this.mouseWorld.x, this.mouseWorld.z, p.team);
          if (enemy) {
            p.targetId = enemy.id;
            p.moveDest = null;
            p.attackMoveDest = null;
          } else {
            p.targetId = null;
            p.moveDest = null;
            p.attackMoveDest = { x: this.mouseWorld.x, z: this.mouseWorld.z };
          }
          this.spawnMoveMarker(this.mouseWorld.x, this.mouseWorld.z, 0xf87171);
          return;
        }

        const enemy = pickEnemyNearPoint(this.mouseWorld.x, this.mouseWorld.z, p.team);
        if (enemy) {
          p.targetId = enemy.id;
          p.moveDest = null;
          p.attackMoveDest = null;
          this.spawnMoveMarker(enemy.x, enemy.z, 0xef4444);
        }
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (e.button === 1) this.isMiddleDragging = false;
    };

    const onContextMenu = (e: MouseEvent) => e.preventDefault();

    const onWheel = (e: WheelEvent) => {
      if (this.phase !== 'playing') return;
      this.camDesiredZoom = THREE.MathUtils.clamp(this.camDesiredZoom + e.deltaY * 0.032, 26, 84);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      this.keys.add(e.code);
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (this.pendingAbilityKey || this.pendingAttackMove || this.tangoPending) {
          this.pendingAbilityKey = null;
          this.pendingAttackMove = false;
          this.tangoPending = false;
        } else if (this.phase === 'playing' || this.phase === 'paused') {
          this.togglePause();
        }
        return;
      }

      if (this.phase !== 'playing') return;

      const p = this.getPlayer();
      if (!p || !p.alive || !p.classId) {
        if (e.code === 'KeyY') this.toggleCameraLock();
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        this.centerCameraOnHero();
      } else if (e.code === 'KeyY') {
        this.toggleCameraLock();
      } else if (e.code === 'KeyT') {
        // Quick-cast Tango if cursor is right over a reachable tree, otherwise enter chop targeting
        if (this.tangoCooldown <= 0) {
          const hoverTree = this.findNearestTree(this.mouseWorld.x, this.mouseWorld.z, 4.0);
          if (hoverTree && Math.hypot(hoverTree.x - p.x, hoverTree.z - p.z) <= 16.5) {
            this.chopTreeWithTango(p, hoverTree);
          } else {
            this.toggleTangoMode();
          }
        }
      } else if (e.code === 'KeyA') {
        this.pendingAttackMove = true;
        this.pendingAbilityKey = null;
        this.tangoPending = false;
      } else if (e.code === 'KeyS') {
        // Stop hero (classic Dota S)
        p.moveDest = null;
        p.attackMoveDest = null;
        p.targetId = null;
      } else if (e.code === 'KeyQ' || e.code === 'KeyW' || e.code === 'KeyE' || e.code === 'KeyR') {
        const keyMap: Record<string, number> = { KeyQ: 0, KeyW: 1, KeyE: 2, KeyR: 3 };
        const idx = keyMap[e.code];
        const ab = HERO_CLASSES[p.classId].abilities[idx];
        // Quick-cast if learned, else auto-level if skill point available
        if ((p.abilityLevels?.[idx] ?? 0) === 0 && (p.skillPoints ?? 0) > 0 && !(idx === 3 && (p.level ?? 1) < 6)) {
          this.levelUpAbility(idx);
        } else if (ab) {
          this.castAbility(p, idx, this.mouseWorld);
        }
      } else if (e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Digit3' || e.code === 'Digit4') {
        const idx = Number(e.code.replace('Digit', '')) - 1;
        this.levelUpAbility(idx);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      this.keys.delete(e.code);
    };

    const onResize = () => {
      if (this.disposed) return;
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
      this.resizeOverlay();
    };

    dom.addEventListener('pointermove', onPointerMove);
    dom.addEventListener('pointerleave', onPointerLeave);
    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('contextmenu', onContextMenu);
    dom.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('resize', onResize);

    // Cleanup hook
    this.unbindEvents = () => {
      dom.removeEventListener('pointermove', onPointerMove);
      dom.removeEventListener('pointerleave', onPointerLeave);
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('contextmenu', onContextMenu);
      dom.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', onResize);
    };
  }

  private unbindEvents: () => void = () => {};

  private resizeOverlay() {
    const dpr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2);
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.overlayCanvas.width = Math.max(1, Math.floor(w * dpr));
    this.overlayCanvas.height = Math.max(1, Math.floor(h * dpr));
    this.overlayCanvas.style.width = `${w}px`;
    this.overlayCanvas.style.height = `${h}px`;
    this.overlayCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // Abilities execution
  private castAbility(caster: Entity, idx: number, targetPt: Vec2) {
    if (!caster.classId || !caster.alive || caster.stunTimer > 0) return;
    const cfg = HERO_CLASSES[caster.classId];
    const ab: AbilityDef = cfg.abilities[idx];
    const lvl = caster.abilityLevels?.[idx] ?? 0;
    if (lvl <= 0) return;
    if ((caster.abilityCooldowns?.[idx] ?? 0) > 0) return;
    if ((caster.mana ?? 0) < ab.manaCost) {
      if (caster.isPlayer) this.addFloat(caster.x, caster.y + 3.2, caster.z, 'Нет маны', '#60a5fa', 13);
      return;
    }

    caster.mana! -= ab.manaCost;
    caster.abilityCooldowns![idx] = ab.cooldown;
    const dmg = ab.baseDamage + (lvl - 1) * ab.damagePerLevel;

    // Clamp target within cast range
    const dx = targetPt.x - caster.x;
    const dz = targetPt.z - caster.z;
    const dist = Math.hypot(dx, dz) || 0.001;
    const clampedDist = ab.targetType === 'self' ? 0 : Math.min(ab.range, dist);
    const tx = caster.x + (dx / dist) * clampedDist;
    const tz = caster.z + (dz / dist) * clampedDist;
    const dirX = dx / dist;
    const dirZ = dz / dist;

    if (ab.targetType !== 'self') {
      caster.rotation = Math.atan2(dirX, dirZ);
    }
    caster.attackAnim = 1.0;
    if (caster.isPlayer && caster.classId) {
      voiceEngine.playHeroLine(caster.classId, idx === 3 ? 'ult' : 'ability', 'radiant');
    }

    // === PALADIN ===
    if (ab.id === 'hammer') {
      if (caster.isPlayer) soundEngine.playSpellCast('holy');
      this.spawnProjectile({
        team: caster.team,
        sourceId: caster.id,
        x: caster.x,
        y: caster.y + 1.5,
        z: caster.z,
        vx: dirX * 24,
        vz: dirZ * 24,
        speed: 24,
        damage: dmg,
        color: 0xfacc15,
        radius: 0.65,
        aoeRadius: ab.radius,
        stunDuration: 1.25,
        life: clampedDist / 24 + 0.25,
        isSpell: true,
      });
    } else if (ab.id === 'aegis') {
      if (caster.isPlayer) soundEngine.playSpellCast('holy');
      caster.shield = 210 + lvl * 80;
      caster.shieldTimer = 4.5;
      caster.hasteTimer = Math.max(caster.hasteTimer ?? 0, 2.2);
      if (caster.model.shieldDome) caster.model.shieldDome.visible = true;
      this.spawnRingFx(caster.x, caster.z, ab.radius, 0x67e8f9, 0.45);
      this.applyAoEDamage(caster, caster.x, caster.z, ab.radius, dmg, 0, 0);
      this.spawnBurst(caster.x, caster.y + 1.5, caster.z, 0x67e8f9, 14, 7);
    } else if (ab.id === 'charge') {
      if (caster.isPlayer) soundEngine.playSpellCast('dash');
      this.spawnBurst(caster.x, caster.y + 1, caster.z, 0xfbbf24, 8, 5);
      caster.x = THREE.MathUtils.clamp(tx, -MAP_HALF + 2, MAP_HALF - 2);
      caster.z = THREE.MathUtils.clamp(tz, -MAP_HALF + 2, MAP_HALF - 2);
      caster.y = groundHeightAt(caster.x, caster.z);
      this.spawnRingFx(caster.x, caster.z, ab.radius, 0xfbbf24, 0.4);
      this.applyAoEDamage(caster, caster.x, caster.z, ab.radius, dmg, 0.45, 0);
      this.spawnBurst(caster.x, caster.y + 1, caster.z, 0xfde047, 14, 8);
    } else if (ab.id === 'wrath') {
      if (caster.isPlayer) soundEngine.playSpellCast('ult');
      this.spawnSpellZone(caster, tx, tz, ab.radius, 1.35, 'wrath', dmg, 0xfef08a);
    }
    // === MAGE ===
    else if (ab.id === 'frost') {
      if (caster.isPlayer) soundEngine.playSpellCast('frost');
      this.spawnProjectile({
        team: caster.team,
        sourceId: caster.id,
        x: caster.x,
        y: caster.y + 1.6,
        z: caster.z,
        vx: dirX * 26,
        vz: dirZ * 26,
        speed: 26,
        damage: dmg,
        color: 0x38bdf8,
        radius: 0.65,
        aoeRadius: ab.radius,
        slowDuration: 2.8,
        life: clampedDist / 26 + 0.3,
        isSpell: true,
      });
    } else if (ab.id === 'chain') {
      if (caster.isPlayer) soundEngine.playSpellCast('lightning');
      const victims = this.findEnemiesInRadius(tx, tz, ab.radius, caster.team).slice(0, 4);
      let prev = { x: caster.x, y: caster.y + 2.0, z: caster.z };
      victims.forEach((v) => {
        this.spawnLightningBeam(prev.x, prev.y, prev.z, v.x, v.y + 1.4, v.z, 0x93c5fd);
        this.dealDamage(v, dmg, caster, true);
        prev = { x: v.x, y: v.y + 1.4, z: v.z };
      });
      if (victims.length === 0) {
        this.spawnLightningBeam(caster.x, caster.y + 2, caster.z, tx, 0.5, tz, 0x818cf8);
      }
      this.spawnRingFx(tx, tz, ab.radius * 0.5, 0x818cf8, 0.35);
    } else if (ab.id === 'blink') {
      if (caster.isPlayer) soundEngine.playSpellCast('dash');
      this.spawnRingFx(caster.x, caster.z, 2.2, 0xa78bfa, 0.4);
      this.spawnBurst(caster.x, caster.y + 1.2, caster.z, 0xa78bfa, 12, 6);
      caster.x = THREE.MathUtils.clamp(tx, -MAP_HALF + 2, MAP_HALF - 2);
      caster.z = THREE.MathUtils.clamp(tz, -MAP_HALF + 2, MAP_HALF - 2);
      caster.y = groundHeightAt(caster.x, caster.z);
      caster.moveDest = null;
      this.spawnRingFx(caster.x, caster.z, 2.2, 0xc4b5fd, 0.45);
      this.spawnBurst(caster.x, caster.y + 1.2, caster.z, 0xc4b5fd, 12, 6);
    } else if (ab.id === 'meteor') {
      if (caster.isPlayer) soundEngine.playSpellCast('ult');
      this.spawnSpellZone(caster, tx, tz, ab.radius, 3.0, 'meteor', dmg, 0xfb923c);
    }
    // === RANGER ===
    else if (ab.id === 'volley') {
      if (caster.isPlayer) soundEngine.playSpellCast('arrow');
      const baseAngle = Math.atan2(dirZ, dirX);
      for (let i = -2; i <= 2; i++) {
        const a = baseAngle + i * 0.16;
        this.spawnProjectile({
          team: caster.team,
          sourceId: caster.id,
          x: caster.x,
          y: caster.y + 1.35,
          z: caster.z,
          vx: Math.cos(a) * 34,
          vz: Math.sin(a) * 34,
          speed: 34,
          damage: dmg,
          color: 0x34d399,
          radius: 0.42,
          pierce: true,
          hitIds: new Set(),
          life: 0.52,
          isSpell: true,
        });
      }
    } else if (ab.id === 'snare') {
      if (caster.isPlayer) soundEngine.playSpellCast('frost');
      this.spawnSpellZone(caster, tx, tz, ab.radius, 1.9, 'snare', dmg, 0x2dd4bf);
    } else if (ab.id === 'evade') {
      if (caster.isPlayer) soundEngine.playSpellCast('dash');
      this.spawnBurst(caster.x, caster.y + 0.9, caster.z, 0x6ee7b7, 10, 5);
      caster.x = THREE.MathUtils.clamp(tx, -MAP_HALF + 2, MAP_HALF - 2);
      caster.z = THREE.MathUtils.clamp(tz, -MAP_HALF + 2, MAP_HALF - 2);
      caster.y = groundHeightAt(caster.x, caster.z);
      caster.atkSpeedBuffTimer = 4.0;
      this.recalcHeroStats(caster);
      this.spawnRingFx(caster.x, caster.z, 2.0, 0x6ee7b7, 0.35);
    } else if (ab.id === 'storm') {
      if (caster.isPlayer) soundEngine.playSpellCast('ult');
      this.spawnSpellZone(caster, tx, tz, ab.radius, 3.6, 'storm', dmg, 0x6ee7b7);
    }
    // === BERSERKER ===
    else if (ab.id === 'whirlwind') {
      if (caster.isPlayer) soundEngine.playSpellCast('dash');
      caster.attackAnim = 1.2;
      this.applyAoEDamage(caster, caster.x, caster.z, ab.radius, dmg, 0, 2.2);
      this.spawnRingFx(caster.x, caster.z, ab.radius, 0xef4444, 0.45);
      this.spawnBurst(caster.x, caster.y + 1.3, caster.z, 0xf87171, 18, 9);
      this.screenShake = Math.max(this.screenShake, 0.22);
    } else if (ab.id === 'bloodroar') {
      if (caster.isPlayer) soundEngine.playSpellCast('holy');
      caster.shield = 200 + lvl * 80;
      caster.shieldTimer = 4.5;
      caster.hasteTimer = Math.max(caster.hasteTimer ?? 0, 3.5);
      caster.atkSpeedBuffTimer = Math.max(caster.atkSpeedBuffTimer ?? 0, 4.0);
      this.recalcHeroStats(caster);
      if (caster.model.shieldDome) caster.model.shieldDome.visible = true;
      this.applyAoEDamage(caster, caster.x, caster.z, ab.radius, dmg, 0, 1.4);
      this.spawnRingFx(caster.x, caster.z, ab.radius, 0xfb7185, 0.45);
      this.spawnBurst(caster.x, caster.y + 1.4, caster.z, 0xfb7185, 16, 8);
    } else if (ab.id === 'leap') {
      if (caster.isPlayer) soundEngine.playSpellCast('dash');
      this.spawnBurst(caster.x, caster.y + 0.9, caster.z, 0xf97316, 10, 6);
      caster.x = THREE.MathUtils.clamp(tx, -MAP_HALF + 2, MAP_HALF - 2);
      caster.z = THREE.MathUtils.clamp(tz, -MAP_HALF + 2, MAP_HALF - 2);
      caster.y = groundHeightAt(caster.x, caster.z);
      caster.moveDest = null;
      this.applyAoEDamage(caster, caster.x, caster.z, ab.radius, dmg, 1.15, 0);
      this.spawnRingFx(caster.x, caster.z, ab.radius, 0xf97316, 0.45);
      this.spawnBurst(caster.x, caster.y + 0.8, caster.z, 0xfb923c, 18, 9);
      this.screenShake = Math.max(this.screenShake, 0.28);
    } else if (ab.id === 'earthquake') {
      if (caster.isPlayer) soundEngine.playSpellCast('ult');
      this.spawnSpellZone(caster, tx, tz, ab.radius, 1.0, 'wrath', dmg, 0xef4444);
    }
    // === ASSASSIN ===
    else if (ab.id === 'shuriken') {
      if (caster.isPlayer) soundEngine.playSpellCast('arrow');
      const baseAngle = Math.atan2(dirZ, dirX);
      for (let i = -1; i <= 1; i++) {
        const a = baseAngle + i * 0.2;
        this.spawnProjectile({
          team: caster.team,
          sourceId: caster.id,
          x: caster.x,
          y: caster.y + 1.35,
          z: caster.z,
          vx: Math.cos(a) * 36,
          vz: Math.sin(a) * 36,
          speed: 36,
          damage: dmg,
          color: 0xc084fc,
          radius: 0.46,
          pierce: true,
          hitIds: new Set(),
          life: 0.48,
          isSpell: true,
        });
      }
    } else if (ab.id === 'shadowstep') {
      if (caster.isPlayer) soundEngine.playSpellCast('dash');
      this.spawnRingFx(caster.x, caster.z, 2.2, 0xa855f7, 0.38);
      this.spawnBurst(caster.x, caster.y + 1.2, caster.z, 0x7e22ce, 12, 6);
      caster.x = THREE.MathUtils.clamp(tx, -MAP_HALF + 2, MAP_HALF - 2);
      caster.z = THREE.MathUtils.clamp(tz, -MAP_HALF + 2, MAP_HALF - 2);
      caster.y = groundHeightAt(caster.x, caster.z);
      caster.moveDest = null;
      this.applyAoEDamage(caster, caster.x, caster.z, ab.radius, dmg, 0, 1.5);
      this.spawnRingFx(caster.x, caster.z, ab.radius, 0xc084fc, 0.42);
      this.spawnBurst(caster.x, caster.y + 1.2, caster.z, 0xe879f9, 14, 7);
    } else if (ab.id === 'mark') {
      if (caster.isPlayer) soundEngine.playSpellCast('holy');
      caster.shield = 160 + lvl * 55;
      caster.shieldTimer = 4.0;
      caster.hasteTimer = Math.max(caster.hasteTimer ?? 0, 3.8);
      caster.atkSpeedBuffTimer = Math.max(caster.atkSpeedBuffTimer ?? 0, 4.2);
      this.recalcHeroStats(caster);
      if (caster.model.shieldDome) caster.model.shieldDome.visible = true;
      this.applyAoEDamage(caster, caster.x, caster.z, ab.radius, dmg, 0, 1.2);
      this.spawnRingFx(caster.x, caster.z, ab.radius, 0xe879f9, 0.42);
    } else if (ab.id === 'bladestorm') {
      if (caster.isPlayer) soundEngine.playSpellCast('ult');
      this.spawnSpellZone(caster, tx, tz, ab.radius, 3.4, 'storm', dmg, 0xe879f9);
    }
    // === WARLOCK ===
    else if (ab.id === 'soulbolt') {
      if (caster.isPlayer) soundEngine.playSpellCast('frost');
      this.spawnProjectile({
        team: caster.team,
        sourceId: caster.id,
        x: caster.x,
        y: caster.y + 1.45,
        z: caster.z,
        vx: dirX * 26,
        vz: dirZ * 26,
        speed: 26,
        damage: dmg,
        color: 0x2dd4bf,
        radius: 0.65,
        aoeRadius: ab.radius,
        slowDuration: 2.6,
        life: Math.min(0.8, Math.max(0.28, dist / 26)),
        isSpell: true,
      });
    } else if (ab.id === 'curse') {
      if (caster.isPlayer) soundEngine.playSpellCast('frost');
      this.spawnSpellZone(caster, tx, tz, ab.radius, 1.9, 'snare', dmg, 0x14b8a6);
    } else if (ab.id === 'veil') {
      if (caster.isPlayer) soundEngine.playSpellCast('holy');
      caster.shield = 240 + lvl * 95;
      caster.shieldTimer = 4.5;
      if (caster.model.shieldDome) caster.model.shieldDome.visible = true;
      this.applyAoEDamage(caster, caster.x, caster.z, ab.radius, dmg, 0, 1.6);
      this.spawnRingFx(caster.x, caster.z, ab.radius, 0x5eead4, 0.48);
      this.spawnBurst(caster.x, caster.y + 1.5, caster.z, 0x2dd4bf, 18, 7);
    } else if (ab.id === 'doom') {
      if (caster.isPlayer) soundEngine.playSpellCast('ult');
      this.spawnSpellZone(caster, tx, tz, ab.radius, 3.0, 'meteor', dmg, 0xa78bfa);
    }
  }

  private findEnemiesInRadius(x: number, z: number, radius: number, team: EntityTeam): Entity[] {
    const res: Entity[] = [];
    for (const ent of this.entities.values()) {
      if (!ent.alive || ent.team === team) continue;
      if (Math.hypot(ent.x - x, ent.z - z) <= radius + ent.radius * 0.5) {
        res.push(ent);
      }
    }
    return res;
  }

  private applyAoEDamage(
    caster: Entity,
    x: number,
    z: number,
    radius: number,
    damage: number,
    stunDuration: number,
    slowDuration: number,
  ) {
    if (radius >= 3.4) {
      this.destroyTreesInRadius(x, z, radius * 0.85);
    }
    const targets = this.findEnemiesInRadius(x, z, radius, caster.team);
    for (const t of targets) {
      if (stunDuration > 0 && t.kind !== 'tower' && t.kind !== 'barracks' && t.kind !== 'ancient') {
        t.stunTimer = Math.max(t.stunTimer, stunDuration);
      }
      if (slowDuration > 0 && t.kind !== 'tower' && t.kind !== 'barracks' && t.kind !== 'ancient') {
        t.slowTimer = Math.max(t.slowTimer, slowDuration);
        t.slowFactor = 0.6;
      }
      this.dealDamage(t, damage, caster, true);
    }
  }

  private dealDamage(target: Entity, rawDamage: number, attacker: Entity | null, isSpell = false) {
    if (!target.alive) return;

    // Armor mitigation formula (classic Dota feel)
    const reduction = (0.045 * target.armor) / (1 + 0.045 * Math.abs(target.armor));
    let dmg = rawDamage * (1 - reduction);

    // Double damage rune on attacker
    if (attacker && attacker.kind === 'hero' && (attacker.damageBuffTimer ?? 0) > 0) {
      dmg *= 1.65;
    }

    // Classic Dota 2 Siege Catapult bonus damage vs buildings!
    if (
      attacker?.isSiegeCreep &&
      (target.kind === 'tower' || target.kind === 'barracks' || target.kind === 'ancient')
    ) {
      dmg *= 1.8;
    }

    // Critical strike (auto-attacks)
    let isCrit = false;
    if (attacker && attacker.kind === 'hero' && !isSpell) {
      const { critChance } = this.getHeroCritAndLifesteal(attacker);
      if (critChance > 0 && Math.random() < critChance) {
        dmg *= 2.0;
        isCrit = true;
      }
    }

    dmg = Math.max(1, Math.round(dmg));

    // Absorb with shield first
    if ((target.shield ?? 0) > 0) {
      const absorbed = Math.min(target.shield!, dmg);
      target.shield! -= absorbed;
      dmg -= absorbed;
      if (target.shield! <= 0 && target.model.shieldDome) {
        target.model.shieldDome.visible = false;
      }
    }

    target.hp -= dmg;
    target.hitFlash = 0.14;

    // Lifesteal
    if (
      attacker &&
      attacker.kind === 'hero' &&
      !isSpell &&
      target.kind !== 'tower' &&
      target.kind !== 'barracks' &&
      target.kind !== 'ancient'
    ) {
      const { lifesteal } = this.getHeroCritAndLifesteal(attacker);
      if (lifesteal > 0) {
        attacker.hp = Math.min(attacker.maxHp, attacker.hp + dmg * lifesteal);
      }
    }

    // Alert neutral camp pack when attacked
    if (target.kind === 'neutral' && attacker && attacker.alive && attacker.team !== 'neutral') {
      target.aggro = true;
      target.targetId = attacker.id;
      if (target.campId) {
        for (const mate of this.entities.values()) {
          if (mate.kind === 'neutral' && mate.alive && mate.campId === target.campId) {
            mate.aggro = true;
            if (!mate.targetId) mate.targetId = attacker.id;
          }
        }
      }
    }

    // Track last tower hit so low-HP creeps can tactically yield aggro
    if (attacker && attacker.kind === 'tower' && target.kind === 'creep') {
      target.lastTowerHitTime = this.matchTime;
    }

    // Tower aggro switch & Dota 2 allied creep call-for-help when enemy hero hits allied hero
    if (attacker && attacker.kind === 'hero' && target.kind === 'hero' && target.team !== attacker.team) {
      for (const ent of this.entities.values()) {
        if (!ent.alive || ent.team !== target.team) continue;
        if (ent.kind === 'tower') {
          if (Math.hypot(ent.x - attacker.x, ent.z - attacker.z) <= ent.attackRange) {
            ent.targetId = attacker.id;
          }
        } else if (ent.kind === 'creep' && (ent.creepAggroCooldown ?? 0) <= 0) {
          if (Math.hypot(ent.x - target.x, ent.z - target.z) <= 11.5) {
            ent.targetId = attacker.id;
            ent.creepAggroTimer = 2.6;
            ent.creepAggroCooldown = 3.4;
          }
        }
      }
    }

    // Track last hero hitter for assists & kills
    if (attacker && attacker.kind === 'hero' && target.kind === 'hero') {
      target.lastDamagedByHeroId = attacker.id;
      target.lastDamagedByTime = this.matchTime;
      target.assistHeroIds?.set(attacker.id, this.matchTime);
    }

    // Show crisp damage float near player camera action
    const player = this.getPlayer();
    const nearPlayer =
      (player && Math.hypot(target.x - player.x, target.z - player.z) < 28) ||
      attacker?.isPlayer ||
      target.isPlayer;
    if (nearPlayer && (isCrit || isSpell || attacker?.isPlayer || target.isPlayer)) {
      this.addFloat(
        target.x + (Math.random() - 0.5) * 0.9,
        target.y + (target.kind === 'hero' ? 2.8 : 1.7),
        target.z,
        isCrit ? `КРИТ ${dmg}!` : `${dmg}`,
        isCrit ? '#fb7185' : target.isPlayer ? '#f87171' : isSpell ? '#fde047' : '#f3f4f6',
        isCrit ? 15 : 12,
      );
    }

    if (target.hp <= 0) {
      target.hp = 0;
      target.alive = false;
      this.handleEntityDeath(target, attacker);
    }
  }

  private handleEntityDeath(victim: Entity, killer: Entity | null) {
    this.spawnBurst(
      victim.x,
      victim.y + (victim.kind === 'tower' ? 3.5 : victim.neutralTier === 'ancient' ? 2.1 : 1.2),
      victim.z,
      victim.team === 'neutral' ? 0xf59e0b : victim.team === 'radiant' ? 0x34d399 : 0xef4444,
      victim.kind === 'creep' ? 8 : victim.kind === 'neutral' ? (victim.neutralTier === 'ancient' ? 20 : 12) : victim.kind === 'hero' ? 22 : 34,
      victim.kind === 'creep' ? 5 : 9,
    );

    if (victim.kind === 'creep' || victim.kind === 'neutral') {
      const isNeutral = victim.kind === 'neutral';
      this.scene.remove(victim.model.root);
      this.entities.delete(victim.id);
      if (isNeutral && victim.neutralTier === 'ancient') {
        soundEngine.playImpactBoom(1.0);
        this.screenShake = Math.max(this.screenShake, 0.2);
      }
      // Grant XP to nearby opposing heroes
      for (const h of this.entities.values()) {
        if (h.kind === 'hero' && h.alive && h.team !== victim.team) {
          if (Math.hypot(h.x - victim.x, h.z - victim.z) <= (isNeutral ? 20 : 18)) {
            this.grantXp(h, victim.xpReward ?? 40);
          }
        }
      }
      // Last-hit gold!
      if (killer && killer.kind === 'hero') {
        const reward = victim.goldReward ?? 38;
        killer.gold = (killer.gold ?? 0) + reward;
        killer.cs = (killer.cs ?? 0) + 1;
        if (killer.isPlayer) {
          soundEngine.playCoin();
          this.addFloat(
            victim.x,
            victim.y + (victim.neutralTier === 'ancient' ? 3.0 : 1.8),
            victim.z,
            `+${reward} ✦`,
            isNeutral ? '#fbbf24' : '#facc15',
            victim.neutralTier === 'ancient' ? 16 : 14,
          );
        }
      }
    } else if (victim.kind === 'tower') {
      victim.model.root.visible = false;
      soundEngine.playImpactBoom(1.4);
      this.screenShake = Math.max(this.screenShake, 0.22);
      // Team gold reward for destroying tower
      for (const h of this.entities.values()) {
        if (h.kind === 'hero' && h.team !== victim.team) {
          h.gold = (h.gold ?? 0) + 220;
          this.grantXp(h, 150);
        }
      }
      const towerText = victim.team === 'dire' ? 'Башня Тьмы разрушена!' : 'Башня Света разрушена!';
      this.showAnnouncement(
        towerText.toUpperCase(),
        '+220 золота команде',
        victim.team === 'dire' ? 'radiant' : 'dire',
        3.2,
      );
      voiceEngine.playAnnouncer(towerText, victim.team === 'dire' ? 'radiant' : 'dire');
      this.entities.delete(victim.id);
    } else if (victim.kind === 'barracks') {
      victim.model.root.visible = false;
      soundEngine.playImpactBoom(1.55);
      this.screenShake = Math.max(this.screenShake, 0.26);
      for (const h of this.entities.values()) {
        if (h.kind === 'hero' && h.team !== victim.team) {
          h.gold = (h.gold ?? 0) + 180;
          this.grantXp(h, 120);
        }
      }
      this.entities.delete(victim.id);
      let remaining = 0;
      for (const ent of this.entities.values()) {
        if (ent.kind === 'barracks' && ent.alive && ent.team === victim.team) remaining++;
      }
      const attackerTeam: Team = victim.team === 'dire' ? 'radiant' : 'dire';
      if (remaining === 0) {
        const megaText =
          victim.team === 'dire' ? 'Мега-крипы Сил Света!' : 'Мега-крипы Сил Тьмы!';
        this.showAnnouncement(
          megaText.toUpperCase(),
          'Все вражеские казармы разрушены!',
          attackerTeam,
          4.2,
        );
        voiceEngine.playAnnouncer(megaText, attackerTeam);
      } else {
        const raxText =
          victim.team === 'dire'
            ? victim.barracksKind === 'melee'
              ? 'Казармы мечников Тьмы пали!'
              : 'Казармы магов Тьмы пали!'
            : victim.barracksKind === 'melee'
              ? 'Казармы мечников Света пали!'
              : 'Казармы магов Света пали!';
        this.showAnnouncement(raxText.toUpperCase(), 'Усиленные крипы выходят на линию!', attackerTeam, 3.6);
        voiceEngine.playAnnouncer(raxText, attackerTeam);
      }
    } else if (victim.kind === 'ancient') {
      victim.model.root.visible = false;
      soundEngine.playImpactBoom(1.8);
      this.screenShake = 0.38;
      const victory = victim.team === 'dire';
      this.phase = victory ? 'victory' : 'defeat';
      soundEngine.playEndFanfare(victory);
      voiceEngine.playAnnouncer(
        victory ? 'Трон Тьмы пал! Победа Сил Света!' : 'Трон Света пал. Поражение.',
        victory ? 'radiant' : 'dire',
      );
      this.emitHud();
    } else if (victim.kind === 'hero') {
      victim.model.root.visible = false;
      victim.deaths = (victim.deaths ?? 0) + 1;
      victim.respawnTimer = Math.min(28, 8 + (victim.level ?? 1) * 1.6);
      victim.streak = 0;
      victim.targetId = null;
      victim.moveDest = null;
      victim.attackMoveDest = null;

      if (victim.team === 'radiant') this.direKills++;
      else this.radiantKills++;

      // Credit killer hero (or last hero hitter within 8s)
      let creditHero: Entity | null = null;
      if (killer && killer.kind === 'hero') {
        creditHero = killer;
      } else if (victim.lastDamagedByHeroId && this.matchTime - (victim.lastDamagedByTime ?? -999) < 8) {
        creditHero = this.entities.get(victim.lastDamagedByHeroId) ?? null;
      }

      if (creditHero) {
        creditHero.kills = (creditHero.kills ?? 0) + 1;
        creditHero.gold = (creditHero.gold ?? 0) + 260;
        this.grantXp(creditHero, 240);
        creditHero.streak = (creditHero.streak ?? 0) + 1;
        if (this.matchTime - (creditHero.lastKillTime ?? -999) < 12) {
          creditHero.multiKillCount = (creditHero.multiKillCount ?? 1) + 1;
        } else {
          creditHero.multiKillCount = 1;
        }
        creditHero.lastKillTime = this.matchTime;

        // Assists
        victim.assistHeroIds?.forEach((time, aid) => {
          if (aid !== creditHero!.id && this.matchTime - time < 10) {
            const ah = this.entities.get(aid);
            if (ah && ah.team === creditHero!.team) {
              ah.assists = (ah.assists ?? 0) + 1;
              ah.gold = (ah.gold ?? 0) + 110;
              this.grantXp(ah, 120);
            }
          }
        });

        let banner = `${creditHero.name} поверг ${victim.name}`;
        let announcerLine: string | null = null;
        if (!this.firstBloodTaken) {
          this.firstBloodTaken = true;
          banner = 'ПЕРВАЯ КРОВЬ!';
          announcerLine = 'Первая кровь!';
        } else if ((creditHero.multiKillCount ?? 1) === 2) {
          banner = 'ДВОЙНОЕ УБИЙСТВО!';
          announcerLine = 'Двойное убийство!';
        } else if ((creditHero.multiKillCount ?? 1) >= 3) {
          banner = 'ТРОЙНОЕ УБИЙСТВО!';
          announcerLine = 'Тройное убийство!';
        }
        this.showAnnouncement(banner, `${creditHero.name} +260 золота`, creditHero.team, 3.0);
        if (creditHero.isPlayer) {
          this.addFloat(victim.x, victim.y + 3.0, victim.z, '+260 ✦', '#facc15', 16);
        }
        soundEngine.playHeroKill();
        if (victim.isPlayer && victim.classId) {
          voiceEngine.playHeroLine(victim.classId, 'death', 'radiant', true);
        } else if (announcerLine) {
          voiceEngine.playAnnouncer(announcerLine, creditHero.team);
        } else if (creditHero.isPlayer && creditHero.classId) {
          voiceEngine.playHeroLine(creditHero.classId, 'kill', 'radiant', true);
        }
      } else {
        this.showAnnouncement(`${victim.name} пал`, undefined, victim.team === 'radiant' ? 'dire' : 'radiant', 2.4);
        if (victim.isPlayer && victim.classId) {
          voiceEngine.playHeroLine(victim.classId, 'death', 'radiant', true);
        }
      }

      victim.assistHeroIds?.clear();
      if (victim.isPlayer) this.screenShake = Math.max(this.screenShake, 0.5);
    }
  }

  private grantXp(h: Entity, amount: number) {
    if (!h.level || h.level >= MAX_LEVEL) return;
    h.xp = (h.xp ?? 0) + amount;
    while (h.level < MAX_LEVEL && h.xp >= XP_TABLE[h.level]) {
      h.xp -= XP_TABLE[h.level];
      h.level++;
      h.skillPoints = (h.skillPoints ?? 0) + 1;
      this.recalcHeroStats(h);
      h.hp = Math.min(h.maxHp, h.hp + 120);
      h.mana = Math.min(h.maxMana!, h.mana! + 70);
      if (h.isPlayer) {
        soundEngine.playLevelUp();
        if (h.classId) voiceEngine.playHeroLine(h.classId, 'levelUp', 'radiant');
        this.addFloat(h.x, h.y + 3.6, h.z, `УРОВЕНЬ ${h.level}!`, '#fde047', 17);
      } else {
        // Auto-skill for AI
        const idxOrder = h.level === 6 ? [3, 0, 1, 2] : [0, 2, 1, 3];
        for (const i of idxOrder) {
          const ab = HERO_CLASSES[h.classId!].abilities[i];
          if (h.abilityLevels![i] < ab.maxLevel && !(i === 3 && h.level < 6)) {
            h.abilityLevels![i]++;
            h.skillPoints = Math.max(0, (h.skillPoints ?? 1) - 1);
            break;
          }
        }
      }
      this.spawnRingFx(h.x, h.z, 3.2, 0xfde047, 0.8);
    }
  }

  // VFX spawners
  private spawnProjectile(opts: Omit<Projectile, 'id' | 'mesh'>) {
    const geo = opts.isSpell ? this.sharedSphereGeo : new THREE.SphereGeometry(opts.radius, 6, 5);
    const mat = new THREE.MeshBasicMaterial({ color: opts.color });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.scale.setScalar(opts.isSpell ? opts.radius * 2.2 : 1);
    mesh.position.set(opts.x, opts.y, opts.z);
    this.scene.add(mesh);
    this.projectiles.push({ id: this.fxSeq++, ...opts, mesh });
  }

  private spawnRingFx(x: number, z: number, radius: number, color: number, duration: number) {
    const g = new THREE.Group();
    const y = groundHeightAt(x, z) + 0.12;
    g.position.set(x, y, z);
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(radius * 0.78, radius, 32),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    mesh.rotation.x = -Math.PI / 2;
    g.add(mesh);
    this.scene.add(g);
    this.zones.push({
      id: this.fxSeq++,
      team: 'radiant',
      sourceId: '',
      x,
      z,
      radius,
      mesh: g,
      kind: 'ring_fx',
      timer: 0,
      duration,
      tickTimer: 0,
      damage: 0,
    });
  }

  private spawnMoveMarker(x: number, z: number, color: number) {
    this.spawnRingFx(x, z, 1.35, color, 0.42);
  }

  private spawnSpellZone(
    caster: Entity,
    x: number,
    z: number,
    radius: number,
    duration: number,
    kind: SpellZone['kind'],
    damage: number,
    color: number,
  ) {
    const g = new THREE.Group();
    const y = groundHeightAt(x, z) + 0.14;
    g.position.set(x, y, z);

    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(radius, 36),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.16,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    disc.rotation.x = -Math.PI / 2;
    g.add(disc);

    const edge = new THREE.Mesh(
      new THREE.RingGeometry(radius * 0.92, radius, 36),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.56,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    edge.rotation.x = -Math.PI / 2;
    edge.position.y = 0.02;
    g.add(edge);

    if (kind === 'wrath') {
      // Rising warning sunbeam shaft
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(radius * 0.35, radius * 0.82, 22, 16, 1, true),
        new THREE.MeshBasicMaterial({
          color: 0xe6d38a,
          transparent: true,
          opacity: 0.14,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      beam.position.y = 11;
      g.add(beam);
    }

    this.scene.add(g);
    this.zones.push({
      id: this.fxSeq++,
      team: caster.team,
      sourceId: caster.id,
      x,
      z,
      radius,
      mesh: g,
      kind,
      timer: 0,
      duration,
      tickTimer: 0,
      damage,
      meteorCount: 5,
    });
  }

  private spawnLightningBeam(x1: number, y1: number, z1: number, x2: number, y2: number, z2: number, color: number) {
    const pts: THREE.Vector3[] = [];
    const steps = 6;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const jitter = i === 0 || i === steps ? 0 : 0.75;
      pts.push(
        new THREE.Vector3(
          THREE.MathUtils.lerp(x1, x2, t) + (Math.random() - 0.5) * jitter,
          THREE.MathUtils.lerp(y1, y2, t) + (Math.random() - 0.5) * jitter,
          THREE.MathUtils.lerp(z1, z2, t) + (Math.random() - 0.5) * jitter,
        ),
      );
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 1 });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);
    this.beams.push({ line, life: 0.24, maxLife: 0.24 });
  }

  private spawnBurst(x: number, y: number, z: number, color: number, count: number, speed: number) {
    const limit = Math.min(count, 40);
    for (let i = 0; i < limit; i++) {
      if (this.particles.length > 180) break;
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 });
      const mesh = new THREE.Mesh(i % 2 === 0 ? this.sharedSphereGeo : this.sharedBoxGeo, mat);
      mesh.position.set(x, y, z);
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.35 + Math.random() * 0.65);
      const scale0 = 0.5 + Math.random() * 0.8;
      mesh.scale.setScalar(scale0);
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vx: Math.cos(a) * sp,
        vy: 3 + Math.random() * 6,
        vz: Math.sin(a) * sp,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.75,
        scale0,
        gravity: 16,
      });
    }
  }

  private addFloat(x: number, y: number, z: number, text: string, color: string, size: number) {
    if (this.floats.length > 60) this.floats.shift();
    this.floats.push({ x, y, z, text, color, life: 1.0, maxLife: 1.0, size });
  }

  private showAnnouncement(text: string, subtext: string | undefined, team: Team | 'neutral', ttl: number) {
    this.announcement = { id: this.announcementSeq++, text, subtext, team, ttl };
  }

  // Main per-frame simulation loop
  private tick = () => {
    if (this.disposed) return;

    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    if (this.phase === 'title') {
      this.updateTitleCamera(dt);
      this.animateAmbientProps(dt, now * 0.001);
    } else if (this.phase === 'playing') {
      this.updateSimulation(dt, now * 0.001);
      this.updateGameCamera(dt);
    } else {
      // Paused / Victory / Defeat keep gentle ambient crystals rotating
      this.animateAmbientProps(dt * 0.5, now * 0.001);
    }

    this.renderer.render(this.scene, this.camera);
    this.drawOverlay2D();

    this.minimapAccum += dt;
    if (this.minimapAccum >= 0.1 && this.minimapCanvas) {
      this.minimapAccum = 0;
      this.drawMinimap();
    }

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.1) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }

    if (isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private updateTitleCamera(dt: number) {
    this.titleAngle += dt * 0.1;
    const r = 68;
    this.camera.position.set(
      Math.cos(this.titleAngle) * r - 6,
      36 + Math.sin(this.titleAngle * 1.4) * 3.5,
      Math.sin(this.titleAngle) * r + 6,
    );
    this.camera.lookAt(0, 1.5, 0);
  }

  private animateAmbientProps(dt: number, elapsed: number) {
    if (this.waterMesh) {
      this.textures.waterTexture.offset.x += dt * 0.08;
      this.textures.waterTexture.offset.y += dt * 0.03;
    }
    if (this.ambientPoints) {
      this.ambientPoints.position.y = Math.sin(elapsed * 0.6) * 0.65;
      this.ambientPoints.rotation.y = Math.sin(elapsed * 0.08) * 0.025;
    }
    for (const ent of this.entities.values()) {
      if (ent.model.floatingCrystal) {
        const fc = ent.model.floatingCrystal;
        fc.rotation.y += dt * (ent.kind === 'ancient' ? 0.65 : 1.1);
        if (ent.kind === 'barracks') {
          if (typeof fc.userData.baseY !== 'number') fc.userData.baseY = fc.position.y;
          fc.position.y = fc.userData.baseY + Math.sin(elapsed * 2.4 + ent.x * 0.13) * 0.18;
        } else {
          fc.position.y =
            (ent.kind === 'ancient' ? 4.6 : 1.65 + (ent.tier === 2 ? 5.0 : 3.8) + 1.85) +
            Math.sin(elapsed * 2.2 + ent.x * 0.1) * 0.25;
        }
      }
    }
    for (const r of this.runes) {
      r.mesh.rotation.y += dt * 1.8;
      r.mesh.children[0].position.y = 1.45 + Math.sin(elapsed * 3.2 + r.spotIdx) * 0.22;
    }
  }

  private updateGameCamera(dt: number) {
    const p = this.getPlayer();
    const panSpeed = 46 * dt;
    let panX = 0;
    let panZ = 0;

    // Arrow keys pan straight north/south/east/west
    if (this.keys.has('ArrowUp')) panZ -= 1;
    if (this.keys.has('ArrowDown')) panZ += 1;
    if (this.keys.has('ArrowLeft')) panX -= 1;
    if (this.keys.has('ArrowRight')) panX += 1;

    // Classic Dota 2 edge panning when pointer is near viewport edges
    if (this.pointerInsideWindow && !this.isMiddleDragging) {
      const margin = 32;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const mx = this.mouseClient.x;
      const my = this.mouseClient.y;
      if (mx <= margin) panX -= 1;
      else if (mx >= vw - margin) panX += 1;
      if (my <= margin) panZ -= 1;
      else if (my >= vh - margin) panZ += 1;
    }

    if (panX !== 0 || panZ !== 0) {
      const len = Math.hypot(panX, panZ);
      this.camLocked = false;
      this.camDesiredTarget.x += (panX / len) * panSpeed;
      this.camDesiredTarget.z += (panZ / len) * panSpeed;
    }

    // Holding Space or having Camera Lock enabled follows the hero smoothly
    if ((this.camLocked || this.keys.has('Space')) && p && p.alive) {
      this.camDesiredTarget.set(p.x, 0, p.z);
    }

    this.camDesiredTarget.x = THREE.MathUtils.clamp(this.camDesiredTarget.x, -MAP_HALF + 8, MAP_HALF - 8);
    this.camDesiredTarget.z = THREE.MathUtils.clamp(this.camDesiredTarget.z, -MAP_HALF + 8, MAP_HALF - 8);

    this.camTarget.x = THREE.MathUtils.damp(this.camTarget.x, this.camDesiredTarget.x, 9, dt);
    this.camTarget.z = THREE.MathUtils.damp(this.camTarget.z, this.camDesiredTarget.z, 9, dt);
    this.camZoom = THREE.MathUtils.damp(this.camZoom, this.camDesiredZoom, 10, dt);

    // Subtle screen shake decay
    let sx = 0;
    let sz = 0;
    if (this.screenShake > 0) {
      this.screenShake = Math.max(0, this.screenShake - dt * 1.8);
      sx = (Math.random() - 0.5) * this.screenShake * 1.4;
      sz = (Math.random() - 0.5) * this.screenShake * 1.4;
    }

    // Authentic Dota 2 straight-on perspective: due south looking north at ~58° downward pitch
    // Matches minimap 1:1 (Radiant bottom-left, Dire top-right, river top-left to bottom-right)
    this.camera.position.set(
      this.camTarget.x + sx,
      this.camZoom * 0.88,
      this.camTarget.z + this.camZoom * 0.56 + sz,
    );
    this.camera.lookAt(this.camTarget.x + sx * 0.4, 0.2, this.camTarget.z + sz * 0.4);

    // Keep shadow frustum tightly centered on active camera region for sharp shadows
    if (this.sunLight && !isSoftwareGl) {
      this.sunLight.position.set(this.camTarget.x - 28, 66, this.camTarget.z + 36);
      this.sunLight.target.position.set(this.camTarget.x, 0, this.camTarget.z);
    }
  }

  private updateSimulation(dt: number, elapsed: number) {
    this.matchTime += dt;
    this.animateAmbientProps(dt, elapsed);
    voiceEngine.tick(dt);

    if (this.announcement) {
      this.announcement.ttl -= dt;
      if (this.announcement.ttl <= 0) this.announcement = null;
    }

    // Creep wave spawner
    this.waveTimer -= dt;
    if (this.waveTimer <= 0) {
      this.waveTimer = CREEP_WAVE_INTERVAL;
      this.spawnCreepWave();
    }

    // River runes spawner
    this.runeTimer -= dt;
    if (this.runeTimer <= 0) {
      this.runeTimer = RUNE_SPAWN_INTERVAL;
      this.spawnRune(0);
      this.spawnRune(1);
    }

    // Neutral jungle camps respawn timer & tree regrowth
    this.updateNeutralCamps(dt);
    this.updateTrees(dt);
    if (this.tangoCooldown > 0) {
      this.tangoCooldown = Math.max(0, this.tangoCooldown - dt);
    }

    // Update entities
    let towerTargetForPlayer: { tower: Entity; player: Entity } | null = null;
    for (const ent of this.entities.values()) {
      if (ent.kind === 'hero') {
        this.updateHero(ent, dt, elapsed);
      } else if (ent.kind === 'creep') {
        this.updateCreep(ent, dt);
      } else if (ent.kind === 'neutral') {
        this.updateNeutral(ent, dt, elapsed);
      } else if (ent.kind === 'tower') {
        const hitPlayer = this.updateTower(ent, dt);
        if (hitPlayer) towerTargetForPlayer = { tower: ent, player: hitPlayer };
      }
    }

    // Render tower targeting beam warning when targeting player
    if (this.towerTargetLine) {
      if (towerTargetForPlayer) {
        const { tower, player } = towerTargetForPlayer;
        const pos = this.towerTargetLine.geometry.attributes.position as THREE.BufferAttribute;
        pos.setXYZ(0, tower.x, tower.y + (tower.tier === 2 ? 7.9 : 6.7), tower.z);
        pos.setXYZ(1, player.x, player.y + 1.4, player.z);
        pos.needsUpdate = true;
        this.towerTargetLine.visible = true;
      } else {
        this.towerTargetLine.visible = false;
      }
    }

    this.updateRunes();
    this.updateProjectiles(dt);
    this.updateZones(dt);
    this.updateParticles(dt);
    this.updateBeams(dt);
    this.updateFloats(dt);
  }

  private updateHero(h: Entity, dt: number, elapsed: number) {
    // Passive gold
    h.gold = (h.gold ?? 0) + PASSIVE_GOLD_PER_SEC * dt;

    if (!h.alive) {
      h.respawnTimer = (h.respawnTimer ?? 5) - dt;
      if (h.respawnTimer <= 0) {
        const sp = h.team === 'radiant' ? RADIANT_FOUNTAIN : DIRE_FOUNTAIN;
        h.x = sp.x + (Math.random() - 0.5) * 3;
        h.z = sp.z + (Math.random() - 0.5) * 3;
        h.y = groundHeightAt(h.x, h.z);
        h.hp = h.maxHp;
        h.mana = h.maxMana ?? 200;
        h.alive = true;
        h.stunTimer = 0;
        h.rootTimer = 0;
        h.slowTimer = 0;
        h.model.root.visible = true;
        if (h.isPlayer && this.camLocked) {
          this.camDesiredTarget.set(h.x, 0, h.z);
        }
      }
      return;
    }

    // Cooldowns & buffs
    for (let i = 0; i < 4; i++) {
      if (h.abilityCooldowns![i] > 0) h.abilityCooldowns![i] = Math.max(0, h.abilityCooldowns![i] - dt);
    }
    if ((h.shieldTimer ?? 0) > 0) {
      h.shieldTimer! -= dt;
      if (h.shieldTimer! <= 0) {
        h.shield = 0;
        if (h.model.shieldDome) h.model.shieldDome.visible = false;
      }
    }
    if ((h.hasteTimer ?? 0) > 0) h.hasteTimer = Math.max(0, h.hasteTimer! - dt);
    if ((h.damageBuffTimer ?? 0) > 0) h.damageBuffTimer = Math.max(0, h.damageBuffTimer! - dt);
    if ((h.regenBuffTimer ?? 0) > 0) {
      h.regenBuffTimer = Math.max(0, h.regenBuffTimer! - dt);
      h.hp = Math.min(h.maxHp, h.hp + 55 * dt);
      h.mana = Math.min(h.maxMana!, h.mana! + 32 * dt);
    }
    if ((h.tangoBuffTimer ?? 0) > 0) {
      h.tangoBuffTimer = Math.max(0, h.tangoBuffTimer! - dt);
      h.hp = Math.min(h.maxHp, h.hp + 22 * dt);
    }
    if ((h.atkSpeedBuffTimer ?? 0) > 0) {
      h.atkSpeedBuffTimer = Math.max(0, h.atkSpeedBuffTimer! - dt);
      if (h.atkSpeedBuffTimer === 0) this.recalcHeroStats(h);
    }

    if (h.stunTimer > 0) h.stunTimer = Math.max(0, h.stunTimer - dt);
    if (h.rootTimer > 0) h.rootTimer = Math.max(0, h.rootTimer - dt);
    if (h.slowTimer > 0) {
      h.slowTimer = Math.max(0, h.slowTimer - dt);
      if (h.slowTimer === 0) h.slowFactor = 1;
    }
    if (h.attackTimer > 0) h.attackTimer = Math.max(0, h.attackTimer - dt);
    if (h.hitFlash > 0) h.hitFlash = Math.max(0, h.hitFlash - dt);

    // Fountain healing
    const fPos = h.team === 'radiant' ? RADIANT_FOUNTAIN : DIRE_FOUNTAIN;
    if (Math.hypot(h.x - fPos.x, h.z - fPos.z) < FOUNTAIN_HEAL_RADIUS) {
      h.hp = Math.min(h.maxHp, h.hp + 135 * dt);
      h.mana = Math.min(h.maxMana!, h.mana! + 85 * dt);
    } else {
      h.hp = Math.min(h.maxHp, h.hp + (h.hpRegen ?? 2) * dt);
      h.mana = Math.min(h.maxMana!, h.mana! + (h.manaRegen ?? 2) * dt);
    }

    // AI brain for non-player heroes
    if (!h.isPlayer) {
      this.updateHeroAI(h);
    }

    // Execute movement / attack orders
    if (h.stunTimer <= 0) {
      const effectiveSpeed = h.moveSpeed * (h.slowTimer > 0 ? h.slowFactor : 1) * ((h.hasteTimer ?? 0) > 0 ? 1.45 : 1);

      let target = h.targetId ? this.entities.get(h.targetId) : undefined;
      if (!target || !target.alive) {
        h.targetId = null;
        target = undefined;
      }

      // Attack-move auto-acquires nearest enemy (player can attack-move jungle camps too)
      if (!target && h.attackMoveDest) {
        const nearest = this.findNearestEnemy(h.x, h.z, h.team, 13.5, Boolean(h.isPlayer));
        if (nearest) {
          target = nearest;
          h.targetId = nearest.id;
        }
      }

      if (target) {
        const dist = Math.hypot(target.x - h.x, target.z - h.z);
        const reach = h.attackRange + target.radius;
        if (dist <= reach) {
          h.rotation = Math.atan2(target.x - h.x, target.z - h.z);
          h.vx = 0;
          h.vz = 0;
          if (h.attackTimer <= 0) {
            this.performBasicAttack(h, target);
          }
        } else if (h.rootTimer <= 0) {
          this.stepToward(h, target.x, target.z, effectiveSpeed, dt);
        }
      } else if (h.moveDest && h.rootTimer <= 0) {
        const dist = Math.hypot(h.moveDest.x - h.x, h.moveDest.z - h.z);
        if (dist < 0.7) {
          h.moveDest = null;
          h.vx = 0;
          h.vz = 0;
        } else {
          this.stepToward(h, h.moveDest.x, h.moveDest.z, effectiveSpeed, dt);
        }
      } else if (h.attackMoveDest && h.rootTimer <= 0) {
        const dist = Math.hypot(h.attackMoveDest.x - h.x, h.attackMoveDest.z - h.z);
        if (dist < 0.9) {
          h.attackMoveDest = null;
          h.vx = 0;
          h.vz = 0;
        } else {
          this.stepToward(h, h.attackMoveDest.x, h.attackMoveDest.z, effectiveSpeed, dt);
        }
      } else {
        h.vx = 0;
        h.vz = 0;
      }
    } else {
      h.vx = 0;
      h.vz = 0;
    }

    this.resolveSoftCollisions(h);
    this.syncModelTransform(h, dt, elapsed);
  }

  private updateHeroAI(h: Entity) {
    // Auto-buy affordable items
    if ((h.gold ?? 0) >= 450 && h.items!.some((s) => s === null)) {
      const affordable = ITEMS.filter((it) => it.cost <= (h.gold ?? 0));
      if (affordable.length > 0 && Math.random() < 0.04) {
        const pick = affordable[Math.floor(Math.random() * affordable.length)];
        const slot = h.items!.findIndex((s) => s === null);
        if (slot !== -1) {
          h.gold! -= pick.cost;
          h.items![slot] = pick.id;
          this.recalcHeroStats(h);
        }
      }
    }

    const fountain = h.team === 'radiant' ? RADIANT_FOUNTAIN : DIRE_FOUNTAIN;
    const hpRatio = h.hp / h.maxHp;

    // Retreat when low HP
    if (hpRatio < 0.28 || (h.aiState === 'retreat' && hpRatio < 0.72)) {
      h.aiState = 'retreat';
      h.targetId = null;
      h.attackMoveDest = null;
      h.moveDest = { x: fountain.x, z: fountain.z };
      return;
    }
    h.aiState = 'push';

    // Avoid standing under enemy tower without friendly creeps
    for (const tw of this.entities.values()) {
      if (tw.kind === 'tower' && tw.alive && tw.team !== h.team) {
        const d = Math.hypot(h.x - tw.x, h.z - tw.z);
        if (d < tw.attackRange + 1.2) {
          const alliedCreepsNear = this.countAlliedCreepsNear(tw.x, tw.z, h.team as Team, tw.attackRange - 0.5);
          if (alliedCreepsNear === 0) {
            const awayX = h.x - tw.x;
            const awayZ = h.z - tw.z;
            const len = Math.hypot(awayX, awayZ) || 1;
            h.targetId = null;
            h.moveDest = { x: h.x + (awayX / len) * 6, z: h.z + (awayZ / len) * 6 };
            return;
          }
        }
      }
    }

    // Check nearby enemies (prioritize low-HP hero or creep)
    const enemy = this.findNearestEnemy(h.x, h.z, h.team, 14.5);
    if (enemy) {
      h.targetId = enemy.id;
      h.moveDest = null;

      // Cast abilities intelligently when fighting enemy heroes or waves
      if (h.classId && h.stunTimer <= 0 && enemy.kind !== 'ancient' && enemy.kind !== 'barracks') {
        const dist = Math.hypot(enemy.x - h.x, enemy.z - h.z);
        const isHero = enemy.kind === 'hero';
        if (isHero && h.abilityLevels![3] > 0 && h.abilityCooldowns![3] <= 0 && (h.mana ?? 0) >= 130 && dist < 17) {
          this.castAbility(h, 3, { x: enemy.x, z: enemy.z });
        } else if (h.abilityLevels![0] > 0 && h.abilityCooldowns![0] <= 0 && (h.mana ?? 0) >= 70 && dist < 15) {
          this.castAbility(h, 0, { x: enemy.x, z: enemy.z });
        } else if (isHero && h.abilityLevels![1] > 0 && h.abilityCooldowns![1] <= 0 && (h.mana ?? 0) >= 70 && dist < 14) {
          this.castAbility(h, 1, { x: enemy.x, z: enemy.z });
        }
      }
      return;
    }

    // Otherwise march along assigned lane toward enemy Ancient
    const lane = h.aiLane ?? 'mid';
    const wps = LANE_WAYPOINTS[lane];
    const targetAncient = h.team === 'radiant' ? DIRE_ANCIENT_POS : RADIANT_ANCIENT_POS;
    const goal =
      Math.hypot(h.x - targetAncient.x, h.z - targetAncient.z) < 46
        ? targetAncient
        : this.pickForwardWaypoint(h, wps);
    h.attackMoveDest = { x: goal.x, z: goal.z };
    h.moveDest = null;
  }

  private pickForwardWaypoint(h: Entity, wps: Vec2[]): Vec2 {
    let bestIdx = 0;
    let bestD = Infinity;
    for (let i = 0; i < wps.length; i++) {
      const d = Math.hypot(wps[i].x - h.x, wps[i].z - h.z);
      if (d < bestD) {
        bestD = d;
        bestIdx = i;
      }
    }
    const nextIdx = h.team === 'radiant' ? Math.min(wps.length - 1, bestIdx + 1) : Math.max(0, bestIdx - 1);
    return wps[nextIdx];
  }

  private pickCreepTarget(c: Entity): Entity | null {
    let best: Entity | null = null;
    let bestScore = -Infinity;
    const isSiege = Boolean(c.isSiegeCreep);
    const isRanged = Boolean(c.isRangedCreep);
    const scanRange = isSiege ? 15.8 : isRanged ? 12.8 : 11.8;

    for (const ent of this.entities.values()) {
      if (!ent.alive || ent.team === c.team || ent.team === 'neutral') continue;
      const d = Math.hypot(ent.x - c.x, ent.z - c.z);
      if (d > scanRange + ent.radius) continue;

      let score = 40 - d * 2.1;
      const hpRatio = ent.hp / Math.max(1, ent.maxHp);

      if (isSiege) {
        // Siege catapults prioritize tearing down towers, barracks & Ancient!
        if (ent.kind === 'tower') score += 34;
        else if (ent.kind === 'barracks') score += 30;
        else if (ent.kind === 'ancient') score += 38;
        else if (ent.kind === 'creep') score += ent.isSiegeCreep ? 12 : ent.isRangedCreep ? 8 : 5;
        else if (ent.kind === 'hero') score += 6;
      } else if (isRanged) {
        // Ranged creeps focus weak targets & enemy ranged creeps first
        if (ent.kind === 'creep') {
          score += 18 + (ent.isRangedCreep ? 7 : 0) + (hpRatio < 0.35 ? 11 : 0);
        } else if (ent.kind === 'hero') {
          score += 12 + (hpRatio < 0.3 ? 10 : 0);
        } else if (ent.kind === 'tower') score += 10;
        else if (ent.kind === 'barracks') score += 8;
        else if (ent.kind === 'ancient') score += 14;
      } else {
        // Melee knights/fiends hold the frontline against creeps first, finishing low-HP units
        if (ent.kind === 'creep') {
          score += 20 + (ent.isSiegeCreep ? 6 : 0) + (hpRatio < 0.28 ? 10 : 0);
        } else if (ent.kind === 'hero') {
          score += 13;
        } else if (ent.kind === 'tower') score += 9;
        else if (ent.kind === 'barracks') score += 7;
        else if (ent.kind === 'ancient') score += 12;
      }

      if (ent.id === c.targetId) score += 5.5; // Slight stickiness prevents erratic twitching

      if (score > bestScore) {
        bestScore = score;
        best = ent;
      }
    }

    return best;
  }

  private steerCreepToward(
    c: Entity,
    gx: number,
    gz: number,
    speed: number,
    dt: number,
    targetIdToIgnore: string | null,
  ) {
    const toGx = gx - c.x;
    const toGz = gz - c.z;
    const distToGoal = Math.hypot(toGx, toGz);
    if (distToGoal < 0.08) {
      c.vx = 0;
      c.vz = 0;
      return;
    }

    // Desired direction toward goal
    let sx = toGx / distToGoal;
    let sz = toGz / distToGoal;

    // 1. Separation & smooth passing around allies, enemies, and structures
    let sepX = 0;
    let sepZ = 0;
    for (const other of this.entities.values()) {
      if (other.id === c.id || !other.alive) continue;
      const isStruct = other.kind === 'tower' || other.kind === 'barracks' || other.kind === 'ancient';
      if (isStruct && other.id === targetIdToIgnore) continue;

      const dx = c.x - other.x;
      const dz = c.z - other.z;
      const avoidDist = isStruct ? other.radius + c.radius + 2.3 : c.radius + other.radius + 1.25;
      const dSq = dx * dx + dz * dz;
      if (dSq > 0.0001 && dSq < avoidDist * avoidDist) {
        const d = Math.sqrt(dSq);
        const w = (1 - d / avoidDist) * (isStruct ? 2.8 : other.team === c.team ? 1.55 : 0.9);
        const nx = dx / d;
        const nz = dz / d;
        sepX += nx * w;
        sepZ += nz * w;

        // Tangential slide around buildings so creeps curve smoothly instead of slamming into them
        if (isStruct) {
          const cross = nx * sz - nz * sx;
          const sign = cross >= 0 ? 1 : -1;
          sepX += -nz * sign * w * 1.15;
          sepZ += nx * sign * w * 1.15;
        }
      }
    }

    // 2. Tree avoidance using existing O(1) spatial hash
    const cx = Math.floor(c.x / 8);
    const cz = Math.floor(c.z / 8);
    for (let ox = -1; ox <= 1; ox++) {
      for (let oz = -1; oz <= 1; oz++) {
        const list = this.treeGrid.get(this.treeCellKey(cx + ox, cz + oz));
        if (!list) continue;
        for (const tr of list) {
          if (!tr.alive) continue;
          const dx = c.x - tr.x;
          const dz = c.z - tr.z;
          const avoidDist = c.radius + tr.radius * 0.72 + 1.15;
          const dSq = dx * dx + dz * dz;
          if (dSq > 0.0001 && dSq < avoidDist * avoidDist) {
            const d = Math.sqrt(dSq);
            const w = (1 - d / avoidDist) * 2.2;
            const nx = dx / d;
            const nz = dz / d;
            sepX += nx * w;
            sepZ += nz * w;
          }
        }
      }
    }

    let vx = sx + sepX;
    let vz = sz + sepZ;

    // 3. Unstuck sidestep if blocked for >0.3s
    if ((c.stuckTimer ?? 0) > 0.3) {
      const side = c.sidestepSign ?? 1;
      vx += -sz * side * 1.45;
      vz += sx * side * 1.45;
    }

    const vLen = Math.hypot(vx, vz);
    if (vLen < 0.01) {
      c.vx = 0;
      c.vz = 0;
      return;
    }

    const prevX = c.x;
    const prevZ = c.z;
    const dirX = vx / vLen;
    const dirZ = vz / vLen;

    c.vx = dirX * speed;
    c.vz = dirZ * speed;
    c.x = THREE.MathUtils.clamp(c.x + c.vx * dt, -MAP_HALF + 2, MAP_HALF - 2);
    c.z = THREE.MathUtils.clamp(c.z + c.vz * dt, -MAP_HALF + 2, MAP_HALF - 2);
    c.rotation = Math.atan2(dirX, dirZ);
    c.walkPhase += dt * speed * 1.45;

    const moved = Math.hypot(c.x - prevX, c.z - prevZ);
    if (moved < speed * dt * 0.22) {
      c.stuckTimer = (c.stuckTimer ?? 0) + dt;
      if (c.stuckTimer > 1.2) {
        c.sidestepSign = -(c.sidestepSign ?? 1);
        c.stuckTimer = 0.4;
      }
    } else {
      c.stuckTimer = Math.max(0, (c.stuckTimer ?? 0) - dt * 2.5);
    }
  }

  private updateCreep(c: Entity, dt: number) {
    if (!c.alive) return;
    if (c.stunTimer > 0) c.stunTimer = Math.max(0, c.stunTimer - dt);
    if (c.rootTimer > 0) c.rootTimer = Math.max(0, c.rootTimer - dt);
    if (c.slowTimer > 0) {
      c.slowTimer = Math.max(0, c.slowTimer - dt);
      if (c.slowTimer === 0) c.slowFactor = 1;
    }
    if (c.attackTimer > 0) c.attackTimer = Math.max(0, c.attackTimer - dt);
    if (c.hitFlash > 0) c.hitFlash = Math.max(0, c.hitFlash - dt);
    if ((c.creepAggroTimer ?? 0) > 0) c.creepAggroTimer = Math.max(0, c.creepAggroTimer! - dt);
    if ((c.creepAggroCooldown ?? 0) > 0) c.creepAggroCooldown = Math.max(0, c.creepAggroCooldown! - dt);

    if (c.stunTimer <= 0) {
      const wps = c.lane ? LANE_WAYPOINTS[c.lane] : null;
      const wpIdx = c.waypointIdx ?? 0;
      const currentWp = wps ? wps[wpIdx] : null;
      const moveSpeed = c.moveSpeed * c.slowFactor;
      const isRanged = Boolean(c.isRangedCreep);
      const isSiege = Boolean(c.isSiegeCreep);

      let target = c.targetId ? this.entities.get(c.targetId) : undefined;
      if (target) {
        const d = Math.hypot(target.x - c.x, target.z - c.z);
        const leashDist = currentWp ? Math.hypot(target.x - currentWp.x, target.z - currentWp.z) : 0;
        const pulledTooFar = currentWp && target.kind === 'hero' && leashDist > 26 && d > c.attackRange + target.radius + 1.5;
        if (!target.alive || d > 15.5 || pulledTooFar) {
          target = undefined;
          c.targetId = null;
        }
      }

      // Periodically pick smarter target unless locked in fresh call-for-help aggro
      if (!target || ((c.creepAggroTimer ?? 0) <= 0 && c.attackTimer <= 0.15)) {
        const picked = this.pickCreepTarget(c);
        if (picked) {
          target = picked;
          c.targetId = picked.id;
        }
      }

      if (target) {
        const dx = target.x - c.x;
        const dz = target.z - c.z;
        const d = Math.hypot(dx, dz);
        const reach = c.attackRange + target.radius;
        const hpRatio = c.hp / Math.max(1, c.maxHp);
        const underTowerFire = this.matchTime - (c.lastTowerHitTime ?? -99) < 2.2;

        // Tactical step-back: low-HP creep hit by tower yields frontline if a healthier ally creep is near
        if (!isRanged && !isSiege && underTowerFire && hpRatio < 0.32 && c.rootTimer <= 0) {
          let hasHealthierTank = false;
          for (const ally of this.entities.values()) {
            if (ally.id !== c.id && ally.alive && ally.kind === 'creep' && ally.team === c.team && !ally.isRangedCreep) {
              if (ally.hp / Math.max(1, ally.maxHp) > 0.5 && Math.hypot(ally.x - target.x, ally.z - target.z) < 7) {
                hasHealthierTank = true;
                break;
              }
            }
          }
          if (hasHealthierTank) {
            const awayX = c.x - (dx / Math.max(0.01, d)) * 4.5;
            const awayZ = c.z - (dz / Math.max(0.01, d)) * 4.5;
            this.steerCreepToward(c, awayX, awayZ, moveSpeed * 0.9, dt, null);
            this.resolveSoftCollisions(c);
            this.syncModelTransform(c, dt, 0);
            return;
          }
        }

        // Ranged & Siege kiting: gently back up if melee threat gets too close between attacks
        const kiteDist = isSiege ? 6.4 : 4.8;
        if (
          (isRanged || isSiege) &&
          !target.isRanged &&
          target.kind !== 'tower' &&
          target.kind !== 'barracks' &&
          target.kind !== 'ancient' &&
          d < kiteDist &&
          c.attackTimer > 0.25 &&
          c.rootTimer <= 0
        ) {
          const backX = c.x - (dx / Math.max(0.01, d)) * 3.5;
          const backZ = c.z - (dz / Math.max(0.01, d)) * 3.5;
          this.steerCreepToward(c, backX, backZ, moveSpeed * 0.78, dt, null);
        } else if (d <= reach) {
          c.rotation = Math.atan2(dx, dz);
          c.vx = 0;
          c.vz = 0;
          if (c.attackTimer <= 0) this.performBasicAttack(c, target);
        } else if (c.rootTimer <= 0) {
          // Melee creeps spread into a flanking arc around the target instead of stacking on one spot
          let goalX = target.x;
          let goalZ = target.z;
          if (!isRanged && !isSiege && d < 6.5) {
            const slotAngle = c.creepSlotAngle ?? 0;
            const orbitR = target.radius + c.radius + 0.55;
            const dirToTarget = Math.atan2(-dx, -dz);
            const finalA = dirToTarget + Math.sin(slotAngle) * 1.1;
            goalX = target.x + Math.sin(finalA) * orbitR;
            goalZ = target.z + Math.cos(finalA) * orbitR;
          }
          this.steerCreepToward(c, goalX, goalZ, moveSpeed, dt, target.id);
        }
      } else if (wps && currentWp && c.rootTimer <= 0) {
        const idx = wpIdx;
        const wp = currentWp;
        const d = Math.hypot(wp.x - c.x, wp.z - c.z);
        if (d < 4.5) {
          if (c.team === 'radiant' && idx < wps.length - 1) c.waypointIdx = idx + 1;
          else if (c.team === 'dire' && idx > 0) c.waypointIdx = idx - 1;
        }
        const nextWp = wps[c.waypointIdx ?? idx];
        const baseGoal =
          c.team === 'radiant' && idx === wps.length - 1 && d < 6
            ? DIRE_ANCIENT_POS
            : c.team === 'dire' && idx === 0 && d < 6
              ? RADIANT_ANCIENT_POS
              : nextWp;

        // Compute clean lane formation slot (melee front, ranged middle, siege rear)
        const fdx = baseGoal.x - c.x;
        const fdz = baseGoal.z - c.z;
        const fLen = Math.max(0.01, Math.hypot(fdx, fdz));
        const fwdX = fdx / fLen;
        const fwdZ = fdz / fLen;
        const perpX = -fwdZ;
        const perpZ = fwdX;
        const lateral = c.laneLateralOffset ?? 0;
        const rank = c.laneRankOffset ?? 0;
        const formX = baseGoal.x + perpX * lateral + fwdX * Math.min(0, rank);
        const formZ = baseGoal.z + perpZ * lateral + fwdZ * Math.min(0, rank);

        this.steerCreepToward(c, formX, formZ, moveSpeed, dt, null);
      }
    }

    this.resolveSoftCollisions(c);
    this.syncModelTransform(c, dt, 0);
  }

  private spawnAllNeutralCamps() {
    for (const camp of NEUTRAL_CAMPS) {
      this.spawnNeutralCamp(camp);
    }
  }

  private spawnNeutralCamp(camp: NeutralCampBlueprint) {
    this.campRespawnTimers.delete(camp.id);
    const cfg =
      camp.tier === 'small'
        ? {
            name: 'Кобольд',
            leaderName: 'Вожак кобольдов',
            hp: 260,
            leaderHp: 350,
            dmg: 14,
            leaderDmg: 19,
            armor: 1.0,
            range: 2.0,
            cd: 1.55,
            speed: 3.5,
            gold: 22,
            leaderGold: 32,
            xp: 28,
            leaderXp: 42,
            radius: 0.62,
          }
        : camp.tier === 'medium'
          ? {
              name: 'Лесной волк',
              leaderName: 'Вожак стаи',
              hp: 420,
              leaderHp: 560,
              dmg: 22,
              leaderDmg: 30,
              armor: 2.0,
              range: 2.2,
              cd: 1.45,
              speed: 4.0,
              gold: 36,
              leaderGold: 52,
              xp: 44,
              leaderXp: 68,
              radius: 0.78,
            }
          : camp.tier === 'large'
            ? {
                name: 'Кентавр',
                leaderName: 'Кентавр-завоеватель',
                hp: 680,
                leaderHp: 920,
                dmg: 33,
                leaderDmg: 44,
                armor: 3.5,
                range: 2.6,
                cd: 1.5,
                speed: 3.7,
                gold: 65,
                leaderGold: 88,
                xp: 75,
                leaderXp: 110,
                radius: 0.98,
              }
            : {
                name: 'Гранитный голем',
                leaderName: 'Древний голем',
                hp: 1150,
                leaderHp: 1520,
                dmg: 48,
                leaderDmg: 62,
                armor: 5.5,
                range: 3.1,
                cd: 1.8,
                speed: 3.2,
                gold: 115,
                leaderGold: 155,
                xp: 135,
                leaderXp: 185,
                radius: 1.28,
              };

    const spread = camp.tier === 'ancient' ? 3.2 : camp.tier === 'large' ? 2.6 : 2.3;
    for (let i = 0; i < camp.count; i++) {
      const isLeader = i === 0;
      const angle = (i / camp.count) * Math.PI * 2 + 0.4;
      const sx = camp.pos.x + (camp.count === 1 ? 0 : Math.cos(angle) * spread);
      const sz = camp.pos.z + (camp.count === 1 ? 0 : Math.sin(angle) * spread);
      const sy = groundHeightAt(sx, sz);
      const model = buildNeutralModel(camp.tier, isLeader, this.textures.contactShadow);
      model.root.position.set(sx, sy, sz);
      const faceYaw = Math.atan2(-sx, -sz);
      model.root.rotation.y = faceYaw;
      this.scene.add(model.root);

      const id = `neu-${camp.id}-${this.entitySeq++}`;
      const maxHp = isLeader ? cfg.leaderHp : cfg.hp;
      this.entities.set(id, {
        id,
        kind: 'neutral',
        team: 'neutral',
        name: isLeader ? cfg.leaderName : cfg.name,
        x: sx,
        z: sz,
        y: sy,
        vx: 0,
        vz: 0,
        rotation: faceYaw,
        radius: isLeader ? cfg.radius * 1.12 : cfg.radius,
        hp: maxHp,
        maxHp,
        armor: isLeader ? cfg.armor + 1 : cfg.armor,
        damage: isLeader ? cfg.leaderDmg : cfg.dmg,
        attackRange: cfg.range,
        attackCooldown: cfg.cd,
        attackTimer: 0,
        isRanged: false,
        projectileSpeed: 0,
        moveSpeed: cfg.speed,
        alive: true,
        targetId: null,
        moveDest: null,
        attackMoveDest: null,
        stunTimer: 0,
        rootTimer: 0,
        slowTimer: 0,
        slowFactor: 1,
        hitFlash: 0,
        walkPhase: Math.random() * Math.PI * 2,
        attackAnim: 0,
        model,
        goldReward: isLeader ? cfg.leaderGold : cfg.gold,
        xpReward: isLeader ? cfg.leaderXp : cfg.xp,
        campId: camp.id,
        homeX: sx,
        homeZ: sz,
        neutralTier: camp.tier,
        aggro: false,
        leashRadius: camp.leashRadius,
        aggroRadius: camp.aggroRadius,
      });
    }
  }

  private updateNeutralCamps(dt: number) {
    for (const camp of NEUTRAL_CAMPS) {
      let aliveCount = 0;
      for (const ent of this.entities.values()) {
        if (ent.kind === 'neutral' && ent.alive && ent.campId === camp.id) {
          aliveCount++;
        }
      }
      if (aliveCount === 0) {
        const left = (this.campRespawnTimers.get(camp.id) ?? CAMP_RESPAWN_INTERVAL) - dt;
        if (left <= 0) {
          this.spawnNeutralCamp(camp);
        } else {
          this.campRespawnTimers.set(camp.id, left);
        }
      } else {
        this.campRespawnTimers.delete(camp.id);
      }
    }
  }

  private updateNeutral(n: Entity, dt: number, elapsed: number) {
    if (!n.alive) return;
    if (n.stunTimer > 0) n.stunTimer = Math.max(0, n.stunTimer - dt);
    if (n.rootTimer > 0) n.rootTimer = Math.max(0, n.rootTimer - dt);
    if (n.slowTimer > 0) {
      n.slowTimer = Math.max(0, n.slowTimer - dt);
      if (n.slowTimer === 0) n.slowFactor = 1;
    }
    if (n.attackTimer > 0) n.attackTimer = Math.max(0, n.attackTimer - dt);
    if (n.hitFlash > 0) n.hitFlash = Math.max(0, n.hitFlash - dt);

    const homeX = n.homeX ?? n.x;
    const homeZ = n.homeZ ?? n.z;
    const distFromHome = Math.hypot(n.x - homeX, n.z - homeZ);
    const leash = n.leashRadius ?? 18;
    const aggroR = n.aggroRadius ?? 6.2;

    if (n.stunTimer <= 0) {
      // Leash reset if pulled too far from camp
      if (distFromHome > leash) {
        n.aggro = false;
        n.targetId = null;
      }

      let target = n.targetId ? this.entities.get(n.targetId) : undefined;
      if (!target || !target.alive || target.team === 'neutral') {
        target = undefined;
        n.targetId = null;
      }

      // Passive proximity aggro against nearby heroes
      if (!target && n.aggro !== true && distFromHome < 5) {
        for (const h of this.entities.values()) {
          if (h.kind === 'hero' && h.alive && Math.hypot(h.x - n.x, h.z - n.z) <= aggroR) {
            n.aggro = true;
            n.targetId = h.id;
            target = h;
            break;
          }
        }
      } else if (!target && n.aggro) {
        target = this.findNearestEnemy(n.x, n.z, 'neutral', 10.5, false) ?? undefined;
        if (target) n.targetId = target.id;
        else n.aggro = false;
      }

      if (target && n.aggro) {
        const d = Math.hypot(target.x - n.x, target.z - n.z);
        if (d <= n.attackRange + target.radius) {
          n.rotation = Math.atan2(target.x - n.x, target.z - n.z);
          n.vx = 0;
          n.vz = 0;
          if (n.attackTimer <= 0) this.performBasicAttack(n, target);
        } else if (n.rootTimer <= 0) {
          this.stepToward(n, target.x, target.z, n.moveSpeed * n.slowFactor, dt);
        }
      } else if (distFromHome > 0.6 && n.rootTimer <= 0) {
        // Walk back to home spot and regenerate HP slowly
        this.stepToward(n, homeX, homeZ, n.moveSpeed * 1.15, dt);
        n.hp = Math.min(n.maxHp, n.hp + n.maxHp * 0.1 * dt);
      } else {
        n.vx = 0;
        n.vz = 0;
        if (n.hp < n.maxHp) {
          n.hp = Math.min(n.maxHp, n.hp + n.maxHp * 0.06 * dt);
        }
      }
    }

    if (n.model.floatingCrystal) {
      n.model.floatingCrystal.rotation.y = elapsed * 1.8;
    }

    this.resolveSoftCollisions(n);
    this.syncModelTransform(n, dt, elapsed);
  }

  private updateTower(tw: Entity, dt: number): Entity | null {
    if (!tw.alive) return null;
    if (tw.attackTimer > 0) tw.attackTimer = Math.max(0, tw.attackTimer - dt);
    if (tw.hitFlash > 0) tw.hitFlash = Math.max(0, tw.hitFlash - dt);

    let target = tw.targetId ? this.entities.get(tw.targetId) : undefined;
    if (!target || !target.alive || Math.hypot(target.x - tw.x, target.z - tw.z) > tw.attackRange + target.radius) {
      target = undefined;
      tw.targetId = null;
    }

    // Prioritize enemy creeps inside range over heroes (fair Dota rule!)
    if (!target) {
      let bestCreep: Entity | null = null;
      let bestCreepD = Infinity;
      let bestHero: Entity | null = null;
      let bestHeroD = Infinity;
      for (const ent of this.entities.values()) {
        if (!ent.alive || ent.team === tw.team || ent.team === 'neutral') continue;
        const d = Math.hypot(ent.x - tw.x, ent.z - tw.z);
        if (d > tw.attackRange + ent.radius) continue;
        if (ent.kind === 'creep' && d < bestCreepD) {
          bestCreepD = d;
          bestCreep = ent;
        } else if (ent.kind === 'hero' && d < bestHeroD) {
          bestHeroD = d;
          bestHero = ent;
        }
      }
      target = bestCreep ?? bestHero ?? undefined;
      tw.targetId = target ? target.id : null;
    }

    if (target && tw.attackTimer <= 0) {
      tw.attackTimer = tw.attackCooldown;
      const topY = tw.y + (tw.tier === 2 ? 7.9 : 6.7);
      this.spawnProjectile({
        team: tw.team,
        sourceId: tw.id,
        x: tw.x,
        y: topY,
        z: tw.z,
        vx: 0,
        vz: 0,
        targetId: target.id,
        speed: tw.projectileSpeed,
        damage: tw.damage,
        color: tw.team === 'radiant' ? 0x5ef2be : 0xff4d30,
        radius: 0.45,
        life: 1.5,
      });
      const p = this.getPlayer();
      if (p && Math.hypot(tw.x - p.x, tw.z - p.z) < 28) soundEngine.playTowerShot();
    }

    return target && target.isPlayer ? target : null;
  }

  private performBasicAttack(attacker: Entity, target: Entity) {
    attacker.attackTimer = attacker.attackCooldown;
    attacker.attackAnim = 1.0;

    if (attacker.isRanged) {
      const color =
        attacker.kind === 'hero'
          ? attacker.classId === 'mage'
            ? attacker.team === 'radiant'
              ? 0x38bdf8
              : 0xf43f5e
            : attacker.classId === 'warlock'
              ? attacker.team === 'radiant'
                ? 0x2dd4bf
                : 0xc084fc
              : attacker.team === 'radiant'
                ? 0x4ade80
                : 0xfb923c
          : attacker.team === 'radiant'
            ? 0x86efac
            : 0xf87171;
      this.spawnProjectile({
        team: attacker.team,
        sourceId: attacker.id,
        x: attacker.x,
        y: attacker.y + 1.35,
        z: attacker.z,
        vx: 0,
        vz: 0,
        targetId: target.id,
        speed: attacker.projectileSpeed,
        damage: attacker.damage,
        color,
        radius: attacker.kind === 'hero' ? 0.3 : 0.22,
        life: 1.2,
      });
      if (attacker.isPlayer) {
        if (attacker.classId === 'mage') soundEngine.playAttackMagic();
        else soundEngine.playAttackBow();
      }
    } else {
      this.dealDamage(target, attacker.damage, attacker, false);
      if (attacker.isPlayer) soundEngine.playAttackMelee();
    }
  }

  private stepToward(ent: Entity, tx: number, tz: number, speed: number, dt: number) {
    const dx = tx - ent.x;
    const dz = tz - ent.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.01) return;
    const nx = dx / dist;
    const nz = dz / dist;
    ent.vx = nx * speed;
    ent.vz = nz * speed;
    ent.x = THREE.MathUtils.clamp(ent.x + ent.vx * dt, -MAP_HALF + 2, MAP_HALF - 2);
    ent.z = THREE.MathUtils.clamp(ent.z + ent.vz * dt, -MAP_HALF + 2, MAP_HALF - 2);
    ent.rotation = Math.atan2(nx, nz);
    ent.walkPhase += dt * speed * 1.45;
  }

  private resolveSoftCollisions(ent: Entity) {
    // Push out of structures & other units
    for (const other of this.entities.values()) {
      if (other.id === ent.id || !other.alive) continue;
      const dx = ent.x - other.x;
      const dz = ent.z - other.z;
      const minD = ent.radius + other.radius;
      const dSq = dx * dx + dz * dz;
      if (dSq > 0.0001 && dSq < minD * minD) {
        const d = Math.sqrt(dSq);
        const push =
          (minD - d) *
          (other.kind === 'tower' || other.kind === 'barracks' || other.kind === 'ancient' ? 1.0 : 0.35);
        ent.x += (dx / d) * push;
        ent.z += (dz / d) * push;
      }
    }
    // Soft collision against standing interactive forest trees (O(1) spatial hash lookup)
    const cx = Math.floor(ent.x / 8);
    const cz = Math.floor(ent.z / 8);
    for (let ox = -1; ox <= 1; ox++) {
      for (let oz = -1; oz <= 1; oz++) {
        const list = this.treeGrid.get(this.treeCellKey(cx + ox, cz + oz));
        if (!list) continue;
        for (const tr of list) {
          if (!tr.alive) continue;
          const dx = ent.x - tr.x;
          const dz = ent.z - tr.z;
          const minD = ent.radius + tr.radius * 0.56;
          const dSq = dx * dx + dz * dz;
          if (dSq > 0.0001 && dSq < minD * minD) {
            const d = Math.sqrt(dSq);
            const push = minD - d;
            ent.x += (dx / d) * push;
            ent.z += (dz / d) * push;
          }
        }
      }
    }
    ent.x = THREE.MathUtils.clamp(ent.x, -MAP_HALF + 2, MAP_HALF - 2);
    ent.z = THREE.MathUtils.clamp(ent.z, -MAP_HALF + 2, MAP_HALF - 2);
    ent.y = groundHeightAt(ent.x, ent.z);
  }

  private syncModelTransform(ent: Entity, dt: number, elapsed: number) {
    ent.model.root.position.set(ent.x, ent.y, ent.z);
    ent.model.root.rotation.y = ent.rotation;

    const moving = Math.hypot(ent.vx, ent.vz) > 0.25;
    if (ent.model.body) {
      ent.model.body.position.y = moving ? Math.abs(Math.sin(ent.walkPhase)) * 0.14 : Math.sin(elapsed * 2.5) * 0.03;
    }
    if (ent.model.leftLeg && ent.model.rightLeg) {
      const swing = moving ? Math.sin(ent.walkPhase) * 0.55 : 0;
      ent.model.leftLeg.rotation.x = swing;
      ent.model.rightLeg.rotation.x = -swing;
    }
    if (ent.attackAnim > 0) {
      ent.attackAnim = Math.max(0, ent.attackAnim - dt * 4.5);
    }
    if (ent.model.weaponPivot) {
      ent.model.weaponPivot.rotation.x = ent.attackAnim * 1.15;
    }
    if (ent.model.ring && ent.isPlayer) {
      ent.model.ring.rotation.z = elapsed * 0.6;
    }
    if (ent.model.shieldDome && ent.model.shieldDome.visible) {
      ent.model.shieldDome.rotation.y += dt * 1.6;
    }
  }

  private findNearestEnemy(
    x: number,
    z: number,
    team: EntityTeam,
    maxRange: number,
    includeNeutrals = false,
  ): Entity | null {
    let best: Entity | null = null;
    let bestDist = maxRange;
    for (const ent of this.entities.values()) {
      if (!ent.alive || ent.team === team) continue;
      if (!includeNeutrals && ent.team === 'neutral') continue;
      const d = Math.hypot(ent.x - x, ent.z - z) - ent.radius * 0.4;
      if (d < bestDist) {
        bestDist = d;
        best = ent;
      }
    }
    return best;
  }

  private countAlliedCreepsNear(x: number, z: number, team: Team, range: number): number {
    let count = 0;
    for (const ent of this.entities.values()) {
      if (ent.kind === 'creep' && ent.alive && ent.team === team) {
        if (Math.hypot(ent.x - x, ent.z - z) <= range) count++;
      }
    }
    return count;
  }

  private updateRunes() {
    for (let i = this.runes.length - 1; i >= 0; i--) {
      const r = this.runes[i];
      for (const h of this.entities.values()) {
        if (h.kind === 'hero' && h.alive && Math.hypot(h.x - r.x, h.z - r.z) < 2.3) {
          if (r.type === 'haste') h.hasteTimer = 14;
          else if (r.type === 'damage') h.damageBuffTimer = 18;
          else h.regenBuffTimer = 10;

          this.spawnBurst(r.x, 1.5, r.z, RUNE_META[r.type].hex, 16, 7);
          if (h.isPlayer) {
            soundEngine.playLevelUp();
            this.addFloat(h.x, h.y + 3.2, h.z, `РУНА: ${RUNE_META[r.type].label}!`, RUNE_META[r.type].color, 15);
          }
          this.scene.remove(r.mesh);
          this.runes.splice(i, 1);
          break;
        }
      }
    }
  }

  private updateProjectiles(dt: number) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life -= dt;
      if (pr.life <= 0) {
        // Detonate AoE spell at end of flight
        if (pr.aoeRadius) {
          const caster = this.entities.get(pr.sourceId) ?? null;
          if (caster) {
            this.applyAoEDamage(caster, pr.x, pr.z, pr.aoeRadius, pr.damage, pr.stunDuration ?? 0, pr.slowDuration ?? 0);
          }
          this.spawnRingFx(pr.x, pr.z, pr.aoeRadius, pr.color, 0.38);
          this.spawnBurst(pr.x, pr.y, pr.z, pr.color, 12, 7);
          soundEngine.playImpactBoom(0.8);
        }
        this.scene.remove(pr.mesh);
        this.projectiles.splice(i, 1);
        continue;
      }

      if (pr.targetId) {
        const target = this.entities.get(pr.targetId);
        if (!target || !target.alive) {
          this.scene.remove(pr.mesh);
          this.projectiles.splice(i, 1);
          continue;
        }
        const dx = target.x - pr.x;
        const dy = target.y + 1.2 - pr.y;
        const dz = target.z - pr.z;
        const d = Math.hypot(dx, dy, dz);
        if (d < Math.max(0.8, target.radius * 0.65) || d <= pr.speed * dt * 1.1) {
          const src = this.entities.get(pr.sourceId) ?? null;
          this.dealDamage(target, pr.damage, src, pr.isSpell);
          this.scene.remove(pr.mesh);
          this.projectiles.splice(i, 1);
          continue;
        }
        pr.x += (dx / d) * pr.speed * dt;
        pr.y += (dy / d) * pr.speed * dt;
        pr.z += (dz / d) * pr.speed * dt;
        pr.mesh.position.set(pr.x, pr.y, pr.z);
      } else {
        // Skillshot / piercing arrow
        pr.x += pr.vx * dt;
        pr.z += pr.vz * dt;
        pr.mesh.position.set(pr.x, pr.y, pr.z);

        const src = this.entities.get(pr.sourceId) ?? null;
        let hitSomething = false;
        for (const ent of this.entities.values()) {
          if (!ent.alive || ent.team === pr.team) continue;
          if (pr.hitIds?.has(ent.id)) continue;
          if (Math.hypot(ent.x - pr.x, ent.z - pr.z) <= pr.radius + ent.radius) {
            if (pr.aoeRadius && src) {
              this.applyAoEDamage(src, pr.x, pr.z, pr.aoeRadius, pr.damage, pr.stunDuration ?? 0, pr.slowDuration ?? 0);
              this.spawnRingFx(pr.x, pr.z, pr.aoeRadius, pr.color, 0.38);
              this.spawnBurst(pr.x, pr.y, pr.z, pr.color, 12, 7);
              soundEngine.playImpactBoom(0.85);
              hitSomething = true;
              break;
            } else {
              this.dealDamage(ent, pr.damage, src, true);
              pr.hitIds?.add(ent.id);
              if (!pr.pierce) {
                hitSomething = true;
                break;
              }
            }
          }
        }
        if (hitSomething) {
          this.scene.remove(pr.mesh);
          this.projectiles.splice(i, 1);
        }
      }
    }
  }

  private updateZones(dt: number) {
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i];
      z.timer += dt;
      const caster = this.entities.get(z.sourceId) ?? null;

      if (z.kind === 'ring_fx') {
        const t = z.timer / z.duration;
        z.mesh.scale.setScalar(0.5 + t * 0.75);
        z.mesh.children.forEach((ch) => {
          const m = (ch as THREE.Mesh).material as THREE.MeshBasicMaterial;
          m.opacity = (1 - t) * 0.52;
        });
      } else if (z.kind === 'wrath') {
        if (!z.triggered && z.timer >= 0.7) {
          z.triggered = true;
          if (caster) {
            this.applyAoEDamage(caster, z.x, z.z, z.radius, z.damage, 1.5, 0);
          }
          this.spawnBurst(z.x, 1.2, z.z, 0xe6d38a, 24, 10);
          soundEngine.playImpactBoom(1.4);
          this.screenShake = Math.max(this.screenShake, 0.18);
        }
      } else if (z.kind === 'snare') {
        if (!z.triggered && z.timer >= 0.25) {
          z.triggered = true;
          const targets = this.findEnemiesInRadius(z.x, z.z, z.radius, z.team);
          targets.forEach((t) => {
            if (t.kind !== 'tower' && t.kind !== 'barracks' && t.kind !== 'ancient') {
              t.rootTimer = Math.max(t.rootTimer, 1.85);
            }
            if (caster) this.dealDamage(t, z.damage, caster, true);
          });
          this.spawnBurst(z.x, 0.8, z.z, 0x2dd4bf, 12, 6);
        }
      } else if (z.kind === 'meteor') {
        z.tickTimer -= dt;
        if (z.tickTimer <= 0 && (z.meteorCount ?? 0) > 0) {
          z.tickTimer = 0.65;
          z.meteorCount = (z.meteorCount ?? 1) - 1;
          const rx = z.x + (Math.random() - 0.5) * z.radius * 1.1;
          const rz = z.z + (Math.random() - 0.5) * z.radius * 1.1;
          if (caster) this.applyAoEDamage(caster, rx, rz, 3.8, z.damage, 0.25, 0);
          this.spawnRingFx(rx, rz, 3.8, 0xd98040, 0.45);
          this.spawnBurst(rx, 1.2, rz, 0xc7662a, 14, 8);
          soundEngine.playImpactBoom(1.0);
          this.screenShake = Math.max(this.screenShake, 0.1);
        }
      } else if (z.kind === 'storm') {
        z.tickTimer -= dt;
        z.mesh.rotation.y += dt * 2.4;
        if (z.tickTimer <= 0) {
          z.tickTimer = 0.55;
          if (caster) this.applyAoEDamage(caster, z.x, z.z, z.radius, z.damage, 0, 0.8);
          this.spawnBurst(z.x + (Math.random() - 0.5) * 4, 1.5, z.z + (Math.random() - 0.5) * 4, 0x62b595, 7, 6);
        }
      }

      if (z.timer >= z.duration) {
        this.scene.remove(z.mesh);
        this.zones.splice(i, 1);
      }
    }
  }

  private updateParticles(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y = Math.max(0.05, p.mesh.position.y + p.vy * dt);
      p.mesh.position.z += p.vz * dt;
      const t = p.life / p.maxLife;
      p.mesh.scale.setScalar(p.scale0 * t);
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = t * 0.65;
    }
  }

  private updateBeams(dt: number) {
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.life -= dt;
      if (b.life <= 0) {
        this.scene.remove(b.line);
        b.line.geometry.dispose();
        (b.line.material as THREE.Material).dispose();
        this.beams.splice(i, 1);
      } else {
        (b.line.material as THREE.LineBasicMaterial).opacity = b.life / b.maxLife;
      }
    }
  }

  private updateFloats(dt: number) {
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i];
      f.life -= dt;
      f.y += dt * 1.9;
      if (f.life <= 0) this.floats.splice(i, 1);
    }
  }

  // Crisp 2D Canvas overlay for world-space health/mana bars, level badges, ability reticle & floating combat text
  private drawOverlay2D() {
    const ctx = this.overlayCtx;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    ctx.clearRect(0, 0, w, h);
    if (this.phase === 'title') return;

    const project = (wx: number, wy: number, wz: number): { sx: number; sy: number; ok: boolean } => {
      _vec3b.set(wx, wy, wz);
      _vec3b.project(this.camera);
      return {
        sx: (_vec3b.x * 0.5 + 0.5) * w,
        sy: (-_vec3b.y * 0.5 + 0.5) * h,
        ok: _vec3b.z < 1 && _vec3b.z > -1,
      };
    };

    // Pending ability targeting ring on ground cursor
    if (this.pendingAbilityKey) {
      const p = this.getPlayer();
      if (p && p.classId) {
        const idx = ['Q', 'W', 'E', 'R'].indexOf(this.pendingAbilityKey);
        const ab = HERO_CLASSES[p.classId].abilities[idx];
        const pt = project(this.mouseWorld.x, groundHeightAt(this.mouseWorld.x, this.mouseWorld.z) + 0.1, this.mouseWorld.z);
        if (pt.ok) {
          ctx.save();
          ctx.strokeStyle = ab.color;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(pt.sx, pt.sy, ab.radius * 12, ab.radius * 8.2, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = `${ab.color}22`;
          ctx.fill();
          ctx.restore();
        }
      }
    }

    // Tango tree-chopping reticle highlighting nearest interactive tree under cursor
    if (this.tangoPending) {
      const p = this.getPlayer();
      const targetTree = this.findNearestTree(this.mouseWorld.x, this.mouseWorld.z, 4.5);
      if (targetTree && p) {
        const inRange = Math.hypot(targetTree.x - p.x, targetTree.z - p.z) <= 16.5;
        const pt = project(targetTree.x, targetTree.y + 0.15, targetTree.z);
        if (pt.ok) {
          ctx.save();
          ctx.strokeStyle = inRange ? '#4ade80' : '#facc15';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.ellipse(pt.sx, pt.sy, 24, 16, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = inRange ? 'rgba(74, 222, 128, 0.22)' : 'rgba(250, 204, 21, 0.14)';
          ctx.fill();
          ctx.font = '700 10px Manrope, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillStyle = inRange ? '#bbf7d0' : '#fef08a';
          ctx.fillText(inRange ? 'Срубить (+Танго)' : 'Вне досягаемости', pt.sx, pt.sy - 20);
          ctx.restore();
        }
      }
    }

    // World-space Health & Mana bars
    for (const ent of this.entities.values()) {
      if (!ent.alive) continue;
      if (
        (ent.kind === 'creep' || ent.kind === 'neutral') &&
        ent.hp === ent.maxHp &&
        Math.hypot(ent.x - this.camTarget.x, ent.z - this.camTarget.z) > 48
      ) {
        continue;
      }

      const offsetY =
        ent.kind === 'ancient'
          ? 9.2
          : ent.kind === 'tower'
            ? ent.tier === 2
              ? 10.2
              : 9.0
            : ent.kind === 'barracks'
              ? ent.barracksKind === 'ranged'
                ? 7.8
                : 6.6
              : ent.kind === 'hero'
                ? 3.55
                : ent.kind === 'neutral'
                  ? ent.neutralTier === 'ancient'
                    ? 4.6
                    : ent.neutralTier === 'large'
                      ? 3.4
                      : 2.1
                  : 1.9;
      const pt = project(ent.x, ent.y + offsetY, ent.z);
      if (!pt.ok || pt.sx < -80 || pt.sx > w + 80 || pt.sy < -40 || pt.sy > h + 40) continue;

      const hpPct = Math.max(0, Math.min(1, ent.hp / ent.maxHp));
      const isRad = ent.team === 'radiant';

      if (ent.kind === 'creep') {
        const bw = ent.isSiegeCreep ? 44 : 34;
        const bh = ent.isSiegeCreep ? 5 : 4;
        ctx.fillStyle = 'rgba(0,0,0,0.78)';
        ctx.fillRect(pt.sx - bw / 2 - 1, pt.sy - 1, bw + 2, bh + 2);
        ctx.fillStyle = ent.isSiegeCreep
          ? isRad
            ? '#facc15'
            : '#fb923c'
          : isRad
            ? '#4ade80'
            : '#f87171';
        ctx.fillRect(pt.sx - bw / 2, pt.sy, bw * hpPct, bh);
      } else if (ent.kind === 'neutral') {
        const isAncient = ent.neutralTier === 'ancient';
        const isLarge = ent.neutralTier === 'large';
        const bw = isAncient ? 56 : isLarge ? 44 : 34;
        const bh = isAncient ? 6 : 4;
        ctx.fillStyle = 'rgba(0,0,0,0.8)';
        ctx.fillRect(pt.sx - bw / 2 - 1, pt.sy - 1, bw + 2, bh + 2);
        ctx.fillStyle = isAncient ? '#f97316' : '#f59e0b';
        ctx.fillRect(pt.sx - bw / 2, pt.sy, bw * hpPct, bh);
        if (isAncient || ent.hp < ent.maxHp) {
          ctx.font = '700 9.5px Manrope, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#fde68a';
          ctx.fillText(ent.name, pt.sx, pt.sy - 4);
        }
      } else if (ent.kind === 'tower' || ent.kind === 'ancient') {
        const bw = ent.kind === 'ancient' ? 104 : 68;
        const bh = ent.kind === 'ancient' ? 9 : 7;
        ctx.fillStyle = 'rgba(8,10,12,0.85)';
        ctx.fillRect(pt.sx - bw / 2 - 1, pt.sy - 1, bw + 2, bh + 2);
        ctx.fillStyle = isRad ? '#34d399' : '#ef4444';
        ctx.fillRect(pt.sx - bw / 2, pt.sy, bw * hpPct, bh);
        if (ent.kind === 'ancient') {
          ctx.font = '700 11px Manrope, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#f8fafc';
          ctx.fillText(ent.name, pt.sx, pt.sy - 5);
        }
      } else if (ent.kind === 'barracks') {
        const bw = 58;
        const bh = 6;
        ctx.fillStyle = 'rgba(8,10,12,0.86)';
        ctx.fillRect(pt.sx - bw / 2 - 1, pt.sy - 1, bw + 2, bh + 2);
        ctx.fillStyle = isRad ? '#2dd4bf' : '#f97316';
        ctx.fillRect(pt.sx - bw / 2, pt.sy, bw * hpPct, bh);
        if (ent.hp < ent.maxHp || Math.hypot(ent.x - this.camTarget.x, ent.z - this.camTarget.z) < 42) {
          ctx.font = '700 9.5px Manrope, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillStyle = isRad ? '#99f6e4' : '#fed7aa';
          ctx.fillText(ent.barracksKind === 'melee' ? 'Казармы мечников' : 'Казармы магов', pt.sx, pt.sy - 4);
        }
      } else if (ent.kind === 'hero') {
        const bw = 72;
        const bh = 8;
        const mpPct = (ent.maxMana ?? 1) > 0 ? (ent.mana ?? 0) / (ent.maxMana ?? 1) : 0;

        // Hero name above bar
        ctx.font = '700 11px Manrope, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = ent.isPlayer ? '#fde047' : isRad ? '#bbf7d0' : '#fecaca';
        ctx.fillText(ent.name, pt.sx + 6, pt.sy - 6);

        // Status text if stunned/rooted
        if (ent.stunTimer > 0) {
          ctx.font = '800 10px JetBrains Mono, monospace';
          ctx.fillStyle = '#fde047';
          ctx.fillText('СТАН', pt.sx, pt.sy - 19);
        } else if (ent.rootTimer > 0) {
          ctx.font = '800 10px JetBrains Mono, monospace';
          ctx.fillStyle = '#2dd4bf';
          ctx.fillText('ЗАХВАТ', pt.sx, pt.sy - 19);
        }

        // Level box
        ctx.fillStyle = '#0f1419';
        ctx.fillRect(pt.sx - bw / 2 - 18, pt.sy - 2, 16, 15);
        ctx.strokeStyle = ent.isPlayer ? '#facc15' : '#64748b';
        ctx.lineWidth = 1;
        ctx.strokeRect(pt.sx - bw / 2 - 18, pt.sy - 2, 16, 15);
        ctx.font = '700 10px JetBrains Mono, monospace';
        ctx.fillStyle = '#f8fafc';
        ctx.fillText(String(ent.level ?? 1), pt.sx - bw / 2 - 10, pt.sy + 9);

        // HP bar + Dota tick marks
        ctx.fillStyle = 'rgba(8,10,12,0.88)';
        ctx.fillRect(pt.sx - bw / 2 - 1, pt.sy - 1, bw + 2, bh + 6);
        ctx.fillStyle = ent.isPlayer ? '#22c55e' : isRad ? '#34d399' : '#ef4444';
        ctx.fillRect(pt.sx - bw / 2, pt.sy, bw * hpPct, bh);
        // Shield overlay bar
        if ((ent.shield ?? 0) > 0) {
          const shPct = Math.min(1, ent.shield! / ent.maxHp);
          ctx.fillStyle = 'rgba(103, 232, 249, 0.8)';
          ctx.fillRect(pt.sx - bw / 2, pt.sy, bw * shPct, bh * 0.45);
        }
        // HP ticks every 250 HP
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        const ticks = Math.floor(ent.maxHp / 250);
        for (let t = 1; t < ticks; t++) {
          const tx = pt.sx - bw / 2 + ((t * 250) / ent.maxHp) * bw;
          ctx.fillRect(tx, pt.sy, 1, bh);
        }
        // Mana bar
        ctx.fillStyle = '#3b82f6';
        ctx.fillRect(pt.sx - bw / 2, pt.sy + bh + 1, bw * mpPct, 3);
      }
    }

    // Floating combat numbers
    for (const f of this.floats) {
      const pt = project(f.x, f.y, f.z);
      if (!pt.ok) continue;
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, f.life / f.maxLife));
      ctx.font = `800 ${f.size}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(0,0,0,0.75)';
      ctx.strokeText(f.text, pt.sx, pt.sy);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, pt.sx, pt.sy);
      ctx.restore();
    }
  }

  private drawMinimap() {
    const canvas = this.minimapCanvas;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const S = canvas.width;

    const toM = (wx: number, wz: number) => ({
      mx: ((wx + MAP_HALF) / (MAP_HALF * 2)) * S,
      my: ((wz + MAP_HALF) / (MAP_HALF * 2)) * S,
    });

    // Terrain background
    const g = ctx.createLinearGradient(0, S, S, 0);
    g.addColorStop(0, '#1e3521');
    g.addColorStop(0.49, '#233824');
    g.addColorStop(0.51, '#312321');
    g.addColorStop(1, '#1d1616');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);

    // River diagonal
    ctx.strokeStyle = '#256078';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(S, S);
    ctx.stroke();

    // Lanes
    ctx.strokeStyle = '#6f6552';
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';
    // Mid
    let a = toM(-108, 108);
    let b = toM(108, -108);
    ctx.beginPath();
    ctx.moveTo(a.mx, a.my);
    ctx.lineTo(b.mx, b.my);
    ctx.stroke();
    // Top
    const tl = toM(-108, -108);
    ctx.beginPath();
    ctx.moveTo(a.mx, a.my);
    ctx.lineTo(tl.mx, tl.my);
    ctx.lineTo(b.mx, b.my);
    ctx.stroke();
    // Bot
    const br = toM(108, 108);
    ctx.beginPath();
    ctx.moveTo(a.mx, a.my);
    ctx.lineTo(br.mx, br.my);
    ctx.lineTo(b.mx, b.my);
    ctx.stroke();

    // Subtle high-ground plateau contours on minimap
    for (const plat of HIGH_GROUND_PLATEAUS) {
      const p = toM(plat.x, plat.z);
      const pr = (plat.radius / (MAP_HALF * 2)) * S;
      ctx.fillStyle = plat.side === 'radiant' ? 'rgba(90, 128, 66, 0.55)' : 'rgba(84, 58, 52, 0.6)';
      ctx.beginPath();
      ctx.arc(p.mx, p.my, pr, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = plat.side === 'radiant' ? 'rgba(186, 224, 138, 0.35)' : 'rgba(249, 115, 22, 0.28)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }

    // Neutral jungle camps
    for (const camp of NEUTRAL_CAMPS) {
      let alive = false;
      for (const ent of this.entities.values()) {
        if (ent.kind === 'neutral' && ent.alive && ent.campId === camp.id) {
          alive = true;
          break;
        }
      }
      const p = toM(camp.pos.x, camp.pos.z);
      const r = camp.tier === 'ancient' ? 4.2 : camp.tier === 'large' ? 3.4 : 2.7;
      if (alive) {
        ctx.fillStyle = camp.color;
        ctx.beginPath();
        ctx.arc(p.mx, p.my, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#1c1917';
        ctx.lineWidth = 0.9;
        ctx.stroke();
      } else {
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.35)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(p.mx, p.my, r, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Runes
    for (const r of this.runes) {
      const p = toM(r.x, r.z);
      ctx.fillStyle = RUNE_META[r.type].color;
      ctx.beginPath();
      ctx.arc(p.mx, p.my, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Creeps
    for (const ent of this.entities.values()) {
      if (!ent.alive || ent.kind !== 'creep') continue;
      const p = toM(ent.x, ent.z);
      ctx.fillStyle = ent.team === 'radiant' ? '#86efac' : '#fca5a5';
      ctx.fillRect(p.mx - 1.2, p.my - 1.2, 2.4, 2.4);
    }

    // Towers & Ancients
    for (const ent of this.entities.values()) {
      if (!ent.alive) continue;
      if (ent.kind === 'tower') {
        const p = toM(ent.x, ent.z);
        ctx.fillStyle = ent.team === 'radiant' ? '#22c55e' : '#ef4444';
        ctx.fillRect(p.mx - 3, p.my - 3, 6, 6);
        ctx.strokeStyle = '#0b0e11';
        ctx.lineWidth = 1;
        ctx.strokeRect(p.mx - 3, p.my - 3, 6, 6);
      } else if (ent.kind === 'barracks') {
        const p = toM(ent.x, ent.z);
        ctx.save();
        ctx.translate(p.mx, p.my);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = ent.team === 'radiant' ? '#2dd4bf' : '#f97316';
        ctx.fillRect(-2.1, -2.1, 4.2, 4.2);
        ctx.strokeStyle = '#0b0e11';
        ctx.lineWidth = 0.8;
        ctx.strokeRect(-2.1, -2.1, 4.2, 4.2);
        ctx.restore();
      } else if (ent.kind === 'ancient') {
        const p = toM(ent.x, ent.z);
        ctx.fillStyle = ent.team === 'radiant' ? '#5ef2be' : '#ff4d30';
        ctx.beginPath();
        ctx.arc(p.mx, p.my, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }

    // Heroes
    for (const ent of this.entities.values()) {
      if (!ent.alive || ent.kind !== 'hero') continue;
      const p = toM(ent.x, ent.z);
      ctx.fillStyle = ent.isPlayer ? '#facc15' : ent.team === 'radiant' ? '#4ade80' : '#f87171';
      ctx.beginPath();
      ctx.arc(p.mx, p.my, ent.isPlayer ? 4.8 : 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0b0e11';
      ctx.lineWidth = 1.3;
      ctx.stroke();
    }

    // Camera viewport box
    const camP = toM(this.camTarget.x, this.camTarget.z);
    const boxW = Math.max(14, (this.camZoom / (MAP_HALF * 2)) * S * 1.75);
    const boxH = boxW * 0.65;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(camP.mx - boxW / 2, camP.my - boxH / 2, boxW, boxH);
  }

  private emitHud() {
    const p = this.getPlayer();
    const heroes = Array.from(this.entities.values())
      .filter((e) => e.kind === 'hero')
      .map((h) => ({
        id: h.id,
        classId: h.classId!,
        team: h.team as Team,
        name: h.name,
        isPlayer: Boolean(h.isPlayer),
        level: h.level ?? 1,
        hp: Math.round(h.hp),
        maxHp: h.maxHp,
        mana: Math.round(h.mana ?? 0),
        maxMana: h.maxMana ?? 100,
        kills: h.kills ?? 0,
        deaths: h.deaths ?? 0,
        assists: h.assists ?? 0,
        cs: h.cs ?? 0,
        gold: Math.floor(h.gold ?? 0),
        alive: h.alive,
        respawnTimer: Math.ceil(h.respawnTimer ?? 0),
      }));

    let radTowers = 0;
    let dirTowers = 0;
    let radBarracks = 0;
    let dirBarracks = 0;
    for (const e of this.entities.values()) {
      if (!e.alive) continue;
      if (e.kind === 'tower') {
        if (e.team === 'radiant') radTowers++;
        else dirTowers++;
      } else if (e.kind === 'barracks') {
        if (e.team === 'radiant') radBarracks++;
        else dirBarracks++;
      }
    }

    const activeBuffs: { label: string; color: string; timeLeft: number }[] = [];
    if (p) {
      if ((p.hasteTimer ?? 0) > 0) activeBuffs.push({ label: 'Ускорение', color: '#f87171', timeLeft: Math.ceil(p.hasteTimer!) });
      if ((p.damageBuffTimer ?? 0) > 0) activeBuffs.push({ label: 'Двойной урон', color: '#60a5fa', timeLeft: Math.ceil(p.damageBuffTimer!) });
      if ((p.regenBuffTimer ?? 0) > 0) activeBuffs.push({ label: 'Регенерация', color: '#4ade80', timeLeft: Math.ceil(p.regenBuffTimer!) });
      if ((p.tangoBuffTimer ?? 0) > 0) activeBuffs.push({ label: 'Танго +22/с', color: '#86efac', timeLeft: Math.ceil(p.tangoBuffTimer!) });
      if ((p.atkSpeedBuffTimer ?? 0) > 0) activeBuffs.push({ label: 'Прыть +65%', color: '#6ee7b7', timeLeft: Math.ceil(p.atkSpeedBuffTimer!) });
    }

    const pCfg = p?.classId ? HERO_CLASSES[p.classId] : HERO_CLASSES[this.selectedClass];
    const abilities = pCfg.abilities.map((ab, idx) => {
      const lvl = p?.abilityLevels?.[idx] ?? 0;
      const cdLeft = p?.abilityCooldowns?.[idx] ?? 0;
      const canLvl =
        Boolean(p) &&
        (p?.skillPoints ?? 0) > 0 &&
        lvl < ab.maxLevel &&
        !(idx === 3 && (p?.level ?? 1) < 6 && lvl === 0);
      return {
        key: ab.key,
        id: ab.id,
        name: ab.name,
        description: ab.description,
        level: lvl,
        maxLevel: ab.maxLevel,
        cooldownLeft: cdLeft,
        cooldownTotal: ab.cooldown,
        manaCost: ab.manaCost,
        canLevelUp: canLvl,
        canCast: Boolean(p?.alive) && lvl > 0 && cdLeft <= 0 && (p?.mana ?? 0) >= ab.manaCost,
        color: ab.color,
      };
    });

    const snapshot: HudSnapshot = {
      phase: this.phase,
      matchTime: this.matchTime,
      radiantKills: this.radiantKills,
      direKills: this.direKills,
      radiantTowersLeft: radTowers,
      direTowersLeft: dirTowers,
      radiantBarracksLeft: radBarracks,
      direBarracksLeft: dirBarracks,
      player: {
        id: p?.id ?? '',
        classId: p?.classId ?? this.selectedClass,
        name: p?.name ?? pCfg.name,
        level: p?.level ?? 1,
        xp: Math.round(p?.xp ?? 0),
        xpNext: XP_TABLE[p?.level ?? 1] ?? 999,
        skillPoints: p?.skillPoints ?? 0,
        hp: Math.round(p?.hp ?? pCfg.maxHp),
        maxHp: p?.maxHp ?? pCfg.maxHp,
        hpRegen: Number((p?.hpRegen ?? pCfg.hpRegen).toFixed(1)),
        mana: Math.round(p?.mana ?? pCfg.maxMana),
        maxMana: p?.maxMana ?? pCfg.maxMana,
        manaRegen: Number((p?.manaRegen ?? pCfg.manaRegen).toFixed(1)),
        shield: Math.round(p?.shield ?? 0),
        damage: Math.round(p?.damage ?? pCfg.damage),
        armor: p?.armor ?? pCfg.armor,
        moveSpeed: Number((p?.moveSpeed ?? pCfg.moveSpeed).toFixed(1)),
        attackSpeedPct: Math.round(((HERO_CLASSES[p?.classId ?? this.selectedClass].attackCooldown / (p?.attackCooldown ?? pCfg.attackCooldown)) * 100)),
        gold: Math.floor(p?.gold ?? 0),
        kills: p?.kills ?? 0,
        deaths: p?.deaths ?? 0,
        assists: p?.assists ?? 0,
        cs: p?.cs ?? 0,
        alive: p?.alive ?? true,
        respawnTimer: Math.ceil(p?.respawnTimer ?? 0),
        items: p?.items ? [...p.items] : [null, null, null, null, null, null],
        abilities,
        activeBuffs,
        tangoCooldownLeft: this.tangoCooldown,
        tangoCooldownTotal: this.TANGO_COOLDOWN_TOTAL,
        tangoPending: this.tangoPending,
      },
      heroes,
      announcement: this.announcement ? { ...this.announcement } : null,
      voiceSubtitle: voiceEngine.getActiveSubtitle(),
      cameraLocked: this.camLocked,
      muted: soundEngine.isMuted(),
      webglError: this.webglError,
    };

    this.callbacks.onHudUpdate(snapshot);
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    if (this.pendingStartVoiceTimeout !== null) {
      clearTimeout(this.pendingStartVoiceTimeout);
      this.pendingStartVoiceTimeout = null;
    }
    voiceEngine.clear();
    this.unbindEvents();
    this.textures?.dispose();
    this.sharedSphereGeo.dispose();
    this.sharedBoxGeo.dispose();
    this.renderer?.dispose();
  }
}

export { TEAM_COLORS };
