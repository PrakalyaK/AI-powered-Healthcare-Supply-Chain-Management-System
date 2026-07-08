/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { 
  Bed, 
  AlertTriangle, 
  CheckCircle, 
  TrendingUp, 
  RefreshCw, 
  Filter, 
  ArrowRight,
  ShieldAlert,
  Sliders,
  Plus,
  Minus,
  Loader2
} from 'lucide-react';
import { HealthCenter, BedStatus, User } from '../types';

interface BedAvailabilityProps {
  currentUser: User;
  selectedCenterId: string;
  onSelectCenter: (id: string) => void;
  onSelectTab: (tab: string) => void;
}

interface EnhancedBedStatus extends BedStatus {
  centerName: string;
  availableBeds: number;
}

export default function BedAvailability({ currentUser, selectedCenterId, onSelectCenter, onSelectTab }: BedAvailabilityProps) {
  const [centers, setCenters] = useState<HealthCenter[]>([]);
  const [bedStatuses, setBedStatuses] = useState<EnhancedBedStatus[]>([]);
  const [loading, setLoading] = useState(true);

  // Capacity adjustment modal
  const [showAdjustModal, setShowAdjustModal] = useState(false);
  const [selectedCenter, setSelectedCenter] = useState<HealthCenter | null>(null);
  const [tempTotalBeds, setTempTotalBeds] = useState(10);
  const [tempAvailableBeds, setTempAvailableBeds] = useState(5);
  const [updating, setUpdating] = useState(false);

  const fetchBeds = async () => {
    setLoading(true);
    try {
      const [resCenters, resBeds] = await Promise.all([
        fetch('/api/centers'),
        fetch('/api/beds')
      ]);
      const dataCenters = await resCenters.json();
      const dataBeds = await resBeds.json();

      setCenters(dataCenters);
      
      // Inject available beds count and center names
      const enhanced: EnhancedBedStatus[] = dataBeds.map((status: any) => {
        const matchingCenter = dataCenters.find((c: any) => c.id === status.centerId);
        return {
          ...status,
          centerName: matchingCenter?.name || 'Unknown Facility',
          availableBeds: matchingCenter?.availableBeds ?? 0
        };
      });

      setBedStatuses(enhanced);
    } catch (err) {
      console.warn('Failed to fetch bed parameters (possibly server restarting):', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBeds();
  }, [selectedCenterId]);

  const handleOpenAdjust = (centerId: string) => {
    const center = centers.find(c => c.id === centerId);
    if (center) {
      setSelectedCenter(center);
      setTempTotalBeds(center.totalBeds);
      setTempAvailableBeds(center.availableBeds);
      setShowAdjustModal(true);
    }
  };

  const handleSaveAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCenter) return;
    setUpdating(true);

    try {
      const res = await fetch(`/api/centers/${selectedCenter.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          totalBeds: Number(tempTotalBeds),
          availableBeds: Number(tempAvailableBeds)
        })
      });

      if (res.ok) {
        setShowAdjustModal(false);
        fetchBeds();
      }
    } catch (err) {
      console.error('Failed to adjust physical beds:', err);
    } finally {
      setUpdating(false);
    }
  };

  const filteredBeds = selectedCenterId 
    ? bedStatuses.filter(b => b.centerId === selectedCenterId)
    : bedStatuses;

  // Statistics
  const totalBeds = bedStatuses.reduce((acc, b) => acc + b.totalBeds, 0);
  const occupiedBeds = bedStatuses.reduce((acc, b) => acc + b.occupiedBeds, 0);
  const vacantBeds = totalBeds - occupiedBeds;
  const criticalCount = bedStatuses.filter(b => b.riskLevel === 'Critical').length;

  return (
    <div className="space-y-6 font-sans">
      {/* Header Panel */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between border-b border-slate-200 pb-5">
        <div>
          <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">Ward Management &bull; Occupancy Predictor</p>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Clinical Bed Allocations</h1>
        </div>
        <div className="mt-4 md:mt-0 flex items-center gap-3">
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-slate-400" />
            <select
              value={selectedCenterId}
              onChange={(e) => onSelectCenter(e.target.value)}
              disabled={currentUser.role !== 'District Admin'}
              className="py-2 pl-3 pr-8 border border-slate-200 rounded-lg bg-white text-xs font-bold uppercase tracking-wider text-slate-700 focus:ring-blue-500/20 focus:border-blue-500 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              <option value="">All Health Centers</option>
              {centers.map(c => (
                <option key={c.id} value={c.id}>{c.name.toUpperCase()}</option>
              ))}
            </select>
          </div>
          <button 
            onClick={fetchBeds}
            className="p-2 border border-slate-200 rounded-lg hover:bg-slate-50 transition-all text-slate-500"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Aggregate Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-5">
        {/* Stat 1 */}
        <div className="bg-white border border-slate-200 p-6 rounded-lg shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total System Beds</span>
            <Bed className="h-5 w-5 text-slate-400" />
          </div>
          <h3 className="text-xl font-bold text-slate-900 mt-2 font-mono">{totalBeds} BEDS</h3>
          <p className="text-[11px] text-slate-400 mt-1">Combined regional capacity</p>
        </div>

        {/* Stat 2 */}
        <div className="bg-white border border-slate-200 p-6 rounded-lg shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Currently Occupied</span>
            <TrendingUp className="h-5 w-5 text-blue-600" />
          </div>
          <h3 className="text-xl font-bold text-blue-700 mt-2 font-mono">{occupiedBeds} OCCUPIED</h3>
          <p className="text-[11px] text-slate-500 mt-1">
            {totalBeds > 0 ? Math.round((occupiedBeds / totalBeds) * 100) : 0}% aggregate occupancy
          </p>
        </div>

        {/* Stat 3 */}
        <div className="bg-white border border-slate-200 p-6 rounded-lg shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Vacant Beds Available</span>
            <CheckCircle className="h-5 w-5 text-emerald-500" />
          </div>
          <h3 className="text-xl font-bold text-emerald-700 mt-2 font-mono">{vacantBeds} VACANT</h3>
          <p className="text-[11px] text-slate-400 mt-1">Ready for inpatient admission</p>
        </div>

        {/* Stat 4 */}
        <div className="bg-white border border-slate-200 p-6 rounded-lg shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Risk Level Warnings</span>
            <AlertTriangle className={`h-5 w-5 ${criticalCount > 0 ? 'text-rose-500 animate-pulse' : 'text-slate-400'}`} />
          </div>
          <h3 className="text-xl font-bold text-rose-600 mt-2 font-mono">{criticalCount} CRITICAL</h3>
          <p className="text-[11px] text-slate-400 mt-1">Exceeding 85% safe thresholds</p>
        </div>
      </div>

      {/* Bed Occupancy Grid / Progress Rows */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 bg-white border border-slate-200 rounded-lg">
          <Loader2 className="h-8 w-8 text-blue-600 animate-spin mb-3" />
          <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Collating real-time bed admissions telemetry...</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5">
          {filteredBeds.map(b => {
            const ratio = b.totalBeds > 0 ? (b.occupiedBeds / b.totalBeds) : 0;
            const percentage = Math.round(ratio * 100);
            
            const tomorrowRatio = b.totalBeds > 0 ? (b.predictedBedsNeeded / b.totalBeds) : 0;
            const tomorrowPercentage = Math.round(tomorrowRatio * 100);

            // Severity styling
            let riskStyles = 'bg-blue-50 text-blue-700 border-blue-100';
            let progressStyles = 'bg-blue-600';
            let riskLabel = 'Stable';

            if (b.riskLevel === 'Critical') {
              riskStyles = 'bg-rose-50 text-rose-700 border-rose-150';
              progressStyles = 'bg-rose-500';
              riskLabel = 'Critical';
            } else if (b.riskLevel === 'Moderate') {
              riskStyles = 'bg-amber-50 text-amber-700 border-amber-150';
              progressStyles = 'bg-amber-500';
              riskLabel = 'Moderate';
            }

            const isAuthorized = currentUser.role === 'District Admin' || currentUser.centerId === b.centerId;

            return (
              <div key={b.centerId} className="bg-white border border-slate-200 p-5 rounded-lg shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-6 hover:shadow-md transition-all">
                {/* Left block - Facility descriptors */}
                <div className="space-y-2 md:max-w-xs w-full">
                  <h3 className="text-xs font-bold text-slate-900 flex items-center gap-1.5 uppercase tracking-wider">
                    <Bed className="h-4 w-4 text-slate-400" />
                    {b.centerName}
                  </h3>
                  <div className="flex items-center gap-2">
                    <span className={`inline-flex px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider rounded border ${riskStyles}`}>
                      {riskLabel}
                    </span>
                    <span className="text-[11px] text-slate-400 uppercase tracking-wider">Total: <span className="font-mono font-bold">{b.totalBeds} beds</span></span>
                  </div>
                </div>

                {/* Center Block - Occupancy Comparison Bar */}
                <div className="flex-1 space-y-4">
                  {/* Current occupancy bar */}
                  <div>
                    <div className="flex justify-between text-[11px] font-bold uppercase tracking-wider mb-1">
                      <span className="text-slate-500">Current Occupancy</span>
                      <span className="text-slate-800 font-mono">{b.occupiedBeds} / {b.totalBeds} beds ({percentage}%)</span>
                    </div>
                    <div className="w-full bg-slate-100 h-2 rounded overflow-hidden">
                      <div 
                        className={`h-full rounded transition-all duration-500 ${progressStyles}`}
                        style={{ width: `${percentage}%` }}
                      ></div>
                    </div>
                  </div>

                  {/* Predicted tomorrow bar */}
                  <div>
                    <div className="flex justify-between text-[11px] font-bold uppercase tracking-wider mb-1">
                      <span className="text-slate-500 flex items-center gap-1">
                        <ShieldAlert className="h-3.5 w-3.5 text-blue-600" />
                        AI Forecast (Tomorrow)
                      </span>
                      <span className="text-slate-800 font-mono">{b.predictedBedsNeeded} beds ({tomorrowPercentage}%)</span>
                    </div>
                    <div className="w-full bg-slate-100 h-2 rounded overflow-hidden">
                      <div 
                        className="h-full rounded bg-blue-600 transition-all duration-500"
                        style={{ width: `${tomorrowPercentage}%` }}
                      ></div>
                    </div>
                  </div>
                </div>

                {/* Right Block - Executive adjustments */}
                <div className="flex flex-row md:flex-col gap-2 justify-end">
                  {isAuthorized && (
                    <button
                      onClick={() => handleOpenAdjust(b.centerId)}
                      className="inline-flex items-center justify-center px-4 py-2 border border-slate-200 text-[10px] font-bold uppercase tracking-wider text-slate-700 bg-white hover:bg-slate-50 rounded-lg shadow-sm transition-all flex-1 md:flex-initial"
                    >
                      <Sliders className="h-3.5 w-3.5 mr-1.5" />
                      Scale Capacity
                    </button>
                  )}
                  {b.riskLevel === 'Critical' && currentUser.role === 'District Admin' && (
                    <button
                      onClick={() => onSelectTab('redistribution')}
                      className="inline-flex items-center justify-center px-4 py-2 bg-blue-600 hover:bg-blue-700 text-[10px] font-bold uppercase tracking-wider text-white rounded-lg shadow-sm transition-all flex-1 md:flex-initial"
                    >
                      Redistribute
                      <ArrowRight className="h-3.5 w-3.5 ml-1.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Adjust Capacity Modal */}
      {showAdjustModal && selectedCenter && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-2xl border border-slate-200 max-w-sm w-full p-6 animate-in fade-in zoom-in-95 duration-150">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2 uppercase tracking-wider">
              <Sliders className="h-5 w-5 text-blue-600" />
              Scale Ward Capacity
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              Physically scale hospital beds for **{selectedCenter.name}**.
            </p>

            <form onSubmit={handleSaveAdjustment} className="space-y-5 mt-4">
              <div className="space-y-2">
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Total Bed Count</label>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setTempTotalBeds(prev => Math.max(1, prev - 1))}
                    className="p-2 border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-600"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <input
                    type="number"
                    value={tempTotalBeds}
                    onChange={(e) => setTempTotalBeds(Number(e.target.value))}
                    className="block w-full text-center border border-slate-200 rounded-lg py-2 text-xs font-bold font-mono text-slate-900 focus:outline-none focus:border-blue-500"
                  />
                  <button
                    type="button"
                    onClick={() => setTempTotalBeds(prev => prev + 1)}
                    className="p-2 border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-600"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Available Vacant Beds</label>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setTempAvailableBeds(prev => Math.max(0, prev - 1))}
                    className="p-2 border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-600"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <input
                    type="number"
                    value={tempAvailableBeds}
                    onChange={(e) => setTempAvailableBeds(Number(e.target.value))}
                    className="block w-full text-center border border-slate-200 rounded-lg py-2 text-xs font-bold font-mono text-slate-900 focus:outline-none focus:border-blue-500"
                  />
                  <button
                    type="button"
                    onClick={() => setTempAvailableBeds(prev => Math.min(tempTotalBeds, prev + 1))}
                    className="p-2 border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-600"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowAdjustModal(false)}
                  className="px-4 py-2 text-xs font-bold uppercase tracking-wider text-slate-500 hover:bg-slate-50 rounded-lg transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updating}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold uppercase tracking-wider rounded-lg shadow-sm transition-all flex items-center gap-1.5"
                >
                  {updating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Save Capacity
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
