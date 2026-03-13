// src/App.jsx
import React, { useEffect, useMemo, useState } from "react";
import { Routes, Route, useNavigate, useParams } from "react-router-dom";
import { Canvas } from "@react-three/fiber";
import { Environment, OrbitControls } from "@react-three/drei";

import ClusterGalaxy from "./ClusterGalaxy.jsx";
import StarSphere from "./components/StarSphere";
import CameraRig from "./components/CameraRig";
import HUD from "./components/HUD";
import SidePanel from "./components/SidePanel";

import { SUBJECTS } from "./content/subjects";

/* =========================================================
   Shared helpers (kept inside App.jsx)
   ========================================================= */

function hashToUnitVector(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }

  const x = (((h >>> 0) % 2000) / 1000) - 1;
  h = Math.imul(h, 16777619);
  const y = (((h >>> 0) % 2000) / 1000) - 1;
  h = Math.imul(h, 16777619);
  const z = (((h >>> 0) % 2000) / 1000) - 1;

  const len = Math.hypot(x, y, z) || 1;
  return [x / len, y / len, z / len];
}

function blendDirs(a, b, w = 0.25) {
  const x = a[0] * (1 - w) + b[0] * w;
  const y = a[1] * (1 - w) + b[1] * w;
  const z = a[2] * (1 - w) + b[2] * w;
  const len = Math.hypot(x, y, z) || 1;
  return [x / len, y / len, z / len];
}

function loadVisits() {
  try {
    return JSON.parse(localStorage.getItem("star_visits") || "{}");
  } catch {
    return {};
  }
}

function saveVisits(map) {
  localStorage.setItem("star_visits", JSON.stringify(map));
}

function generateMockPoints(count = 160) {
  const tags = [
    "gym",
    "health",
    "nutrition",
    "career",
    "threejs",
    "react",
    "python",
    "design",
    "travel",
    "money",
    "relationships",
    "music",
    "projects",
  ];

  const sources = ["github", "notion", "linkedin", "chatgpt"];
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

  return Array.from({ length: count }).map((_, i) => {
    const tag = pick(tags);
    const related = Array.from({ length: 2 + Math.floor(Math.random() * 3) })
      .map(() => pick(tags))
      .filter((t) => t !== tag);

    return {
      id: `dp-${i}`,
      title: `${tag} note #${i + 1}`,
      source: pick(sources),
      tag,
      related,
      url: "",
    };
  });
}

function makeStarsFromData(points, radius = 1.03) {
  const visitsMap = loadVisits();

  const TOPIC_ALIAS = {
    fitness: "fitness",
    gym: "fitness",
    health: "fitness",
    nutrition: "fitness",
  };

  const topicKey = (p) =>
    TOPIC_ALIAS[(p.tag || "").toLowerCase()] || (p.tag || "").toLowerCase();

  return points.map((p) => {
    // Start from a UNIQUE direction per item (id-based)
    let dir = hashToUnitVector(p.id);

    // Mix in a *small* amount of tag direction (keeps "theme" without clustering)
    const tagDir = hashToUnitVector(topicKey(p) || "misc");
    dir = blendDirs(dir, tagDir, 0.12); // small weight

    // Add stronger jitter so items don't overlap
    dir = blendDirs(dir, hashToUnitVector(p.id + ":jitterA"), 0.18);
    dir = blendDirs(dir, hashToUnitVector(p.id + ":jitterB"), 0.12);

    const visits = Number(visitsMap[p.id] || 0);

    return {
      id: p.id,
      name: p.title,
      tag: p.tag,
      source: p.source,
      url: p.url,
      visits,
      basePosition: [dir[0] * radius, dir[1] * radius, dir[2] * radius],
      info: [
        `Tag: ${p.tag}`,
        `Source: ${p.source}`,
        `Visits: ${visits}`,
        p.url ? `Link: ${p.url}` : "Link: (none)",
      ],
    };
  });
}

function PlanetScreen({ points }) {
  const { subjectId } = useParams();
  const nav = useNavigate();

  const subject = useMemo(
    () => SUBJECTS.find((s) => s.id === subjectId),
    [subjectId]
  );

  const subjectPoints = useMemo(() => {
    if (!subject) return [];
    const allowed = new Set(
      (subject.tags || []).map((t) => String(t).toLowerCase())
    );
    return points.filter((p) =>
      allowed.has(String(p.tag || "").toLowerCase())
    );
  }, [points, subject]);

  const [mode, setMode] = useState("outside");
  const [speed, setSpeed] = useState(0.25);
  const [spacing, setSpacing] = useState(1.0);
  const [selectedStar, setSelectedStar] = useState(null);

  const [stars, setStars] = useState(() => makeStarsFromData(subjectPoints));

  useEffect(() => {
    setStars(makeStarsFromData(subjectPoints));
    setSelectedStar(null);
    setMode("outside");
  }, [subjectId, subjectPoints]);

  const isPanelOpen = !!selectedStar;

  const handleStarClick = (star) => {
    const visitsMap = loadVisits();
    const nextVisits = (Number(visitsMap[star.id]) || 0) + 1;
    visitsMap[star.id] = nextVisits;
    saveVisits(visitsMap);

    setStars((prev) =>
      prev.map((s) =>
        s.id === star.id
          ? {
              ...s,
              visits: nextVisits,
              info: s.info.map((line) =>
                line.startsWith("Visits:") ? `Visits: ${nextVisits}` : line
              ),
            }
          : s
      )
    );

    setSelectedStar({ ...star, visits: nextVisits });
  };

  if (!subject) {
    return (
      <div className="screen">
        <div className="grid h-full w-full place-items-center text-white">
          <div className="text-center">
            <div className="text-lg font-semibold">Planet not found</div>
            <button
              className="mt-3 rounded-xl bg-white/10 px-4 py-2 ring-1 ring-white/15 hover:ring-white/25"
              onClick={() => nav("/")}
            >
              Back to Cluster Galaxy
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="screen">
      <div
        className="absolute left-3 top-3 z-[9999] flex items-center gap-2"
        style={{ pointerEvents: "auto" }}
      >
        <button
          onClick={() => nav("/")}
          className="rounded-xl bg-white/10 px-3 py-1 text-xs ring-1 ring-white/15 hover:ring-white/25"
        >
          ← Cluster Galaxy
        </button>
        <div className="text-xs text-white/70">{subject.title}</div>
      </div>
      <Canvas
        className="canvasFull"
        camera={{ position: [0, 0, 3.2], fov: 50, near: 0.01, far: 250 }}
      >
        <ambientLight intensity={0.6} />
        <directionalLight position={[3, 5, 2]} intensity={1} />
        <Environment preset="city" />

        <OrbitControls
          enabled={mode === "inside"}
          enablePan={false}
          enableZoom={false}
          minPolarAngle={0}
          maxPolarAngle={Math.PI}
          rotateSpeed={0.6}
          dampingFactor={0.08}
          enableDamping
        />

        <CameraRig
          mode={mode}
          spacing={spacing}
          setMode={setMode}
          onSelectNone={() => setSelectedStar(null)}
        />

        <StarSphere
          stars={stars}
          mode={mode}
          speed={speed}
          spacing={spacing}
          onStarClick={handleStarClick}
        />
      </Canvas>

      {!isPanelOpen && (
        <HUD
          mode={mode}
          speed={speed}
          setSpeed={setSpeed}
          spacing={spacing}
          setSpacing={setSpacing}
          onEnter={() => setMode("inside")}
          onExit={() => {
            setSelectedStar(null);
            setMode("outside");
          }}
        />
      )}

      <SidePanel
        mode={mode}
        selectedStar={selectedStar}
        onClose={() => setSelectedStar(null)}
      />
    </div>
  );
}

/* =========================================================
   App (Routes)
   ========================================================= */

export default function App() {
  const points = useMemo(() => generateMockPoints(160), []);

  return (
    <div className="screen">
      <Routes>
        <Route path="/" element={<ClusterGalaxy points={points} />} />
        <Route
          path="/planet/:subjectId"
          element={<PlanetScreen points={points} />}
        />
      </Routes>
    </div>
  );
}