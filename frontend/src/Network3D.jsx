
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, Html, Line } from "@react-three/drei";
import { useRef, useState } from "react";



function NetworkNode({
  name,
  position,
  color,
  status = "online",
  onSelect,
}) {
  const statusColor =
    status === "online" ? "#20d99a" : "#ff647c";

  return (
    <group position={position}>
      <mesh
        onClick={(event) => {
          event.stopPropagation();
          onSelect(name);
        }}
      >
        <boxGeometry args={[0.8, 0.45, 0.45]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={0.35}
          roughness={0.4}
          metalness={0.3}
        />
      </mesh>

      <mesh position={[0.43, 0.25, 0.25]}>
        <sphereGeometry args={[0.07, 16, 16]} />
        <meshBasicMaterial color={statusColor} />
      </mesh>

      <Html
        position={[0, 0.5, 0]}
        center
        distanceFactor={6}
        occlude={false}
      >
        <div
          onClick={(event) => {
            event.stopPropagation();
            onSelect(name);
          }}
          style={{
            color: "white",
            fontSize: "11px",
            fontWeight: "600",
            background: "#111827",
            padding: "3px 7px",
            borderRadius: "4px",
            whiteSpace: "nowrap",
            border: `1px solid ${color}`,
            cursor: "pointer",
          }}
        >
          {name}
        </div>
      </Html>
    </group>
  );
}





function DataPacket({ start, end, color, speed = 0.5 }) {
  const packetRef = useRef();

  useFrame(({ clock }) => {
    const t = (clock.getElapsedTime() * speed) % 1;

    packetRef.current.position.set(
      start[0] + (end[0] - start[0]) * t,
      start[1] + (end[1] - start[1]) * t,
      start[2] + (end[2] - start[2]) * t
    );
  });

  return (
    <mesh ref={packetRef}>
      <sphereGeometry args={[0.07, 16, 16]} />
      <meshBasicMaterial color={color} />
    </mesh>
  );
}


function AnimatedConnection({ points, color }) {
  const lineRef = useRef();

  useFrame(({ clock }) => {
    if (lineRef.current?.material) {
      lineRef.current.material.opacity =
        0.5 + Math.sin(clock.elapsedTime * 2) * 0.3;
    }
  });

  return (
    <Line
      ref={lineRef}
      points={points}
      color={color}
      lineWidth={2}
      transparent
      opacity={0.8}
    />
  );
}


function NetworkScene({ onSelect }) {
  return (
    <>
      <ambientLight intensity={1.5} />
      <pointLight position={[5, 5, 5]} intensity={2} />

      {/* Network connections */}
      
{/* Animated Network Connections */}

<AnimatedConnection
  points={[[0, 1.5, 0], [0, 0.5, 0]]}
  color="#00d9ff"
/>

<AnimatedConnection
  points={[[0, 0.5, 0], [-1.5, -1, 0]]}
  color="#20d99a"
/>

<AnimatedConnection
  points={[[0, 0.5, 0], [1.5, -1, 0]]}
  color="#ff647c"
/>

    
{/* Animated Data Packets */}

<DataPacket
  start={[0, 1.8, 0]}
  end={[0, 0.5, 0]}
  color="#00d9ff"
  speed={0.5}
/>

<DataPacket
  start={[0, 0.5, 0]}
  end={[-1.5, -1, 0]}
  color="#20d99a"
  speed={0.4}
/>

<DataPacket
  start={[0, 0.5, 0]}
  end={[1.5, -1, 0]}
  color="#ff647c"
  speed={0.4}
/>



      
{/* Network Devices */}

<NetworkNode
  name="ROUTER"
  position={[0, 1.5, 0]}
  color="#00d9ff"
  status="online"
  onSelect={onSelect}
/>

<NetworkNode
  name="SWITCH"
  position={[0, 0.5, 0]}
  color="#00d9ff"
  status="online"
  onSelect={onSelect}
/>

<NetworkNode
  name="PC-A"
  position={[-1.5, -1, 0]}
  color="#20d99a"
  status="online"
  onSelect={onSelect}
/>

<NetworkNode
  name="PC-B"
  position={[1.5, -1, 0]}
  color="#ff647c"
  status="offline"
  onSelect={onSelect}
/>

     

      <OrbitControls enableZoom={true} />
    </>
  );
}



export default function Network3D() {
  const [selectedDevice, setSelectedDevice] = useState(null);

  const devices = {
    ROUTER: {
      type: "Network Router",
      ip: "Not configured",
      status: "Online",
    },
    SWITCH: {
      type: "Network Switch",
      ip: "Not configured",
      status: "Online",
    },
    "PC-A": {
      type: "End Device",
      ip: "Not configured",
      status: "Online",
    },
    "PC-B": {
      type: "End Device",
      ip: "Not configured",
      status: "Offline",
    },
  };

  const device = selectedDevice
    ? devices[selectedDevice]
    : null;

  return (
    <div
      className="network-3d"
      style={{ position: "relative" }}
    >
      <Canvas camera={{ position: [0, 0, 8], fov: 50 }}>
        <NetworkScene onSelect={setSelectedDevice} />
      </Canvas>

      {device && (
        <div
          style={{
            position: "absolute",
            top: "15px",
            right: "15px",
            width: "190px",
            background: "#111827",
            color: "white",
            padding: "15px",
            borderRadius: "10px",
            border: "1px solid #00d9ff",
            zIndex: 10,
            fontSize: "12px",
          }}
        >
          <button
            onClick={() => setSelectedDevice(null)}
            style={{
              float: "right",
              background: "transparent",
              color: "white",
              border: "none",
              cursor: "pointer",
              fontSize: "16px",
            }}
          >
            ✕
          </button>

          <h3>{selectedDevice}</h3>

          <p>Type: {device.type}</p>

          <p>IP Address: {device.ip}</p>

          <p>
            Status:{" "}
            <span
              style={{
                color:
                  device.status === "Online"
                    ? "#20d99a"
                    : "#ff647c",
              }}
            >
              {device.status}
            </span>
          </p>
        </div>
      )}
    </div>
  );
}
