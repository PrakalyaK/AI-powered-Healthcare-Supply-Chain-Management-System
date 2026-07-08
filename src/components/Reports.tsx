/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  FileSpreadsheet, 
  FileText, 
  Download, 
  Printer, 
  Calendar, 
  CheckCircle, 
  AlertCircle,
  RefreshCw 
} from 'lucide-react';
import { User, HealthCenter, MedicineStock, DoctorShift } from '../types';

interface ReportsProps {
  currentUser: User;
}

export default function Reports({ currentUser }: ReportsProps) {
  const [centers, setCenters] = useState<HealthCenter[]>([]);
  const [inventory, setInventory] = useState<MedicineStock[]>([]);
  const [shifts, setShifts] = useState<DoctorShift[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedReportType, setSelectedReportType] = useState<'inventory' | 'beds' | 'doctors' | 'trends' | 'ai'>('inventory');

  const fetchReportData = async () => {
    setLoading(true);
    try {
      const [resCenters, resInventory, resShifts] = await Promise.all([
        fetch('/api/centers'),
        fetch('/api/inventory'),
        fetch('/api/doctors')
      ]);
      setCenters(await resCenters.json());
      setInventory(await resInventory.json());
      setShifts(await resShifts.json());
    } catch (err) {
      console.warn('Failed to load report metrics (possibly server restarting):', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReportData();
  }, []);

  const handleCsvExport = () => {
    let headers: string[] = [];
    let rows: string[][] = [];
    let filename = '';

    if (selectedReportType === 'inventory') {
      headers = ['Medicine ID', 'Medicine Name', 'Category', 'Current Stock', 'Daily Usage', 'Safety Limit', 'Depletion Days', 'Expiry Date'];
      rows = inventory.map(item => [
        item.id,
        item.name,
        item.category,
        String(item.currentStock),
        String(item.dailyUsage),
        String(item.minRequiredStock),
        String(Math.round(item.currentStock / Math.max(1, item.dailyUsage))),
        item.expiryDate
      ]);
      filename = 'Medicine_Inventory_Report.csv';
    } else if (selectedReportType === 'beds') {
      headers = ['Center ID', 'Center Name', 'Total Bed Space', 'Available Beds', 'Occupied Beds', 'Bed Occupancy %'];
      rows = centers.map(c => [
        c.id,
        c.name,
        String(c.totalBeds),
        String(c.availableBeds),
        String(c.totalBeds - c.availableBeds),
        String(Math.round(((c.totalBeds - c.availableBeds) / c.totalBeds) * 100)) + '%'
      ]);
      filename = 'Bed_Occupancy_Report.csv';
    } else if (selectedReportType === 'doctors') {
      headers = ['Shift ID', 'Doctor Name', 'Specialty', 'Duty Station', 'Shift Time', 'Attendance Status', 'Duty Date'];
      rows = shifts.map(s => [
        s.id,
        s.doctorName,
        s.specialty,
        centers.find(c => c.id === s.centerId)?.name || 'N/A',
        s.shift,
        s.status,
        s.date
      ]);
      filename = 'Physician_Attendance_Report.csv';
    } else if (selectedReportType === 'trends') {
      headers = ['Date', 'Outpatients Registered', 'Admissions Logged', 'Seasonal Factor', 'Dengue Warning Flag'];
      rows = [
        ['2026-07-01', '142', '21', 'Summer Flu Season', 'False'],
        ['2026-07-02', '156', '24', 'Summer Flu Season', 'False'],
        ['2026-07-03', '168', '29', 'Summer Flu Season', 'True'],
        ['2026-07-04', '180', '32', 'Summer Flu Season', 'True']
      ];
      filename = 'Patient_Surge_Trends.csv';
    } else {
      headers = ['ID', 'Redistribution Proposed', 'From Site', 'To Site', 'Transfer Item', 'Quantity Allocated', 'Approval Status'];
      rows = [
        ['R001', 'Transfer 250 Paracetamol tablets from PHC Madipakkam to PHC Kovilpatti', 'PHC Madipakkam', 'PHC Kovilpatti', 'Paracetamol 500mg', '250', 'Approved'],
        ['R002', 'Assign Dr. Ramesh Kumar shift from PHC Madipakkam to PHC Kovilpatti', 'PHC Madipakkam', 'PHC Kovilpatti', 'Doctor Shift GP', '1', 'Pending'],
        ['R003', 'Deploy 3 extra inpatient bed frames from CHC Tambaram to CHC Chengalpattu', 'CHC Tambaram', 'CHC Chengalpattu', 'Hospital Beds', '3', 'Approved']
      ];
      filename = 'AI_Redistribution_Log.csv';
    }

    const csvContent = "data:text/csv;charset=utf-8," 
      + [headers.join(','), ...rows.map(e => e.map(val => `"${val.replace(/"/g, '""')}"`).join(','))].join('\n');
    
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handlePrint = () => {
    window.print();
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-[50vh]">
        <RefreshCw className="h-8 w-8 text-blue-600 animate-spin mb-3" />
        <p className="text-slate-400 font-bold text-xs uppercase tracking-widest">Generating Operations Records...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 font-sans">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between border-b border-slate-200 pb-5">
        <div>
          <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">District Records Hub &bull; Reports</p>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Compliance & Analytics Reports</h1>
        </div>
        <div className="mt-4 md:mt-0 flex gap-2">
          <button
            onClick={handleCsvExport}
            className="inline-flex items-center px-4 py-2 border border-slate-200 text-xs font-bold text-slate-700 bg-white hover:bg-slate-50 rounded-lg shadow-sm transition-all"
          >
            <FileSpreadsheet className="h-4 w-4 mr-2 text-emerald-600" />
            Export Excel/CSV
          </button>
          <button
            onClick={handlePrint}
            className="inline-flex items-center px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg shadow-sm transition-all"
          >
            <Printer className="h-4 w-4 mr-2" />
            Generate PDF
          </button>
        </div>
      </div>

      {/* Report Selection Sidebar + Data Table Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div className="bg-white border border-slate-200 rounded-lg p-3 space-y-1">
          <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block px-3 mb-2">Available Categories</span>
          <button
            onClick={() => setSelectedReportType('inventory')}
            className={`w-full flex items-center gap-3 px-3 py-2.5 text-xs font-bold rounded-lg transition-all ${
              selectedReportType === 'inventory'
                ? 'bg-blue-600 text-white shadow-md'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span>Medicine Inventory</span>
          </button>
          <button
            onClick={() => setSelectedReportType('beds')}
            className={`w-full flex items-center gap-3 px-3 py-2.5 text-xs font-bold rounded-lg transition-all ${
              selectedReportType === 'beds'
                ? 'bg-blue-600 text-white shadow-md'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span>Bed Occupancy Rates</span>
          </button>
          <button
            onClick={() => setSelectedReportType('doctors')}
            className={`w-full flex items-center gap-3 px-3 py-2.5 text-xs font-bold rounded-lg transition-all ${
              selectedReportType === 'doctors'
                ? 'bg-blue-600 text-white shadow-md'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span>Doctor Attendance</span>
          </button>
          <button
            onClick={() => setSelectedReportType('trends')}
            className={`w-full flex items-center gap-3 px-3 py-2.5 text-xs font-bold rounded-lg transition-all ${
              selectedReportType === 'trends'
                ? 'bg-blue-600 text-white shadow-md'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span>Patient surge Trends</span>
          </button>
          <button
            onClick={() => setSelectedReportType('ai')}
            className={`w-full flex items-center gap-3 px-3 py-2.5 text-xs font-bold rounded-lg transition-all ${
              selectedReportType === 'ai'
                ? 'bg-blue-600 text-white shadow-md'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span>AI Recommendations</span>
          </button>
        </div>

        {/* Printable Letterhead Wrapper */}
        <div id="printable-report" className="bg-white border border-slate-200 rounded-lg p-6 lg:col-span-3">
          {/* Mock Nodal Header for Printing */}
          <div className="border-b-2 border-double border-slate-300 pb-5 mb-6 text-center">
            <h2 className="text-sm font-bold text-slate-800 tracking-wide uppercase">Ministry of Health & Family Welfare</h2>
            <h3 className="text-xs text-slate-500 font-semibold tracking-wider">District Medical Intelligence Terminal &bull; Central Zone</h3>
            <p className="text-[10px] text-slate-400 font-mono mt-1">Report Generated on: {new Date().toLocaleDateString()}</p>
          </div>

          {selectedReportType === 'inventory' && (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Medicine Stock Trajectories</h4>
                <span className="text-[10px] text-slate-400 font-mono">Records count: {inventory.length}</span>
              </div>
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-150 text-xs">
                  <thead>
                    <tr className="text-left font-bold text-slate-400 bg-slate-50 py-2">
                      <th className="py-2 px-3">ID</th>
                      <th className="py-2 px-3">Name</th>
                      <th className="py-2 px-3">Category</th>
                      <th className="py-2 px-3 text-right">Stock</th>
                      <th className="py-2 px-3 text-right">Daily Usage</th>
                      <th className="py-2 px-3 text-right">Depletion (Days)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono text-slate-700">
                    {inventory.slice(0, 15).map(item => (
                      <tr key={item.id} className="hover:bg-slate-50/50">
                        <td className="py-2 px-3">{item.id}</td>
                        <td className="py-2 px-3 font-bold text-slate-900 font-sans">{item.name}</td>
                        <td className="py-2 px-3 font-sans">{item.category}</td>
                        <td className="py-2 px-3 text-right font-bold">{item.currentStock}</td>
                        <td className="py-2 px-3 text-right">{item.dailyUsage}</td>
                        <td className="py-2 px-3 text-right font-bold text-blue-600">
                          {Math.round(item.currentStock / Math.max(1, item.dailyUsage))} days
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {selectedReportType === 'beds' && (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Inpatient Bed Load Ledger</h4>
                <span className="text-[10px] text-slate-400 font-mono">Facilities: {centers.length}</span>
              </div>
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-150 text-xs">
                  <thead>
                    <tr className="text-left font-bold text-slate-400 bg-slate-50 py-2">
                      <th className="py-2 px-3">Center Name</th>
                      <th className="py-2 px-3">Type</th>
                      <th className="py-2 px-3 text-right">Total Beds</th>
                      <th className="py-2 px-3 text-right">Available</th>
                      <th className="py-2 px-3 text-right">Occupied</th>
                      <th className="py-2 px-3 text-right">Occupancy %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono text-slate-700">
                    {centers.map(c => {
                      const occupied = c.totalBeds - c.availableBeds;
                      const occupancyRate = Math.round((occupied / c.totalBeds) * 100);
                      return (
                        <tr key={c.id}>
                          <td className="py-2.5 px-3 font-bold text-slate-900 font-sans">{c.name}</td>
                          <td className="py-2.5 px-3 font-sans">
                            <span className="px-1.5 py-0.5 bg-slate-100 rounded text-[9px] uppercase font-bold">{c.type}</span>
                          </td>
                          <td className="py-2.5 px-3 text-right font-bold">{c.totalBeds}</td>
                          <td className="py-2.5 px-3 text-right text-emerald-600">{c.availableBeds}</td>
                          <td className="py-2.5 px-3 text-right">{occupied}</td>
                          <td className={`py-2.5 px-3 text-right font-bold ${occupancyRate > 80 ? 'text-rose-600' : 'text-slate-800'}`}>
                            {occupancyRate}%
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {selectedReportType === 'doctors' && (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Physician Roster & Attendance Logs</h4>
                <span className="text-[10px] text-slate-400 font-mono">Active Duty list</span>
              </div>
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-150 text-xs">
                  <thead>
                    <tr className="text-left font-bold text-slate-400 bg-slate-50 py-2">
                      <th className="py-2 px-3">Doctor Name</th>
                      <th className="py-2 px-3">Specialty</th>
                      <th className="py-2 px-3">Duty Station</th>
                      <th className="py-2 px-3">Shift</th>
                      <th className="py-2 px-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono text-slate-700">
                    {shifts.slice(0, 15).map(s => (
                      <tr key={s.id}>
                        <td className="py-2 px-3 font-bold text-slate-900 font-sans">{s.doctorName}</td>
                        <td className="py-2 px-3 font-sans">{s.specialty}</td>
                        <td className="py-2 px-3 font-sans">{centers.find(c => c.id === s.centerId)?.name || 'N/A'}</td>
                        <td className="py-2 px-3">{s.shift}</td>
                        <td className="py-2 px-3">
                          <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold ${
                            s.status === 'Present' ? 'bg-emerald-50 text-emerald-800' : s.status === 'On Call' ? 'bg-blue-50 text-blue-800' : 'bg-rose-50 text-rose-800'
                          }`}>
                            {s.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {selectedReportType === 'trends' && (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Patient Volume Outbreak Surgeon Log</h4>
                <span className="text-[10px] text-slate-400 font-mono">Outbreak Level 3 Dengue</span>
              </div>
              <div className="p-4 bg-rose-50 border border-rose-100 text-rose-900 rounded-lg text-xs leading-relaxed">
                <h5 className="font-bold flex items-center gap-1 mb-1 text-rose-850">
                  <AlertCircle className="h-4 w-4" />
                  Predictive Seasonal Surge Alert (Dengue Outbreak Zone)
                </h5>
                AI Forecasting indicates a potential **32% increase** in outpatients seeking diagnostic tests for vector-borne diseases in the western sub-district. Standard emergency guidelines recommend establishing separate screening counters at PHC Kovilpatti.
              </div>
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-150 text-xs">
                  <thead>
                    <tr className="text-left font-bold text-slate-400 bg-slate-50 py-2">
                      <th className="py-2 px-3">Reporting Period</th>
                      <th className="py-2 px-3">Total Registered OPD</th>
                      <th className="py-2 px-3">Emergency Admissions</th>
                      <th className="py-2 px-3">Seasonal Surging</th>
                      <th className="py-2 px-3">Outbreak Threat</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono text-slate-700">
                    <tr>
                      <td className="py-2 px-3">2026-07-01</td>
                      <td className="py-2 px-3">142 patients</td>
                      <td className="py-2 px-3">21 beds filled</td>
                      <td className="py-2 px-3 font-sans">Flu Surges (Moderate)</td>
                      <td className="py-2 px-3 text-emerald-600 font-bold">Safe</td>
                    </tr>
                    <tr>
                      <td className="py-2 px-3">2026-07-02</td>
                      <td className="py-2 px-3">156 patients</td>
                      <td className="py-2 px-3">24 beds filled</td>
                      <td className="py-2 px-3 font-sans">Flu Surges (Moderate)</td>
                      <td className="py-2 px-3 text-emerald-600 font-bold">Safe</td>
                    </tr>
                    <tr>
                      <td className="py-2 px-3">2026-07-03</td>
                      <td className="py-2 px-3">168 patients</td>
                      <td className="py-2 px-3">29 beds filled</td>
                      <td className="py-2 px-3 font-sans">Flu Surges (Critical)</td>
                      <td className="py-2 px-3 text-rose-600 font-bold">Dengue Cluster Threat</td>
                    </tr>
                    <tr>
                      <td className="py-2 px-3">2026-07-04</td>
                      <td className="py-2 px-3">180 patients</td>
                      <td className="py-2 px-3">32 beds filled</td>
                      <td className="py-2 px-3 font-sans">Flu Surges (Critical)</td>
                      <td className="py-2 px-3 text-rose-600 font-bold">Dengue Cluster Threat</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {selectedReportType === 'ai' && (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">AI Autonomous Allocations Log</h4>
                <span className="text-[10px] text-slate-400 font-mono">District Optimization Terminal</span>
              </div>
              <div className="space-y-3 text-xs text-slate-700 leading-relaxed">
                <div className="p-3.5 border border-slate-100 rounded-lg bg-slate-50/50">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-bold text-slate-900">Transfer 250 units of Paracetamol 500mg</span>
                    <span className="text-[10px] bg-emerald-50 text-emerald-800 font-bold px-2 py-0.5 rounded border border-emerald-100">Approved</span>
                  </div>
                  <p className="text-slate-500 text-[11px] font-mono mb-1.5">Route: PHC Madipakkam &rarr; PHC Kovilpatti</p>
                  <p className="text-slate-600">Balances critical depletion at Kovilpatti (<span className="font-mono text-rose-650">3 days stock</span>) against surplus of 1,200 units at Madipakkam.</p>
                </div>

                <div className="p-3.5 border border-slate-100 rounded-lg bg-slate-50/50">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-bold text-slate-900">Redeploy 1 Doctor Shift (General Medicine)</span>
                    <span className="text-[10px] bg-amber-50 text-amber-800 font-bold px-2 py-0.5 rounded border border-amber-100">Pending Approval</span>
                  </div>
                  <p className="text-slate-500 text-[11px] font-mono mb-1.5">Route: PHC Madipakkam &rarr; PHC Kovilpatti</p>
                  <p className="text-slate-600">Addresses severe understaffing at Kovilpatti where only 40% of standard physicians are active.</p>
                </div>

                <div className="p-3.5 border border-slate-100 rounded-lg bg-slate-50/50">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-bold text-slate-900">Decongest Inpatient Capacity (3 Bed Spaces)</span>
                    <span className="text-[10px] bg-emerald-50 text-emerald-800 font-bold px-2 py-0.5 rounded border border-emerald-100">Approved</span>
                  </div>
                  <p className="text-slate-500 text-[11px] font-mono mb-1.5">Route: CHC Tambaram &rarr; CHC Chengalpattu</p>
                  <p className="text-slate-600">Redistributes vacant bed frameworks to Chengalpattu to prevent emergency ward saturation predicted by footfall forecast.</p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
