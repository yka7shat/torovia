import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import {
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  Float32BufferAttribute,
  Mesh,
  MeshStandardMaterial,
  Points,
  PointsMaterial,
  SRGBColorSpace,
} from 'three';

import { NIGHT_CITY_GROUND, NIGHT_STAR_COLOR } from '../../constants.js';
import { liveLight, tintOutdoors } from '../lighting/liveLight.js';

/**
 * Tara HQ: what lies around the office's plot, so the edges never fade to
 * plain black at night: open land that takes the moonlight like the lawn,
 * and stars overhead once it is dark.
 */
export function NightSurroundings({ size }: { size: number }) {
  const parts = useMemo(() => build(size), [size]);
  useEffect(() => {
    const undo = tintOutdoors(parts.groundMaterial);
    return () => {
      undo();
      parts.ground.geometry.dispose();
      parts.stars.geometry.dispose();
      parts.groundMaterial.map?.dispose();
      parts.groundMaterial.dispose();
      parts.starMaterial.dispose();
    };
  }, [parts]);

  useFrame(() => {
    const night = liveLight.night;
    parts.starMaterial.opacity = Math.max(0, night - 0.2) / 0.8;
    parts.stars.visible = night > 0.2;
  });

  return (
    <>
      <primitive object={parts.ground} />
      <primitive object={parts.stars} />
    </>
  );
}

/** A small, seeded random, so the stars are the same on every visit. */
function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function build(size: number) {
  const rand = seeded(7);
  const reach = size * 0.75 + 80;

  // The colour lives in the map: the outdoor tint replaces material.color.
  const groundMaterial = new MeshStandardMaterial({
    map: flatTexture(NIGHT_CITY_GROUND),
    roughness: 1,
  });
  const ground = new Mesh(new CircleGeometry(reach, 64), groundMaterial);
  ground.rotation.x = -Math.PI / 2;
  // Below the plot's lawn (y = -0.1), so it only shows past the plot's edge.
  ground.position.y = -0.3;
  ground.receiveShadow = true;

  // Stars on a dome above everything.
  const starPositions: number[] = [];
  const dome = reach + 20;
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

  return { ground, groundMaterial, stars, starMaterial };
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
