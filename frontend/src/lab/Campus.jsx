import {SecurityBadge} from "./SecurityOverlay";
import SceneLabel from "../components/SceneLabel";

import { Blocks } from "./SceneTools";
import { zones } from "./zones";

const grounds = [];
const buildings = [];
const addGround = (p, s, c) => grounds.push([p, s, c]);
addGround([0, -0.65, 0], [38, 1, 31], "#1f4350");
addGround([0, -0.12, 0], [37.7, 0.2, 30.7], "#39675f");
addGround([0, 0, 0], [3, 0.06, 30], "#91aab3");
for (const z of [-1, 11]) {
  addGround([0, 0.02, z], [33, 0.06, 2], "#a2b2b4");
}
for (const x of [-16.8, 16.8, -10, 10]) {
  for (const z of [-12, -8, -4, 2, 6, 9, 13]) {
    if (Math.abs(x) < 15 && z > -3 && z < 12) continue;
    addGround([x, 0.6, z], [0.32, 1.25, 0.32], "#765443");
    addGround([x, 1.65, z], [1.55, 1.6, 1.55], "#167565");
    addGround([x, 2.5, z], [1.05, 0.7, 1.05], "#35a47a");
  }
}

for (const [zone, { center: [x,,z], color }] of Object.entries(zones)) {
  const box = (a,b,c,w,h,d,tint) => buildings.push([[x+a,b,z+c], [w,h,d], tint, zone]);
  const server = zone === "Server Room";
  const floors = server ? 2 : zone === "Computing" ? 3 : 2;
  box(0,0.12,0,13,0.28,9.6,"#778c9a");
  for (let i=0; i<floors; i++) {
    const y = 1.23 + 2*i;
    box(0,y,0,11,2,7.4,server ? "#425979" : "#bfd2d8");
    box(0,y+0.91,0,11.5,0.22,7.88,"#344965");
    for (const side of [-1,1]) {
      for (let a=-4; a<=4; a++) {
        box(a*1.14,y,side*3.72,0.87,1.18,0.12,server ? "#142c46" : "#216085");
        box(a*1.14,y+0.45,side*3.8,0.82,0.08,0.08,color);
      }
      for (let b=-2; b<=2; b++) box(side*5.51,y,b*1.32,0.1,1.16,1,"#224d68");
    }
  }
  const roof = floors*2+0.3;
  box(0,roof,0,11,0.18,7.4,"#72899f");
  box(0,roof-0.24,3.97,11.48,0.14,0.12,color);
  box(0,1.32,3.96,2.5,2.2,0.56,"#163d54");
  box(0,2.45,4.18,3.8,0.24,1.5,color);
  for (const a of [-1.6,1.6]) box(a,1.33,4.6,0.15,2.24,0.15,"#ddedfd");
  if (server) {
    for (const a of [-3,0,3]) {
      box(a,roof+0.52,0,2.25,0.94,3.6,"#8797a7");
      for (let j=-2; j<=2; j++) box(a,roof+1,j*0.6,1.9,0.06,0.25,"#233d54");
    }
  } else if (zone === "Computing") {
    box(-3,3.3,3.93,1.9,6.15,0.38,"#1c405e");
    for (let i=0;i<3;i++) box(-3+i*0.45,3.3,4.15,0.12,5.5,0.1,color);
    box(2,roof+0.67,0,4.3,1.2,3.4,"#95b0cc");
  } else {
    for (const a of [-3.6,0,3.6]) {
      box(a,roof+0.5,0,3,0.9,6.4,"#a9bace");
      box(a,roof+1,0,2.5,0.14,5.7,"#325679");
    }
  }
}

export default function Campus({ zone, onZone, markers }) {
  return <>
    <hemisphereLight args={["#e1f6ff", "#7894bd", 1.65]} />
    <directionalLight castShadow position={[14,28,12]} intensity={2.1}
      shadow-autoUpdate={false} shadow-needsUpdate={true}
      shadow-mapSize={[1024,1024]} shadow-camera-left={-26} shadow-camera-right={26}
      shadow-camera-top={24} shadow-camera-bottom={-24} shadow-camera-far={70} shadow-bias={-0.0005} />
    <Blocks parts={grounds} />
    <Blocks parts={buildings} onPick={onZone} />
    {Object.entries(zones).map(([key, info]) => (
      <group key={key} position={info.center}>
        {key === zone && <mesh rotation={[-Math.PI/2,0,0]} position={[0,0.08,0]}>
          <ringGeometry args={[7.6,7.8,48]} /><meshBasicMaterial color={info.color} />
        </mesh>}
        {(!zones[zone] || zone === key) && <SceneLabel center position={[0,key === "Computing" ? 9 : 7,0]} zIndexRange={[8,1]}>
          <button className="twin-building" style={{"--zone":info.color}} onClick={() => onZone(key)}>
            <span>{info.name}</span><SecurityBadge state={markers?.zones.get(key)}/>
          </button>
        </SceneLabel>}
      </group>
    ))}
  </>;
}
