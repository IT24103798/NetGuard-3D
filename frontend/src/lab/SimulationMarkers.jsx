
import { useMemo, useRef } from "react";

import { useFrame } from "@react-three/fiber";

import {

  getMarkerCount,
  markerProgress
} from "./simulation.mjs";


// Individual illustrative traffic marker
function MovingMarker({
  start,
  end,
  clock,
  index,
  lane,
  simulation,
  size
}) {

  const marker = useRef(null);

  const color =
    lane % 2 === 0
      ? "#20d99a"
      : "#38bdf8";


  useFrame(() => {

    if (!marker.current) return;

    let progress = markerProgress(

      clock.current,

      index,

      lane,

      simulation.workload

    );

    // Reverse direction for alternate markers
    if (lane % 2 !== 0) {

      progress = 1 - progress;

    }

    marker.current.position.set(

      start[0] +
        (end[0] - start[0]) * progress,

      start[1] +
        (end[1] - start[1]) * progress,

      start[2] +
        (end[2] - start[2]) * progress

    );

  });


  return (

    <group ref={marker} position={start}>

      {/* Marker core */}

      <mesh>

        <sphereGeometry
          args={[size, 12, 12]}
        />

        <meshBasicMaterial
          color={color}
          toneMapped={false}
        />

      </mesh>


      {/* Glowing inner layer */}

      <mesh>

        <sphereGeometry
          args={[size * 1.8, 12, 12]}
        />

        <meshBasicMaterial
          color={color}
          transparent
          opacity={0.25}
          depthWrite={false}
          toneMapped={false}
        />

      </mesh>


      {/* Glowing outer layer */}

      <mesh>

        <sphereGeometry
          args={[size * 2.8, 12, 12]}
        />

        <meshBasicMaterial
          color={color}
          transparent
          opacity={0.08}
          depthWrite={false}
          toneMapped={false}
        />

      </mesh>

    </group>

  );

}


// Campus-wide illustrative traffic animation
export default function SimulationMarkers({

  nodes = [],

  links = [],

  simulation,

  size = 0.15

}) {

  // Interpolate between shared samples without accumulating a second timeline.
  const clock = useRef(simulation.time);
  const sample = useRef(simulation.time);
  useFrame((_, delta) => {
    if (sample.current !== simulation.time || !simulation.running) {
      sample.current = simulation.time;
      clock.current = simulation.time;
    } else {
      clock.current = Math.min(clock.current + delta * simulation.speed,
        simulation.time + 0.25 * simulation.speed);
    }
  }, -1);

  const nodeMap = useMemo(() => {

    return new Map(

      nodes.map(node => [
        node.id,
        node
      ])

    );

  }, [nodes]);


  // Only animate available, core-reachable links
  const activeLinks = useMemo(() => {

    return links.filter(link => {

      const source = nodeMap.get(link.source);

      const target = nodeMap.get(link.target);

      return Boolean(

        link.available && link.demandScale !== 0 &&

        source?.deviceAvailable &&

        target?.deviceAvailable &&

        source?.networkReachable &&

        target?.networkReachable

      );

    });

  }, [links, nodeMap]);


  const markerCount = getMarkerCount(

    simulation.workload

  );


  if (!simulation.visible) {

    return null;

  }


  return (

    <>

      {activeLinks.map((link, index) => {

        const source = nodeMap.get(link.source);

        const target = nodeMap.get(link.target);

        if (!source?.position || !target?.position) {

          return null;

        }

        return Array.from(

          { length: markerCount },

          (_, lane) => (

            <MovingMarker

              key={
                `${link.source}-${link.target}-${lane}`
              }

              start={source.position}

              end={target.position}

              clock={clock}

              index={index}

              lane={lane}

              simulation={simulation}

              size={size}

            />

          )

        );

      })}

    </>

  );

}
