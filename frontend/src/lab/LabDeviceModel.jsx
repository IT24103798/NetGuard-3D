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
          <meshStandardMaterial color="#168bdf" />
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
            color="#f59e0b"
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
              type === "Firewall"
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
  onSelect
}) {

  const color =
    device.status === "online"
      ? "#168bdf"
      : "#ff647c";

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

      <mesh position={[0.65, 0.65, 0]}>

        <sphereGeometry args={[0.08, 16, 16]} />

        <meshBasicMaterial
          color={
            device.status === "online"
              ? "#20d99a"
              : "#ff647c"
          }
        />

      </mesh>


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

         {selected && (
  <small>
    {device.ip || "Virtual WAN"}
  </small>
)}

        </div>

      </SceneLabel>

    </group>

  );
}
