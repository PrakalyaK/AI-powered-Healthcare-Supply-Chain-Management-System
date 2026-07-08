/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { 
  Activity, 
  FlaskConical, 
  AlertTriangle, 
  CheckCircle, 
  Filter, 
  RefreshCw, 
  Loader2,
  Plus,
  Minus,
  Wrench,
  Gauge
} from 'lucide-react';
import { LabTest, HealthCenter, User } from '../types';

interface LabTestsProps {
  currentUser: User;
  selectedCenterId: string;
  onSelectCenter: (id: string) => void;
}

export default function LabTests({ currentUser, selectedCenterId, onSelectCenter }: LabTestsProps) {
  const [centers, setCenters] = useState<HealthCenter[]>([]);
  const [labTests, setLabTests] = useState<LabTest[]>([]);
  const [loading, setLoading] = useState(true);
  const [restockingId, setRestockingId] = useState<string | null>(null);

  const fetchLabs = async () => {
    setLoading(true);
    try {
      const [resCenters, resLabs] = await Promise.all([
        fetch('/api/centers'),
        fetch(`/api/lab-tests${selectedCenterId ? `?centerId=${selectedCenterId}` : ''}`)
      ]);
      setCenters(await resCenters.json());
      setLabTests(await resLabs.json());
    } catch (err) {
      console.warn('Failed to load lab indices (possibly server restarting):', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLabs();
  }, [selectedCenterId]);

  const handleRestockKits = async (testId: string, count: number) => {
    setRestockingId(testId);
    try {
      const status = count > 15 ? 'Available' : count > 0 ? 'Low Kit Stock' : 'Out of Stock';
      
      const response = await fetch(`/api/lab-tests/${testId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kitsAvailable: count,
          status
        })
      });

      if (response.ok) {
        setLabTests(prev => prev.map(t => t.id === testId ? { ...t, kitsAvailable: count, status } : t));
      }
    } catch (err) {
      console.error('Failed to update lab kits:', err);
    } finally {
      setRestockingId(null);
    }
  };

  // Stats
  const totalTestsCount = labTests.length;
  const availableCount = labTests.filter(t => t.status === 'Available').length;
  const outOfStockCount = labTests.filter(t => t.status === 'Out of Stock').length;
  const lowKitCount = labTests.filter(t => t.status === 'Low Kit Stock').length;
  const labCoverage = totalTestsCount > 0 ? Math.round((availableCount / totalTestsCount) * 100) : 0;

  return (
    <div className="space-y-6 font-sans">
      {/* Lab Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between border-b border-slate-200 pb-5">
        <div>
          <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">Laboratory Logistics &bull; Diagnostics Registry</p>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Diagnostics Lab Logs</h1>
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
            onClick={fetchLabs}
            className="p-2 border border-slate-200 rounded-lg hover:bg-slate-50 transition-all text-slate-500"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Lab Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-5">
        {/* Stat 1 */}
        <div className="bg-white border border-slate-200 p-6 rounded-lg shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Service Availability</span>
            <Gauge className="h-5 w-5 text-slate-400" />
          </div>
          <h3 className="text-xl font-bold text-blue-700 mt-2 font-mono">{labCoverage}%</h3>
          <p className="text-[11px] text-slate-400 mt-1">Diagnostic services online</p>
        </div>

        {/* Stat 2 */}
        <div className="bg-white border border-slate-200 p-6 rounded-lg shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Services Online</span>
            <CheckCircle className="h-5 w-5 text-emerald-500" />
          </div>
          <h3 className="text-xl font-bold text-emerald-700 mt-2 font-mono">{availableCount} TESTS</h3>
          <p className="text-[11px] text-slate-400 mt-1">Fully operational diagnostic assays</p>
        </div>

        {/* Stat 3 */}
        <div className="bg-white border border-slate-200 p-6 rounded-lg shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Low Kit Warning</span>
            <AlertTriangle className="h-5 w-5 text-amber-500" />
          </div>
          <h3 className="text-xl font-bold text-amber-600 mt-2 font-mono">{lowKitCount} ALERTS</h3>
          <p className="text-[11px] text-slate-400 mt-1">Kits under critical threshold</p>
        </div>

        {/* Stat 4 */}
        <div className="bg-white border border-slate-200 p-6 rounded-lg shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Services Offline</span>
            <AlertTriangle className={`h-5 w-5 ${outOfStockCount > 0 ? 'text-rose-500 animate-pulse' : 'text-slate-400'}`} />
          </div>
          <h3 className="text-xl font-bold text-rose-600 mt-2 font-mono">{outOfStockCount} OFFLINE</h3>
          <p className="text-[11px] text-slate-400 mt-1">Reagents fully depleted</p>
        </div>
      </div>

      {/* Critical Warnings Block */}
      {outOfStockCount > 0 && (
        <div className="bg-rose-50 border border-rose-150 p-4 rounded-lg text-rose-900 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-rose-500 flex-shrink-0 animate-bounce mt-0.5" />
          <div>
            <h4 className="font-bold text-xs uppercase tracking-wider">Critical Diagnostics Disruption Detected</h4>
            <p className="text-xs mt-1 leading-normal text-rose-800">
              There are {outOfStockCount} laboratory services currently offline across the selected facilities.
              Inpatients and OPD diagnostics for these assays are currently blocked. Restock reagent kits immediately.
            </p>
          </div>
        </div>
      )}

      {/* Lab Assay Table */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 bg-white border border-slate-200 rounded-lg">
          <Loader2 className="h-8 w-8 text-blue-600 animate-spin mb-3" />
          <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Syncing test kits databases...</p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-150">
              <thead className="bg-slate-50/50">
                <tr className="text-left text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  <th className="py-3 px-5">Assay / Test Name</th>
                  <th className="py-3 px-5">Diagnostics Category</th>
                  <th className="py-3 px-5">Cumulative Runs</th>
                  <th className="py-3 px-5">Reagent Kits In Stock</th>
                  <th className="py-3 px-5">Availability</th>
                  <th className="py-3 px-5 text-right">Kit Operations</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {labTests.map(test => {
                  const facilityName = centers.find(c => c.id === test.centerId)?.name || 'Unknown';
                  const isAuthorized = currentUser.role === 'District Admin' || currentUser.centerId === test.centerId;

                  let statusStyles = 'bg-blue-50 text-blue-700 border-blue-100';
                  if (test.status === 'Out of Stock') statusStyles = 'bg-rose-50 text-rose-700 border-rose-100 animate-pulse';
                  else if (test.status === 'Low Kit Stock') statusStyles = 'bg-amber-50 text-amber-700 border-amber-100';

                  return (
                    <tr key={test.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="py-3 px-5 font-bold text-slate-900">
                        <div>
                          <div className="flex items-center gap-2">
                            <FlaskConical className="h-3.5 w-3.5 text-slate-400" />
                            <span className="uppercase tracking-wider">{test.testName}</span>
                          </div>
                          <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block mt-1">{facilityName}</span>
                        </div>
                      </td>
                      <td className="py-3 px-5 text-slate-600 font-semibold uppercase tracking-wider">{test.category}</td>
                      <td className="py-3 px-5 text-slate-500 font-bold font-mono">{test.testsRunCount} RUNS</td>
                      <td className="py-3 px-5 font-bold text-slate-900 font-mono">
                        {test.kitsAvailable} KITS
                      </td>
                      <td className="py-3 px-5">
                        <span className={`inline-flex px-2 py-0.5 border rounded text-[10px] font-bold uppercase tracking-wider ${statusStyles}`}>
                          {test.status}
                        </span>
                      </td>
                      <td className="py-3 px-5 text-right">
                        {isAuthorized ? (
                          <div className="flex items-center justify-end gap-1.5">
                            {restockingId === test.id ? (
                              <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
                            ) : (
                              <>
                                <button
                                  onClick={() => handleRestockKits(test.id, test.kitsAvailable + 50)}
                                  className="px-2.5 py-1.5 border border-slate-200 text-[10px] font-bold uppercase tracking-wider text-slate-700 bg-white hover:bg-slate-50 rounded-lg transition-all"
                                  title="Add +50 Kits"
                                >
                                  +50 Kits
                                </button>
                                <button
                                  onClick={() => handleRestockKits(test.id, 0)}
                                  disabled={test.kitsAvailable === 0}
                                  className="px-2.5 py-1.5 border border-rose-200 text-[10px] font-bold uppercase tracking-wider text-rose-600 bg-rose-50 hover:bg-rose-100 rounded-lg transition-all disabled:opacity-40"
                                  title="Clear Kits (Depletion Test)"
                                >
                                  Simulate Shortage
                                </button>
                              </>
                            )}
                          </div>
                        ) : (
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">View Only</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
