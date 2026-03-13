// src/components/Stars.jsx
import React, { useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";

function StarMesh({ star, meshRef, onClick, color }) {
  const [hovered, setHovered] = useState(false);

  const baseColor = useMemo(() => {
    if (color instanceof THREE.Color) return color;
    return new THREE.Color(color ?? "#ffffff");
  }, [color]);

  const visits = star?.visits || 0;
  const heat = Math.log1p(visits);
  const glowBoost = 1 + heat * 0.6;
  const sizeBoost = 1 + heat * 0.08;

  const baseRadius = hovered ? 0.045 : 0.035;
  const yOffset = baseRadius * sizeBoost + 0.03;

  const tag = star?.tag ?? star?.name ?? "";
  const sourceRaw = star?.source ?? "";

  const SOURCE_LABELS = {
    github: "GitHub",
    notion: "Notion",
    chatgpt: "ChatGPT",
    vscode: "VSCode",
    docs: "Docs",
    linkedin: "LinkedIn",
  };

  const sourceKey = String(sourceRaw).toLowerCase();
  const source = SOURCE_LABELS[sourceKey] || sourceRaw;

  return (
    <mesh
      ref={meshRef}
      onPointerEnter={(e) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = "pointer";
      }}
      onPointerLeave={(e) => {
        e.stopPropagation();
        setHovered(false);
        document.body.style.cursor = "default";
      }}
      onClick={(e) => {
        e.stopPropagation();
        onClick?.(star);
      }}
    >
      <sphereGeometry args={[baseRadius * sizeBoost, 16, 16]} />

      <meshStandardMaterial
        color={baseColor}
        emissive={baseColor}
        emissiveIntensity={(hovered ? 2.2 : 1.3) * glowBoost}
        roughness={0.35}
        metalness={0.05}
      />

      {hovered && (tag || source) && (
        <Html
          position={[0, yOffset, 0]}
          center
          style={{ pointerEvents: "none", width: "75px", height: "75px" }}
        >
          <div className="starPill75">
            <div className="starPillTag">{tag}</div>
            {source ? <div className="starPillSource">{source}</div> : null}
          </div>
        </Html>
      )}
    </mesh>
  );
}

export default function Stars({ stars, expand, spacing, onStarClick }) {
  const base = useMemo(
    () => stars.map((s) => new THREE.Vector3(...s.basePosition)),
    [stars]
  );

  const refs = useRef([]);
  if (refs.current.length !== stars.length) {
    refs.current = stars.map((_, i) => refs.current[i] || React.createRef());
  }

  const bottomColor = useMemo(() => new THREE.Color("#ff4b4b"), []);
  const topColor = useMemo(() => new THREE.Color("#4fa3ff"), []);

  const getStarColor = (basePos) => {
    const R = 1.1;
    const t = THREE.MathUtils.clamp((basePos.y + R) / (2 * R), 0, 1);
    return bottomColor.clone().lerp(topColor, t);
  };

  useFrame(() => {
    const scale = (expand?.current ?? 1) * (spacing ?? 1);
    for (let i = 0; i < stars.length; i++) {
      const mesh = refs.current[i]?.current;
      if (!mesh) continue;
      mesh.position.copy(base[i]).multiplyScalar(scale);
    }
  });

  return (
    <group>
      {stars.map((star, i) => (
        <StarMesh
          key={star.id}
          star={star}
          meshRef={refs.current[i]}
          color={getStarColor(base[i])}
          onClick={onStarClick}
        />
      ))}
    </group>
  );
}