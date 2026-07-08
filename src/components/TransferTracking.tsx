/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  Truck, 
  MapPin, 
  Clock, 
  Search, 
  Filter, 
  Download, 
  FileSpreadsheet, 
  FileText, 
  CheckCircle2, 
  AlertCircle, 
  Activity, 
  ShieldAlert, 
  RefreshCw, 
  Play, 
  ArrowRight,
  UserCheck,
  Calendar,
  Layers,
  ChevronRight,
  Sparkles
} from 'lucide-react';
import { ResourceRedistribution, HealthCenter, User } from '../types';

interface TransferTrackingProps {
  currentUser: User;
}

const WORKFLOW_STEPS: Record<string, string[]> = {
  Medicine: ['Pending', 'Approved', 'Packed', 'Vehicle Assigned', 'In Transit', 'Delivered', 'Inventory Updated'],
  'Lab Kit': ['Pending', 'Approved', 'Packed', 'Vehicle Assigned', 'In Transit', 'Delivered', 'Inventory Updated'],
  Bed: ['Pending', 'Ambulance Assigned', 'Patient Picked Up', 'En Route', 'Arrived', 'Admitted'],
  Doctor: ['Pending', 'Approved', 'Doctor Notified', 'Travelling', 'Checked In', 'Active'],
  Equipment: ['Pending', 'Approved', 'Packed', 'Vehicle Assigned', 'In Transit', 'Installed']
};

export default function TransferTracking({ currentUser }: TransferTrackingProps) {
  const [transfers, setTransfers] = useState<ResourceRedistribution[]>([]);
  const [centers, setCenters] = useState<HealthCenter[]>([]);
  const [loading, setLoading] = useState(true);
  const [simulating, setSimulating] = useState(false);
  const [selectedTransfer, setSelectedTransfer] = useState<ResourceRedistribution | null>(null);

  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('All');
  const [centerFilter, setCenterFilter] = useState<string>('All');
  const [dateFilter, setDateFilter] = useState<string>('All');

  const fetchTransfers = async () => {
    try {
      const [resRedist, resCenters] = await Promise.all([
        fetch('/api/redistribution'),
        fetch('/api/centers')
      ]);
      if (resRedist.ok) {
        const data = await resRedist.json();
        // The endpoint returns { active, aiProposals }
        setTransfers(data?.active || []);
      }
      if (resCenters.ok) {
        setCenters(await resCenters.json() || []);
      }
    } catch (err) {
      console.warn('Failed to fetch transfers tracking data (possibly server restarting):', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTransfers();
    const interval = setInterval(fetchTransfers, 5000); // Poll every 5s for live updates
    return () => clearInterval(interval);
  }, []);

  // Set initial selected transfer if none is selected
  useEffect(() => {
    const safeTransfers = Array.isArray(transfers) ? transfers : [];
    if (safeTransfers.length > 0 && !selectedTransfer) {
      setSelectedTransfer(safeTransfers[0]);
    } else if (selectedTransfer) {
      // Keep selected transfer details synced with latest polled state
      const updated = safeTransfers.find(t => t && t.id === selectedTransfer.id);
      if (updated) {
        setSelectedTransfer(updated);
      }
    }
  }, [transfers]);

  // Manually tick the simulation
  const handleTriggerTick = async () => {
    setSimulating(true);
    try {
      const res = await fetch('/api/redistribution/tick', {
        method: 'POST'
      });
      if (res.ok) {
        const data = await res.json();
        setTransfers(data?.active || []);
      }
    } catch (err) {
      console.error('Failed to trigger simulation tick:', err);
    } finally {
      setSimulating(false);
    }
  };

  // Helper to determine if status is a final status
  const isCompleted = (item: ResourceRedistribution) => {
    if (!item || !item.itemType) return false;
    const steps = WORKFLOW_STEPS[item.itemType] || WORKFLOW_STEPS['Medicine'];
    return item.status === steps[steps.length - 1];
  };

  // Safe references
  const safeTransfers = Array.isArray(transfers) ? transfers : [];

  // Filter transfers
  const activeTransfers = safeTransfers.filter(t => t && !isCompleted(t) && t.status !== 'Rejected');
  const historicTransfers = safeTransfers.filter(t => t && (isCompleted(t) || t.status === 'Rejected'));

  const filteredHistory = historicTransfers.filter(t => {
    if (!t) return false;
    const matchesSearch = (t.transferId || '').toLowerCase().includes(searchQuery.toLowerCase()) || 
                          (t.itemName || '').toLowerCase().includes(searchQuery.toLowerCase());
    const matchesType = typeFilter === 'All' || t.itemType === typeFilter;
    const matchesCenter = centerFilter === 'All' || t.fromCenterId === centerFilter || t.toCenterId === centerFilter;
    
    let matchesDate = true;
    if (dateFilter !== 'All') {
      matchesDate = t.date === dateFilter;
    }

    return matchesSearch && matchesType && matchesCenter && matchesDate;
  });

  // Export functions
  const handleExportCSV = () => {
    const headers = ['Transfer ID', 'Resource Type', 'Item Name', 'Quantity', 'Source Facility', 'Destination Facility', 'Date Filed', 'Assigned Vehicle', 'Assigned Driver', 'Final Status', 'Priority'];
    const rows = filteredHistory.map(t => [
      t.transferId,
      t.itemType,
      t.itemName,
      t.quantity,
      t.fromCenterName,
      t.toCenterName,
      t.date,
      t.vehicleName || 'N/A',
      t.driverName || 'N/A',
      t.status,
      t.priority
    ]);

    const csvContent = "data:text/csv;charset=utf-8," 
      + [headers.join(','), ...rows.map(e => e.map(val => `"${val}"`).join(','))].join('\n');
    
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `District_Health_Logistics_Ledger_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handlePrintPDF = () => {
    window.print();
  };

  // Render visual progress timeline for a transfer
  const renderTimeline = (item: ResourceRedistribution) => {
    if (!item) return null;
    const steps = WORKFLOW_STEPS[item.itemType || 'Medicine'] || WORKFLOW_STEPS['Medicine'];
    const currentIdx = item.currentStepIndex || 0;
    const isItemRejected = item.status === 'Rejected';

    if (isItemRejected) {
      return (
        <div className="bg-rose-50 border border-rose-200 rounded-lg p-4 flex items-start gap-3 mt-3">
          <AlertCircle className="h-5 w-5 text-rose-500 shrink-0 mt-0.5" />
          <div>
            <h5 className="font-bold text-rose-800 text-xs uppercase tracking-wider">Transfer Cancelled / Rejected</h5>
            <p className="text-xs text-rose-600 mt-1">This resource redistribution recommendation was rejected by the District Admin and removed from active staging pipelines.</p>
          </div>
        </div>
      );
    }

    return (
      <div className="relative pl-6 border-l-2 border-slate-200 space-y-6 py-2 mt-4 ml-3">
        {steps.map((step, idx) => {
          const isDone = idx < currentIdx;
          const isCurrent = idx === currentIdx;
          const isPending = idx > currentIdx;

          // Mapping display label
          let displayLabel = step;
          if (step === 'Bed') displayLabel = 'Patient Space';
          if (step === 'Inventory Updated') displayLabel = 'Completed & Synced';

          return (
            <div key={idx} className="relative flex items-center gap-3">
              {/* Node Circle */}
              <div className={`absolute -left-[31px] w-4.5 h-4.5 rounded-full border-2 flex items-center justify-center transition-all ${
                isDone 
                  ? 'bg-emerald-500 border-emerald-500 text-white' 
                  : isCurrent 
                    ? 'bg-blue-600 border-blue-600 text-white shadow-md shadow-blue-500/20 animate-pulse' 
                    : 'bg-white border-slate-300 text-slate-400'
              }`}>
                {isDone && <CheckCircle2 className="h-3 w-3" />}
                {isCurrent && <Activity className="h-2.5 w-2.5 animate-spin" />}
                {isPending && <div className="h-1.5 w-1.5 rounded-full bg-slate-300" />}
              </div>

              {/* Step Info */}
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <span className={`text-[11px] font-bold uppercase tracking-wider ${
                    isDone 
                      ? 'text-emerald-700' 
                      : isCurrent 
                        ? 'text-blue-700' 
                        : 'text-slate-400'
                  }`}>
                    {displayLabel}
                  </span>
                  {isCurrent && (
                    <span className="text-[9px] bg-blue-100 text-blue-800 font-extrabold px-1.5 py-0.5 rounded uppercase tracking-widest animate-pulse">
                      Active
                    </span>
                  )}
                </div>
                {isCurrent && (
                  <p className="text-[10px] text-slate-500 mt-0.5 font-mono">
                    {item.vehicleName ? `Unit: ${item.vehicleName} | Staff: ${item.driverName}` : 'Preparing physical dispatch details...'}
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  // Date filters list
  const uniqueDates = Array.from(new Set(historicTransfers.map(t => t.date).filter(Boolean)));

  return (
    <div className="space-y-6 font-sans">
      {/* 1. Header & Command Console Controls */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between border-b border-slate-200 pb-5">
        <div>
          <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1 flex items-center gap-1">
            <Truck className="h-3.5 w-3.5 text-blue-500" />
            Government Health Operations Command Center
          </p>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Resource Transfer Tracking & Logistics</h1>
        </div>
        
        {/* Hackathon Demo Simulation Controller */}
        <div className="mt-4 md:mt-0 flex items-center gap-3 bg-slate-900 text-slate-200 p-2.5 rounded-lg border border-slate-800 shadow-lg">
          <div className="shrink-0">
            <p className="text-[9px] text-slate-400 font-bold uppercase tracking-widest leading-none">Simulation Controller</p>
            <p className="text-[10px] text-emerald-400 font-semibold mt-1">Automatic & Manual Ticks</p>
          </div>
          <button
            onClick={handleTriggerTick}
            disabled={simulating}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-extrabold uppercase tracking-widest rounded transition-all disabled:opacity-50 cursor-pointer"
            title="Force-advance all active transport pipelines by one stage immediately"
          >
            {simulating ? (
              <RefreshCw className="h-3 w-3 animate-spin" />
            ) : (
              <Play className="h-3 w-3 fill-white" />
            )}
            Simulate Next Step
          </button>
        </div>
      </div>

      {/* 2. KPI Metrics Ribbon */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-white border border-slate-200 p-5 rounded-lg shadow-sm flex items-center justify-between">
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Active Deployments</span>
            <h3 className="text-2xl font-mono font-bold text-blue-700 mt-1">{activeTransfers.length}</h3>
            <p className="text-[10px] text-slate-400 mt-1">In dispatch or transit pipelines</p>
          </div>
          <div className="p-3 bg-blue-50 text-blue-500 rounded-lg border border-blue-100">
            <Activity className="h-6 w-6 animate-pulse" />
          </div>
        </div>

        <div className="bg-white border border-slate-200 p-5 rounded-lg shadow-sm flex items-center justify-between">
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">High Priority Logistics</span>
            <h3 className="text-2xl font-mono font-bold text-rose-700 mt-1">
              {activeTransfers.filter(t => t.priority === 'Critical' || t.priority === 'High').length}
            </h3>
            <p className="text-[10px] text-slate-400 mt-1">Urgent clinical deficit re-routing</p>
          </div>
          <div className="p-3 bg-rose-50 text-rose-500 rounded-lg border border-rose-100">
            <ShieldAlert className="h-6 w-6" />
          </div>
        </div>

        <div className="bg-white border border-slate-200 p-5 rounded-lg shadow-sm flex items-center justify-between">
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Transport Assets Live</span>
            <h3 className="text-2xl font-mono font-bold text-amber-700 mt-1">
              {activeTransfers.filter(t => t.vehicleName).length} UNITS
            </h3>
            <p className="text-[10px] text-slate-400 mt-1">Assigned ambulances & trucks</p>
          </div>
          <div className="p-3 bg-amber-50 text-amber-500 rounded-lg border border-amber-100">
            <Truck className="h-6 w-6" />
          </div>
        </div>

        <div className="bg-white border border-slate-200 p-5 rounded-lg shadow-sm flex items-center justify-between">
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Archived Deliveries</span>
            <h3 className="text-2xl font-mono font-bold text-emerald-700 mt-1">
              {historicTransfers.filter(t => t.status !== 'Rejected').length} COMPLETED
            </h3>
            <p className="text-[10px] text-slate-400 mt-1">Audit ledger synchronised</p>
          </div>
          <div className="p-3 bg-emerald-50 text-emerald-500 rounded-lg border border-emerald-100">
            <CheckCircle2 className="h-6 w-6" />
          </div>
        </div>
      </div>

      {/* 3. Real-Time Monitor Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left/Middle Column: Active Transfers List */}
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-lg shadow-sm flex flex-col overflow-hidden">
          <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
            <h4 className="font-bold text-xs uppercase tracking-wider text-slate-800">
              Active Transport & Field Operations ({activeTransfers.length})
            </h4>
            <div className="flex items-center gap-1">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-500"></span>
              </span>
              <span className="text-[10px] font-mono font-bold text-blue-600 uppercase tracking-widest">
                Telemetry Active
              </span>
            </div>
          </div>

          {loading ? (
            <div className="p-12 text-center text-slate-400 flex flex-col items-center">
              <RefreshCw className="h-8 w-8 animate-spin text-blue-600 mb-3" />
              <p className="text-xs uppercase font-bold tracking-widest">Awaiting command logs sync...</p>
            </div>
          ) : activeTransfers.length === 0 ? (
            <div className="p-16 text-center border-b border-slate-100 flex flex-col items-center justify-center">
              <CheckCircle2 className="h-10 w-10 text-emerald-500 mb-2" />
              <h5 className="font-bold text-slate-700 text-xs uppercase tracking-wider">No Active Transfers</h5>
              <p className="text-xs text-slate-400 max-w-sm mt-1">
                All scheduled resource redistributions have reached their destination and completed database synchronisations.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 overflow-y-auto max-h-[520px]">
              {activeTransfers.map((item) => {
                const isSelected = selectedTransfer?.id === item.id;
                return (
                  <div
                    key={item.id}
                    onClick={() => setSelectedTransfer(item)}
                    className={`p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 cursor-pointer transition-all hover:bg-slate-50/80 ${
                      isSelected ? 'bg-blue-50/40 border-l-4 border-blue-600' : ''
                    }`}
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-extrabold text-slate-900 text-xs bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">
                          {item.transferId}
                        </span>
                        <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded uppercase tracking-wider ${
                          item.priority === 'Critical' 
                            ? 'bg-rose-100 text-rose-800' 
                            : item.priority === 'High' 
                              ? 'bg-amber-100 text-amber-800' 
                              : 'bg-blue-100 text-blue-800'
                        }`}>
                          {item.priority}
                        </span>
                        <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                          {item.itemType}
                        </span>
                      </div>

                      {/* Source -> Target Display */}
                      <div className="flex items-center gap-1.5 text-xs text-slate-800 font-medium">
                        <span className="font-bold">{item.fromCenterName}</span>
                        <ArrowRight className="h-3 w-3 text-slate-400 shrink-0" />
                        <span className="font-bold text-blue-700">{item.toCenterName}</span>
                      </div>

                      <p className="text-xs text-slate-500 truncate">
                        Allocation: <strong className="text-slate-800">{item.quantity} units</strong> of {item.itemName}
                      </p>
                    </div>

                    <div className="sm:text-right flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-2 shrink-0">
                      <div className="px-2.5 py-1 bg-blue-50 border border-blue-100 text-blue-700 text-[10px] font-extrabold uppercase tracking-widest rounded-full animate-pulse">
                        {item.status}
                      </div>
                      <div className="flex items-center gap-1 text-[11px] font-mono text-slate-400 font-bold">
                        <Clock className="h-3 w-3 text-slate-400" />
                        ETA: <span className="text-slate-700 font-bold">{item.estimatedArrival || 'N/A'}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Column: Live Status & Detailed Progress timeline */}
        <div className="bg-white border border-slate-200 rounded-lg shadow-sm p-5 flex flex-col justify-between">
          {selectedTransfer ? (
            <div className="space-y-5">
              <div className="border-b border-slate-100 pb-4">
                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block">Live Command Telemetry</span>
                <div className="flex items-center justify-between mt-1">
                  <h4 className="font-mono font-black text-slate-900 text-sm">{selectedTransfer.transferId}</h4>
                  <span className={`text-[10px] font-extrabold px-2.5 py-0.5 rounded uppercase tracking-wider ${
                    selectedTransfer.priority === 'Critical' 
                      ? 'bg-rose-100 text-rose-800 animate-pulse' 
                      : 'bg-slate-100 text-slate-700'
                  }`}>
                    {selectedTransfer.priority} Priority
                  </span>
                </div>
              </div>

              {/* Grid Metadata */}
              <div className="grid grid-cols-2 gap-4 text-xs">
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block">Resource Category</span>
                  <span className="font-bold text-slate-800 block mt-0.5">{selectedTransfer.itemType}</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block">Target Item</span>
                  <span className="font-bold text-slate-800 block mt-0.5 truncate" title={selectedTransfer.itemName}>
                    {selectedTransfer.itemName}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block">Dispatch Qty</span>
                  <span className="font-bold text-slate-800 block mt-0.5">{selectedTransfer.quantity} units</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block">Live ETA</span>
                  <span className="font-mono font-bold text-blue-700 block mt-0.5">{selectedTransfer.estimatedArrival || 'Calculating...'}</span>
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 font-medium">Assigned Transport:</span>
                  <strong className="text-slate-800">{selectedTransfer.vehicleName || 'Awaiting assignment'}</strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 font-medium">Assigned Operator:</span>
                  <strong className="text-slate-800">{selectedTransfer.driverName || 'Awaiting assignment'}</strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 font-medium font-mono">Date Registered:</span>
                  <span className="text-slate-600 font-mono font-bold">{selectedTransfer.date}</span>
                </div>
              </div>

              {/* Progress timeline */}
              <div>
                <span className="text-[10px] uppercase font-black text-slate-500 tracking-wider block mb-3">
                  Live Dispatch Workflow Progression
                </span>
                {renderTimeline(selectedTransfer)}
              </div>
            </div>
          ) : (
            <div className="py-24 text-center text-slate-400 flex flex-col items-center justify-center h-full">
              <Truck className="h-10 w-10 text-slate-300 mb-2.5" />
              <h5 className="font-bold text-xs uppercase tracking-wider text-slate-500">No Target Selected</h5>
              <p className="text-xs text-slate-400 max-w-xs mt-1">
                Select any active transfer deployment from the operations logs to trace live GPS, driver assignments, and progress tracking.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* 4. Historical Ledger & Audit Trail */}
      <div className="bg-white border border-slate-200 rounded-lg shadow-sm overflow-hidden mt-6">
        <div className="p-5 border-b border-slate-100 flex flex-col md:flex-row md:items-center md:justify-between gap-4 bg-slate-50/50">
          <div>
            <h3 className="font-bold text-slate-900 text-sm uppercase tracking-wider">
              Logistics Historical Ledger & Audit Trail
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              Verify closed and archived deployments for strict regional compliance and transparent governmental audit logs.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleExportCSV}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-extrabold uppercase tracking-wider rounded-lg shadow-sm transition-all cursor-pointer"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Export Excel / CSV
            </button>
            <button
              onClick={handlePrintPDF}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-slate-700 hover:bg-slate-800 text-white text-[11px] font-extrabold uppercase tracking-wider rounded-lg shadow-sm transition-all cursor-pointer"
            >
              <FileText className="h-3.5 w-3.5" />
              Print / Export PDF
            </button>
          </div>
        </div>

        {/* Filters Toolbar */}
        <div className="p-4 bg-white border-b border-slate-100 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-xs">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search by ID or item..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500 font-bold text-slate-800 placeholder-slate-400"
            />
          </div>

          {/* Type Filter */}
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-slate-400 shrink-0" />
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="w-full py-1.5 px-3 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white font-bold text-slate-700"
            >
              <option value="All">All Resource Types</option>
              <option value="Medicine">Medicine Transfers</option>
              <option value="Bed">Patient Transfers</option>
              <option value="Doctor">Doctor Reassignments</option>
              <option value="Equipment">Equipment Transfers</option>
              <option value="Lab Kit">Lab Kit Transfers</option>
            </select>
          </div>

          {/* Facility Filter */}
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-slate-400 shrink-0" />
            <select
              value={centerFilter}
              onChange={(e) => setCenterFilter(e.target.value)}
              className="w-full py-1.5 px-3 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white font-bold text-slate-700"
            >
              <option value="All">All Facilities Involved</option>
              {centers.map(c => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>

          {/* Date Filter */}
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-slate-400 shrink-0" />
            <select
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="w-full py-1.5 px-3 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white font-bold text-slate-700"
            >
              <option value="All">All Record Dates</option>
              {uniqueDates.map(d => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Ledger Table */}
        <div className="overflow-x-auto">
          {filteredHistory.length === 0 ? (
            <div className="p-12 text-center text-slate-400">
              <Layers className="h-8 w-8 text-slate-300 mx-auto mb-2" />
              <p className="text-xs font-bold uppercase tracking-widest">No historical logs found matching the filter matrix.</p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-black uppercase text-slate-500 tracking-wider">
                  <th className="p-4 font-bold">Transfer ID</th>
                  <th className="p-4 font-bold">Type</th>
                  <th className="p-4 font-bold">Item & Quantity</th>
                  <th className="p-4 font-bold">Source Center</th>
                  <th className="p-4 font-bold">Destination</th>
                  <th className="p-4 font-bold">Vehicle/Operator</th>
                  <th className="p-4 font-bold">Archived Date</th>
                  <th className="p-4 font-bold">Final Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs font-medium text-slate-700">
                {filteredHistory.map((t) => {
                  return (
                    <tr key={t.id} className="hover:bg-slate-50/50 transition-all">
                      <td className="p-4 font-mono font-bold text-slate-900">{t.transferId}</td>
                      <td className="p-4">
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                          {t.itemType}
                        </span>
                      </td>
                      <td className="p-4">
                        <strong className="text-slate-900">{t.quantity}</strong> x {t.itemName}
                      </td>
                      <td className="p-4 font-semibold">{t.fromCenterName}</td>
                      <td className="p-4 font-semibold text-blue-700">{t.toCenterName}</td>
                      <td className="p-4">
                        {t.vehicleName ? (
                          <div className="font-mono text-[10px] text-slate-500">
                            <strong>{t.vehicleName}</strong><br/>
                            <span className="text-slate-400">{t.driverName}</span>
                          </div>
                        ) : (
                          <span className="text-slate-400">N/A</span>
                        )}
                      </td>
                      <td className="p-4 font-mono font-semibold text-slate-400">{t.date}</td>
                      <td className="p-4">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase tracking-widest ${
                          t.status === 'Rejected'
                            ? 'bg-rose-50 text-rose-700 border border-rose-100'
                            : 'bg-emerald-50 text-emerald-700 border border-emerald-100'
                        }`}>
                          {t.status === 'Rejected' ? 'REJECTED' : 'COMPLETED'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
