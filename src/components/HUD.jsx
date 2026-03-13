import React, { useState, useRef, useCallback } from "react";

import FastRewindIcon from "@mui/icons-material/FastRewind";
import FastForwardIcon from "@mui/icons-material/FastForward";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import PauseIcon from "@mui/icons-material/Pause";
import ZoomInIcon from "@mui/icons-material/ZoomIn";
import ZoomOutIcon from "@mui/icons-material/ZoomOut";
import OpenWithIcon from "@mui/icons-material/OpenWith";

/* Base panel size */
const BASE_W = 230;
const BASE_H = 170;

/* Minimum font size */
const MIN_FONT = 8;

export default function HUD({
  mode,
  speed,
  setSpeed,
  spacing,
  setSpacing,
  onEnter,
  onExit,
  title,
  onBack,
  backLabel = "← Cluster Galaxy",
}) {
  const inside = mode === "inside";

  const [pos, setPos] = useState({ x: 18, y: 18 });
  const [size, setSize] = useState({ w: BASE_W, h: BASE_H });

  const hudRef = useRef(null);
  const dragOffset = useRef({ x: 0, y: 0 });
  const resizeStart = useRef(null);

  /* =============================
     Scale logic
  ============================= */

  const rawScale = Math.min(size.w / BASE_W, size.h / BASE_H);
  const minScale = MIN_FONT / 11;

  const scale = Math.max(rawScale, minScale);

  const MIN_W = Math.round(BASE_W * minScale);
  const MIN_H = Math.round(BASE_H * minScale);

  const r = (base) => base * scale;
  const px = (base) => `${r(base)}px`;

  const iconPx = r(14);
  const stackControls = size.w < 165;

  /* =============================
     Drag panel
  ============================= */

  const onDragMouseDown = useCallback(
    (e) => {
      e.preventDefault();

      dragOffset.current = {
        x: e.clientX - pos.x,
        y: e.clientY - pos.y,
      };

      const onMove = (e) => {
        setPos({
          x: Math.max(0, e.clientX - dragOffset.current.x),
          y: Math.max(0, e.clientY - dragOffset.current.y),
        });
      };

      const onUp = () => {
        window.removeEventListener("mousemove", onMove);
        window.removeEventListener("mouseup", onUp);
      };

      window.addEventListener("mousemove", onMove);
      window.addEventListener("mouseup", onUp);
    },
    [pos]
  );

  /* =============================
     Resize panel
  ============================= */

  const onResizeMouseDown = useCallback(
    (e) => {
      e.preventDefault();
      e.stopPropagation();

      resizeStart.current = {
        x: e.clientX,
        y: e.clientY,
        w: size.w,
        h: size.h,
      };

      const onMove = (e) => {
        setSize({
          w: Math.max(
            MIN_W,
            resizeStart.current.w + (e.clientX - resizeStart.current.x)
          ),
          h: Math.max(
            MIN_H,
            resizeStart.current.h + (e.clientY - resizeStart.current.y)
          ),
        });
      };

      const onUp = () => {
        window.removeEventListener("mousemove", onMove);
        window.removeEventListener("mouseup", onUp);
        resizeStart.current = null;
      };

      window.addEventListener("mousemove", onMove);
      window.addEventListener("mouseup", onUp);
    },
    [size, MIN_W, MIN_H]
  );

  /* =============================
     Styles
  ============================= */

  const btnStyle = {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    width: px(26),
    height: px(26),
    padding: 0,
    borderRadius: px(6),
    background: "rgba(255,255,255,0.08)",
    border: "1px solid rgba(255,255,255,0.12)",
    color: "rgba(255,255,255,0.85)",
    cursor: "pointer",
    flexShrink: 0,
  };

  const rowStyle = {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    fontSize: px(11),
    marginBottom: px(3),
    lineHeight: 1.3,
  };

  /* =============================
     Render
  ============================= */

  return (
    <div
      ref={hudRef}
      style={{
        position: "fixed",
        left: pos.x,
        top: pos.y,
        width: size.w,
        height: size.h,
        zIndex: 9999,
        pointerEvents: "auto",

        background: "rgba(255,255,255,0.06)",
        backdropFilter: "blur(18px)",
        WebkitBackdropFilter: "blur(18px)",
        border: "1px solid rgba(255,255,255,0.15)",
        borderRadius: px(14),

        boxShadow: "0 8px 32px rgba(0,0,0,0.4)",

        padding: `${px(10)} ${px(12)}`,
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",

        color: "rgba(255,255,255,0.85)",
      }}
    >
      {(onBack || title) && (
        <div style={{ ...rowStyle, marginBottom: px(6) }}>
          {onBack ? (
            <button
              onClick={onBack}
              type="button"
              style={{
                ...btnStyle,
                width: "auto",
                padding: `0 ${px(6)}`,
                fontSize: px(9),
              }}
            >
              {backLabel}
            </button>
          ) : (
            <div />
          )}

          {title && (
            <div style={{ fontSize: px(10), opacity: 0.7 }}>{title}</div>
          )}
        </div>
      )}

      <div style={rowStyle}>
        <span style={{ opacity: 0.55 }}>Mode</span>
        <span style={{ fontWeight: 500 }}>
          {inside ? "Inside" : "Outside"}
        </span>
      </div>

      <div style={rowStyle}>
        <span style={{ opacity: 0.55 }}>Rotation speed</span>
        <span style={{ fontWeight: 500 }}>{speed.toFixed(2)}</span>
      </div>

      <div style={rowStyle}>
        <span style={{ opacity: 0.55 }}>Star spacing</span>
        <span style={{ fontWeight: 500 }}>{spacing.toFixed(2)}</span>
      </div>

      <input
        type="range"
        min="0"
        max="2"
        step="0.01"
        value={spacing}
        onChange={(e) => setSpacing(parseFloat(e.target.value))}
        style={{
          width: "100%",
          margin: `${px(4)} 0`,
          accentColor: "#4ade80",
          height: px(3),
        }}
      />

      <div
        style={{
          display: "flex",
          flexDirection: stackControls ? "column" : "row",
          justifyContent: "space-between",
          width: "100%",
          gap: px(5),
          marginTop: px(6),
        }}
      >
        <div
          style={{
            display: "flex",
            gap: px(4),
            justifyContent: stackControls ? "center" : "flex-start",
          }}
        >
          <button
            style={btnStyle}
            onClick={() => setSpeed((s) => Math.max(s - 0.3, -1))}
          >
            <FastRewindIcon sx={{ fontSize: iconPx }} />
          </button>

          <button
            style={btnStyle}
            onClick={() => setSpeed((s) => (s === 0 ? 0.25 : 0))}
          >
            {speed === 0 ? (
              <PlayArrowIcon sx={{ fontSize: iconPx }} />
            ) : (
              <PauseIcon sx={{ fontSize: iconPx }} />
            )}
          </button>

          <button
            style={btnStyle}
            onClick={() => setSpeed((s) => Math.min(s + 0.3, 2))}
          >
            <FastForwardIcon sx={{ fontSize: iconPx }} />
          </button>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: stackControls ? "center" : "flex-end",
          }}
        >
          {!inside ? (
            <button style={btnStyle} onClick={onEnter}>
              <ZoomInIcon sx={{ fontSize: iconPx }} />
            </button>
          ) : (
            <button style={btnStyle} onClick={onExit}>
              <ZoomOutIcon sx={{ fontSize: iconPx }} />
            </button>
          )}
        </div>
      </div>

      <div
        style={{
          marginTop: px(5),
          opacity: 0.35,
          fontSize: px(9),
        }}
      >
        Keyboard: ↑ enter · ↓ exit · Esc exit
      </div>

      <div
        style={{
          marginTop: "auto",
          paddingTop: px(5),
          borderTop: "1px solid rgba(255,255,255,0.1)",
          display: "flex",
          justifyContent: "space-between",
        }}
      >
        <div
          onMouseDown={onDragMouseDown}
          style={{ cursor: "grab", opacity: 0.4 }}
        >
          <OpenWithIcon sx={{ fontSize: iconPx }} />
        </div>

        <div
          onMouseDown={onResizeMouseDown}
          style={{ cursor: "nwse-resize", opacity: 0.4 }}
        >
          ⤡
        </div>
      </div>
    </div>
  );
}