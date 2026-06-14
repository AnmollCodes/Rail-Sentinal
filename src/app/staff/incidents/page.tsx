export default function IncidentsPage() {
  return (
    <div className="p-6">
      <h1 className="mb-6">Active Incidents</h1>
      <div className="grid gap-4">
        <div className="bg-ir-panel rounded-lg p-4 border-l-4 border-status-crit animate-pulse-crit">
          <span className="label-eyebrow text-ir-mist">CRITICAL</span>
          <h3 className="text-ir-white mt-1">High Crowd Risk - Platform 14</h3>
        </div>
      </div>
    </div>
  );
}
