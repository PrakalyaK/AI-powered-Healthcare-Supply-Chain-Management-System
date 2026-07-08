/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { 
  Sparkles, 
  AlertTriangle, 
  TrendingDown, 
  TrendingUp, 
  CheckCircle, 
  RefreshCw, 
  FileText, 
  Stethoscope,
  Pill,
  Bed,
  FlaskConical,
  Activity
} from 'lucide-react';
import { HealthCenter, User, CenterPerformanceReport } from '../types';

interface UnderperformingCentresProps {
  currentUser: User;
}

type EnhancedCenter = HealthCenter & {
  diagnostics?: CenterPerformanceReport;
};

export default function UnderperformingCentres({ currentUser }: UnderperformingCentresProps) {
  const [centers, setCenters] = useState<EnhancedCenter[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCenter, setSelectedCenter] = useState<EnhancedCenter | null>(null);

  const fetchPerformanceRatings = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/centers');
      if (response.ok) {
        const data: EnhancedCenter[] = await response.json();
        // Sort centers by performanceScore ascending (worst performing first)
        const sorted = data.sort((a, b) => a.performanceScore - b.performanceScore);
        setCenters(sorted);
        if (sorted.length > 0) {
          // Keep selection or default to the most critical center
          setSelectedCenter(prev => {
            const found = sorted.find(c => c.id === prev?.id);
            return found || sorted[0];
          });
        }
      }
    } catch (err) {
      console.warn('Failed to load performance scorecards (possibly server restarting):', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPerformanceRatings();
  }, []);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24">
        <RefreshCw className="h-8 w-8 text-blue-600 animate-spin mb-3" />
        <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Analyzing multi-dimensional facility performance arrays...</p>
      </div>
    );
  }

  // Stats
  const criticalCount = centers.filter(c => c.performanceScore < 70).length;
  const avgScore = centers.length > 0 
    ? Math.round(centers.reduce((acc, c) => acc + c.performanceScore, 0) / centers.length) 
    : 0;

  // Selected center parameters
  const docAttendance = selectedCenter 
    ? Math.round((selectedCenter.attendingDoctors / Math.max(1, selectedCenter.totalDoctors)) * 100)
    : 0;
  const bedOccupancy = selectedCenter
    ? Math.round(((selectedCenter.totalBeds - selectedCenter.availableBeds) / Math.max(1, selectedCenter.totalBeds)) * 100)
    : 0;

  // Try to find how many active alerts or issues there are
  const issuesList = selectedCenter?.diagnostics?.issues || [];
  const remedyList = selectedCenter?.diagnostics?.recommendedActions || [];

  return (
    <div className="space-y-6 font-sans">
      {/* Header Row */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between border-b border-slate-200 pb-5">
        <div>
          <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">District Auditing &bull; Operational Quality Metrics</p>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Facility Scorecards & Diagnostics</h1>
        </div>
        <div className="mt-4 md:mt-0">
          <button
            onClick={fetchPerformanceRatings}
            className="inline-flex items-center px-4 py-2 border border-slate-200 text-xs font-bold uppercase tracking-wider text-slate-700 bg-white hover:bg-slate-50 rounded-lg shadow-sm transition-all"
          >
            <RefreshCw className="h-4 w-4 mr-2" />
            Recalculate Ratings
          </button>
        </div>
      </div>

      {/* Aggregate Score Indicators */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="bg-white border border-slate-200 p-5 rounded-lg shadow-sm flex items-start gap-4">
          <div className="p-3 rounded bg-blue-50 text-blue-600 border border-blue-100">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Average District Score</span>
            <h3 className="text-xl font-bold text-slate-900 mt-0.5 font-mono">{avgScore} / 100</h3>
            <p className="text-[11px] text-slate-400 mt-0.5">Average operational rating</p>
          </div>
        </div>

        <div className="bg-white border border-slate-200 p-5 rounded-lg shadow-sm flex items-start gap-4">
          <div className={`p-3 rounded border ${criticalCount > 0 ? 'bg-amber-50 text-amber-600 border-amber-250 animate-pulse' : 'bg-blue-50 text-blue-600 border-blue-100'}`}>
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Underperforming Flagged</span>
            <h3 className="text-xl font-bold text-slate-900 mt-0.5 font-mono">{criticalCount} PHCs/CHCs</h3>
            <p className="text-[11px] text-rose-500 font-bold uppercase tracking-wider mt-0.5">Below safety limits (&lt;70)</p>
          </div>
        </div>

        <div className="bg-white border border-slate-200 p-5 rounded-lg shadow-sm flex items-start gap-4">
          <div className="p-3 rounded bg-indigo-50 text-indigo-600 border border-indigo-100">
            <FileText className="h-5 w-5" />
          </div>
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Audit Diagnostic Status</span>
            <h3 className="text-xl font-bold text-slate-900 mt-0.5 font-mono">COMPLETE</h3>
            <p className="text-[11px] text-slate-400 mt-0.5">Live audits compiled successfully</p>
          </div>
        </div>
      </div>

      {/* Main Grid: Left List, Right Detail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Flagged and Regular Lists (Left 5 cols) */}
        <div className="lg:col-span-5 bg-white border border-slate-200 p-5 rounded-lg shadow-sm space-y-4">
          <h3 className="font-bold text-slate-900 text-xs uppercase tracking-wider mb-2">Facility Ratings Registry</h3>
          
          <div className="space-y-2.5 max-h-[450px] overflow-y-auto pr-1">
            {centers.map((center) => {
              const isSelected = selectedCenter?.id === center.id;
              const isUnderperforming = center.performanceScore < 70;

              // Color mappings
              let scoreColor = 'text-emerald-700 bg-emerald-50 border-emerald-150';
              if (center.performanceScore < 70) scoreColor = 'text-rose-700 bg-rose-50 border-rose-150';
              else if (center.performanceScore < 85) scoreColor = 'text-amber-700 bg-amber-50 border-amber-150';

              return (
                <button
                  key={center.id}
                  onClick={() => setSelectedCenter(center)}
                  className={`w-full text-left p-3.5 rounded-lg border transition-all flex items-center justify-between gap-4 ${
                    isSelected 
                      ? 'border-blue-500 bg-blue-50/10 shadow-sm' 
                      : 'border-slate-200 hover:bg-slate-50/50'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <h4 className="font-bold text-slate-900 text-xs flex items-center gap-1.5 truncate uppercase tracking-wider">
                      {center.name}
                      {isUnderperforming && (
                        <span className="h-2 w-2 rounded-full bg-rose-500 animate-ping flex-shrink-0" />
                      )}
                    </h4>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mt-1">
                      {center.type} &bull; {center.district}
                    </p>
                  </div>

                  <span className={`px-2.5 py-1 text-xs font-bold font-mono rounded border flex-shrink-0 ${scoreColor}`}>
                    {center.performanceScore}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Diagnostic Action Plan (Right 7 cols) */}
        <div className="lg:col-span-7 bg-white border border-slate-200 p-6 rounded-lg shadow-sm flex flex-col justify-between">
          {selectedCenter ? (
            <div className="space-y-5">
              {/* Report Header */}
              <div className="flex items-center justify-between border-b border-slate-200 pb-4">
                <div>
                  <h3 className="font-bold text-slate-900 text-sm uppercase tracking-wider">{selectedCenter.name} Diagnostic</h3>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Live telemetry diagnostic parameters audit & operational remediation report.
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-[10px] font-bold text-slate-400 block uppercase tracking-wider">Performance Index</span>
                  <span className={`inline-flex px-2.5 py-1 font-bold font-mono text-xs rounded border mt-1.5 ${
                    selectedCenter.performanceScore < 70 
                      ? 'bg-rose-50 text-rose-700 border-rose-100' 
                      : selectedCenter.performanceScore < 85 
                        ? 'bg-amber-50 text-amber-700 border-amber-100' 
                        : 'bg-emerald-50 text-emerald-700 border-emerald-100'
                  }`}>
                    {selectedCenter.performanceScore} / 100
                  </span>
                </div>
              </div>

              {/* Grid of Diagnostics */}
              <div className="grid grid-cols-2 gap-4 text-xs">
                <div className="p-3 bg-slate-50/50 rounded border border-slate-150 flex items-center gap-3">
                  <div className="p-2 bg-emerald-50 text-emerald-600 border border-emerald-100 rounded">
                    <Stethoscope className="h-4 w-4" />
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">Doctor Attendance</span>
                    <span className="font-bold text-slate-800 font-mono">
                      {docAttendance}% ({selectedCenter.attendingDoctors}/{selectedCenter.totalDoctors})
                    </span>
                  </div>
                </div>

                <div className="p-3 bg-slate-50/50 rounded border border-slate-150 flex items-center gap-3">
                  <div className="p-2 bg-blue-50 text-blue-600 border border-blue-100 rounded">
                    <Bed className="h-4 w-4" />
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">Bed Occupancy</span>
                    <span className="font-bold text-slate-800 font-mono">
                      {bedOccupancy}% ({selectedCenter.totalBeds - selectedCenter.availableBeds}/{selectedCenter.totalBeds})
                    </span>
                  </div>
                </div>
              </div>

              {/* Issues Identified Box */}
              <div>
                <h4 className="font-bold text-slate-800 text-[10px] uppercase tracking-wider mb-2">Identified Bottlenecks</h4>
                <div className="space-y-2 text-xs">
                  {issuesList.map((issue, idx) => (
                    <div key={idx} className="p-3 border border-amber-200 bg-amber-50/10 rounded text-amber-950 flex items-start gap-2.5 font-medium">
                      <AlertTriangle className="h-4 w-4 text-amber-500 flex-shrink-0 mt-0.5" />
                      <span className="leading-relaxed">{issue.toUpperCase()}</span>
                    </div>
                  ))}
                  {issuesList.length === 0 && (
                    <div className="p-3 border border-emerald-200 bg-emerald-50/10 rounded text-emerald-950 flex items-center gap-2 font-medium">
                      <CheckCircle className="h-4 w-4 text-emerald-500" />
                      <span className="uppercase tracking-wider">No critical bottlenecks detected. Operating at optimal parameters.</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Remedial Directives Box */}
              <div className="border-t border-slate-200 pt-4">
                <h4 className="font-bold text-slate-800 text-[10px] uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
                  <Sparkles className="h-4 w-4 text-blue-500" />
                  Clinical Action Directives
                </h4>
                <div className="space-y-2 text-xs">
                  {remedyList.map((remedy, idx) => (
                    <div key={idx} className="p-3 bg-slate-50 rounded text-slate-700 flex items-start gap-3 border border-slate-150 font-semibold uppercase tracking-wider">
                      <div className="h-5 w-5 bg-blue-50 text-blue-700 border border-blue-200 font-extrabold rounded-full flex items-center justify-center flex-shrink-0 text-[10px]">
                        {idx + 1}
                      </div>
                      <span className="leading-relaxed">{remedy}</span>
                    </div>
                  ))}
                  {remedyList.length === 0 && (
                    <div className="text-xs text-slate-400 italic">No remedies pending. Roster checks indicate fully safe operations.</div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="py-24 text-center flex flex-col items-center justify-center">
              <FileText className="h-10 w-10 text-slate-300 mb-3" />
              <h4 className="font-bold text-slate-800 text-xs">Select Facility</h4>
              <p className="text-xs text-slate-400 mt-1 max-w-sm">
                Choose a PHC/CHC on the left registry panel to pull operational diagnostic action plans.
              </p>
            </div>
          )}

          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 text-center border-t border-slate-150 pt-3 mt-4">
            * Warning: Underperforming reports are recalculated dynamically upon roster changes or inventory updates.
          </div>
        </div>
      </div>
    </div>
  );
}
