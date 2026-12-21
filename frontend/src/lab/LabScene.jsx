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
  simulation,
  markers,
  selectedLinkId,
  onLinkSelect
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


{/* Render dynamic network traffic connections */}


{/* Render interactive network traffic connections */}

{links.map(link => {

  const source = nodes.find(
    node => node.id === link.source
  );

  const target = nodes.find(
    node => node.id === link.target
  );

  if (!source || !target) return null;


  // Generate a unique network link ID

  const linkId =
    `${link.source}-${link.target}`;


  // Check whether this link is selected

  const isSelected =
    selectedLinkId === linkId;


  // Determine link availability

  const available =
    link.available !== false;


  // Determine core network reachability

  const reachable = Boolean(

    source.networkReachable &&

    target.networkReachable

  );


  // Determine network traffic color

  const linkColor = !available

    ? "#ff647c"

    : !reachable

      ? "#d97706"

      : link.trafficColor ?? "#20d99a";


  // Check network congestion

  const congested =
    link.trafficStatus === "congested";


  return (

    <group key={linkId}>

      {/* Wider transparent line for easier selection */}

      <Line

        points={[
          source.position,
          target.position
        ]}

        lineWidth={12}

        transparent

        opacity={0}

        depthWrite={false}

        onClick={event => {

          event.stopPropagation();

          onLinkSelect?.(linkId);

        }}

      />


      {/* Visible network connection */}

      <Line

        points={[
          source.position,
          target.position
        ]}

        color={linkColor}

        lineWidth={

          isSelected

            ? 4.5

            : !available

              ? 2.5

              : congested

                ? 3

                : 1.5

        }

        dashed={!available || !reachable}

        dashSize={0.4}

        gapSize={0.25}

        transparent

        opacity={
          isSelected
            ? 1
            : available
              ? 0.9
              : 0.55
        }

        onClick={event => {

          event.stopPropagation();

          onLinkSelect?.(linkId);

        }}

      />

    </group>

  );

})}



      {/* Render all virtual devices */}

      {nodes.map((device) => (

        <LabDeviceModel
          key={device.id}
          device={device}
          security={markers?.devices.get(device.id)}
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
  simulation,
  markers,
  selectedLinkId,
  onLinkSelect
}) {

  const point = logical && markers && nodes.find(d=>d.id===selectedId)?.position;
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
  markers={markers}
  nodes={nodes}
  links={links}
  selectedId={selectedId}
  onSelect={onSelect}
  simulation={simulation}
  selectedLinkId={selectedLinkId}
  onLinkSelect={onLinkSelect}
/>

      ) : (

        <Campus markers={markers}

          zone={zone}

          onZone={onZone}

        />

      )}


      <CameraRig

        scene={
          logical ? "logical" : "campus"
        }

        focus={point?selectedId:zone}

        cameras={cameras}

        reset={reset}

        target={
          (point || center) ??
          (logical ? [0, 0, 3] : [0, 1, 0])
        }

        offset={point?[3,6,10]:offset}

      />

    </Canvas>

  );

}
