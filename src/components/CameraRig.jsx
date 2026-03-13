// src/components/CameraRig.jsx
import React, { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";

/**
 * CameraRig
 * - Outside: camera sits back and always looks at the center (0,0,0)
 * - Inside: camera moves to the center and can "look around" (yaw/pitch)
 * - Auto-fit OUTSIDE distance when spacing grows so stars never leave screen
 *
 * ✅ NEW:
 * - Outside: user can drag to orbit around the sphere (grab-rotate feel)
 * - Inside: still uses your yaw/pitch look-around
 *
 * ✅ FIX:
 * - When dragging, do NOT lerp (camera chases moving target -> jitter)
 * - Only lerp when not dragging
 * - Only updateProjectionMatrix when FOV changes meaningfully
 */
export default function CameraRig({ mode, spacing = 1, setMode, onSelectNone }) {
  const { camera, gl } = useThree();

  // Smooth camera position targets (inside mode)
  const targetPos = useRef(new THREE.Vector3());
  const insidePos = useMemo(() => new THREE.Vector3(0, 0, 0), []);

  // Smooth FOV targets
  const targetFov = useRef(50);
  const lastAppliedFov = useRef(camera.fov);

  // Inside look controls (yaw/pitch)
  const yaw = useRef(0);
  const pitch = useRef(0);

  const isDragging = useRef(false);
  const last = useRef({ x: 0, y: 0 });

  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

  /* =========================================================
     OUTSIDE AUTO-FIT
     ========================================================= */
  const outsideBaseZ = 3.2;
  const outsideFov = 50;
  const sphereBaseRadius = 1.03;
  const outsideMargin = 0.55;

  const getOutsideZ = () => {
    const effectiveRadius = sphereBaseRadius * (spacing ?? 1);
    const fovRad = THREE.MathUtils.degToRad(outsideFov / 2);
    const fitZ = effectiveRadius / Math.tan(fovRad) + outsideMargin;
    return Math.max(outsideBaseZ, fitZ);
  };

  /* =========================================================
     Outside orbit angles
     ========================================================= */
  const outsideTheta = useRef(0);
  const outsidePhi = useRef(Math.PI / 2);
  const outsidePosTarget = useRef(new THREE.Vector3());

  /* =========================================================
     Keyboard mode switches
     ========================================================= */
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "ArrowUp") {
        onSelectNone?.();
        setMode("inside");
      }
      if (e.key === "ArrowDown" || e.key === "Escape") {
        onSelectNone?.();
        setMode("outside");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [setMode, onSelectNone]);

  /* =========================================================
     Camera safety
     ========================================================= */
  useEffect(() => {
    camera.near = 0.01;
    camera.far = 250;
    camera.updateProjectionMatrix();
  }, [camera]);

  /* =========================================================
     Update targets when mode/spacing changes
     ========================================================= */
  useEffect(() => {
    const inside = mode === "inside";

    if (inside) {
      targetPos.current.copy(insidePos);
      targetFov.current = 95;
    } else {
      targetPos.current.set(0, 0, getOutsideZ());
      targetFov.current = outsideFov;

      // reset inside look
      yaw.current = 0;
      pitch.current = 0;
    }
  }, [mode, spacing, insidePos]);

  useEffect(() => {
    if (mode !== "outside") return;
    targetPos.current.set(0, 0, getOutsideZ());
  }, [spacing, mode]);

  /* =========================================================
     Pointer controls (both modes)
     ========================================================= */
  useEffect(() => {
    const el = gl.domElement;

    const onPointerDown = (e) => {
      isDragging.current = true;
      last.current = { x: e.clientX, y: e.clientY };
    };

    const onPointerMove = (e) => {
      if (!isDragging.current) return;

      const dx = e.clientX - last.current.x;
      const dy = e.clientY - last.current.y;
      last.current = { x: e.clientX, y: e.clientY };

      const sensitivity = 0.005;

      if (mode === "inside") {
        yaw.current -= dx * sensitivity;
        pitch.current -= dy * sensitivity;
        pitch.current = clamp(
          pitch.current,
          -Math.PI / 2 + 0.05,
          Math.PI / 2 - 0.05
        );
      } else {
        outsideTheta.current -= dx * sensitivity;
        outsidePhi.current -= dy * sensitivity;
        outsidePhi.current = clamp(outsidePhi.current, 0.15, Math.PI - 0.15);
      }
    };

    const onPointerUp = () => {
      isDragging.current = false;
    };

    // Touch
    const onTouchStart = (e) => {
      if (!e.touches?.[0]) return;
      isDragging.current = true;
      last.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    };

    const onTouchMove = (e) => {
      if (!isDragging.current) return;
      if (!e.touches?.[0]) return;

      const dx = e.touches[0].clientX - last.current.x;
      const dy = e.touches[0].clientY - last.current.y;
      last.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };

      const sensitivity = 0.005;

      if (mode === "inside") {
        yaw.current -= dx * sensitivity;
        pitch.current -= dy * sensitivity;
        pitch.current = clamp(
          pitch.current,
          -Math.PI / 2 + 0.05,
          Math.PI / 2 - 0.05
        );
      } else {
        outsideTheta.current -= dx * sensitivity;
        outsidePhi.current -= dy * sensitivity;
        outsidePhi.current = clamp(outsidePhi.current, 0.15, Math.PI - 0.15);
      }
    };

    const onTouchEnd = () => {
      isDragging.current = false;
    };

    el.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);

    el.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: true });
    window.addEventListener("touchend", onTouchEnd);

    return () => {
      el.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);

      el.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
    };
  }, [gl, mode]);

  /* =========================================================
     Animate camera each frame
     ========================================================= */
  useFrame((_, dt) => {
    const t = 1 - Math.pow(0.001, dt);

    // Smooth FOV, but only apply matrix update when it actually changes
    camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov.current, t);
    if (Math.abs(camera.fov - lastAppliedFov.current) > 0.001) {
      camera.updateProjectionMatrix();
      lastAppliedFov.current = camera.fov;
    }

    if (mode === "outside") {
      const radius = getOutsideZ();

      outsidePosTarget.current.setFromSphericalCoords(
        radius,
        outsidePhi.current,
        outsideTheta.current
      );

      // ✅ KEY FIX:
      // while dragging, set directly (no chase / no jitter)
      if (isDragging.current) {
        camera.position.copy(outsidePosTarget.current);
      } else {
        camera.position.lerp(outsidePosTarget.current, t);
      }

      camera.lookAt(0, 0, 0);
      return;
    }

    // Inside: move to center smoothly
    camera.position.lerp(targetPos.current, t);

    // Inside: yaw/pitch look
    const dir = new THREE.Vector3(0, 0, -1);
    const q = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(pitch.current, yaw.current, 0, "YXZ")
    );
    dir.applyQuaternion(q);

    camera.lookAt(
      camera.position.x + dir.x,
      camera.position.y + dir.y,
      camera.position.z + dir.z
    );
  });

  return null;
}
