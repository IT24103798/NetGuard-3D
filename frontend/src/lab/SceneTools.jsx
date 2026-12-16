import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { CameraControls } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { Color, Object3D, Vector3 } from "three";
import "./Twin.css";

// Each part is [center, dimensions, color, optional inventory key].
export function Blocks({ parts, onPick, shadows = true }) {
  const ref = useRef();
  useLayoutEffect(() => {
    const mesh = ref.current;
    const transform = new Object3D();
    const paint = new Color();
    parts.forEach(([position, size, color], i) => {
      transform.position.fromArray(position);
      transform.scale.fromArray(size);
      transform.updateMatrix();
      mesh.setMatrixAt(i, transform.matrix);
      mesh.setColorAt(i, paint.set(color));
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [parts]);
  return (
    <instancedMesh ref={ref} args={[null, null, parts.length]} receiveShadow castShadow={shadows}
      onClick={onPick ? event => {
        if (event.delta > 4) return;
        const id = parts[event.instanceId]?.[3];
        if (id) {
          event.stopPropagation();
          onPick(id);
        }
      } : undefined}>
      <boxGeometry />
      <meshStandardMaterial roughness={0.76} />
    </instancedMesh>
  );
}

export function CameraRig({ cameras, scene, focus, target, offset, reset }) {
  const controls = useRef();
  const aspect = useThree(s => s.size.width / s.size.height);
  const [x, y, z] = target;
  const [dx, dy, dz] = offset;
  const initial = useRef(true);
  const lastReset = useRef(reset);
  useLayoutEffect(() => {
    const control = controls.current;
    const key = scene + "/" + focus;
    const saved = cameras.get(key);
    const scale = Math.max(1, 1.18 / aspect);
    const home = [x + dx * scale, y + dy * scale, z + dz * scale, x, y, z];
    const force = lastReset.current !== reset;
    const pose = !force && saved && Math.abs(saved.aspect - aspect) < 0.12 ? saved.pose : home;
    control.setLookAt(...pose, !initial.current && !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    initial.current = false;
    lastReset.current = reset;
    return () => {
      cameras.set(key, { aspect, pose: [
        ...control.getPosition(new Vector3()).toArray(),
        ...control.getTarget(new Vector3()).toArray(),
      ] });
    };
  }, [cameras, scene, focus, x, y, z, dx, dy, dz, reset, aspect]);
  return <CameraControls ref={controls} smoothTime={0.38} draggingSmoothTime={0.13}
    minDistance={3} maxDistance={185} maxPolarAngle={Math.PI * 0.48} />;
}

export function SceneFrame({ className, children, caption, tools, inspector }) {
  const frame = useRef(null);
  const [reset, setReset] = useState(0);
  const [full, setFull] = useState(false);
  const [fallback, setFallback] = useState(false);
  useEffect(() => {
    const sync = () => setFull(document.fullscreenElement === frame.current);
    const escape = e => { if (e.key === "Escape") setFallback(false); };
    document.addEventListener("fullscreenchange", sync);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("fullscreenchange", sync);
      document.removeEventListener("keydown", escape);
    };
  }, []);
  async function toggle() {
    if (fallback) return setFallback(false);
    if (full) return document.exitFullscreen();
    try { await frame.current.requestFullscreen(); }
    catch { setFallback(true); }
  }
  return (
    <div ref={frame} className={className + " twin-frame" + (fallback ? " twin-expanded" : "")}>
      {children(reset)}
      <div className="twin-tools">
        {tools}
        <button onClick={() => setReset(n => n + 1)}>Reset camera</button>
        <button onClick={toggle}>{full || fallback ? "Exit fullscreen" : "Fullscreen"}</button>
      </div>
      {(full || fallback) && inspector && <details className="twin-floating">
        <summary>Device details</summary>{inspector}
      </details>}
      <div className="twin-caption">{caption}</div>
    </div>
  );
}
