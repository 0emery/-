import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { generateTreePositions } from '../utils/math';
import { AppState } from '../types';

interface FoliageProps {
  appState: AppState;
}

const vertexShader = `
  uniform float uTime;
  uniform float uProgress;
  uniform float uPixelRatio;

  attribute vec3 aChaosPos;
  attribute vec3 aTargetPos;
  attribute vec3 aColor;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vColor = aColor;

    // Cubic easing for smoother transition
    float t = uProgress;
    float ease = t < 0.5 ? 4.0 * t * t * t : 1.0 - pow(-2.0 * t + 2.0, 3.0) / 2.0;

    vec3 pos = mix(aChaosPos, aTargetPos, ease);
    
    // Add "breathing" effect when formed
    if (uProgress > 0.9) {
      float wind = sin(uTime * 1.5 + pos.y * 0.5) * 0.1;
      pos.x += wind;
      pos.z += wind;
    }

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    
    // Size attenuation
    gl_PointSize = (15.0 * uPixelRatio) * (1.0 / -mvPosition.z);
    
    // Fade out slightly during chaos
    vAlpha = 0.6 + 0.4 * ease; 
  }
`;

const fragmentShader = `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    // Circular particle
    vec2 uv = gl_PointCoord.xy - 0.5;
    float r = length(uv);
    if (r > 0.5) discard;

    // Gradient inside particle for "sparkle"
    float glow = 1.0 - (r * 2.0);
    glow = pow(glow, 1.5);

    vec3 finalColor = vColor * glow;
    
    // Add golden tint logic
    finalColor += vec3(0.8, 0.6, 0.2) * 0.3 * glow;

    gl_FragColor = vec4(finalColor, vAlpha);
  }
`;

const Foliage: React.FC<FoliageProps> = ({ appState }) => {
  const meshRef = useRef<THREE.Points>(null);
  const uniforms = useRef({
    uTime: { value: 0 },
    uProgress: { value: 0 },
    uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
  });

  // Generate 15,000 needles
  const { positions, chaosPositions, colors } = useMemo(
    () => generateTreePositions(15000, 14, 5), 
    []
  );

  useFrame((state, delta) => {
    if (meshRef.current) {
      uniforms.current.uTime.value = state.clock.elapsedTime;
      
      const targetProgress = appState === AppState.FORMED ? 1 : 0;
      // Smooth lerp for the global transition
      uniforms.current.uProgress.value = THREE.MathUtils.lerp(
        uniforms.current.uProgress.value,
        targetProgress,
        delta * 0.8
      );
    }
  });

  return (
    <points ref={meshRef}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          count={positions.length / 3}
          array={positions} // Initial buffer, shader mixes this with aTargetPos (which is actually this one)
          itemSize={3}
        />
        <bufferAttribute
          attach="attributes-aTargetPos"
          count={positions.length / 3}
          array={positions}
          itemSize={3}
        />
        <bufferAttribute
          attach="attributes-aChaosPos"
          count={chaosPositions.length / 3}
          array={chaosPositions}
          itemSize={3}
        />
        <bufferAttribute
          attach="attributes-aColor"
          count={colors.length / 3}
          array={colors}
          itemSize={3}
        />
      </bufferGeometry>
      <shaderMaterial
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        vertexColors
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        uniforms={uniforms.current}
      />
    </points>
  );
};

export default Foliage;
