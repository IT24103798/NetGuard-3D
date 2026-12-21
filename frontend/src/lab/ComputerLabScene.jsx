import {levels} from "../services/deviceSecurity";
import {SecurityBadge} from "./SecurityOverlay";
import { useMemo, useRef, useLayoutEffect, memo } from "react";
import SceneLabel from "../components/SceneLabel";
import { Canvas, useFrame } from "@react-three/fiber";
import { Matrix4, Vector3, Color } from "three";

import {
  advanceTime,
  getMarkerCount,
  markerProgress
} from "./simulation.mjs";
import { Blocks, CameraRig } from "./SceneTools";

const room = [
  [[0,-0.3,4], [27,0.6,22], "#667e95"],
  [[0,2,-6.85], [27,4,0.3], "#93acbe"],
  [[0,2.6,-6.65], [11,2.25,0.1], "#23364d"],
  [[0,2.6,-6.57], [10.7,2,0.1], "#b2e9e8"],
  [[0,0.16,14.9], [27,0.32,0.2], "#344c67"],
];
for (const side of [-1,1]) {
  room.push([[13.4*side,0.65,4], [0.2,1.3,22], "#839db8"]);
  for (let z=-5; z<14; z+=4) {
    room.push([[13.4*side,1.6,z], [0.24,3.2,0.26], "#415874"]);
    if (z < 13) room.push([[13.4*side,3.15,z+2], [0.24,0.12,4], "#547190"]);
  }
}
for (let x=-12;x<=12;x+=3) room.push([[x,0.01,4],[0.024,0.02,21.8],"#4d6679"]);
for (let z=-4.5;z<15;z+=3) room.push([[0,0.01,z],[26.6,0.02,0.024],"#4d6679"]);

function furniture(nodes) {
  const parts = [];
  for (const device of nodes) {
    const [x,,z] = device.position;
    const box = (a,b,c,w,h,d,color) => parts.push([[x+a,b,z+c],[w,h,d],color,device.id]);
   const available =
  device.deviceAvailable ??
  (device.status === "online");

const reachable =
  device.networkReachable ?? available;

const light = device.responseBlock ? "#bf86ff" : !available

  ? "#ff647c"

  : !reachable

    ? "#fbbf24"

    : "#2cffb7";


const screenColor = device.responseBlock ? "#542587" : !available

  ? "#381925"

  : !reachable

    ? "#80551b"

    : "#187aa6";

    if (device.type === "Switch") {
      box(0,0.51,0,4.8,1,1.3,"#30445a");
      box(0,1.28,0,4.5,0.58,1.18,"#101c30");
      for (let port=0;port<40;port++) {
        box((port%20-9.5)*0.21,1.15+Math.floor(port/20)*0.23,0.61,0.15,0.105,0.08,light);
      }
      continue;
    }
    // Desk, steel legs and under-desk computer tower.
    box(0,0.94,0,2.54,0.12,1.36,"#dcb892");
    for (const side of [-1,1]) box(side*1.12,0.48,0,0.1,0.92,1.18,"#34485b");
    box(0.77,0.48,0.12,0.4,0.78,0.85,"#152337");
    box(0.77,0.68,0.56,0.23,0.04,0.03,light);
    // Display, bezel, stand, keyboard and mouse.
    box(0,1.04,-0.23,0.6,0.08,0.34,"#384655");
    box(0,1.25,-0.28,0.12,0.42,0.1,"#172436");
    box(0,1.65,-0.3,1.48,0.87,0.13,"#0c192d");
   box(
  0, 1.66, -0.222,
  1.35, 0.72, 0.03,
  screenColor
);
    box(0,1.35,-0.2,1.33,0.05,0.02,light);
    box(-0.1,1.055,0.35,0.95,0.08,0.32,"#23334a");
    for (let row=0;row<3;row++) box(-0.1,1.1,0.25+row*0.09,0.83,0.02,0.05,"#586b7b");
    box(0.65,1.07,0.35,0.17,0.12,0.26,"#142139");
    // Swivel chair.
    box(0,0.1,1.02,0.7,0.11,0.65,"#253349");
    box(0,0.4,1.02,0.13,0.62,0.13,"#17263b");
    box(0,0.65,1.02,0.86,0.15,0.8,"#124c61");
    box(0,1.02,1.39,0.84,0.84,0.12,"#135b72");
  }
  return parts;
}


function Cables({
  nodes,
  links,
  selectedId,
  simulation
}) {

  const dots = useRef(null);

  const simulationTime = useRef(0);

  const matrix = useMemo(
    () => new Matrix4(),
    []
  );

  const markerColor = useMemo(
    () => new Color(),
    []
  );


  // Preserve original cable paths
  const routes = useMemo(() => {

    const byId = new Map(
      nodes.map(node => [node.id, node])
    );

    return links.flatMap((link, index) => {

      const source = byId.get(link.source);

      const target = byId.get(link.target);

      if (!source || !target) return [];

      const [sx, , sz] = source.position;

      const [x, , z] = target.position;


      const start = new Vector3(

        sx + (index % 20 - 9.5) * 0.21,

        1.15 + Math.floor(index / 20) * 0.23,

        sz + 0.64

      );


      const end = new Vector3(

        x,

        2.12,

        z - 0.3

      );


      const available =
        link.available !== false;


      const reachable = Boolean(

        source.networkReachable &&

        target.networkReachable

      );


      return [{

        start,

        end,

        source: link.source,

        target: link.target,

        available,

        reachable,

        index

      }];

    });

  }, [nodes, links]);


  // Group cables by current network status
  const buffers = useMemo(() => {

    const groups = [

      [], // Normal connections

      [], // Selected connections

      [], // Disconnected connections

      []  // Unavailable connections

    ];


    routes.forEach(route => {

      let group = 0;

      if (!route.available) {

        group = 3;

      } else if (!route.reachable) {

        group = 2;

      } else if (

        selectedId === route.target ||

        selectedId === route.source

      ) {

        group = 1;

      }


      groups[group].push(

        ...route.start.toArray(),

        ...route.end.toArray()

      );

    });


    return groups.map(
      values => new Float32Array(values)
    );

  }, [routes, selectedId]);


  const colors = [

    "#89f1ff",

    "#00ffbf",

    "#fbbf24",

    "#ff647c"

  ];


  // Animate only available and core-reachable links
  const activeRoutes = useMemo(() =>

    routes.filter(route =>

      route.available && route.reachable

    ),

    [routes]

  );


  const markerCount = getMarkerCount(
    simulation.workload
  );

  const totalMarkers =
    activeRoutes.length * markerCount;


  // Update illustrative traffic markers
  useFrame((_, delta) => {

    simulationTime.current = advanceTime(

      simulationTime.current,

      delta,

      simulation

    );


    if (!simulation.visible || !dots.current) {

      return;

    }


    let markerIndex = 0;


    activeRoutes.forEach(route => {

      for (let lane = 0; lane < markerCount; lane++) {

        let progress = markerProgress(

          simulationTime.current,

          route.index,

          lane,

          simulation.workload

        );


        if (lane % 2 !== 0) {

          progress = 1 - progress;

        }


        matrix.makeTranslation(

          route.start.x +

            (route.end.x - route.start.x) * progress,

          route.start.y +

            (route.end.y - route.start.y) * progress,

          route.start.z +

            (route.end.z - route.start.z) * progress

        );


        dots.current.setMatrixAt(

          markerIndex,

          matrix

        );


        markerColor.set(

          lane % 2 === 0

            ? "#20d99a"

            : "#38bdf8"

        );


        dots.current.setColorAt(

          markerIndex,

          markerColor

        );


        markerIndex++;

      }

    });


    dots.current.instanceMatrix.needsUpdate = true;


    if (dots.current.instanceColor) {

      dots.current.instanceColor.needsUpdate = true;

    }

  });


  return (

    <>

      {buffers.map((positions, index) =>

        positions.length > 0 && (

          <lineSegments

            key={index + ":" + selectedId}

          >

            <bufferGeometry>

              <bufferAttribute

                attach="attributes-position"

                args={[positions, 3]}

              />

            </bufferGeometry>


            <lineBasicMaterial

              color={colors[index]}

              transparent

              opacity={index === 0 ? 0.35 : 0.9}

            />

          </lineSegments>

        )

      )}


      {simulation.visible && totalMarkers > 0 && (

        <instancedMesh

          key={totalMarkers}

          ref={dots}

          args={[null, null, totalMarkers]}

          frustumCulled={false}

        >

          <sphereGeometry

            args={[0.085, 8, 8]}

          />

          <meshBasicMaterial toneMapped={false} />

        </instancedMesh>

      )}

    </>

  );

}


// One instanced outline pass for the whole room, with floating counts only for findings.
const RoomSecurity=memo(function RoomSecurity({nodes,markers,selectedId}) {
  const ref=useRef();
  const visible=useMemo(()=>nodes.filter(n=>markers.devices.has(n.id)),[nodes,markers]);
  useLayoutEffect(()=>{
    const mesh=ref.current;
    const matrix=new Matrix4(),color=new Color();
    mesh.count=visible.length;
    visible.forEach((d,i)=>{
      const [x,,z]=d.position;
      matrix.makeRotationX(-Math.PI/2);
      matrix.elements[0]=d.type==="Switch"?2.6:1.2;
      matrix.setPosition(x,0.09,z);
      mesh.setMatrixAt(i,matrix);
      mesh.setColorAt(i,color.set(levels[markers.devices.get(d.id).level][0]));
    });
    mesh.instanceMatrix.needsUpdate=true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate=true;
    mesh.computeBoundingSphere();
  },[visible,markers]);
  return <>
    <instancedMesh ref={ref} args={[null,null,nodes.length]} raycast={()=>null}>
      <ringGeometry args={[0.88,1,32]}/>
      <meshStandardMaterial emissive="#111823" toneMapped={false}/>
    </instancedMesh>
    {visible.filter(d=>d.id!==selectedId && markers.devices.get(d.id).count>0).map(d=>
      <SceneLabel key={d.id} center position={[d.position[0],2.28,d.position[2]]}
        zIndexRange={[7,1]} style={{pointerEvents:"none"}}>
        <SecurityBadge state={markers.devices.get(d.id)}/>
      </SceneLabel>)}
  </>;
});

export default function ComputerLabScene({
  markers,
  nodes,
  links,
  selectedId,
  onSelect,
  cameras,
  reset,
  simulation
}) {
  const parts = useMemo(() => furniture(nodes), [nodes]);
  const selected = nodes.find(node => node.id === selectedId);
  const [x,,z] = selected?.position ?? [0,0,4];
  return (
    <Canvas shadows="percentage" frameloop={
  simulation.running && simulation.visible
    ? "always"
    : "demand"
} dpr={[1,1.5]} camera={{position:[5,25,30], fov:45, far:300}}
      onPointerMissed={() => onSelect(null)}>
      <color attach="background" args={["#0a1b2d"]} />
      <hemisphereLight args={["#e3f8ff","#98aac1",1.65]} />
      <directionalLight position={[6,22,10]} intensity={2.1} castShadow
        shadow-autoUpdate={false} shadow-needsUpdate={true}
      shadow-mapSize={[1024,1024]} shadow-camera-left={-19} shadow-camera-right={19}
        shadow-camera-bottom={-19} shadow-camera-top={19} shadow-bias={-0.0004} />
      <Blocks parts={room} />
      <Blocks parts={parts} onPick={onSelect} />
      {markers && <RoomSecurity nodes={nodes} markers={markers} selectedId={selectedId}/>}
     <Cables
  key={simulation.epoch}
  nodes={nodes}
  links={links}
  selectedId={selectedId}
  simulation={simulation}
/>
      {selected && <SceneLabel position={[x,2.65,z]} center style={{pointerEvents:"none"}}>
        <div className="lab-node-label">
          <strong>{selected.name}</strong>
          <small>{selected.ip} / VLAN {selected.vlan}</small>
          {selected.subnet_mask && <small>{selected.subnet_mask}</small>}
          <small>{selected.reason}</small>
          <SecurityBadge state={markers?.devices.get(selected.id)}/>
        </div>
      </SceneLabel>}
      {selected && <mesh rotation={[-Math.PI/2,0,0]} position={[x,0.05,z]}>
        <ringGeometry args={selected.type === "Switch" ? [2.5,2.65,40] : [1.3,1.43,40]} />
        <meshBasicMaterial color="#43ffca" />
      </mesh>}
      <CameraRig cameras={cameras} scene="computers" focus={selectedId ?? "room"}
        target={[x,selected ? 1.1 : 0,z]} offset={selected ? [2.1,3.7,5.5] : [5,26,30]} reset={reset} />
    </Canvas>
  );
}
