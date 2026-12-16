import SceneLabel from "./components/SceneLabel";

import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, Line } from "@react-three/drei";
import { useRef, useState } from "react";


// ==========================================
// Device status colors
// ==========================================

function getStatusColor(status) {

  switch (status) {

    case "online":
      return "#20d99a";

    case "unreachable":
      return "#ff647c";

    default:
      return "#fbbf24";
  }
}

// Create different 3D models based on device type
function DeviceModel({ type, color }) {

  const deviceType = type?.toLowerCase() ?? "";

  const material = (
    <meshStandardMaterial
      color={color}
      emissive={color}
      emissiveIntensity={0.25}
      roughness={0.4}
      metalness={0.3}
    />
  );

  // Workstation model
  if (deviceType.includes("workstation")) {

    return (
      <group>

        {/* Monitor */}
        <mesh position={[0, 0.2, 0]}>
          <boxGeometry args={[0.9, 0.6, 0.12]} />
          {material}
        </mesh>

        {/* Screen */}
        <mesh position={[0, 0.2, 0.07]}>
          <boxGeometry args={[0.75, 0.45, 0.02]} />
          <meshStandardMaterial color="#0f172a" />
        </mesh>

        {/* Monitor stand */}
        <mesh position={[0, -0.2, 0]}>
          <boxGeometry args={[0.12, 0.3, 0.12]} />
          {material}
        </mesh>

        {/* Monitor base */}
        <mesh position={[0, -0.38, 0]}>
          <boxGeometry args={[0.5, 0.08, 0.3]} />
          {material}
        </mesh>

      </group>
    );
  }

  // Network interface model
  if (deviceType.includes("interface")) {

    return (
      <group>

        <mesh>
          <cylinderGeometry args={[0.4, 0.4, 0.18, 32]} />
          {material}
        </mesh>

        {/* Antenna */}
        <mesh position={[0, 0.3, 0]}>
          <cylinderGeometry args={[0.04, 0.04, 0.5, 16]} />
          {material}
        </mesh>

      </group>
    );
  }

  // Router model
  if (deviceType.includes("router")) {

    return (
      <group>

        <mesh>
          <boxGeometry args={[1, 0.25, 0.6]} />
          {material}
        </mesh>

        {/* Left antenna */}
        <mesh position={[-0.4, 0.4, -0.2]}>
          <cylinderGeometry args={[0.035, 0.035, 0.6, 12]} />
          {material}
        </mesh>

        {/* Right antenna */}
        <mesh position={[0.4, 0.4, -0.2]}>
          <cylinderGeometry args={[0.035, 0.035, 0.6, 12]} />
          {material}
        </mesh>

      </group>
    );
  }

  // Server model
  if (deviceType.includes("server")) {

    return (
      <group>
        <mesh>
          <boxGeometry args={[0.55, 1.1, 0.6]} />
          {material}
        </mesh>
      </group>
    );
  }

  // Default device model
  return (
    <mesh>
      <boxGeometry args={[0.8, 0.45, 0.45]} />
      {material}
    </mesh>
  );
}

// ==========================================
// Individual 3D network device
// ==========================================

function NetworkNode({
  node,
  device,
  selected,
  onSelect
}) {

  const status = device?.status ?? "unknown";

  const color = getStatusColor(status);


  return (

    <group position={node.position}>

      {/* Main device model */}

      <group
      scale={selected ? 1.15 : 1}
      onClick={(event) => {
      event.stopPropagation();
      onSelect(node.id);
      }}
      >
      <DeviceModel
      type={node.type}
      color={color}
      />
      </group>


      {/* Device status indicator */}

      <mesh position={[0.4, 0.25, 0.25]}>

        <sphereGeometry args={[0.07, 16, 16]} />

        <meshBasicMaterial color={color} />

      </mesh>


      {/* Device name label */}

      <SceneLabel
      position={[0, 0.9, 0]}
      center
      occlude={false}
      zIndexRange={[5, 0]}
      >

        <button

          onClick={() => onSelect(node.id)}

          style={{
  color: "#ffffff",
  fontSize: "12px",
  fontWeight: "600",
  background: "#111827",
  padding: "6px 10px",
  borderRadius: "6px",
  whiteSpace: "nowrap",
  border: `1px solid ${color}`,
  cursor: "pointer",
  boxShadow: `0 0 8px ${color}33`
}}

        >

          {node.name}

        </button>

      </SceneLabel>

    </group>
  );
}


// ==========================================
// Illustrative data packet animation
// Not an actual captured network packet
// ==========================================

function DataPacket({
  start,
  end,
  color,
  speed = 0.5
}) {

  const packetRef = useRef();


  useFrame(({ clock }) => {

    if (!packetRef.current) return;

    const t = (clock.getElapsedTime() * speed) % 1;

    packetRef.current.position.set(

      start[0] + (end[0] - start[0]) * t,

      start[1] + (end[1] - start[1]) * t,

      start[2] + (end[2] - start[2]) * t

    );

  });


  return (

    <mesh ref={packetRef}>

      <sphereGeometry args={[0.08, 16, 16]} />

      <meshBasicMaterial color={color} />

    </mesh>

  );
}


// ==========================================
// Animated connection between two nodes
// ==========================================

function AnimatedConnection({
  points,
  color
}) {

  const lineRef = useRef();


  useFrame(({ clock }) => {

    if (lineRef.current?.material) {

      lineRef.current.material.opacity =
        0.6 + Math.sin(clock.elapsedTime * 2) * 0.2;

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


// ==========================================
// Dynamic network scene
// ==========================================

function NetworkScene({
  nodes,
  links,
  devices,
  selectedDeviceId,
  onSelect,
  connected
}) {

  // Find topology nodes by ID
  const nodeMap = new Map(
    nodes.map((node) => [node.id, node])
  );


  // Find device measurements by ID
  const deviceMap = new Map(
    devices.map((device) => [
      device.device_id,
      device
    ])
  );


  // Calculate the center of the topology
  const center = nodes.reduce(

    (result, node) => [

      result[0] + node.position[0] / nodes.length,

      result[1] + node.position[1] / nodes.length,

      result[2] + node.position[2] / nodes.length

    ],

    [0, 0, 0]
  );


  return (

    <>

      {/* Scene lighting */}

      <ambientLight intensity={1.5} />

      <pointLight
        position={[5, 5, 5]}
        intensity={2}
      />


      {/* Center the complete network */}

      <group
        position={[
          -center[0],
          -center[1],
          -center[2]
        ]}
      >


        {/* Dynamic network connections */}

        {links.map((link) => {

          const source = nodeMap.get(link.source);

          const target = nodeMap.get(link.target);


          // Ignore invalid links
          if (!source || !target) return null;


          const sourceDevice = deviceMap.get(source.id);

          const targetDevice = deviceMap.get(target.id);


          const bothOnline =
            sourceDevice?.status === "online" &&
            targetDevice?.status === "online";


          const color = bothOnline
            ? "#00d9ff"
            : "#64748b";


          return (

            <group
              key={`${link.source}-${link.target}`}
            >

              <AnimatedConnection

                points={[
                  source.position,
                  target.position
                ]}

                color={color}

              />


              {/* Illustrative animation only */}

              {connected && bothOnline && (

                <DataPacket

                  start={source.position}

                  end={target.position}

                  color={color}

                  speed={0.4}

                />

              )}

            </group>

          );

        })}


        {/* Dynamic network devices */}

        {nodes.map((node) => (

          <NetworkNode

            key={node.id}

            node={node}

            device={deviceMap.get(node.id)}

            selected={selectedDeviceId === node.id}

            onSelect={onSelect}

          />

        ))}

      </group>


      {/* Camera controls */}

      <OrbitControls
  enableZoom={true}
  enableRotate={true}
  enablePan={true}
  enableDamping={true}
  dampingFactor={0.08}
  minDistance={3}
  maxDistance={25}
  rotateSpeed={0.7}
  zoomSpeed={0.8}
/>

    </>

  );
}


// ==========================================
// Main 3D network component
// ==========================================

export default function Network3D({

  nodes = [],

  links = [],

  devices = [],

  connected = false

}) {

  const [
    selectedDeviceId,
    setSelectedDeviceId
  ] = useState(null);


  // Always use the latest device measurement

  const device = devices.find(

    (item) => item.device_id === selectedDeviceId

  );


  const selectedNode = nodes.find(

    (node) => node.id === selectedDeviceId

  );


  // Handle empty topology

  if (nodes.length === 0) {

    return (

      <div
        style={{
          height: "100%",
          display: "grid",
          placeItems: "center",
          color: "#94a3b8"
        }}
      >

        No topology data available

      </div>

    );

  }


  return (

    <div
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        minHeight: "350px"
      }}
    >


      {/* Interactive 3D canvas */}

      <Canvas

        camera={{
          position: [0, 3, 10],
          fov: 50
        }}

        onPointerMissed={() =>
          setSelectedDeviceId(null)
        }

      >

        <NetworkScene

          nodes={nodes}

          links={links}

          devices={devices}

          selectedDeviceId={selectedDeviceId}

          onSelect={setSelectedDeviceId}

          connected={connected}

        />

      </Canvas>


      {/* Status legend */}

      <div
        style={{
          position: "absolute",
          bottom: "12px",
          left: "12px",
          background: "#111827",
          padding: "10px",
          borderRadius: "6px",
          fontSize: "11px",
          color: "white",
          pointerEvents: "none"
        }}
      >

        <div style={{ color: "#20d99a" }}>
          ● Online
        </div>

        <div style={{ color: "#ff647c" }}>
          ● Unreachable
        </div>

        <div style={{ color: "#fbbf24" }}>
          ● Unknown
        </div>

        <div
          style={{
            color: "#94a3b8",
            marginTop: "6px"
          }}
        >
          Packet animation: Illustrative
        </div>

        {!connected && (
          <div style={{ color: "#fbbf24" }}>
            Backend disconnected — stale data
          </div>
        )}

      </div>


      {/* Selected device details */}

      {selectedNode && (

        <div

          style={{
  position: "absolute",
  top: "15px",
  right: "15px",
  width: "200px",
  maxWidth: "80%",
  background: "rgba(17, 24, 39, 0.96)",
  backdropFilter: "blur(8px)",
  color: "white",
  padding: "15px",
  borderRadius: "10px",
  border: "1px solid #00d9ff",
  boxShadow: "0 4px 20px rgba(0, 0, 0, 0.3)",
  zIndex: 20,
  fontSize: "12px",
  lineHeight: "1.6",
  overflowWrap: "anywhere"
}}

        >


          {/* Close details button */}

          <button

            onClick={() => setSelectedDeviceId(null)}

            aria-label="Close device details"

            style={{
              float: "right",
              background: "transparent",
              color: "white",
              border: "none",
              cursor: "pointer",
              fontSize: "16px"
            }}

          >

            ✕

          </button>


          <h3>{selectedNode.name}</h3>


          <p>
            Device ID: {selectedNode.id}
          </p>


          <p>
            Type: {selectedNode.type}
          </p>


          <p>
            IP Address: {device?.ip ?? "N/A"}
          </p>


          <p>

            Status:{" "}

            <span

              style={{
                color: getStatusColor(device?.status)
              }}

            >

              {(device?.status ?? "unknown")
                .toUpperCase()}

            </span>

          </p>


          <p>

            Latency:{" "}

            {device?.latency_ms != null
              ? `${device.latency_ms} ms`
              : "N/A"}

          </p>


          <p>

            Last Checked:{" "}

            {device?.checked_at

              ? new Date(device.checked_at)
                  .toLocaleString()

              : "N/A"}

          </p>


          <p>

            Data Source:{" "}

            <span style={{ color: "#fbbf24" }}>

              {(device?.source ?? "unknown")
                .toUpperCase()}

            </span>

          </p>


          {device?.reason && (

            <p>
              Reason: {device.reason}
            </p>

          )}


          {!connected && (

            <p style={{ color: "#fbbf24" }}>

              Warning: Displayed data may be outdated.

            </p>

          )}

        </div>

      )}

    </div>

  );
}
