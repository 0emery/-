import * as THREE from 'three';

export enum AppState {
  CHAOS = 'CHAOS',
  FORMED = 'FORMED',
  FOCUS = 'FOCUS',
}

export interface DualPosition {
  chaos: THREE.Vector3;
  target: THREE.Vector3;
}

export interface OrnamentData {
  id: number;
  type: 'box' | 'ball' | 'light';
  color: THREE.Color;
  chaosPos: THREE.Vector3;
  targetPos: THREE.Vector3;
  scale: number;
  rotation: THREE.Euler;
  speedMultiplier: number; // For physics weight simulation
}

export interface PhotoData {
  id: string;
  url: string;
  aspectRatio: number; // Width / Height
  chaosPos: THREE.Vector3;
  targetPos: THREE.Vector3;
  scale: number;
  rotation: THREE.Euler;
  ribbonPoint?: THREE.Vector3; // The point on the ribbon where this photo hangs from
}