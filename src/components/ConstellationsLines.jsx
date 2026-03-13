import React, { useMemo } from "react";
import * as THREE from "three";

export default function ConstellationLines({
  stars,
  mode,
  spacing = 1,
  expandRef,
  k = 2,
  maxDist = 0.55,
  opacity = 0.28, // overall cap
  strongBoost = 1.25, // makes close lines punchier
}) {
  const show = mode === "outside";

  const { positions, colors } = useMemo(() => {
    if (!stars?.length || !show) return { positions: null, colors: null };

    const scale = (expandRef?.current ?? 1) * (spacing ?? 1);

    // scaled star positions
    const pts = stars.map((s) =>
      new THREE.Vector3(...s.basePosition).multiplyScalar(scale)
    );

    const maxD = maxDist * scale;
    const maxD2 = maxD * maxD;

    const edges = new Set();
    const segs = [];
    const cols = [];

    // Base constellation blue
    const base = new THREE.Color("#4fa3ff");

    for (let i = 0; i < pts.length; i++) {
      const dists = [];
      for (let j = 0; j < pts.length; j++) {
        if (i === j) continue;
        const d2 = pts[i].distanceToSquared(pts[j]);
        if (d2 <= maxD2) dists.push([d2, j]);
      }

      dists.sort((a, b) => a[0] - b[0]);
      const neighbors = dists.slice(0, k);

      for (const [d2, j] of neighbors) {
        const a = Math.min(i, j);
        const b = Math.max(i, j);
        const key = `${a}-${b}`;
        if (edges.has(key)) continue;
        edges.add(key);

        // segment endpoints
        segs.push(pts[i].x, pts[i].y, pts[i].z);
        segs.push(pts[j].x, pts[j].y, pts[j].z);

        // Strength based on distance:
        // closer => stronger (alpha-ish encoded as brighter color)
        const d = Math.sqrt(d2);
        const t = THREE.MathUtils.clamp(1 - d / maxD, 0, 1); // 0 far -> 1 close

        // Curve it so only some become noticeably strong
        const strength = THREE.MathUtils.clamp(
          Math.pow(t, 1.8) * strongBoost,
          0,
          1
        );

        // Convert strength into brightness (still blue)
        // finalIntensity in [0..opacity]
        const finalIntensity = THREE.MathUtils.clamp(opacity * (0.35 + strength), 0, 1);

        // We can’t do per-line opacity with LineBasicMaterial easily,
        // so we simulate it by pushing brighter/dimmer vertex colors.
        const c = base.clone().multiplyScalar(0.55 + finalIntensity * 1.6);

        // one color per vertex (2 vertices per segment)
        cols.push(c.r, c.g, c.b);
        cols.push(c.r, c.g, c.b);
      }
    }

    if (segs.length === 0) return { positions: null, colors: null };

    return {
      positions: new Float32Array(segs),
      colors: new Float32Array(cols),
    };
  }, [stars, show, spacing, expandRef, k, maxDist, opacity, strongBoost]);

  if (!show || !positions || !colors) return null;

  return (
    <lineSegments frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          array={positions}
          itemSize={3}
          count={positions.length / 3}
        />
        <bufferAttribute
          attach="attributes-color"
          array={colors}
          itemSize={3}
          count={colors.length / 3}
        />
      </bufferGeometry>

      <lineBasicMaterial
        vertexColors
        transparent
        opacity={1}      // keep 1; brightness comes from vertex colors
        depthWrite={false}
      />
    </lineSegments>
  );
}
