import * as THREE from "three";
import type { FamilyId } from "./types";
import { clampParts } from "./planes";

function mat(color: number, extras: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.55,
    metalness: 0.08,
    ...extras,
  });
}

function box(
  w: number,
  h: number,
  d: number,
  color: number,
  x = 0,
  y = 0,
  z = 0,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color));
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export interface PlaneRig {
  group: THREE.Group;
  propeller: THREE.Object3D | null;
}

export function createPlaneMesh(family: FamilyId, parts: number): PlaneRig {
  const n = clampParts(parts);
  const group = new THREE.Group();
  const palette =
    family === "paper"
      ? { body: 0xf4e1b5, wing: 0xfff6de, accent: 0xe07a3d, tail: 0xf2c14e }
      : family === "biplane"
        ? { body: 0xc9843a, wing: 0xf0d7a2, accent: 0x7a3b1d, tail: 0xd4533e }
        : { body: 0xd9e4ef, wing: 0x8fb4d6, accent: 0x2f6fed, tail: 0x1f3f73 };

  const fuselageLen = family === "jet" ? 3.4 : 2.8;
  const fuselage = new THREE.Mesh(
    new THREE.CapsuleGeometry(family === "jet" ? 0.38 : 0.34, fuselageLen, 6, 10),
    mat(palette.body),
  );
  fuselage.rotation.z = -Math.PI / 2;
  fuselage.castShadow = true;
  group.add(fuselage);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.7, 10), mat(palette.accent));
  nose.rotation.z = -Math.PI / 2;
  nose.position.x = fuselageLen * 0.55;
  group.add(nose);

  const cockpit = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 10, 8),
    mat(0x7fd4ff, { transparent: true, opacity: 0.75, metalness: 0.3 }),
  );
  cockpit.position.set(0.35, 0.28, 0);
  group.add(cockpit);

  if (n >= 1) {
    const wing = box(family === "jet" ? 1.35 : 1.15, 0.1, family === "biplane" ? 2.8 : 2.5, palette.wing, 0.05, 0.02, -1.45);
    if (family === "jet") wing.rotation.y = 0.28;
    group.add(wing);
    if (family === "biplane") {
      group.add(box(0.8, 0.07, 2.15, palette.wing, 0.05, 0.72, -1.1));
      group.add(box(0.08, 0.7, 0.08, palette.accent, 0.2, 0.38, -1.7));
    }
  }

  if (n >= 2) {
    const wing = box(family === "jet" ? 1.35 : 1.15, 0.1, family === "biplane" ? 2.8 : 2.5, palette.wing, 0.05, 0.02, 1.45);
    if (family === "jet") wing.rotation.y = -0.28;
    group.add(wing);
    if (family === "biplane") {
      group.add(box(0.8, 0.07, 2.15, palette.wing, 0.05, 0.72, 1.1));
      group.add(box(0.08, 0.7, 0.08, palette.accent, 0.2, 0.38, 1.7));
    }
  }

  if (n >= 3) {
    group.add(box(0.55, 0.07, 1.15, palette.tail, -1.25, 0.08, 0));
    group.add(box(0.5, 0.7, 0.08, palette.tail, -1.28, 0.38, 0));
  }

  let propeller: THREE.Object3D | null = null;
  if (n >= 4) {
    if (family === "jet") {
      const engine = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.7, 10), mat(0x445566, { metalness: 0.6 }));
      engine.rotation.z = Math.PI / 2;
      engine.position.set(-1.55, 0, 0);
      group.add(engine);
      const glow = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), mat(0x7cf0ff, { emissive: 0x3ad0ff, emissiveIntensity: 0.8 }));
      glow.position.set(-1.95, 0, 0);
      group.add(glow);
      propeller = glow;
    } else {
      const hub = new THREE.Group();
      hub.position.set(fuselageLen * 0.62, 0, 0);
      const bladeA = box(0.06, 0.08, 1.15, 0x333333);
      const bladeB = box(0.06, 1.15, 0.08, 0x333333);
      hub.add(bladeA, bladeB);
      group.add(hub);
      propeller = hub;
    }
  }

  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = true;
    }
  });

  return { group, propeller };
}

export function createSlingshot(): {
  group: THREE.Group;
  leftBand: THREE.Mesh;
  rightBand: THREE.Mesh;
  pouch: THREE.Mesh;
} {
  const group = new THREE.Group();
  const wood = mat(0x8a5428, { roughness: 0.8 });
  const dark = mat(0x5c3416, { roughness: 0.85 });

  const ramp = new THREE.Mesh(new THREE.BoxGeometry(18, 0.35, 3.4), wood);
  ramp.position.set(-1, 3.15, 0);
  ramp.rotation.z = -0.22;
  ramp.receiveShadow = true;
  group.add(ramp);

  const leftPost = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 3.4, 8), dark);
  leftPost.position.set(-3.4, 5.3, -1.35);
  group.add(leftPost);
  const rightPost = leftPost.clone();
  rightPost.position.z = 1.35;
  group.add(rightPost);

  const fork = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 3.1), dark);
  fork.position.set(-3.4, 6.85, 0);
  group.add(fork);

  const bandMat = mat(0xd94b4b, { roughness: 0.4 });
  const leftBand = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 6), bandMat);
  const rightBand = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 6), bandMat);
  const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.18, 0.55), mat(0x6b3a1f));
  group.add(leftBand, rightBand, pouch);

  const hill = new THREE.Mesh(new THREE.SphereGeometry(7.5, 16, 12), mat(0x5aaa3c, { roughness: 0.9 }));
  hill.scale.set(1.4, 0.55, 1.2);
  hill.position.set(-6, 0.2, 0);
  hill.receiveShadow = true;
  group.add(hill);

  return { group, leftBand, rightBand, pouch };
}

export function placeBand(band: THREE.Mesh, from: THREE.Vector3, to: THREE.Vector3): void {
  const dir = new THREE.Vector3().subVectors(to, from);
  const len = Math.max(0.05, dir.length());
  band.scale.set(1, len, 1);
  band.position.copy(from).add(to).multiplyScalar(0.5);
  band.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
}

export function createRing(kind: "coin" | "speed"): THREE.Mesh {
  const color = kind === "speed" ? 0x5ce1ff : 0xffd24a;
  const mesh = new THREE.Mesh(
    new THREE.TorusGeometry(3.1, 0.16, 8, 24),
    mat(color, { emissive: color, emissiveIntensity: 0.35, metalness: 0.4 }),
  );
  mesh.rotation.y = Math.PI / 2;
  return mesh;
}

export function createFinishArch(accent: number): THREE.Group {
  const group = new THREE.Group();
  const postMat = mat(0xffffff);
  const left = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 12, 8), postMat);
  left.position.set(0, 6, -6);
  const right = left.clone();
  right.position.z = 6;
  const top = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 12.6), mat(accent, { emissive: accent, emissiveIntensity: 0.25 }));
  top.position.set(0, 12, 0);
  const banner = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.4, 8), mat(accent));
  banner.position.set(0, 10.6, 0);
  group.add(left, right, top, banner);
  return group;
}

export function createTarget(): THREE.Group {
  const group = new THREE.Group();
  const balloon = new THREE.Mesh(new THREE.SphereGeometry(1.15, 12, 10), mat(0xff5d8f, { roughness: 0.35 }));
  balloon.scale.y = 1.2;
  const knot = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.28, 6), mat(0xff5d8f));
  knot.position.y = -1.3;
  group.add(balloon, knot);
  return group;
}

export function createObstacle(kind: "tower" | "arch" | "rock", w: number, h: number, d: number, color: number): THREE.Object3D {
  if (kind === "arch") {
    const group = new THREE.Group();
    const beam = new THREE.Mesh(new THREE.BoxGeometry(1.1, h, w), mat(color));
    beam.position.y = 0;
    group.add(beam);
    return group;
  }
  if (kind === "rock") {
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(Math.max(w, h) * 0.38, 0), mat(color, { roughness: 0.9 }));
    rock.scale.set(w / 3, h / 4.2, d / 3);
    rock.position.y = h * 0.35;
    return rock;
  }
  const tower = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color, { roughness: 0.7 }));
  tower.position.y = h / 2;
  return tower;
}

export function createCloud(): THREE.Group {
  const group = new THREE.Group();
  const cloudMat = mat(0xffffff, { roughness: 1, transparent: true, opacity: 0.9 });
  const puffs = [
    [0, 0, 0, 1.6],
    [1.3, 0.2, 0.2, 1.2],
    [-1.2, 0.1, -0.2, 1.1],
    [0.3, 0.6, 0.1, 1.0],
  ] as const;
  for (const [x, y, z, s] of puffs) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(s, 8, 8), cloudMat);
    puff.position.set(x, y, z);
    group.add(puff);
  }
  return group;
}

export function createBestFlag(): THREE.Group {
  const group = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 4.2, 6), mat(0xf2f2f2));
  pole.position.y = 2.1;
  const flag = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.7, 1.3), mat(0xff4d6d, { emissive: 0xff4d6d, emissiveIntensity: 0.2 }));
  flag.position.set(0, 3.7, 0.65);
  group.add(pole, flag);
  return group;
}
