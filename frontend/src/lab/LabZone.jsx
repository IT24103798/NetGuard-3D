
import { useMemo } from "react";
import { SRGBColorSpace } from "three";
import { Line } from "@react-three/drei";


// Reusable 3D university network zone
export default function LabZone({

  name,

  position,

  width,

  depth,

  color

}) {

  const label = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 96;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = color;
    ctx.font = "bold 64px Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(name, 512, 48, 1000);
    return canvas;
  }, [name, color]);

  const x = width / 2;
  const z = depth / 2;

  return (

    <group position={position}>

      {/* Building platform */}

      <mesh>

        <boxGeometry
          args={[width, 0.15, depth]}
        />

        <meshStandardMaterial

          color={color}

          transparent

          opacity={0.15}

          roughness={0.8}

        />

      </mesh>


      {/* Glowing platform boundary */}

      <Line

        points={[

          [-x, 0.1, -z],

          [x, 0.1, -z],

          [x, 0.1, z],

          [-x, 0.1, z],

          [-x, 0.1, -z]

        ]}

        color={color}

        lineWidth={2}

        transparent

        opacity={0.8}

      />


      {/* University section name */}

      <mesh position={[0, 0.15, z - 1]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[Math.min(width - 1, 14), 1.3]} />
        <meshBasicMaterial transparent depthWrite={false} toneMapped={false}>
          <canvasTexture key={name + color} attach="map" args={[label]} colorSpace={SRGBColorSpace} />
        </meshBasicMaterial>
      </mesh>

    </group>

  );

}
