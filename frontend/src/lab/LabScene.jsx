import Campus from "./Campus";
import { CameraRig } from "./SceneTools";
import { zones } from "./zones";

import { Canvas } from "@react-three/fiber";

import { Line } from "@react-three/drei";

import LabDeviceModel from "./LabDeviceModel";
import LabZone from "./LabZone";

import SimulationMarkers from "./SimulationMarkers";

// Render the virtual network scene
function Scene({
  nodes,
  links,
  selectedId,
  onSelect,
  simulation
}) {

  return (

    <>

      <ambientLight intensity={1.5} />

      <directionalLight
        position={[5, 10, 5]}
        intensity={2}
      />


      {/* Virtual lab floor */}

      <gridHelper
  args={[80, 80, "#235478", "#142b40"]}
  position={[0, -1, 0]}
/>

    
{/* University Server Room */}

<LabZone

  name="UNIVERSITY SERVER ROOM"

  position={[-18, -0.9, 6]}

  width={18}

  depth={16}

  color="#38bdf8"

/>


{/* Faculty of Computing */}

<LabZone

  name="FACULTY OF COMPUTING"

  position={[0, -0.9, 11]}

  width={16}

  depth={25}

  color="#20d99a"

/>


{/* Faculty of Engineering */}

<LabZone

  name="FACULTY OF ENGINEERING"

  position={[18, -0.9, 11]}

  width={16}

  depth={25}

  color="#a78bfa"

/>


      {/* Render topology connections */}

      
{/* Render dynamic topology connections */}

{links.map(link => {

  const source = nodes.find(

    node => node.id === link.source

  );

  const target = nodes.find(

    node => node.id === link.target

  );

  if (!source || !target) return null;


  // Check current virtual link availability

  const available =
    link.available !== false;


  // Check backbone reachability

  const reachable =

    source.networkReachable &&

    target.networkReachable;


  // Determine connection color

  const linkColor = !available

    ? "#ff647c"

    : !reachable

      ? "#fbbf24"

      : "#258eb7";


  return (

    <Line

      key={`${link.source}-${link.target}`}

      points={[
        source.position,
        target.position
      ]}

      color={linkColor}

      lineWidth={available ? 1.5 : 2.5}

      dashed={!available}

      dashSize={0.4}

      gapSize={0.25}

      transparent

      opacity={available ? 0.85 : 0.55}

    />

  );

})}



      {/* Render all virtual devices */}

      {nodes.map((device) => (

        <LabDeviceModel
          key={device.id}
          device={device}
          selected={selectedId === device.id}
          onSelect={onSelect}
        />

      ))}

    {/* Campus-wide simulated traffic */}

<SimulationMarkers
  key={simulation.epoch}
  nodes={nodes}
  links={links}
  simulation={simulation}
  size={0.15}
/>

    </>
  );
}

const logicalCenters = { Computing: [0,0,11], Engineering: [18,0,11],
  "Server Room": [-18,0,6], Core: [0,0,-9] };


export default function LabScene({

  nodes,

  links,

  selectedId,

  onSelect,

  zone,

  onZone,

  logical,

  cameras,

  reset,

  simulation

}) {

  const focus = logical

    ? logicalCenters[zone]

    : zones[zone]?.center;


  const center = !logical && focus

    ? [focus[0], 2.7, focus[2]]

    : focus;


  const offset = logical

    ? (

        focus
          ? [2, 26, 20]
          : [6, 56, 45]

      )

    : (

        focus
          ? [6, 12, 18]
          : [8, 33, 41]

      );


  return (

    <Canvas

      shadows="percentage"

      dpr={[1, 1.5]}

      frameloop={
        logical && simulation.running
          ? "always"
          : "demand"
      }

      camera={{
        position: [8, 33, 41],
        fov: 45,
        far: 350
      }}

      onPointerMissed={() => onSelect(null)}

    >

      <color
        attach="background"
        args={["#09192c"]}
      />


      {logical ? (

        <Scene

          nodes={nodes}

          links={links}

          selectedId={selectedId}

          onSelect={onSelect}

          simulation={simulation}

        />

      ) : (

        <Campus

          zone={zone}

          onZone={onZone}

        />

      )}


      <CameraRig

        scene={
          logical ? "logical" : "campus"
        }

        focus={zone}

        cameras={cameras}

        reset={reset}

        target={
          center ??
          (logical ? [0, 0, 3] : [0, 1, 0])
        }

        offset={offset}

      />

    </Canvas>

  );

}
