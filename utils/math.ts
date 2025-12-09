import * as THREE from 'three';
import { OrnamentData, PhotoData } from '../types';

export const randomSpherePoint = (radius: number): THREE.Vector3 => {
  const u = Math.random();
  const v = Math.random();
  const theta = 2 * Math.PI * u;
  const phi = Math.acos(2 * v - 1);
  const r = Math.cbrt(Math.random()) * radius;
  const sinPhi = Math.sin(phi);
  return new THREE.Vector3(
    r * sinPhi * Math.cos(theta),
    r * sinPhi * Math.sin(theta),
    r * Math.cos(phi)
  );
};

// Generates points on a cone surface (spiral distribution)
export const generateTreePositions = (count: number, height: number, radius: number) => {
  const positions = new Float32Array(count * 3);
  const chaosPositions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  
  const greenBase = new THREE.Color('#013220'); // Deep Emerald
  const greenLight = new THREE.Color('#1a5c3d');
  
  for (let i = 0; i < count; i++) {
    // Tree Shape (Spiral Cone)
    const t = i / count;
    const angle = t * Math.PI * 40; // Number of spins
    const y = t * height - height / 2;
    const r = (1 - t) * radius;
    
    // Add some noise to thickness
    const rNoise = r + (Math.random() - 0.5) * 1.5;
    
    const x = Math.cos(angle) * rNoise;
    const z = Math.sin(angle) * rNoise;

    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;

    // Chaos Shape (Sphere)
    const spherePos = randomSpherePoint(15);
    chaosPositions[i * 3] = spherePos.x;
    chaosPositions[i * 3 + 1] = spherePos.y;
    chaosPositions[i * 3 + 2] = spherePos.z;

    // Foliage Color Variation
    const color = new THREE.Color().lerpColors(greenBase, greenLight, Math.random());
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }

  return { positions, chaosPositions, colors };
};

export const generateOrnaments = (count: number, treeHeight: number, treeRadius: number): OrnamentData[] => {
  const data: OrnamentData[] = [];
  const colors = [
    new THREE.Color('#D4AF37'), // Gold
    new THREE.Color('#C41E3A'), // Cardinal Red
    new THREE.Color('#FFFFFF'), // Silver/White
    new THREE.Color('#F1D97A'), // Light Gold
  ];

  for (let i = 0; i < count; i++) {
    // Determine Type and Physics Weight
    const rand = Math.random();
    let type: 'box' | 'ball' | 'light' = 'ball';
    let scale = 0.3;
    let speed = 1.0;

    if (rand > 0.9) {
      type = 'box'; // Heavy
      scale = 0.5 + Math.random() * 0.3;
      speed = 0.5; // Move slower
    } else if (rand > 0.4) {
      type = 'ball'; // Medium
      scale = 0.3 + Math.random() * 0.2;
      speed = 1.0;
    } else {
      type = 'light'; // Light
      scale = 0.1;
      speed = 2.0; // Zip fast
    }

    // Target Position (Cone Surface)
    const t = Math.random();
    const y = t * treeHeight - treeHeight / 2;
    const r = (1 - t) * treeRadius;
    const angle = Math.random() * Math.PI * 2;
    
    const targetPos = new THREE.Vector3(
      Math.cos(angle) * r,
      y,
      Math.sin(angle) * r
    );

    // Push slightly out for ornaments so they sit ON the leaves
    targetPos.add(targetPos.clone().normalize().multiplyScalar(0.5));

    data.push({
      id: i,
      type,
      color: colors[Math.floor(Math.random() * colors.length)],
      chaosPos: randomSpherePoint(20),
      targetPos,
      scale,
      rotation: new THREE.Euler(Math.random() * Math.PI, Math.random() * Math.PI, 0),
      speedMultiplier: speed
    });
  }
  return data;
};

// --- RIBBON & PHOTO LOGIC ---

export const generateRibbonCurve = (height: number, maxRadius: number) => {
  const points: THREE.Vector3[] = [];
  const turns = 3; // Changed from 2 to 3 turns
  const numPoints = 200;
  
  for (let i = 0; i <= numPoints; i++) {
    const t = i / numPoints;
    // Spiral from top to bottom
    const y = (height / 2) - (t * height); 
    
    // Radius at this height based on cone shape
    const heightFromTop = (height / 2) - y;
    const normalizedH = heightFromTop / height; // 0 at top, 1 at bottom
    
    // Cone radius
    const coneR = normalizedH * maxRadius;
    
    // Ribbon radius: Significantly larger offset to float away from tree
    // Base offset of 2.2 units + cone radius
    const r = coneR + 2.2;
    
    const angle = t * Math.PI * 2 * turns;
    
    points.push(new THREE.Vector3(
      Math.cos(angle) * r,
      y,
      Math.sin(angle) * r
    ));
  }
  return new THREE.CatmullRomCurve3(points);
};

export const generatePhotoPositions = (
  sourcePhotos: { id: string, url: string, aspectRatio: number }[], 
  treeHeight: number, 
  treeRadius: number
): PhotoData[] => {
  // Generate the curve to calculate positions
  const curve = generateRibbonCurve(treeHeight, treeRadius);
  
  return sourcePhotos.map((photo, i) => {
    // Distribute photos along the ribbon
    // We avoid the very top (0.0) and very bottom (1.0)
    // Map i to range [0.15, 0.85] to keep them central
    let t = 0.5;
    if (sourcePhotos.length > 1) {
        t = 0.15 + (i / (sourcePhotos.length - 1)) * 0.7;
    } else if (sourcePhotos.length === 1) {
        t = 0.5;
    }
    
    const pointOnRibbon = curve.getPointAt(t);
    
    // The photo hangs BELOW the ribbon
    // Drop distance
    const dropDist = 1.0;
    
    const targetPos = new THREE.Vector3(
        pointOnRibbon.x,
        pointOnRibbon.y - dropDist,
        pointOnRibbon.z
    );
    
    // Calculate rotation to face outward from center spine
    const lookAtPos = new THREE.Vector3(0, targetPos.y, 0); 
    const dummy = new THREE.Object3D();
    dummy.position.copy(targetPos);
    dummy.lookAt(lookAtPos); 
    dummy.rotateY(Math.PI); // Face out
    
    // Add subtle random tilt
    dummy.rotateZ((Math.random() - 0.5) * 0.1); 
    
    return {
      id: photo.id, // Use stable ID
      url: photo.url,
      aspectRatio: photo.aspectRatio,
      chaosPos: randomSpherePoint(25), // Further out in chaos
      targetPos,
      rotation: dummy.rotation.clone(),
      scale: 1.2,
      ribbonPoint: pointOnRibbon
    };
  });
};