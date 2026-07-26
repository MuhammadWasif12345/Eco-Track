import React, { useState, useMemo } from 'react';
import { MapContainer, TileLayer, CircleMarker, Popup } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { BinReport } from '../types';
import { 
  Flame, 
  MapPin, 
  Navigation, 
  Truck, 
  Info,
  Activity
} from 'lucide-react';

interface WasteHeatmapProps {
  reports: BinReport[];
}

export default function WasteHeatmap({ reports }: WasteHeatmapProps) {
  const [selectedArea, setSelectedArea] = useState<string | null>(null);

  const activeReports = reports.filter(r => r.status !== 'collected');

  // Hyderabad center
  const centerLat = 25.3960;
  const centerLon = 68.3578;

  // Calculate severity weight for scaling
  const getSeverityWeight = (severity: string): number => {
    switch (severity) {
      case 'illegal-dumping': return 4;
      case 'overflowing': return 3;
      case 'full': return 2;
      case 'damaged': return 1;
      default: return 1;
    }
  };

  const getColor = (severity: string) => {
    switch (severity) {
      case 'illegal-dumping': return '#be123c'; // rose-700
      case 'overflowing': return '#ef4444'; // red-500
      case 'full': return '#f97316'; // orange-500
      default: return '#eab308'; // yellow-500
    }
  };

  // Group reports by area for the AI dispatch panel
  const areaStats = useMemo(() => {
    const stats: Record<string, { weight: number, count: number, reports: BinReport[] }> = {};
    
    activeReports.forEach(r => {
      const area = r.area || r.address?.split(',')[0] || 'Unknown Area';
      if (!stats[area]) {
        stats[area] = { weight: 0, count: 0, reports: [] };
      }
      stats[area].weight += getSeverityWeight(r.severity);
      stats[area].count += 1;
      stats[area].reports.push(r);
    });

    return Object.entries(stats)
      .map(([areaName, data]) => ({ areaName, ...data }))
      .sort((a, b) => b.weight - a.weight);
  }, [activeReports]);

  const prioritizedHotspots = areaStats.slice(0, 5);
  const selectedAreaStats = selectedArea ? areaStats.find(a => a.areaName === selectedArea) : null;

  return (
    <div className="bg-white border border-gray-100 rounded-3xl p-6 shadow-sm space-y-6">
      
      {/* Heatmap Header Controls */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-gray-100 pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="p-1.5 bg-rose-50 text-rose-500 rounded-lg">
              <Flame size={18} className="animate-pulse" />
            </span>
            <h3 className="font-extrabold text-base text-gray-900">Live City Waste Map</h3>
          </div>
          <p className="text-xs text-gray-400">
            Real-time interactive map of Hyderabad showing active bin overflows and illegal dumping.
          </p>
        </div>
      </div>

      {/* Main visualization grid section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Leaflet Map container */}
        <div className="lg:col-span-8 space-y-4">
          <div className="relative bg-slate-50 border border-gray-200/40 rounded-2xl overflow-hidden shadow-inner flex items-center justify-center h-[500px] z-10">
            <MapContainer 
              center={[centerLat, centerLon]} 
              zoom={13} 
              scrollWheelZoom={true}
              style={{ height: '100%', width: '100%' }}
            >
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              
              {activeReports.map(report => (
                <CircleMarker
                  key={report.reportId}
                  center={[Number(report.latitude) || centerLat, Number(report.longitude) || centerLon]}
                  pathOptions={{ 
                    color: getColor(report.severity),
                    fillColor: getColor(report.severity),
                    fillOpacity: 0.7,
                    weight: 2
                  }}
                  radius={getSeverityWeight(report.severity) * 6}
                  eventHandlers={{
                    click: () => {
                      setSelectedArea(report.area || report.address?.split(',')[0] || 'Unknown Area');
                    },
                  }}
                >
                  <Popup>
                    <div className="space-y-2 p-1 min-w-[150px]">
                      <span className="text-[10px] font-black uppercase tracking-wider bg-rose-50 text-rose-700 px-2 py-0.5 rounded">
                        {report.severity}
                      </span>
                      <h4 className="font-bold text-sm text-gray-900">{report.area || report.address}</h4>
                      {report.notes && (
                        <p className="text-xs text-gray-600 italic">"{report.notes}"</p>
                      )}
                      <p className="text-[10px] text-gray-400 mt-1">
                        Reported by {report.reporterName || 'Citizen'}
                      </p>
                    </div>
                  </Popup>
                </CircleMarker>
              ))}
            </MapContainer>

            {activeReports.length === 0 && (
              <div className="absolute inset-0 bg-slate-50/70 backdrop-blur-sm flex flex-col items-center justify-center text-center p-6 z-[1000]">
                <div className="p-3 bg-emerald-50 text-emerald-500 rounded-2xl mb-2">
                  <Truck size={24} />
                </div>
                <h4 className="text-sm font-extrabold text-gray-800">No Active Waste Reports</h4>
                <p className="text-[11px] text-gray-400 max-w-xs mt-1">
                  All bins across Hyderabad are currently cleared!
                </p>
              </div>
            )}
          </div>

          <div className="flex items-center gap-3 bg-white p-3 rounded-xl border border-gray-100">
            <Info size={16} className="text-blue-500 shrink-0" />
            <p className="text-[10px] text-gray-400 font-medium leading-relaxed">
              Powered by Leaflet & OpenStreetMap. Larger circles indicate higher severity (e.g. Illegal Dumping). Click any circle to view report details.
            </p>
          </div>
        </div>

        {/* Sidebar Tooltip / AI Routing Recommendation Panel */}
        <div className="lg:col-span-4 flex flex-col justify-between gap-5">
          
          {/* Top Panel: Hotspot Details */}
          <div className="bg-slate-50 border border-gray-200/40 rounded-2xl p-5 flex-1 flex flex-col justify-between">
            <div className="space-y-3">
              <h4 className="text-xs font-black text-gray-900 uppercase tracking-wider flex items-center gap-1.5">
                <Activity size={14} className="text-rose-500" /> Selected Area Details
              </h4>

              {selectedAreaStats ? (
                <div className="space-y-3">
                  <div className="bg-white border border-gray-100 p-3 rounded-xl shadow-xs">
                    <span className="text-[9px] font-black text-rose-600 bg-rose-50 border border-rose-100 px-2 py-0.5 rounded uppercase">
                      {selectedAreaStats.weight >= 8 ? 'Extreme Priority' : selectedAreaStats.weight >= 4 ? 'High Priority' : 'Regular Clearance'}
                    </span>
                    <h5 className="font-bold text-sm text-gray-900 mt-1.5 flex items-center gap-1">
                      <MapPin size={13} className="text-rose-500 shrink-0" />
                      {selectedAreaStats.areaName}
                    </h5>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-center">
                    <div className="bg-white border border-gray-100 p-3 rounded-xl">
                      <span className="text-[10px] text-gray-400 block font-bold">Active Reports</span>
                      <span className="text-lg font-black text-rose-500">{selectedAreaStats.count}</span>
                    </div>
                    <div className="bg-white border border-gray-100 p-3 rounded-xl">
                      <span className="text-[10px] text-gray-400 block font-bold">Accumulated Risk</span>
                      <span className="text-lg font-black text-gray-700">{selectedAreaStats.weight} <span className="text-[9px] font-semibold text-gray-400">pts</span></span>
                    </div>
                  </div>

                  {selectedAreaStats.reports.length > 0 && (
                    <div className="space-y-1.5 max-h-[150px] overflow-y-auto pr-1">
                      <span className="text-[10px] text-gray-400 font-bold block">Incidents:</span>
                      {selectedAreaStats.reports.map((rep) => (
                        <div key={rep.reportId} className="bg-white text-[10px] p-2 rounded-lg border border-gray-100 flex justify-between items-center">
                          <span className="font-bold truncate text-gray-700 max-w-[130px]">{rep.severity}</span>
                          <span className="font-black text-rose-600 uppercase shrink-0 text-[8px] bg-rose-50 px-1.5 py-0.5 rounded">
                            {new Date(rep.reportedAt?.toDate ? rep.reportedAt.toDate() : Date.now()).toLocaleDateString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-center py-8 text-gray-400 flex flex-col items-center justify-center gap-2">
                  <MapPin size={24} className="text-slate-300 stroke-1.5" />
                  <p className="text-[11px] font-medium max-w-[180px] leading-normal">
                    Click on any colored circle on the map to view regional data and report details.
                  </p>
                </div>
              )}
            </div>

            {selectedAreaStats && (
              <button
                onClick={() => setSelectedArea(null)}
                className="w-full text-center py-2 border border-gray-200 hover:bg-gray-100 text-gray-500 hover:text-gray-800 text-[10px] font-bold rounded-xl transition cursor-pointer mt-4"
              >
                Clear Selection
              </button>
            )}
          </div>

          {/* Bottom Panel: Smart Routing Optimizer */}
          <div className="bg-[#1b4332] text-white rounded-2xl p-5 space-y-3 flex flex-col justify-between shadow-md">
            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider flex items-center gap-2 text-emerald-400">
                <Navigation size={14} className="animate-pulse" /> AI Collection Dispatch Routes
              </h4>
              <p className="text-[10px] text-stone-200/80 leading-normal">
                Suggested dispatch priorities computed from active cluster density matrices.
              </p>
            </div>

            <div className="space-y-2.5 my-3">
              {prioritizedHotspots.length === 0 ? (
                <div className="text-center py-4 text-emerald-300/60 text-[11px]">
                  No dispatch required. All areas cleared.
                </div>
              ) : (
                prioritizedHotspots.map((cell, idx) => (
                  <div 
                    key={idx} 
                    className="flex items-center justify-between p-2.5 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 transition cursor-pointer"
                    onClick={() => setSelectedArea(cell.areaName)}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="h-5 w-5 rounded-full bg-emerald-500/20 text-emerald-300 flex items-center justify-center text-[10px] font-black shrink-0">
                        {idx + 1}
                      </div>
                      <div className="min-w-0">
                        <h5 className="text-[10px] font-bold truncate text-white">{cell.areaName}</h5>
                        <p className="text-[9px] text-emerald-300/80 font-medium">Accumulated Risk: {cell.weight}</p>
                      </div>
                    </div>
                    <span className="text-[8px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30 shrink-0">
                      {cell.weight >= 8 ? 'DISPATCH NOW' : 'HIGH PRIORITY'}
                    </span>
                  </div>
                ))
              )}
            </div>

            <div className="text-[9px] text-stone-300/80 font-semibold flex items-center gap-1.5 pt-2 border-t border-white/10">
              <Truck size={11} className="text-emerald-400 shrink-0" />
              <span>Prioritizing larger capacity vehicles to higher risk clusters.</span>
            </div>
          </div>

        </div>

      </div>
    </div>
  );
}
