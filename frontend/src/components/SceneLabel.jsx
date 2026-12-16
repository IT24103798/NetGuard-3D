import { Html } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { useMemo } from "react";

// The event target can change after Canvas mounts. Keep a stable label parent
// so the same DOM node never moves between two React roots.
export default function SceneLabel(props) {
  const canvas = useThree(state => state.gl.domElement);
  const portal = useMemo(() => ({ current: canvas.parentElement }), [canvas]);
  return <Html {...props} portal={portal} />;
}
