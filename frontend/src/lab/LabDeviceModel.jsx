import {SecurityBadge} from "./SecurityOverlay";
import SceneLabel from "../components/SceneLabel";




// Reusable 3D box
function DeviceBox({
  size,
  position = [0, 0, 0],
  color
}) {

  return (
    <mesh position={position}>
      <boxGeometry args={size} />

      <meshStandardMaterial
        color={color}
        metalness={0.3}
        roughness={0.4}
      />
    </mesh>
  );
}


// Render different device models
function DeviceShape({ type, color }) {

  switch (type) {

    case "Cloud":

      return (
        <mesh>
          <sphereGeometry args={[0.65, 32, 32]} />
         <meshStandardMaterial color={color} />
        </mesh>
      );


    case "Workstation":

      return (
        <>
          <DeviceBox
            size={[1.1, 0.8, 0.12]}
            position={[0, 0.5, 0]}
            color={color}
          />

          <DeviceBox
            size={[0.9, 0.6, 0.03]}
            position={[0, 0.5, 0.07]}
            color="#080f1d"
          />

          <DeviceBox
            size={[0.15, 0.35, 0.15]}
            color={color}
          />

          <DeviceBox
            size={[0.65, 0.1, 0.45]}
            position={[0, -0.2, 0]}
            color={color}
          />
        </>
      );


    case "Server":

      return (
        <>
          <DeviceBox
            size={[0.7, 1.5, 0.7]}
            color={color}
          />

          {[0.45, 0, -0.45].map((y) => (

            <DeviceBox
              key={y}
              size={[0.5, 0.15, 0.04]}
              position={[0, y, 0.37]}
              color="#08111e"
            />

          ))}
        </>
      );


    case "Database":

      return (
        <mesh>
          <cylinderGeometry
            args={[0.5, 0.5, 1.2, 32]}
          />

         <meshStandardMaterial
  color={
    color === "#168bdf"
      ? "#f59e0b"
      : color
  }
/> 
        </mesh>
      );


    case "Mobile":

      return (
        <>
          <DeviceBox
            size={[0.45, 0.9, 0.1]}
            color={color}
          />

          <DeviceBox
            size={[0.36, 0.72, 0.02]}
            position={[0, 0, 0.06]}
            color="#080f1d"
          />
        </>
      );


    case "Access Point":

      return (
        <>
          <mesh>
            <cylinderGeometry
              args={[0.5, 0.5, 0.2, 32]}
            />

            <meshStandardMaterial color={color} />
          </mesh>

          <DeviceBox
            size={[0.06, 0.8, 0.06]}
            position={[0, 0.45, 0]}
            color={color}
          />
        </>
      );
    

case "Laptop":

  return (

    <>

      {/* Laptop keyboard base */}

      <DeviceBox

        size={[1.2, 0.1, 0.9]}

        position={[0, -0.2, 0.25]}

        color={color}

      />


      {/* Keyboard */}

      <DeviceBox

        size={[0.95, 0.03, 0.5]}

        position={[0, -0.13, 0.2]}

        color="#0b1220"

      />


      {/* Laptop display */}

      <group

        position={[0, 0.15, -0.2]}

        rotation={[-0.2, 0, 0]}

      >

        <DeviceBox

          size={[1.2, 0.75, 0.08]}

          color={color}

        />


        <DeviceBox

          size={[1.05, 0.6, 0.02]}

          position={[0, 0, 0.05]}

          color="#080f1d"

        />

      </group>

    </>

  );


    default:

      return (
        <>
          <DeviceBox
            size={[1.3, 0.35, 0.7]}
           color={
  type === "Firewall" &&
  color === "#168bdf"
    ? "#f59e0b"
    : color
}
          />

          {[-0.45, -0.15, 0.15, 0.45].map((x) => (

            <DeviceBox
              key={x}
              size={[0.16, 0.1, 0.04]}
              position={[x, 0, 0.37]}
              color="#08111e"
            />

          ))}
        </>
      );
  }
}


// Main interactive device component
export default function LabDeviceModel({
  device,
  selected,
  security,
  onSelect
}) {

  
// Determine virtual device availability

const isAvailable =
  device.deviceAvailable ??
  (device.status === "online");


// Determine Core Switch reachability

const isReachable =
  device.networkReachable ?? isAvailable;


// Separate unavailable and disconnected devices

const isFailed = !isAvailable;

const isDisconnected =
  isAvailable && (!isReachable || device.partial);


// Determine device model color

const color = isFailed

  ? "#ff647c"

  : isDisconnected

    ? "#d97706"

    : "#168bdf";


// Determine status indicator color

const statusColor = isFailed

  ? "#ff647c"

  : isDisconnected

    ? "#fbbf24"

    : "#20d99a";


// Human-readable network status

const statusText = device.partial
  ? "PARTIAL " + device.reachablePCs + "/" + device.device_count
  : device.reason ?? (isAvailable ? "Online" : "Unavailable");

  // Shorten faculty device names for the 3D scene
const shortName = device.name
  .replace("Computing Building", "Building")
  .replace("Engineering Building", "Building")
  .replace("Computing ", "")
  .replace("Engineering ", "")
  .replace("Lecturer PCs", "Staff PCs")
  .replace("Server Room Switch", "Server Switch");

  return (

    <group
      position={device.position}
      onClick={(event) => {

        event.stopPropagation();

        onSelect(device.id);

      }}
    >

      <group scale={1.6}>

  <DeviceShape
    type={device.type}
    color={color}
  />

</group>


      {/* Device availability indicator */}

      
{/* Dynamic device status indicator */}

<group position={[0.85, 1.25, 0]}>

  {/* Main status light */}

  <mesh>

    <sphereGeometry args={[0.13, 16, 16]} />

    <meshBasicMaterial
      color={statusColor}
      toneMapped={false}
    />

  </mesh>


  {/* Inner glow */}

  <mesh>

    <sphereGeometry args={[0.22, 16, 16]} />

    <meshBasicMaterial
      color={statusColor}
      transparent
      opacity={0.25}
      depthWrite={false}
      toneMapped={false}
    />

  </mesh>


  {/* Outer glow */}

  <mesh>

    <sphereGeometry args={[0.32, 16, 16]} />

    <meshBasicMaterial
      color={statusColor}
      transparent
      opacity={0.08}
      depthWrite={false}
      toneMapped={false}
    />

  </mesh>

</group>



      {/* Selected device ring */}

      {selected && (

        <mesh
          position={[0, -0.8, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
        >

          <ringGeometry args={[0.8, 0.86, 48]} />

          <meshBasicMaterial color="#00d9ff" />

        </mesh>

      )}


      {/* Device label and IP address */}

     <SceneLabel
  position={[0, 2, 0]}
  center
  distanceFactor={35}
>

        <div
          className="lab-node-label"
          onClick={(event) => {

            event.stopPropagation();

            onSelect(device.id);

          }}
        >

<strong>
  {selected ? device.name : shortName}
</strong>
{device.responseBlock && <strong style={{color:"#dfabff"}}>Blocked: {device.responseBlock}</strong>}
{device.blockedPCs>0 && <strong>{device.blockedPCs} blocked</strong>}
<SecurityBadge state={security}/>


{/* Show network status for selected or affected devices */}

{(selected || isFailed || isDisconnected) && (

  <small
    style={{
      color: statusColor,
      fontWeight: 600
    }}
  >

    {statusText}

  </small>

)}


{/* Show IP address for selected devices */}

{selected && (

  <small>

    {device.ip || "Virtual WAN"}
    {device.vlan != null && " / VLAN " + device.vlan}
    {device.subnet_mask && <span> / {device.subnet_mask}</span>}

  </small>

)}


        </div>

      </SceneLabel>

    </group>

  );
}
