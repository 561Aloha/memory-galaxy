import React, { useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { SUBJECTS } from "./content/subjects";

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const MIN_ZOOM_FACTOR = 0.5;
const MAX_ZOOM_FACTOR = 2.4;
const ZOOM_STEP = 0.16;
const uniqueSubjectIds = (values) => Array.from(new Set(values.filter(Boolean)));

function mixHexToRgbString(baseHex, mixHex, weight = 0.5) {
  const base = baseHex.replace("#", "");
  const mix = mixHex.replace("#", "");

  const blend = (offset) =>
    Math.round(
      parseInt(base.slice(offset, offset + 2), 16) * (1 - weight) +
        parseInt(mix.slice(offset, offset + 2), 16) * weight
    );

  return `${blend(0)}, ${blend(2)}, ${blend(4)}`;
}

function clampPanToViewport(nextPan, rect, world, zoom, edgeSlack = 140) {
  const overflowX = Math.max(0, world.w * zoom - rect.width) / 2;
  const overflowY = Math.max(0, world.h * zoom - rect.height) / 2;

  return {
    x: clamp(nextPan.x, -overflowX - edgeSlack, overflowX + edgeSlack),
    y: clamp(nextPan.y, -overflowY - edgeSlack, overflowY + edgeSlack),
  };
}

function layoutNoOverlap(
  nodes,
  { padding = 18, iterations = 240, pullToCenter = 0.003 } = {}
) {
  const pts = nodes.map((n) => ({
    id: n.id,
    r: Math.max(n.shellWidth || n.dim, n.shellHeight || n.dim) / 2 + padding,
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
          const push = ((min - dist) / dist) * 0.56;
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

  if (pts.length === 0) {
    return {
      positions: new Map(),
      bounds: { minX: -320, minY: -220, maxX: 320, maxY: 220 },
    };
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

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

    let w = 0;
    let h = 0;
    let raf = 0;
    let stars = [];
    let start = performance.now();
    const palettes = [
      {
        weight: 0.54,
        core: "rgba(255,255,255,0.96)",
        glow: "rgba(255,255,255,0.92)",
        haloInner: "rgba(255,255,255,0.24)",
        haloMid: "rgba(255,255,255,0.08)",
      },
      {
        weight: 0.16,
        core: "rgba(212,224,255,0.96)",
        glow: "rgba(116,150,255,0.82)",
        haloInner: "rgba(179,205,255,0.22)",
        haloMid: "rgba(116,150,255,0.1)",
      },
      {
        weight: 0.13,
        core: "rgba(255,218,247,0.96)",
        glow: "rgba(255,116,227,0.76)",
        haloInner: "rgba(255,189,238,0.22)",
        haloMid: "rgba(255,116,227,0.1)",
      },
      {
        weight: 0.1,
        core: "rgba(196,255,249,0.95)",
        glow: "rgba(98,233,255,0.72)",
        haloInner: "rgba(176,255,248,0.2)",
        haloMid: "rgba(98,233,255,0.09)",
      },
      {
        weight: 0.07,
        core: "rgba(255,224,196,0.95)",
        glow: "rgba(255,168,112,0.68)",
        haloInner: "rgba(255,224,196,0.18)",
        haloMid: "rgba(255,168,112,0.08)",
      },
    ];

    const pickPalette = () => {
      const totalWeight = palettes.reduce((sum, palette) => sum + palette.weight, 0);
      let cursor = Math.random() * totalWeight;

      for (const palette of palettes) {
        cursor -= palette.weight;
        if (cursor <= 0) return palette;
      }

      return palettes[0];
    };

    const makeStars = () => {
      const count = Math.max(18, Math.floor(w * h * density));

      stars = Array.from({ length: count }).map(() => {
        const palette = pickPalette();
        const twinkles = Math.random() < twinkleRate;
        const flare = Math.random() < 0.06;
        const base = 0.08 + Math.random() * 0.18;
        const glow = flare ? 0.24 + Math.random() * 0.32 : 0.1 + Math.random() * 0.22;
        const r = flare ? 1.4 + Math.random() * 2.6 : 0.55 + Math.random() * 1.7;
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
          halo: r * (flare ? 6.4 + Math.random() * 4.2 : 3.8 + Math.random() * 3.1),
          flare,
          cross: flare && Math.random() < 0.72,
          coreColor: palette.core,
          glowColor: palette.glow,
          haloInner: palette.haloInner,
          haloMid: palette.haloMid,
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
      ctx.shadowColor = s.glowColor;
      ctx.shadowBlur = blur;

      const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.halo);
      g.addColorStop(0.0, s.haloInner);
      g.addColorStop(0.36, s.haloMid);
      g.addColorStop(1.0, "rgba(255,255,255,0.00)");

      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.halo, 0, Math.PI * 2);
      ctx.fill();

      ctx.shadowBlur = 0;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = s.coreColor;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();

      if (s.cross) {
        const beam = s.halo * 0.62;
        const thickness = Math.max(1, s.r * 0.38);
        const diagonal = beam * 0.42;

        ctx.globalAlpha = alpha * 0.52;
        ctx.fillRect(s.x - thickness / 2, s.y - beam, thickness, beam * 2);
        ctx.fillRect(s.x - beam, s.y - thickness / 2, beam * 2, thickness);

        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(Math.PI / 4);
        ctx.fillRect(-thickness / 2, -diagonal, thickness, diagonal * 2);
        ctx.fillRect(-diagonal, -thickness / 2, diagonal * 2, thickness);
        ctx.restore();
      }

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

const RING = {
  python: "#ffe36f",
  fitness: "#ff9e8d",
  threejs: "#80f1ff",
  design: "#e0a2ff",
  career: "#acc2ff",
  react: "#9fe8ff",
  relationships: "#ff9bcc",
  travel: "#6feef2",
  music: "#8bf08f",
  projects: "#6cffdc",
};

const SHOOTING_STARS = [
  {
    id: "meteor-a",
    startX: "8vw",
    startY: "16vh",
    travelX: "34vw",
    travelY: "18vh",
    angle: "24deg",
    duration: "15s",
    delay: "-4s",
    length: "190px",
    tint: "255, 213, 166",
  },
  {
    id: "meteor-b",
    startX: "34vw",
    startY: "12vh",
    travelX: "26vw",
    travelY: "16vh",
    angle: "22deg",
    duration: "12.5s",
    delay: "-8s",
    length: "150px",
    tint: "157, 224, 255",
  },
  {
    id: "meteor-c",
    startX: "62vw",
    startY: "18vh",
    travelX: "22vw",
    travelY: "14vh",
    angle: "20deg",
    duration: "17s",
    delay: "-1.5s",
    length: "180px",
    tint: "255, 181, 225",
  },
  {
    id: "meteor-d",
    startX: "18vw",
    startY: "30vh",
    travelX: "24vw",
    travelY: "14vh",
    angle: "19deg",
    duration: "18.5s",
    delay: "-11s",
    length: "130px",
    tint: "202, 220, 255",
  },
];

function getSpiralSeed(index, weight) {
  const arm = index % 3;
  const tier = Math.floor(index / 3);
  const armOffset = arm * ((Math.PI * 2) / 3);
  const twist = tier * 0.94 + index * 0.08 + weight * 0.22;
  const angle = armOffset + twist;
  const radius = 220 + tier * 180 + arm * 42 + weight * 34;

  return {
    x: Math.cos(angle) * radius,
    y: Math.sin(angle) * radius * 0.66,
  };
}

function getMiniGalaxyStars(memoryCount, seed) {
  const starCount = Math.min(
    22,
    Math.max(10, Math.round(8 + Math.sqrt(memoryCount || 1) * 2.6))
  );

  return Array.from({ length: starCount }, (_, i) => {
    const arm = i % 4;
    const progress = (i + 1) / (starCount + 1);
    const armOffset = arm * (Math.PI / 2);
    const jitter = Math.sin((seed + 1) * (i + 2) * 1.37) * 0.28;
    const angle = armOffset + progress * 2.8 + seed * 0.34 + jitter;
    const radiusX = 12 + progress * 28 + ((seed + i) % 3) * 1.8;
    const radiusY = 8 + progress * 18 + ((seed + i * 2) % 4) * 1.2;
    const drift = Math.cos(progress * 7 + seed) * 2.4;
    const x = 50 + Math.cos(angle) * radiusX + drift;
    const y = 50 + Math.sin(angle) * radiusY;
    const kind =
      i % 9 === 0 ? "glint" : i % 4 === 0 ? "diamond" : "dot";
    const size =
      kind === "glint"
        ? 7 + ((seed + i) % 3) * 0.8
        : kind === "diamond"
          ? 4 + ((seed + i) % 2) * 0.8
          : 2.2 + ((seed + i) % 3) * 0.55;
    const opacity =
      kind === "glint" ? 0.98 : kind === "diamond" ? 0.9 : 0.62 + ((seed + i) % 4) * 0.07;

    return {
      x,
      y,
      size,
      opacity,
      kind,
      delay: `${(i * 0.18).toFixed(2)}s`,
      twist: `${((seed * 17 + i * 29) % 180) - 90}deg`,
    };
  });
}

function getNodeDimension(memoryCount, baseSize = 100) {
  const safeCount = Math.max(1, memoryCount || 1);
  const safeBase = Math.max(92, baseSize || 100);

  return clamp(
    Math.round(
      safeBase +
        safeCount * 3.4 +
        Math.sqrt(safeCount) * 5
    ),
    110,
    272
  );
}

export default function ClusterGalaxy({ points = [] }) {
  const nav = useNavigate();
  const [q, setQ] = useState("");
  const viewportRef = useRef(null);
  const headerRef = useRef(null);
  const legendRef = useRef(null);
  const zoomControlsRef = useRef(null);
  const [viewportSize, setViewportSize] = useState(() => ({
    w: typeof window === "undefined" ? 1440 : window.innerWidth,
    h: typeof window === "undefined" ? 900 : window.innerHeight,
  }));
  const [chromeInsets, setChromeInsets] = useState({
    top: 188,
    right: 34,
    bottom: 132,
    left: 34,
  });

  const pan = useRef({ x: 0, y: 0 });
  const [panState, setPanState] = useState({ x: 0, y: 0 });
  const zoomFactorRef = useRef(1);
  const [zoomFactor, setZoomFactor] = useState(1);
  const [viewMode, setViewMode] = useState("auto");
  const dragging = useRef(false);
  const [isDragging, setIsDragging] = useState(false);
  const dragStart = useRef({ x: 0, y: 0, px: 0, py: 0 });

  React.useEffect(() => {
    const updateViewportSize = () => {
      setViewportSize({
        w: window.innerWidth,
        h: window.innerHeight,
      });
    };

    window.addEventListener("resize", updateViewportSize);
    return () => window.removeEventListener("resize", updateViewportSize);
  }, []);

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
      const subjectIds =
        Array.isArray(p.subjectIds) && p.subjectIds.length > 0
          ? p.subjectIds
          : (() => {
              const tag = String(p.tag || "").toLowerCase();
              const subjectId = tagToSubject.get(tag);
              return subjectId ? [subjectId] : [];
            })();

      uniqueSubjectIds(subjectIds).forEach((subjectId) => {
        map.set(subjectId, (map.get(subjectId) || 0) + 1);
      });
    });
    return map;
  }, [points, tagToSubject]);

  const filteredSubjects = useMemo(() => {
    const query = q.trim().toLowerCase();
    const source = SUBJECTS.filter((s) => (counts.get(s.id) || 0) > 0);
    const filtered = !query
      ? source
      : source.filter((s) => {
          const tags = (s.tags || []).join(" ").toLowerCase();
          return (
            s.title.toLowerCase().includes(query) || tags.includes(query)
          );
        });

    return [...filtered].sort(
      (a, b) => (counts.get(b.id) || 0) - (counts.get(a.id) || 0)
    );
  }, [q, counts]);

  const visibleCountValues = filteredSubjects.map((subject) => counts.get(subject.id) || 0);
  const maxCount = Math.max(1, ...visibleCountValues);

  const nodes = useMemo(() => {
    return filteredSubjects.map((s, index) => {
      const c = counts.get(s.id) || 0;
      const weight = c / maxCount;
      const seed = getSpiralSeed(index, weight);
      const dim = getNodeDimension(c, s.size);
      const shellWidth = Math.max(166, dim + 40);
      const shellHeight = dim + 56;

      return {
        ...s,
        c,
        dim,
        weight,
        shellWidth,
        shellHeight,
        seedX: seed.x,
        seedY: seed.y,
      };
    });
  }, [filteredSubjects, counts, maxCount]);

  const layout = useMemo(() => {
    return layoutNoOverlap(nodes, {
      padding: 44,
      iterations: 320,
      pullToCenter: 0.0018,
    });
  }, [nodes]);

  const world = useMemo(() => {
    const pad = 420;
    const w = layout.bounds.maxX - layout.bounds.minX + pad * 2;
    const h = layout.bounds.maxY - layout.bounds.minY + pad * 2;

    const width = Math.max(1700, Math.ceil(w));
    const height = Math.max(1220, Math.ceil(h));

    return {
      w: width,
      h: height,
      centerX: width / 2,
      centerY: height / 2,
      offsetX: -layout.bounds.minX + pad,
      offsetY: -layout.bounds.minY + pad,
    };
  }, [layout]);

  const totalMemories = useMemo(() => {
    return Array.from(counts.values()).reduce((sum, value) => sum + value, 0);
  }, [counts]);

  const visibleMemories = useMemo(() => {
    return nodes.reduce((sum, node) => sum + node.c, 0);
  }, [nodes]);

  React.useLayoutEffect(() => {
    const viewportEl = viewportRef.current;
    if (!viewportEl) return undefined;

    let raf = 0;

    const measureChrome = () => {
      const viewportRect = viewportEl.getBoundingClientRect();
      const gutter = viewportSize.w < 720 ? 16 : 24;
      const nextInsets = {
        top: gutter,
        right: gutter,
        bottom: gutter,
        left: gutter,
      };

      const headerRect = headerRef.current?.getBoundingClientRect();
      if (headerRect) {
        nextInsets.top = Math.max(
          nextInsets.top,
          headerRect.bottom - viewportRect.top + gutter
        );
      }

      const legendRect = legendRef.current?.getBoundingClientRect();
      if (legendRect) {
        if (legendRect.width / viewportRect.width < 0.45) {
          nextInsets.left = Math.max(
            nextInsets.left,
            legendRect.right - viewportRect.left + gutter
          );
        }
        nextInsets.bottom = Math.max(
          nextInsets.bottom,
          viewportRect.bottom - legendRect.top + gutter
        );
      }

      const zoomRect = zoomControlsRef.current?.getBoundingClientRect();
      if (zoomRect) {
        if (zoomRect.width / viewportRect.width < 0.45) {
          nextInsets.right = Math.max(
            nextInsets.right,
            viewportRect.right - zoomRect.left + gutter
          );
        }
        nextInsets.bottom = Math.max(
          nextInsets.bottom,
          viewportRect.bottom - zoomRect.top + gutter
        );
      }

      setChromeInsets((prev) => {
        if (
          Math.abs(prev.top - nextInsets.top) < 1 &&
          Math.abs(prev.right - nextInsets.right) < 1 &&
          Math.abs(prev.bottom - nextInsets.bottom) < 1 &&
          Math.abs(prev.left - nextInsets.left) < 1
        ) {
          return prev;
        }

        return nextInsets;
      });
    };

    const queueMeasure = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(measureChrome);
    };

    const observer = new ResizeObserver(queueMeasure);
    observer.observe(viewportEl);
    if (headerRef.current) observer.observe(headerRef.current);
    if (legendRef.current) observer.observe(legendRef.current);
    if (zoomControlsRef.current) observer.observe(zoomControlsRef.current);

    queueMeasure();

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, [viewportSize.h, viewportSize.w, q, nodes.length, totalMemories, visibleMemories]);

  const autoView = useMemo(() => {
    const contentWidth =
      layout.bounds.maxX - layout.bounds.minX + (nodes.length > 1 ? 100 : 98);
    const contentHeight =
      layout.bounds.maxY - layout.bounds.minY + (nodes.length > 1 ? 136 : 114);
    const safeWidth = Math.max(
      220,
      viewportSize.w - chromeInsets.left - chromeInsets.right
    );
    const safeHeight = Math.max(
      200,
      viewportSize.h - chromeInsets.top - chromeInsets.bottom
    );
    const fitZoom = clamp(
      Math.min(safeWidth / Math.max(contentWidth, 1), safeHeight / Math.max(contentHeight, 1)) *
        (nodes.length > 1 ? 1.072 : 1.075),
      0.22,
      1.4
    );
    const contentCenterX =
      world.offsetX + (layout.bounds.minX + layout.bounds.maxX) / 2;
    const contentCenterY =
      world.offsetY + (layout.bounds.minY + layout.bounds.maxY) / 2;
    const horizontalBias = (chromeInsets.left - chromeInsets.right) / 2;
    const verticalBias = (chromeInsets.top - chromeInsets.bottom) / 2;
    const rawPan = {
      x: (world.centerX - contentCenterX) * fitZoom + horizontalBias,
      y: (world.centerY - contentCenterY) * fitZoom + verticalBias,
    };

    return {
      baseZoom: fitZoom,
      pan: clampPanToViewport(
        rawPan,
        { width: viewportSize.w, height: viewportSize.h },
        world,
        fitZoom,
        96
      ),
    };
  }, [chromeInsets, layout.bounds, nodes.length, viewportSize.h, viewportSize.w, world]);

  const onOpen = (subjectId) => nav(`/planet/${subjectId}`);

  const seedManualView = () => {
    if (viewMode === "manual") {
      return {
        pan: pan.current,
        zoomFactor: zoomFactorRef.current,
      };
    }

    pan.current = autoView.pan;
    zoomFactorRef.current = 1;
    setPanState(autoView.pan);
    setZoomFactor(1);
    setViewMode("manual");

    return {
      pan: autoView.pan,
      zoomFactor: 1,
    };
  };

  const getRenderedZoom = (factor = zoomFactorRef.current) =>
    autoView.baseZoom * factor;

  const commitPan = (
    nextPan,
    nextZoom = getRenderedZoom(viewMode === "auto" ? 1 : zoomFactorRef.current)
  ) => {
    const el = viewportRef.current;
    if (!el) {
      pan.current = nextPan;
      setPanState(nextPan);
      return nextPan;
    }

    const clamped = clampPanToViewport(
      nextPan,
      el.getBoundingClientRect(),
      world,
      nextZoom
    );

    pan.current = clamped;
    setPanState(clamped);
    return clamped;
  };

  const commitZoom = (nextZoom, anchor) => {
    const el = viewportRef.current;
    const activeView = seedManualView();
    const clampedZoomFactor = clamp(
      nextZoom,
      MIN_ZOOM_FACTOR,
      MAX_ZOOM_FACTOR
    );
    const previousZoomFactor = activeView.zoomFactor;
    const previousZoom = getRenderedZoom(previousZoomFactor);
    const nextRenderedZoom = getRenderedZoom(clampedZoomFactor);

    if (!el) {
      zoomFactorRef.current = clampedZoomFactor;
      setZoomFactor(clampedZoomFactor);
      return;
    }

    if (Math.abs(clampedZoomFactor - previousZoomFactor) < 0.001) return;

    const rect = el.getBoundingClientRect();
    const anchorX = anchor?.x ?? rect.width / 2;
    const anchorY = anchor?.y ?? rect.height / 2;
    const offsetX = anchorX - rect.width / 2;
    const offsetY = anchorY - rect.height / 2;
    const ratio = nextRenderedZoom / previousZoom;
    const currentPan = activeView.pan;

    zoomFactorRef.current = clampedZoomFactor;
    setZoomFactor(clampedZoomFactor);
    commitPan(
      {
        x: currentPan.x * ratio + offsetX * (1 - ratio),
        y: currentPan.y * ratio + offsetY * (1 - ratio),
      },
      nextRenderedZoom
    );
  };

  const nudgeZoom = (delta) => {
    const el = viewportRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const currentZoom =
      viewMode === "auto" ? 1 : zoomFactorRef.current;
    commitZoom(currentZoom + delta, {
      x: rect.width / 2,
      y: rect.height / 2,
    });
  };

  const resetView = () => {
    pan.current = autoView.pan;
    zoomFactorRef.current = 1;
    setPanState(autoView.pan);
    setZoomFactor(1);
    setViewMode("auto");
  };

  const onPointerDown = (e) => {
    if (e.target.closest?.("button, input, label, [data-ui-overlay='true']"))
      return;

    const activeView = seedManualView();
    dragging.current = true;
    setIsDragging(true);
    dragStart.current = {
      x: activeView.pan.x,
      y: activeView.pan.y,
      px: e.clientX,
      py: e.clientY,
    };
  };

  const onPointerMove = (e) => {
    if (!dragging.current) return;

    const dx = e.clientX - dragStart.current.px;
    const dy = e.clientY - dragStart.current.py;
    commitPan({
      x: dragStart.current.x + dx,
      y: dragStart.current.y + dy,
    });
  };

  const onPointerUp = () => {
    dragging.current = false;
    setIsDragging(false);
  };

  const onWheel = (e) => {
    if (e.target.closest?.("input, textarea, [data-ui-overlay='true']")) return;

    e.preventDefault();

    const el = viewportRef.current;
    if (!el) return;

    const rect = el.getBoundingClientRect();
    const currentZoom =
      viewMode === "auto" ? 1 : zoomFactorRef.current;
    commitZoom(currentZoom + (e.deltaY < 0 ? ZOOM_STEP : -ZOOM_STEP), {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    });
  };

  const displayedPan = viewMode === "auto" ? autoView.pan : panState;
  const displayedZoomFactor = viewMode === "auto" ? 1 : zoomFactor;
  const displayedZoom = autoView.baseZoom * displayedZoomFactor;

  return (
    <div
      className="clusterScreen relative h-screen w-screen overflow-hidden font-cluster-ui text-cluster-ink"
      ref={viewportRef}
      onWheel={onWheel}
      onPointerMove={onPointerMove}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerLeave={onPointerUp}
    >
      <div className="clusterBackdrop" aria-hidden="true">
        <div className="clusterSkyRibbon clusterSkyRibbonA" />
        <div className="clusterSkyRibbon clusterSkyRibbonB" />
        <div className="clusterNebula clusterNebulaA" />
        <div className="clusterNebula clusterNebulaB" />
        <div className="clusterNebula clusterNebulaC" />
        <div className="clusterNebula clusterNebulaD" />
        <div className="clusterNebula clusterNebulaE" />
        <div className="clusterCloudBank clusterCloudBankA" />
        <div className="clusterCloudBank clusterCloudBankB" />
      </div>

      <SoftGlowStars density={0.00034} twinkleRate={0.14} blur={22} />
      <div className="clusterMeteorField" aria-hidden="true">
        {SHOOTING_STARS.map((meteor) => (
          <span
            key={meteor.id}
            className="clusterMeteor"
            style={{
              "--meteor-start-x": meteor.startX,
              "--meteor-start-y": meteor.startY,
              "--meteor-travel-x": meteor.travelX,
              "--meteor-travel-y": meteor.travelY,
              "--meteor-angle": meteor.angle,
              "--meteor-duration": meteor.duration,
              "--meteor-delay": meteor.delay,
              "--meteor-length": meteor.length,
              "--meteor-rgb": meteor.tint,
            }}
          />
        ))}
      </div>

      <header
        ref={headerRef}
        data-ui-overlay="true"
        className="absolute left-1/2 top-5 z-[3] flex w-[min(1220px,calc(100vw-28px))] -translate-x-1/2 items-center justify-center gap-6 max-[1080px]:flex-col max-[1080px]:items-stretch max-[720px]:top-3.5 max-[720px]:w-[calc(100vw-20px)] max-[720px]:gap-3.5"
      >
        <div className="grid w-[min(720px,100%)] min-w-[min(520px,52vw)] gap-3 max-[1080px]:w-full max-[1080px]:min-w-0">
          <label
            className="cluster-glass-panel rounded-[26px] px-3.5 pb-3.5 pt-3 max-[720px]:rounded-[20px] max-[720px]:p-3"
          >
            <span className="block text-[10px] font-bold uppercase tracking-[0.16em] text-[rgba(236,232,255,0.72)]">
              Search sectors
            </span>
            <div className="mt-2.5 flex min-h-[50px] items-center gap-3 max-[720px]:flex-wrap">
              <span
                className="rounded-full border border-[rgba(255,244,207,0.18)] bg-[rgba(255,250,226,0.08)] px-3 py-2 text-[10px] font-bold tracking-[0.18em] text-[rgba(255,248,226,0.92)]"
                aria-hidden="true"
              >
                STAR
              </span>
              <input
                className="min-w-0 flex-1 border-0 bg-transparent text-[0.98rem] text-[rgba(255,251,244,0.98)] outline-none placeholder:text-[rgba(246,240,229,0.42)] max-[720px]:order-1 max-[720px]:w-full"
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setViewMode("auto");
                }}
                placeholder="React, fitness, career..."
              />
              {q ? (
                <button
                  className="rounded-full border border-[rgba(255,245,214,0.14)] bg-[rgba(255,248,226,0.06)] px-3 py-2 text-sm text-[rgba(255,248,226,0.82)] transition hover:border-[rgba(255,248,226,0.2)] hover:bg-[rgba(255,248,226,0.1)] hover:text-[rgba(255,251,244,0.96)] max-[720px]:order-2"
                  onClick={() => {
                    setQ("");
                    setViewMode("auto");
                  }}
                  type="button"
                >
                  Clear
                </button>
              ) : (
                <span className="text-[0.82rem] text-[rgba(246,240,229,0.56)] max-[720px]:order-2">
                  Filter worlds
                </span>
              )}
            </div>
          </label>

          <div
            className="flex flex-wrap justify-end gap-2.5 max-[1080px]:justify-start"
            aria-label="Galaxy summary"
          >
            <span className="cluster-pill">
              {visibleMemories} visible memories
            </span>
            <span className="cluster-pill">
              {nodes.length} active worlds
            </span>
            <span className="cluster-pill">
              {totalMemories} total memories
            </span>
          </div>
        </div>
      </header>

      <div
        className={`absolute inset-0 z-[1] overflow-hidden ${
          isDragging ? "cursor-grabbing" : "cursor-grab"
        }`}
      >
        <div
          ref={legendRef}
          className="pointer-events-none absolute bottom-3.5 left-3.5 z-[2] flex flex-wrap gap-2.5 max-[720px]:right-2.5"
          aria-hidden="true"
        >
          <span className="cluster-pill max-[720px]:w-full max-[720px]:text-center">
            Drag to pan the galaxy
          </span>
          <span className="cluster-pill max-[720px]:w-full max-[720px]:text-center">
            Scroll or use +/- to zoom
          </span>
        </div>

        <div
          ref={zoomControlsRef}
          data-ui-overlay="true"
          className="absolute bottom-3.5 right-3.5 z-[2] flex items-center gap-2.5 max-[720px]:right-2.5"
        >
          <span className="cluster-pill">
            {Math.round(displayedZoomFactor * 100)}%
          </span>
          <div className="cluster-segmented-panel flex overflow-hidden rounded-full">
            <button
              className="min-w-11 border-0 bg-transparent px-3 py-2.5 text-lg text-[rgba(255,248,226,0.88)] transition hover:bg-[rgba(255,248,226,0.08)] hover:text-[rgba(255,251,244,0.98)]"
              onClick={() => nudgeZoom(-ZOOM_STEP)}
              type="button"
              aria-label="Zoom out"
            >
              -
            </button>
            <button
              className="border-x border-[rgba(255,236,190,0.1)] bg-transparent px-3 py-2.5 text-[0.74rem] font-bold uppercase tracking-[0.14em] text-[rgba(255,248,226,0.78)] transition hover:bg-[rgba(255,248,226,0.08)] hover:text-[rgba(255,251,244,0.98)]"
              onClick={resetView}
              type="button"
            >
              Reset
            </button>
            <button
              className="min-w-11 border-0 bg-transparent px-3 py-2.5 text-lg text-[rgba(255,248,226,0.88)] transition hover:bg-[rgba(255,248,226,0.08)] hover:text-[rgba(255,251,244,0.98)]"
              onClick={() => nudgeZoom(ZOOM_STEP)}
              type="button"
              aria-label="Zoom in"
            >
              +
            </button>
          </div>
        </div>

        <div
          className="absolute left-1/2 top-1/2 will-change-transform"
          style={{
            width: world.w,
            height: world.h,
            transform: `translate(calc(-50% + ${displayedPan.x}px), calc(-50% + ${displayedPan.y}px))`,
          }}
        >
          <div
            className="absolute inset-0 origin-center will-change-transform"
            style={{ transform: `scale(${displayedZoom})` }}
          >
            <div
              className="clusterGalaxyDisc"
              style={{
                left: world.centerX,
                top: world.centerY,
              }}
              aria-hidden="true"
            >
              <span className="clusterGalaxySigil" />
              <span className="clusterGalaxyGlow clusterGalaxyGlowA" />
              <span className="clusterGalaxyGlow clusterGalaxyGlowB" />
              <span className="clusterGalaxySpiral clusterGalaxySpiralA" />
              <span className="clusterGalaxySpiral clusterGalaxySpiralB" />
              <span className="clusterGalaxyDustRing clusterGalaxyDustRingA" />
              <span className="clusterGalaxyDustRing clusterGalaxyDustRingB" />
              <span className="clusterSparkle clusterSparkleA" />
              <span className="clusterSparkle clusterSparkleB" />
              <span className="clusterSparkle clusterSparkleC" />
              <span className="clusterGalaxyCore" />
            </div>

            {nodes.map((s, index) => {
              const p = layout.positions.get(s.id);
              const ring = RING[s.id] || "#7aa7ff";
              const accentRgb = mixHexToRgbString(ring, "#fff8ff", 0.18);
              const accentSoftRgb = mixHexToRgbString(ring, "#fff9f2", 0.3);
              const accentPopRgb = mixHexToRgbString(ring, "#ff78ea", 0.22);
              const accentSkyRgb = mixHexToRgbString(ring, "#9df0ff", 0.2);
              const accentBlushRgb = mixHexToRgbString(ring, "#ffd0f0", 0.32);
              const accentCreamRgb = mixHexToRgbString(ring, "#fff4bf", 0.32);
              const x = (p?.x ?? 0) + world.offsetX;
              const y = (p?.y ?? 0) + world.offsetY;
              const dx = x - world.centerX;
              const dy = y - world.centerY;
              const distance = Math.hypot(dx, dy);
              const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
              const ringTilt = `${index % 2 === 0 ? -18 : 16}deg`;
              const miniGalaxyStars = getMiniGalaxyStars(s.c, index);

              return (
                <div
                  key={s.id}
                  className="clusterNodeWrap"
                  style={{
                    left: x,
                    top: y,
                    "--accent-rgb": accentRgb,
                    "--accent-soft-rgb": accentSoftRgb,
                    "--accent-pop-rgb": accentPopRgb,
                    "--accent-sky-rgb": accentSkyRgb,
                    "--accent-blush-rgb": accentBlushRgb,
                    "--accent-cream-rgb": accentCreamRgb,
                    "--node-delay": `${index * 65}ms`,
                  }}
                >
                  <span
                    className="clusterNodeTrace"
                    style={{
                      width: Math.max(42, distance - s.dim * 0.5),
                      transform: `translate(-50%, -50%) rotate(${angle}deg)`,
                    }}
                  />

                  <button
                    className="absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 cursor-pointer flex-col items-center justify-start gap-3 overflow-visible border-0 bg-transparent p-0 text-center text-[var(--cluster-paper)] transition duration-200 hover:scale-[1.04] hover:saturate-[1.03] hover:brightness-[1.03] focus-visible:scale-[1.03] focus-visible:outline-none"
                    onClick={() => onOpen(s.id)}
                    type="button"
                    aria-label={`Open ${s.title} with ${s.c} memories`}
                    style={{
                      width: s.shellWidth,
                      height: s.shellHeight,
                      "--planet-size": `${s.dim}px`,
                      "--label-width": `${Math.max(156, s.dim + 34)}px`,
                      "--ring-tilt": ringTilt,
                    }}
                  >
                    <span
                      className="clusterNodePlanet"
                      style={{
                        width: s.dim,
                        height: s.dim,
                      }}
                    >
                      <span className="clusterNodeOrb">
                        <span className="clusterNodeAura" />
                        <span className="clusterNodeRing" />
                        <span className="clusterNodeTexture" />
                        <span className="clusterNodeStars">
                          {miniGalaxyStars.map((star, starIndex) => (
                            <span
                              key={`${s.id}-star-${starIndex}`}
                              className={`clusterNodeStar clusterNodeStar${star.kind[0].toUpperCase()}${star.kind.slice(1)}`}
                              style={{
                                left: `${star.x}%`,
                                top: `${star.y}%`,
                                width: `${star.size}px`,
                                height: `${star.size}px`,
                                opacity: star.opacity,
                                animationDelay: star.delay,
                                "--star-twist": star.twist,
                              }}
                            />
                          ))}
                        </span>
                        <span className="clusterNodeCore" />
                        <span className="clusterNodeShine" />
                        <span className="clusterNodeSparkle" />
                      </span>
                      <span className="clusterNodeOrbHighlight" />
                    </span>

                    <span className="cluster-label-plaque min-w-[var(--label-width)] max-w-[228px] rounded-[20px] px-4 py-3">
                      <span className="block text-[clamp(1.08rem,1.55vw,1.46rem)] font-semibold leading-[1.02] tracking-[-0.02em] text-[#fff8e5] [text-shadow:0_1px_10px_rgba(34,28,96,0.14)]">
                        {s.title}
                      </span>
                    </span>
                  </button>
                </div>
              );
            })}
          </div>

          {nodes.length === 0 && (
            <div className="pointer-events-none absolute inset-0 grid place-items-center">
              <div className="cluster-glass-panel w-[min(420px,calc(100vw-40px))] rounded-[28px] px-6 py-6 text-center">
                <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[rgba(246,240,229,0.78)]">
                  No matching worlds
                </span>
                <strong className="mt-3 block font-[var(--cluster-font-display)] text-[clamp(1.8rem,3vw,2.5rem)] leading-[1.02] tracking-[-0.04em] text-[var(--cluster-paper)]">
                  The galaxy is quiet for "{q.trim()}".
                </strong>
                <p className="mt-3 text-[var(--cluster-muted)]">
                  Try a broader subject name or clear the filter to see the full
                  spiral again.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
