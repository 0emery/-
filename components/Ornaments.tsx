import React, { useMemo, useRef, useLayoutEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { AppState, OrnamentData } from '../types';
import { generateOrnaments } from '../utils/math';

interface OrnamentsProps {
  appState: AppState;
}

const Ornaments: React.FC<OrnamentsProps> = ({ appState }) => {
  const boxMeshRef = useRef<THREE.InstancedMesh>(null);
  const ballMeshRef = useRef<THREE.InstancedMesh>(null);
  
  // Generate data once
  const ornamentData = useMemo(() => generateOrnaments(400, 14, 5), []);
  
  const boxes = useMemo(() => ornamentData.filter(o => o.type === 'box'), [ornamentData]);
  const balls = useMemo(() => ornamentData.filter(o => o.type !== 'box'), [ornamentData]);

  // Temporary object for matrix calculations
  const dummy = useMemo(() => new THREE.Object3D(), []);
  
  // Store current positions for manual interpolation
  const currentPositions = useRef(new Map<number, THREE.Vector3>());

  useLayoutEffect(() => {
    // Initialize current positions to chaos
    ornamentData.forEach(o => {
      currentPositions.current.set(o.id, o.chaosPos.clone());
    });
  }, [ornamentData]);

  useFrame((_, delta) => {
    const isFormed = appState === AppState.FORMED;

    const updateMesh = (mesh: THREE.InstancedMesh, items: OrnamentData[]) => {
      let needsUpdate = false;
      
      items.forEach((item, i) => {
        const currentPos = currentPositions.current.get(item.id)!;
        const target = isFormed ? item.targetPos : item.chaosPos;
        
        // Physics-based Lerp: Heavier items move slower
        const speed = 2.0 * item.speedMultiplier * delta;
        
        // Only update if not close enough
        if (currentPos.distanceToSquared(target) > 0.01) {
           currentPos.lerp(target, speed);
           needsUpdate = true;
        }

        dummy.position.copy(currentPos);
        dummy.scale.setScalar(item.scale);
        
        // Rotate ornaments slowly
        dummy.rotation.copy(item.rotation);
        if (isFormed) {
            dummy.rotation.y += delta * 0.5 * item.speedMultiplier;
            dummy.rotation.x += delta * 0.2;
        } else {
            dummy.rotation.x += delta;
            dummy.rotation.z += delta;
        }

        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        mesh.setColorAt(i, item.color);
      });

      if (needsUpdate || isFormed) { // Always update when formed for rotation
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
    };

    if (boxMeshRef.current) updateMesh(boxMeshRef.current, boxes);
    if (ballMeshRef.current) updateMesh(ballMeshRef.current, balls);
  });

  return (
    <group>
      {/* Boxes (Heavy gifts) */}
      <instancedMesh ref={boxMeshRef} args={[undefined, undefined, boxes.length]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial roughness={0.2} metalness={0.8} />
      </instancedMesh>

      {/* Balls (Ornaments) */}
      <instancedMesh ref={ballMeshRef} args={[undefined, undefined, balls.length]}>
        <sphereGeometry args={[1, 16, 16]} />
        <meshStandardMaterial roughness={0.1} metalness={0.9} emissive="#333" emissiveIntensity={0.2} />
      </instancedMesh>
    </group>
  );
};

export default Ornaments;
