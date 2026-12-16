// Future module receives a mode and read-only inventory, never a ping callback.
export default function Cybersecurity({ mode, inventory, module: Module }) {
  return (
    <section className="security-slot" id="alerts">
      {Module ? <Module mode={mode} inventory={inventory} /> : (
        <h2>Cybersecurity Module — Coming Soon</h2>
      )}
    </section>
  );
}
