
'use client';

import { useEffect, useState, useMemo } from "react";
import { 
  MapContainer, 
  TileLayer, 
  Marker, 
  Popup, 
  Circle,
  useMap
} from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { useCollection, useFirestore } from "@/firebase";
import { query, collection } from "firebase/firestore";

const DefaultIcon = L.icon({
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
});

L.Marker.prototype.options.icon = DefaultIcon;

interface MapDisplayProps {
  platforms: any[];
  station: any;
  onPlatformClick?: (platform: any) => void;
}

function MapRecenter({ center }: { center: [number, number] }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, 15);
  }, [center, map]);
  return null;
}

function ReportHeatmap({ reports }: { reports: any[] }) {
  return (
    <>
      {reports.map((report, idx) => {
        if (!report.coordinates) return null;
        return (
          <Circle
            key={idx}
            center={[report.coordinates.lat, report.coordinates.lng]}
            radius={20}
            pathOptions={{
              fillColor: '#EF4444',
              fillOpacity: 0.4,
              color: 'transparent',
              className: 'animate-pulse'
            }}
          />
        );
      })}
    </>
  );
}

export default function MapDisplay({ platforms, station, onPlatformClick }: MapDisplayProps) {
  const db = useFirestore();
  const [isMounted, setIsMounted] = useState(false);

  const { data: recentReports } = useCollection(useMemo(() => 
    db ? query(collection(db, 'reports')) : null
  , [db]));

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const center = useMemo<[number, number]>(() => {
    if (station?.coordinates) {
      return [station.coordinates.lat, station.coordinates.lng];
    }
    return [28.6415, 77.2197]; 
  }, [station]);

  if (!isMounted) return <div className="w-full h-full bg-slate-100 flex items-center justify-center font-bold text-muted-foreground">MAP LOADING...</div>;

  return (
    <div className="w-full h-full relative">
      <MapContainer 
        center={center} 
        zoom={15} 
        className="w-full h-full"
        zoomControl={false}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <MapRecenter center={center} />
        
        {recentReports && <ReportHeatmap reports={recentReports} />}
        
        {platforms?.map((p) => {
          if (!p.coordinates) return null;
          const pos: [number, number] = [p.coordinates.lat, p.coordinates.lng];
          const riskScore = p.crowdDensity || 0;
          const isCritical = riskScore > 80;
          const isHigh = riskScore > 60;
          const isModerate = riskScore > 30;

          const color = isCritical ? '#EF4444' : isHigh ? '#F59E0B' : isModerate ? '#3B82F6' : '#22C55E';

          return (
            <div key={p.id}>
              <Marker position={pos} eventHandlers={{ click: () => onPlatformClick?.(p) }}>
                <Popup className="rounded-xl overflow-hidden shadow-xl sm:hidden">
                  <div className="p-3 space-y-2 min-w-[180px]">
                    <div className="flex justify-between items-start">
                      <h4 className="font-headline font-bold text-ir-navy text-sm">{p.displayName}</h4>
                    </div>
                    <p className="text-[10px] font-bold text-muted-foreground">Density: {p.crowdDensity}%</p>
                  </div>
                </Popup>
              </Marker>
              
              <Circle
                center={pos}
                radius={35}
                eventHandlers={{ click: () => onPlatformClick?.(p) }}
                pathOptions={{ 
                  fillColor: color,
                  color: 'transparent',
                  fillOpacity: Math.max(0.3, (riskScore / 100) * 0.8),
                  className: isCritical ? 'animate-pulse-crit cursor-pointer' : 'cursor-pointer'
                }}
              />
            </div>
          );
        })}
      </MapContainer>
    </div>
  );
}
