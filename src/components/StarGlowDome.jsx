// src/components/StarGlowDome.jsx
import React, { useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";

const MAX = 128;

export default function StarGlowDome({
  radius = 9,
  count = 42,
  twinkleRate = 0.10,
  intensity = 0.85,
  lockToCamera = true,
}) {
  const matRef = useRef();
  const meshRef = useRef();
  const { camera } = useThree();

  const { positions, sizes, baseA, twA, speeds, phases, usedCount } = useMemo(() => {
    const rand = (seed) => {
      let x = Math.sin(seed) * 10000;
      return x - Math.floor(x);
    };

    const used = Math.min(count, MAX);

    // ✅ pad to MAX
    const pos = new Array(MAX);
    const sz = new Float32Array(MAX);
    const bA = new Float32Array(MAX);
    const tA = new Float32Array(MAX);
    const sp = new Float32Array(MAX);
    const ph = new Float32Array(MAX);

    for (let i = 0; i < MAX; i++) {
      // fill everything with harmless defaults
      pos[i] = new THREE.Vector3(0, 0, 1);
      sz[i] = 0.05;
      bA[i] = 0.0;
      tA[i] = 0.0;
      sp[i] = 0.0;
      ph[i] = 0.0;
    }

    for (let i = 0; i < used; i++) {
      const u = rand(i * 12.33);
      const v = rand(i * 91.77);
      const theta = 2 * Math.PI * u;
      const phi = Math.acos(2 * v - 1);

      const x = Math.sin(phi) * Math.cos(theta);
      const y = Math.cos(phi);
      const z = Math.sin(phi) * Math.sin(theta);

      pos[i] = new THREE.Vector3(x, y, z).normalize();

      const twinkles = rand(i * 7.1) < twinkleRate;

      // ✅ slightly larger blobs so it's visible
      sz[i] = 0.035 + rand(i * 19.9) * 0.06;     // blob size
      bA[i] = 0.05 + rand(i * 33.7) * 0.10;      // base alpha
      tA[i] = twinkles ? (0.10 + rand(i * 44.2) * 0.20) : (0.01 + rand(i * 55.1) * 0.02);
      sp[i] = twinkles ? (0.12 + rand(i * 61.5) * 0.25) : (0.04 + rand(i * 72.8) * 0.08);
      ph[i] = rand(i * 88.8) * Math.PI * 2;
    }

    return { positions: pos, sizes: sz, baseA: bA, twA: tA, speeds: sp, phases: ph, usedCount: used };
  }, [count, twinkleRate]);

  const material = useMemo(() => {
    const uniforms = {
      uTime: { value: 0 },
      uCount: { value: usedCount },
      uIntensity: { value: intensity },
      uPos: { value: positions },
      uSize: { value: sizes },
      uBaseA: { value: baseA },
      uTwA: { value: twA },
      uSpeed: { value: speeds },
      uPhase: { value: phases },
    };

    return new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      toneMapped: false, // ✅ important
      vertexShader: `
        varying vec3 vDir;
        void main(){
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        precision highp float;

        varying vec3 vDir;

        uniform float uTime;
        uniform float uIntensity;
        uniform int uCount;

        uniform vec3  uPos[${MAX}];
        uniform float uSize[${MAX}];
        uniform float uBaseA[${MAX}];
        uniform float uTwA[${MAX}];
        uniform float uSpeed[${MAX}];
        uniform float uPhase[${MAX}];

        float sat(float x){ return clamp(x, 0.0, 1.0); }

        void main(){
          vec3 dir = normalize(vDir);
          float a = 0.0;

          for(int i=0; i<${MAX}; i++){
            if(i >= uCount) break;

            vec3 p = normalize(uPos[i]);
            float d = 1.0 - dot(dir, p);
            float s = uSize[i];

            float blob = exp(-(d*d) / (s*s));

            float tw = 0.5 + 0.5 * sin(uTime * uSpeed[i] + uPhase[i]);
            float alpha = uBaseA[i] + tw * uTwA[i];

            a += blob * alpha;
          }

          a = sat(a) * uIntensity;

          vec3 col = vec3(0.90, 0.94, 1.0);
          gl_FragColor = vec4(col * a, a);
        }
      `,
    });
  }, [positions, sizes, baseA, twA, speeds, phases, usedCount, intensity]);

  useFrame((_, dt) => {
    if (matRef.current) matRef.current.uniforms.uTime.value += dt;

    // ✅ makes it behave like a skybox (always surrounds camera)
    if (lockToCamera && meshRef.current) {
      meshRef.current.position.copy(camera.position);
    }
  });

  return (
    <mesh ref={meshRef}>
      <sphereGeometry args={[radius, 64, 64]} />
      <primitive object={material} ref={matRef} attach="material" />
    </mesh>
  );
}