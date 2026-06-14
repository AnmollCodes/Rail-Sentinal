export default function TasksPage() {
  return (
    <div className="p-6">
      <h1 className="mb-6">Assigned Tasks</h1>
      <div className="grid gap-4">
        <div className="bg-ir-panel rounded-lg p-4 border-l-4 border-status-warn">
          <span className="label-eyebrow text-ir-mist">SLA: 15m</span>
          <h3 className="text-ir-white mt-1">Clean Platform 14 Restroom</h3>
        </div>
      </div>
    </div>
  );
}
