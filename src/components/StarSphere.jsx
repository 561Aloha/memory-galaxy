// src/components/StarSphere.jsx
import React, { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import Stars from "./Stars";
import StarGlowDome from "./StarGlowDome";

export default function StarSphere({
  stars,
  mode,
  speed = 0.25,
  spacing = 1,
  onStarClick,
}) {
  const outer = useRef();
  const inner = useRef();
  const shellRef = useRef();

  const expand = useRef(1);
  const expandTarget = mode === "inside" ? 1.6 : 1.0;

  const tilt = useMemo(() => new THREE.Euler(0.25, 0, 0), []);

  const targetQuat = useRef(new THREE.Quaternion());
  const hasTarget = useRef(false);

  const centerStarOutside = (star) => {
    if (!inner.current || !star?.basePosition) return;

    const baseDir = new THREE.Vector3(...star.basePosition).normalize();
    const toCamera = new THREE.Vector3(0, 0, 1);

    targetQuat.current.setFromUnitVectors(baseDir, toCamera);
    hasTarget.current = true;
  };

  useFrame((_, dt) => {
    const t = 1 - Math.pow(0.001, dt);

    expand.current = THREE.MathUtils.lerp(expand.current, expandTarget, t);

    if (shellRef.current) {
      shellRef.current.material.opacity = THREE.MathUtils.lerp(
        shellRef.current.material.opacity,
        mode === "inside" ? 0.08 : 0.18,
        t
      );
    }

    if (!inner.current) return;

    if (mode === "outside") {
      if (hasTarget.current) {
        inner.current.quaternion.slerp(targetQuat.current, t);
        if (inner.current.quaternion.angleTo(targetQuat.current) < 0.002) {
          hasTarget.current = false;
        }
      } else {
        inner.current.rotation.y += dt * speed * 0.6;
      }
    } else {
      inner.current.rotation.y += dt * speed * 0.15;
    }
  });

  const handleStarClick = (star) => {
    onStarClick?.(star);
    if (mode === "outside") centerStarOutside(star);
  };

  return (
    <group ref={outer} rotation={tilt}>
      <group ref={inner}>

        <mesh ref={shellRef}>
          <sphereGeometry args={[1.25, 64, 64]} />
          <meshStandardMaterial
            color="#6aa6ff"
            transparent
            opacity={0.18}
            depthWrite={false}
            depthTest={false}
          />
        </mesh>

        <Stars
          stars={stars}
          expand={expand}
          spacing={spacing}
          onStarClick={handleStarClick}
        />
      </group>
    </group>
  );
}