import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  Color,
  Float32BufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Points,
  PointsMaterial,
  RepeatWrapping,
  SRGBColorSpace,
} from 'three';

import {
  NIGHT_CITY_GROUND,
  NIGHT_CITY_WALL,
  NIGHT_CITY_WINDOW_COOL,
  NIGHT_CITY_WINDOW_DARK,
  NIGHT_CITY_WINDOW_LIT,
  NIGHT_MASK_OFF,
  NIGHT_MASK_ON,
  NIGHT_STAR_COLOR,
} from '../constants.js';
import { liveLight, tintOutdoors } from './liveLight.js';

/**
 * Tara HQ: what lies around the office's plot, so the edges never fade to
 * plain black at night. Open land runs out to city blocks behind and beside
 * the office (the street side, where the camera is, stays open); by day
 * they are soft grey towers on the horizon, at night their windows light up
 * (mostly warm, a few cool) and stars come out overhead.
 */
export function NightSurroundings({ size }: { size: number }) {
  const parts = useMemo(() => build(size), [size]);
  useEffect(() => {
    const undo = tintOutdoors(parts.groundMaterial);
    return () => {
      undo();
      for (const object of [parts.ground, parts.city, parts.stars]) {
        object.geometry.dispose();
      }
      parts.groundMaterial.map?.dispose();
      parts.groundMaterial.dispose();
      parts.cityMaterial.map?.dispose();
      parts.cityMaterial.emissiveMap?.dispose();
      parts.cityMaterial.dispose();
      parts.starMaterial.dispose();
    };
  }, [parts]);

  useFrame(() => {
    const night = liveLight.night;
    parts.cityMaterial.emissiveIntensity = 0.1 + 1.05 * night;
    parts.starMaterial.opacity = Math.max(0, night - 0.2) / 0.8;
    parts.stars.visible = night > 0.2;
  });

  return (
    <>
      <primitive object={parts.ground} />
      <primitive object={parts.city} />
      <primitive object={parts.stars} />
    </>
  );
}

/** A small, seeded random, so the city is the same on every visit. */
function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function build(size: number) {
  const rand = seeded(7);
  // The plot (office, lawn, street) is about `size` across; the city starts past it.
  const inner = size * 0.75 + 14;
  const outer = inner + 26;

  // The colour lives in the map: the outdoor tint replaces material.color.
  const groundMaterial = new MeshStandardMaterial({
    map: flatTexture(NIGHT_CITY_GROUND),
    roughness: 1,
  });
  const ground = new Mesh(new CircleGeometry(outer + 40, 64), groundMaterial);
  ground.rotation.x = -Math.PI / 2;
  // Below the plot's lawn (y = -0.1), so it only shows past the plot's edge.
  ground.position.y = -0.3;
  ground.receiveShadow = true;

  const windows = windowTexture(rand, false);
  const lit = windowTexture(seeded(7), true);
  const cityMaterial = new MeshStandardMaterial({
    color: NIGHT_CITY_WALL,
    map: windows,
    emissive: new Color(1, 1, 1),
    emissiveMap: lit,
    roughness: 0.9,
  });

  // Blocks around a ring, a few deep, taller toward the back.
  const placed: Matrix4[] = [];
  for (let ring = 0; ring < 3; ring++) {
    const radius = inner + ring * 9;
    const count = Math.round((2 * Math.PI * radius) / 7.5);
    for (let i = 0; i < count; i++) {
      if (rand() < 0.18) continue;
      const angle = (i / count) * Math.PI * 2 + rand() * 0.08;
      // The camera looks in from the street side (+z): leave that side open so
      // the city never stands between the camera and the office.
      if (Math.sin(angle) > -0.15) continue;
      const w = 4 + rand() * 4;
      const d = 4 + rand() * 4;
      const h = 5 + rand() * (8 + ring * 9);
      const m = new Matrix4()
        .makeRotationY(-angle)
        .setPosition(Math.cos(angle) * radius, h / 2 - 0.3, Math.sin(angle) * radius)
        .multiply(new Matrix4().makeScale(w, h, d));
      placed.push(m);
    }
  }
  const city = new InstancedMesh(new BoxGeometry(1, 1, 1), cityMaterial, placed.length);
  placed.forEach((m, i) => city.setMatrixAt(i, m));
  city.receiveShadow = true;

  // Stars on a dome above everything.
  const starPositions: number[] = [];
  const dome = outer + 60;
  for (let i = 0; i < 900; i++) {
    const a = rand() * Math.PI * 2;
    const up = 0.12 + rand() * 0.88;
    const flat = Math.sqrt(1 - up * up);
    starPositions.push(Math.cos(a) * flat * dome, up * dome, Math.sin(a) * flat * dome);
  }
  const starGeometry = new BufferGeometry();
  starGeometry.setAttribute('position', new Float32BufferAttribute(starPositions, 3));
  const starMaterial = new PointsMaterial({
    color: NIGHT_STAR_COLOR,
    size: 1.6,
    sizeAttenuation: false,
    transparent: true,
    depthWrite: false,
    fog: false,
  });
  const stars = new Points(starGeometry, starMaterial);
  stars.visible = false;

  return { ground, groundMaterial, city, cityMaterial, stars, starMaterial };
}

/**
 * A facade of windows. `lit` draws only the lit ones (for the glow at night);
 * otherwise wall with dark panes (seen by day).
 */
function windowTexture(rand: () => number, lit: boolean): CanvasTexture {
  const cols = 8;
  const rows = 16;
  const cell = 16;
  const canvas = document.createElement('canvas');
  canvas.width = cols * cell;
  canvas.height = rows * cell;
  const g = canvas.getContext('2d');
  if (g) {
    g.fillStyle = lit ? NIGHT_MASK_OFF : NIGHT_MASK_ON;
    g.fillRect(0, 0, canvas.width, canvas.height);
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const on = rand() < 0.38;
        const cool = rand() < 0.2;
        if (lit && !on) continue;
        g.fillStyle = lit
          ? cool
            ? NIGHT_CITY_WINDOW_COOL
            : NIGHT_CITY_WINDOW_LIT
          : NIGHT_CITY_WINDOW_DARK;
        g.fillRect(x * cell + 4, y * cell + 4, cell - 8, cell - 6);
      }
    }
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = texture.wrapT = RepeatWrapping;
  return texture;
}

function flatTexture(color: string): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1;
  const g = canvas.getContext('2d');
  if (g) {
    g.fillStyle = color;
    g.fillRect(0, 0, 1, 1);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}
