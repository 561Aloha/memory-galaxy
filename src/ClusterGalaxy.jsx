import React, { useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { SUBJECTS } from "./content/subjects";
import "./cluster.css";

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function hexToRgba(hex, a = 0.22) {
  const h = hex.replace("#", "");
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

function layoutNoOverlap(
  nodes,
  { padding = 18, iterations = 220, pullToCenter = 0.003 } = {}
) {
  const pts = nodes.map((n) => ({
    id: n.id,
    r: n.dim / 2 + padding,
    x: n.seedX,
    y: n.seedY,
  }));

  for (let k = 0; k < iterations; k++) {
    for (let i = 0; i < pts.length; i++) {
      for (let j = i + 1; j < pts.length; j++) {
        const a = pts[i];
        const b = pts[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.sqrt(dx * dx + dy * dy) || 0.0001;
        const min = a.r + b.r;

        if (dist < min) {
          const push = ((min - dist) / dist) * 0.55;
          const px = dx * push;
          const py = dy * push;

          b.x += px;
          b.y += py;
          a.x -= px;
          a.y -= py;
        }
      }
    }

    for (let i = 0; i < pts.length; i++) {
      pts[i].x += (0 - pts[i].x) * pullToCenter;
      pts[i].y += (0 - pts[i].y) * pullToCenter;
    }
  }

  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;

  for (const p of pts) {
    minX = Math.min(minX, p.x - p.r);
    minY = Math.min(minY, p.y - p.r);
    maxX = Math.max(maxX, p.x + p.r);
    maxY = Math.max(maxY, p.y + p.r);
  }

  return {
    positions: new Map(pts.map((p) => [p.id, p])),
    bounds: { minX, minY, maxX, maxY },
  };
}

function SoftGlowStars({
  density = 0.00018,
  twinkleRate = 0.08,
  blur = 14,
}) {
  const ref = React.useRef(null);

  React.useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas.getContext("2d");

    let w = 0,
      h = 0;
    let raf = 0;
    let stars = [];
    let start = performance.now();

    const makeStars = () => {
      const count = Math.max(18, Math.floor(w * h * density));

      stars = Array.from({ length: count }).map(() => {
        const twinkles = Math.random() < twinkleRate;
        const base = 0.08 + Math.random() * 0.18;
        const glow = 0.1 + Math.random() * 0.22;
        const r = 0.6 + Math.random() * 1.7;
        const twAmp = twinkles
          ? 0.1 + Math.random() * 0.25
          : 0.02 + Math.random() * 0.03;
        const speed = twinkles
          ? 0.00018 + Math.random() * 0.00035
          : 0.00006 + Math.random() * 0.0001;
        const phase = Math.random() * Math.PI * 2;

        return {
          x: Math.random() * w,
          y: Math.random() * h,
          r,
          base,
          glow,
          twAmp,
          speed,
          phase,
          halo: r * (3.6 + Math.random() * 2.8),
        };
      });
    };

    const resize = () => {
      w = canvas.clientWidth;
      h = canvas.clientHeight;

      canvas.width = Math.floor(w * devicePixelRatio);
      canvas.height = Math.floor(h * devicePixelRatio);
      ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);

      makeStars();
    };

    const drawStar = (s, alpha) => {
      ctx.save();

      ctx.globalAlpha = alpha * s.glow;
      ctx.shadowColor = "rgba(255,255,255,0.9)";
      ctx.shadowBlur = blur;

      const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.halo);
      g.addColorStop(0.0, "rgba(255,255,255,0.20)");
      g.addColorStop(0.25, "rgba(255,255,255,0.10)");
      g.addColorStop(1.0, "rgba(255,255,255,0.00)");

      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.halo, 0, Math.PI * 2);
      ctx.fill();

      ctx.shadowBlur = 0;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = "rgba(255,255,255,0.95)";
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    };

    const loop = (t) => {
      const time = t - start;
      ctx.clearRect(0, 0, w, h);

      for (const s of stars) {
        const pulse = Math.sin(time * s.speed + s.phase);
        const a = s.base + (pulse * 0.5 + 0.5) * s.twAmp;
        drawStar(s, a);
      }

      raf = requestAnimationFrame(loop);
    };

    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    resize();
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [density, twinkleRate, blur]);

  return <canvas ref={ref} className="clusterStarCanvas" aria-hidden="true" />;
}

const POS = {
  fitness: { x: 72, y: 10 },
  career: { x: 78, y: 56 },
  react: { x: 18, y: 72 },
  python: { x: 18, y: 10 },
  threejs: { x: 70, y: 28 },
  design: { x: 36, y: 40 },
  relationships: { x: 56, y: 62 },
  travel: { x: 56, y: 82 },
  music: { x: 18, y: 42 },
  projects: { x: 34, y: 82 },
};

const RING = {
  python: "#C9B000",
  fitness: "#A96A2A",
  threejs: "#1BB7B1",
  design: "#B56AC9",
  career: "#8B82C9",
  react: "#9AA5C9",
  relationships: "#A97A75",
  travel: "#1BB7B1",
  music: "#1A8B3A",
  projects: "#1BB7B1",
};

export default function ClusterGalaxy({ points = [] }) {
  const nav = useNavigate();
  const [q, setQ] = useState("");
  const viewportRef = useRef(null);

  const pan = useRef({ x: 0, y: 0 });
  const [panState, setPanState] = useState({ x: 0, y: 0 });
  const dragging = useRef(false);
  const dragStart = useRef({ x: 0, y: 0, px: 0, py: 0 });

  const tagToSubject = useMemo(() => {
    const m = new Map();
    SUBJECTS.forEach((s) => {
      (s.tags || []).forEach((t) => m.set(String(t).toLowerCase(), s.id));
    });
    return m;
  }, []);

  const counts = useMemo(() => {
    const map = new Map();
    points.forEach((p) => {
      const tag = String(p.tag || "").toLowerCase();
      const subjectId = tagToSubject.get(tag);
      if (!subjectId) return;
      map.set(subjectId, (map.get(subjectId) || 0) + 1);
    });
    return map;
  }, [points, tagToSubject]);

  const filteredSubjects = useMemo(() => {
    const query = q.trim().toLowerCase();
    const list = !query
      ? SUBJECTS
      : SUBJECTS.filter((s) => s.title.toLowerCase().includes(query));
    return list.filter((s) => (counts.get(s.id) || 0) > 0);
  }, [q, counts]);

  const maxCount = Math.max(1, ...Array.from(counts.values()));

  const nodes = useMemo(() => {
    return filteredSubjects.map((s) => {
      const c = counts.get(s.id) || 0;
      const base = s.size || 110;
      const scale = 0.85 + 0.95 * (c / maxCount);
      const dim = Math.round(base * scale);

      const p = POS[s.id] || { x: 50, y: 50 };
      const seedX = (p.x - 50) * 18;
      const seedY = (p.y - 50) * 14;

      return { ...s, c, dim, seedX, seedY };
    });
  }, [filteredSubjects, counts, maxCount]);

  const layout = useMemo(() => {
    return layoutNoOverlap(nodes, { padding: 22, iterations: 240 });
  }, [nodes]);

  const world = useMemo(() => {
    const pad = 220;
    const w = layout.bounds.maxX - layout.bounds.minX + pad * 2;
    const h = layout.bounds.maxY - layout.bounds.minY + pad * 2;

    return {
      w: Math.max(1200, Math.ceil(w)),
      h: Math.max(900, Math.ceil(h)),
      offsetX: -layout.bounds.minX + pad,
      offsetY: -layout.bounds.minY + pad,
      pad,
    };
  }, [layout]);

  const onOpen = (subjectId) => nav(`/planet/${subjectId}`);

  const onPointerDown = (e) => {
    if (e.target.closest?.("button")) return;

    dragging.current = true;

    dragStart.current = {
      x: pan.current.x,
      y: pan.current.y,
      px: e.clientX,
      py: e.clientY,
    };
  };

  const onPointerMove = (e) => {
    if (!dragging.current) return;

    const el = viewportRef.current;
    const rect = el.getBoundingClientRect();

    const dx = e.clientX - dragStart.current.px;
    const dy = e.clientY - dragStart.current.py;

    const nextX = dragStart.current.x + dx;
    const nextY = dragStart.current.y + dy;

    const minX = rect.width - world.w;
    const minY = rect.height - world.h;

    const maxX = 200;
    const maxY = 200;

    pan.current.x = clamp(nextX, minX, maxX);
    pan.current.y = clamp(nextY, minY, maxY);

    setPanState({
      x: pan.current.x,
      y: pan.current.y,
    });
  };

  const onPointerUp = () => {
    dragging.current = false;
  };

  return (
    <div
      className="clusterScreen"
      ref={viewportRef}
      onPointerMove={onPointerMove}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerLeave={onPointerUp}
    >
      <SoftGlowStars density={0.00016} twinkleRate={0.07} blur={16} />

      <div className="clusterTop">
        <div className="clusterSearchWrap">
          <span className="clusterSearchIcon" aria-hidden>
            +
          </span>

          <input
            className="clusterSearchInput"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Ask anything"
          />

          <div className="clusterSearchActions">
            <button className="clusterActionBtn" type="button">
              …
            </button>
            <button className="clusterActionBtn" type="button">
              🎤
            </button>
            {q ? (
              <button
                className="clusterSendBtn"
                onClick={() => setQ("")}
                type="button"
              >
                ✕
              </button>
            ) : (
              <button className="clusterSendBtn" type="button">
                ↑
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="clusterViewport">
        <div
          className="clusterWorld"
          style={{
            width: world.w,
            height: world.h,
            transform: `translate(calc(-50% + ${panState.x}px), calc(-50% + ${panState.y}px))`,
          }}
        >
          {nodes.map((s) => {
            const p = layout.positions.get(s.id);
            const ring = RING[s.id] || "#7aa7ff";
            const fill = hexToRgba(ring, 0.22);

            const x = (p?.x ?? 0) + world.offsetX;
            const y = (p?.y ?? 0) + world.offsetY;

            return (
              <button
                key={s.id}
                className="glowing-box-button clusterBubbleBtn"
                onClick={() => onOpen(s.id)}
                style={{
                  width: s.dim,
                  height: s.dim,
                  left: x - s.dim / 2,
                  top: y - s.dim / 2,
                  background: `linear-gradient(180deg, rgba(255,255,255,0.10), rgba(255,255,255,0.03)), ${fill}`,
                  border: `1px solid ${hexToRgba(ring, 0.85)}`,
                  boxShadow: `
                    0 16px 45px rgba(0,0,0,0.35),
                    inset 0 1px 0 rgba(255,255,255,0.14),
                    0 0 0 1px ${hexToRgba(ring, 0.25)}
                  `,
                  backdropFilter: "blur(14px)",
                  WebkitBackdropFilter: "blur(14px)",
                }}
              >
                <span className="clusterLabel">{s.title}</span>
              </button>
            );
          })}

          {nodes.length === 0 && (
            <div className="clusterEmpty">No subjects match “{q.trim()}”</div>
          )}
        </div>
      </div>
    </div>
  );
}