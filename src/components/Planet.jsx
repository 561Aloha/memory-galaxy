// src/popup/pages/Planet.jsx
import React, { useEffect, useMemo, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Canvas } from "@react-three/fiber";
import { Environment, OrbitControls } from "@react-three/drei";

import { SUBJECTS } from "../lib/subjects";
import StarSphere from "../components/StarSphere";
import CameraRig from "../components/CameraRig";
import HUD from "../components/HUD";
import SidePanel from "../components/SidePanel";

import StarGlowDome from "./components/StarGlowDome";

import { makeStarsFromData, loadVisits, saveVisits } from "../lib/starData";

export default function Planet({ points = [] }) {
  const { subjectId } = useParams();
  const nav = useNavigate();

  const subject = useMemo(
    () => SUBJECTS.find((s) => s.id === subjectId),
    [subjectId]
  );

  const subjectPoints = useMemo(() => {
    if (!subject) return [];
    const allowed = new Set((subject.tags || []).map((t) => String(t).toLowerCase()));
    return points.filter((p) => allowed.has(String(p.tag || "").toLowerCase()));
  }, [points, subject]);

  const [mode, setMode] = useState("outside");
  const [speed, setSpeed] = useState(0.25);
  const [spacing, setSpacing] = useState(1.0);
  const [selectedStar, setSelectedStar] = useState(null);

  const [stars, setStars] = useState(() => makeStarsFromData(subjectPoints, 1.03));

  useEffect(() => {
    // ✅ fixed
    setStars(makeStarsFromData(subjectPoints, 1.28));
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
          className="rounded-xl bg-white/10 px-3 py-1 text-xs text-white ring-1 ring-white/15 hover:ring-white/25"
        >
          ← Cluster Galaxy
        </button>
        <div className="text-xs text-white/70">{subject.title}</div>
      </div>

      <Canvas
        className="canvasFull"
        gl={{ alpha: false }}
        onCreated={({ gl }) => gl.setClearColor("#000000", 1)}
        camera={{ position: [0, 0, 2.1], fov: 50, near: 0.01, far: 250 }}
      >
        <ambientLight intensity={0.6} />
        <directionalLight position={[3, 5, 2]} intensity={1} />
        <Environment preset="city" />

        {/* ✅ ONE background dome, scene-level */}
        <StarGlowDome radius={9} count={34} twinkleRate={0.06} intensity={0.65} />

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
          title={subject.title}
          onBack={() => nav("/")}
          backLabel="← Cluster Galaxy"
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