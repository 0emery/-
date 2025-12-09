import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { generateRibbonCurve } from '../utils/math';
import { AppState } from '../types';
import { useFrame } from '@react-three/fiber';

interface RibbonProps {
  appState: AppState;
}

const vertexShader = `
  uniform float uTime;
  uniform float uProgress;
  
  attribute vec3 aChaosPos;
  
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewPosition;

  void main() {
    vUv = uv;
    vNormal = normalize(normalMatrix * normal);
    
    // --- UNIFORM TRANSITION (No Winding Delay) ---
    float t = uProgress;
    
    // Cubic Easing for Silky Smoothness
    float ease = t < 0.5 ? 4.0 * t * t * t : 1.0 - pow(-2.0 * t + 2.0, 3.0) / 2.0;
    
    vec3 newPos = mix(aChaosPos, position, ease);
    
    // --- CHAOS AMBIENCE ---
    float chaosStrength = 1.0 - ease;
    
    if (chaosStrength > 0.01) {
        // Floating wave motion
        float waveY = sin(uTime * 0.8 + aChaosPos.x * 0.15) * 1.5;
        float waveZ = cos(uTime * 0.6 + aChaosPos.y * 0.2) * 1.5;
        float waveX = sin(uTime * 0.7 + aChaosPos.z * 0.1) * 0.5;
        
        newPos.y += waveY * chaosStrength;
        newPos.z += waveZ * chaosStrength;
        newPos.x += waveX * chaosStrength;
    }

    vec4 mvPosition = modelViewMatrix * vec4(newPos, 1.0);
    vViewPosition = -mvPosition.xyz;
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const fragmentShader = `
  uniform float uTime;
  
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewPosition;

  void main() {
    vec3 normal = normalize(vNormal);
    vec3 viewDir = normalize(vViewPosition);
    
    // Base Color (Cardinal Red)
    vec3 baseColor = vec3(0.77, 0.12, 0.23); 
    
    // Simple Phong-like lighting
    vec3 lightDir = normalize(vec3(1.0, 1.0, 1.0));
    float diff = max(dot(normal, lightDir), 0.0);
    
    // Specular (Gold shine)
    vec3 reflectDir = reflect(-lightDir, normal);
    float spec = pow(max(dot(viewDir, reflectDir), 0.0), 32.0);
    
    // Rim Light (Velvet effect)
    float rim = 1.0 - max(dot(viewDir, normal), 0.0);
    rim = pow(rim, 3.0);
    
    // Combine
    vec3 finalColor = baseColor * (0.4 + diff * 0.6); // Ambient + Diffuse
    finalColor += vec3(1.0, 0.8, 0.4) * spec * 0.5; // Gold Specular
    finalColor += vec3(0.5, 0.0, 0.0) * rim * 0.8; // Rim glow
    
    // Shimmer pulse running UP the ribbon
    float pulse = sin(uTime * 3.0 + vUv.x * 20.0);
    float shimmer = smoothstep(0.9, 1.0, pulse) * 0.15;
    finalColor += shimmer;

    gl_FragColor = vec4(finalColor, 1.0);
  }
`;

const Ribbon: React.FC<RibbonProps> = ({ appState }) => {
  const curve = useMemo(() => generateRibbonCurve(14, 5), []);
  const materialRef = useRef<THREE.ShaderMaterial>(null);
  const uniforms = useRef({
    uTime: { value: 0 },
    uProgress: { value: 0 },
  });

  // Generate geometry with dual positions (Spiral Ribbon vs Wavy Ribbon)
  const geometry = useMemo(() => {
    const pointsCount = 600; 
    const width = 0.6; 
    
    const positions = [];
    const chaosPositions = [];
    const indices = [];
    const uvs = [];
    const normals = [];
    
    for (let i = 0; i <= pointsCount; i++) {
        // --- Formed Position (Spiral) ---
        const t = i / pointsCount;
        const point = curve.getPointAt(t);
        const tangent = curve.getTangentAt(t).normalize();
        
        const radial = new THREE.Vector3(point.x, 0, point.z).normalize();
        const binormal = new THREE.Vector3().crossVectors(tangent, radial).normalize();
        
        const halfWidth = width / 2;
        const v1 = point.clone().add(binormal.clone().multiplyScalar(halfWidth));
        const v2 = point.clone().sub(binormal.clone().multiplyScalar(halfWidth));
        
        positions.push(v1.x, v1.y, v1.z);
        positions.push(v2.x, v2.y, v2.z);
        
        // --- Chaos Position (Random Wavy Shape) ---
        // Create a large S-shape wave floating in space
        const chaosT = (t - 0.5) * 2.0; // -1 to 1
        
        // Wavy spine
        const cx = chaosT * 25.0; // Spread wide horizontally
        const cy = Math.sin(chaosT * Math.PI * 2.5) * 8.0 + 5.0; // Up and down wave
        const cz = Math.cos(chaosT * Math.PI * 1.5) * 10.0; // Depth wave
        const chaosPoint = new THREE.Vector3(cx, cy, cz);
        
        // Simple consistent orientation for the chaos ribbon
        const chaosOffset = new THREE.Vector3(0, 1, 0).multiplyScalar(halfWidth);
        const cv1 = chaosPoint.clone().add(chaosOffset);
        const cv2 = chaosPoint.clone().sub(chaosOffset);

        chaosPositions.push(cv1.x, cv1.y, cv1.z);
        chaosPositions.push(cv2.x, cv2.y, cv2.z);

        // UVs
        uvs.push(t, 0);
        uvs.push(t, 1);
        
        // Normals (Approximation: Radial)
        normals.push(radial.x, radial.y, radial.z);
        normals.push(radial.x, radial.y, radial.z);

        // Indices
        if (i < pointsCount) {
             const a = i * 2;
             const b = i * 2 + 1;
             const c = (i + 1) * 2;
             const d = (i + 1) * 2 + 1;
             
             indices.push(a, d, b);
             indices.push(a, c, d);
        }
    }
    
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geom.setAttribute('aChaosPos', new THREE.Float32BufferAttribute(chaosPositions, 3));
    geom.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geom.setIndex(indices);
    
    return geom;
  }, [curve]);

  useFrame((state, delta) => {
    if (materialRef.current) {
        uniforms.current.uTime.value = state.clock.elapsedTime;
        
        const targetProgress = (appState === AppState.FORMED || appState === AppState.FOCUS) ? 1 : 0;
        
        // Restore standard transition speed (0.8) to match Foliage
        uniforms.current.uProgress.value = THREE.MathUtils.lerp(
            uniforms.current.uProgress.value,
            targetProgress,
            delta * 0.8
        );
        
        materialRef.current.uniforms.uProgress.value = uniforms.current.uProgress.value;
        materialRef.current.uniforms.uTime.value = uniforms.current.uTime.value;
    }
  });

  return (
    <group>
      <mesh geometry={geometry}>
        <shaderMaterial 
            ref={materialRef}
            vertexShader={vertexShader}
            fragmentShader={fragmentShader}
            uniforms={uniforms.current}
            side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  );
};

export default Ribbon;