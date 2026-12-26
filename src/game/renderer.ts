import * as THREE from "three";
import { createBestFlag, createCloud, createFinishArch, createObstacle, createPlaneMesh, createRing, createSlingshot, createTarget, placeBand, type PlaneRig } from "./meshes";
import { terrainHeight } from "./world";
import type { CourseDef } from "./world";
import type { FamilyId, FlightState, LevelDef } from "./types";

export class GameRenderer {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  private plane: PlaneRig | null = null;
  private sling = createSlingshot();
  private courseGroup = new THREE.Group();
  private clouds: THREE.Group[] = [];
  private flag = createBestFlag();
  private traj: THREE.Line;
  private particles: THREE.Points;
  private particleLife: Float32Array;
  private sun: THREE.DirectionalLight;
  private hemi: THREE.HemisphereLight;
  private ground: THREE.Mesh;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(58, 1, 0.1, 700);
    this.camera.position.set(-9.5, 6.4, 0.15);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x88aa66, 1.05);
    this.sun = new THREE.DirectionalLight(0xfff1c9, 1.15);
    this.sun.position.set(-20, 40, 12);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.scene.add(this.hemi, this.sun, this.sling.group, this.courseGroup, this.flag);

    const groundGeo = new THREE.PlaneGeometry(1400, 80, 80, 12);
    groundGeo.rotateX(-Math.PI / 2);
    this.ground = new THREE.Mesh(
      groundGeo,
      new THREE.MeshStandardMaterial({ color: 0x6fbf4a, roughness: 0.95 }),
    );
    this.ground.receiveShadow = true;
    this.scene.add(this.ground);

    const trajGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(1, 1, 0)]);
    this.traj = new THREE.Line(trajGeo, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 }));
    this.traj.visible = false;
    this.scene.add(this.traj);

    const pCount = 80;
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pCount * 3), 3));
    this.particleLife = new Float32Array(pCount);
    this.particles = new THREE.Points(
      pGeo,
      new THREE.PointsMaterial({ color: 0xffe08a, size: 0.28, transparent: true, opacity: 0.9 }),
    );
    this.scene.add(this.particles);

    for (let i = 0; i < 18; i += 1) {
      const cloud = createCloud();
      cloud.position.set(i * 38 - 40, 16 + (i % 5) * 2.2, (i % 2 === 0 ? 1 : -1) * (12 + (i % 4) * 3));
      this.clouds.push(cloud);
      this.scene.add(cloud);
    }

    this.resize();
    window.addEventListener("resize", () => this.resize());
  }

  resize(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  setLevel(level: LevelDef, course: CourseDef, family: FamilyId, parts: number, bestX: number): void {
    this.scene.background = new THREE.Color(level.skyHorizon);
    this.scene.fog = new THREE.Fog(level.fog, 55, 380);
    (this.ground.material as THREE.MeshStandardMaterial).color.setHex(level.ground);
    this.rebuildGround(level);
    this.rebuildPlane(family, parts);
    this.rebuildCourse(course, level);
    this.flag.position.set(Math.max(8, bestX), terrainHeight(level.biome, bestX, 0), 3.4);
    this.flag.visible = bestX > 12;
  }

  rebuildPlane(family: FamilyId, parts: number): void {
    if (this.plane) this.scene.remove(this.plane.group);
    this.plane = createPlaneMesh(family, parts);
    this.plane.group.scale.setScalar(1.35);
    this.scene.add(this.plane.group);
  }

  updatePad(pull: number, planeY: number): void {
    if (!this.plane) return;
    const x = -1.2 - pull * 4.2;
    const y = planeY;
    this.plane.group.position.set(x, y, 0);
    this.plane.group.rotation.set(0, 0, 0.18);
    const leftFrom = new THREE.Vector3(-3.4, 6.85, -1.35);
    const rightFrom = new THREE.Vector3(-3.4, 6.85, 1.35);
    const pouch = new THREE.Vector3(x - 0.4, y, 0);
    placeBand(this.sling.leftBand, leftFrom, pouch);
    placeBand(this.sling.rightBand, rightFrom, pouch);
    this.sling.pouch.position.copy(pouch);
    this.sling.group.visible = true;
  }

  snapChase(state: FlightState): void {
    this.camera.position.set(
      state.x - Math.cos(state.yaw) * 7.2,
      state.y + 2.35,
      state.z - Math.sin(state.yaw) * 7.2,
    );
  }

  updateFlight(state: FlightState, dt: number, boosting: boolean): void {
    if (!this.plane) return;
    this.plane.group.position.set(state.x, state.y, state.z);
    this.plane.group.rotation.set(state.roll, -state.yaw, state.pitch, "YXZ");
    if (this.plane.propeller) this.plane.propeller.rotation.x += dt * (boosting ? 40 : 22);
    this.sling.group.visible = state.x < 10;
    this.chaseCamera(state, dt);
    if (boosting) this.burst(state.x - 1.4, state.y, state.z, 0x7cf0ff);
  }

  showTrajectory(points: { x: number; y: number; z: number }[]): void {
    const vecs = points.filter((_, i) => i % 2 === 0).map((p) => new THREE.Vector3(p.x, p.y, p.z));
    this.traj.geometry.dispose();
    this.traj.geometry = new THREE.BufferGeometry().setFromPoints(vecs);
    this.traj.visible = vecs.length > 1;
  }

  hideTrajectory(): void {
    this.traj.visible = false;
  }

  padCamera(): void {
    const portrait = this.camera.aspect < 0.85;
    const desired = portrait
      ? new THREE.Vector3(-11.2, 7.4, 0.05)
      : new THREE.Vector3(-7.4, 5.6, 0.05);
    this.camera.position.lerp(desired, 0.18);
    this.camera.lookAt(portrait ? 18 : 28, portrait ? 3.2 : 3.8, 0);
  }

  render(dt: number): void {
    for (const cloud of this.clouds) {
      cloud.position.x += dt * 1.4;
      if (cloud.position.x > 520) cloud.position.x = -60;
    }
    this.tickParticles(dt);
    this.renderer.render(this.scene, this.camera);
  }

  burst(x: number, y: number, z: number, color: number): void {
    const attr = this.particles.geometry.getAttribute("position") as THREE.BufferAttribute;
    (this.particles.material as THREE.PointsMaterial).color.setHex(color);
    for (let i = 0; i < this.particleLife.length; i += 1) {
      if (this.particleLife[i] > 0) continue;
      this.particleLife[i] = 0.45 + Math.random() * 0.3;
      attr.setXYZ(i, x + (Math.random() - 0.5), y + (Math.random() - 0.5), z + (Math.random() - 0.5));
      break;
    }
    attr.needsUpdate = true;
  }

  markCollected(x: number): void {
    this.courseGroup.children.forEach((child) => {
      if (Math.abs(child.position.x - x) < 0.2) child.visible = false;
    });
  }

  private chaseCamera(state: FlightState, dt: number): void {
    const back = 7.2;
    const desired = new THREE.Vector3(
      state.x - Math.cos(state.yaw) * back,
      state.y + 2.35,
      state.z - Math.sin(state.yaw) * back,
    );
    this.camera.position.lerp(desired, 1 - Math.exp(-5.4 * dt));
    const look = new THREE.Vector3(
      state.x + Math.cos(state.yaw) * 12,
      state.y + 0.35,
      state.z + Math.sin(state.yaw) * 12,
    );
    this.camera.lookAt(look);
  }

  private rebuildGround(level: LevelDef): void {
    const geo = this.ground.geometry as THREE.PlaneGeometry;
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i += 1) {
      const x = pos.getX(i) + 200;
      const z = pos.getZ(i);
      pos.setY(i, terrainHeight(level.biome, x, z));
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    this.ground.position.x = 200;
  }

  private rebuildCourse(course: CourseDef, level: LevelDef): void {
    while (this.courseGroup.children.length) {
      const child = this.courseGroup.children[0];
      this.courseGroup.remove(child);
    }
    for (const ring of course.rings) {
      const mesh = createRing(ring.kind);
      mesh.position.set(ring.x, ring.y, ring.z);
      this.courseGroup.add(mesh);
    }
    for (const obstacle of course.obstacles) {
      const obj = createObstacle(obstacle.kind, obstacle.w, obstacle.h, obstacle.d, level.biome === "city" ? 0x6d7c8c : level.accent);
      obj.position.set(obstacle.x, obstacle.kind === "arch" ? obstacle.y : 0, obstacle.z);
      this.courseGroup.add(obj);
    }
    for (const target of course.targets) {
      const obj = createTarget();
      obj.position.set(target.x, target.y, target.z);
      this.courseGroup.add(obj);
    }
    const finish = createFinishArch(level.accent);
    finish.scale.setScalar(1.4);
    finish.position.set(level.finishX, 0, 0);
    this.courseGroup.add(finish);

    const decoCount = level.biome === "city" ? 28 : 22;
    for (let i = 0; i < decoCount; i += 1) {
      const x = 20 + i * 28;
      const z = (i % 2 === 0 ? 1 : -1) * (14 + (i % 5));
      if (level.biome === "meadow") {
        const tree = new THREE.Group();
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 1.6, 6), new THREE.MeshStandardMaterial({ color: 0x7a4a22 }));
        trunk.position.y = 0.8;
        const crown = new THREE.Mesh(new THREE.SphereGeometry(1.1, 8, 8), new THREE.MeshStandardMaterial({ color: 0x3f9a3a }));
        crown.position.y = 2.1;
        tree.add(trunk, crown);
        tree.position.set(x, terrainHeight(level.biome, x, z), z);
        this.courseGroup.add(tree);
      } else if (level.biome === "canyon") {
        const cactus = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 2.4, 6), new THREE.MeshStandardMaterial({ color: 0x3d8a45 }));
        cactus.position.set(x, 1.2, z);
        this.courseGroup.add(cactus);
      } else {
        const b = new THREE.Mesh(
          new THREE.BoxGeometry(3.2, 8 + (i % 6) * 2, 3.2),
          new THREE.MeshStandardMaterial({ color: i % 2 ? 0x8aa0b8 : 0x5d7088 }),
        );
        b.position.set(x, 4 + (i % 6), z);
        this.courseGroup.add(b);
      }
    }
  }

  private tickParticles(dt: number): void {
    const attr = this.particles.geometry.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < this.particleLife.length; i += 1) {
      if (this.particleLife[i] <= 0) continue;
      this.particleLife[i] -= dt;
      attr.setY(i, attr.getY(i) + dt * 1.4);
    }
    attr.needsUpdate = true;
  }
}
