/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { 
  Users, 
  Clock, 
  Calendar, 
  AlertTriangle, 
  CheckCircle, 
  Stethoscope, 
  Filter, 
  RefreshCw,
  Loader2,
  PhoneCall,
  UserCheck,
  UserX
} from 'lucide-react';
import { DoctorShift, HealthCenter, User } from '../types';

interface DoctorManagementProps {
  currentUser: User;
  selectedCenterId: string;
  onSelectCenter: (id: string) => void;
}

export default function DoctorManagement({ currentUser, selectedCenterId, onSelectCenter }: DoctorManagementProps) {
  const [centers, setCenters] = useState<HealthCenter[]>([]);
  const [shifts, setShifts] = useState<DoctorShift[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const fetchShifts = async () => {
    setLoading(true);
    try {
      const [resCenters, resShifts] = await Promise.all([
        fetch('/api/centers'),
        fetch(`/api/doctors${selectedCenterId ? `?centerId=${selectedCenterId}` : ''}`)
      ]);
      setCenters(await resCenters.json());
      setShifts(await resShifts.json());
    } catch (err) {
      console.warn('Failed to fetch doctor rosters (possibly server restarting):', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchShifts();
  }, [selectedCenterId]);

  const handleUpdateStatus = async (shiftId: string, newStatus: 'Present' | 'On Leave' | 'On Call') => {
    setUpdatingId(shiftId);
    try {
      const response = await fetch(`/api/doctors/${shiftId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus })
      });

      if (response.ok) {
        // Optimistically update or re-fetch
        setShifts(prev => prev.map(s => s.id === shiftId ? { ...s, status: newStatus } : s));
      }
    } catch (err) {
      console.error('Failed to log doctor shift update:', err);
    } finally {
      setUpdatingId(null);
    }
  };

  const filteredShifts = shifts;

  // Stats calculations
  const totalRoster = shifts.length;
  const presentCount = shifts.filter(s => s.status === 'Present').length;
  const leaveCount = shifts.filter(s => s.status === 'On Leave').length;
  const callCount = shifts.filter(s => s.status === 'On Call').length;
  const attendanceRate = totalRoster > 0 ? Math.round((presentCount / totalRoster) * 100) : 0;

  return (
    <div className="space-y-6 font-sans">
      {/* Roster Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between border-b border-slate-200 pb-5">
        <div>
          <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">Roster Management &bull; Active Shift Log</p>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Physician Shifts & Roster</h1>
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
            onClick={fetchShifts}
            className="p-2 border border-slate-200 rounded-lg hover:bg-slate-50 transition-all text-slate-500"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Roster Summary Rows */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-5">
        {/* Metric 1 */}
        <div className="bg-white border border-slate-200 p-6 rounded-lg shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Attendance Rate</span>
            <Users className="h-5 w-5 text-slate-400" />
          </div>
          <h3 className={`text-xl font-bold mt-2 font-mono ${attendanceRate < 70 ? 'text-rose-600' : 'text-blue-700'}`}>{attendanceRate}%</h3>
          <p className="text-[11px] text-slate-400 mt-1">Average daily attendance ratio</p>
        </div>

        {/* Metric 2 */}
        <div className="bg-white border border-slate-200 p-6 rounded-lg shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Doctors Present</span>
            <UserCheck className="h-5 w-5 text-emerald-500" />
          </div>
          <h3 className="text-xl font-bold text-emerald-700 mt-2 font-mono">{presentCount} PRESENT</h3>
          <p className="text-[11px] text-slate-400 mt-1">Physicians on duty today</p>
        </div>

        {/* Metric 3 */}
        <div className="bg-white border border-slate-200 p-6 rounded-lg shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Elective Leaves</span>
            <UserX className="h-5 w-5 text-rose-400" />
          </div>
          <h3 className="text-xl font-bold text-slate-700 mt-2 font-mono">{leaveCount} LEAVES</h3>
          <p className="text-[11px] text-slate-400 mt-1">Physicians absent today</p>
        </div>

        {/* Metric 4 */}
        <div className="bg-white border border-slate-200 p-6 rounded-lg shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">On Call Coverage</span>
            <PhoneCall className="h-5 w-5 text-blue-400" />
          </div>
          <h3 className="text-xl font-bold text-slate-700 mt-2 font-mono">{callCount} ON CALL</h3>
          <p className="text-[11px] text-slate-400 mt-1">Standby trauma emergency teams</p>
        </div>
      </div>

      {/* Staff Shortage Warn Block */}
      {attendanceRate < 65 && (
        <div className="bg-rose-50 border border-rose-150 p-4 rounded-lg text-rose-900 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-rose-500 flex-shrink-0 animate-bounce mt-0.5" />
          <div>
            <h4 className="font-bold text-xs uppercase tracking-wider">Critical District Doctor Shortage Detected</h4>
            <p className="text-xs mt-1 leading-normal text-rose-800">
              Staff attendance falls below the safety buffer of 65%. OPD queue times may be delayed.
              Please utilize the **AI Redistribution** tab to request standby physicians from fully staffed centers.
            </p>
          </div>
        </div>
      )}

      {/* Shifts Grid list */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 bg-white border border-slate-200 rounded-lg">
          <Loader2 className="h-8 w-8 text-blue-600 animate-spin mb-3" />
          <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Synchronizing medical rosters...</p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-150">
              <thead className="bg-slate-50/50">
                <tr className="text-left text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  <th className="py-3 px-5">Physician Details</th>
                  <th className="py-3 px-5">Clinical Specialty</th>
                  <th className="py-3 px-5">Assigned Shift</th>
                  <th className="py-3 px-5">Roster Status</th>
                  <th className="py-3 px-5 text-right">Roster Control</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredShifts.map(shift => {
                  const facilityName = centers.find(c => c.id === shift.centerId)?.name || 'Unknown';
                  const isAuthorized = currentUser.role === 'District Admin' || currentUser.centerId === shift.centerId;

                  // Status indicators
                  let statusStyles = 'bg-blue-50 text-blue-700 border-blue-100';
                  if (shift.status === 'On Leave') statusStyles = 'bg-rose-50 text-rose-700 border-rose-100';
                  else if (shift.status === 'On Call') statusStyles = 'bg-indigo-50 text-indigo-700 border-indigo-100';

                  return (
                    <tr key={shift.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="py-3 px-5 font-bold text-slate-900">
                        <div>
                          <div className="flex items-center gap-2">
                            <Stethoscope className="h-3.5 w-3.5 text-slate-400" />
                            <span className="uppercase tracking-wider">{shift.doctorName}</span>
                          </div>
                          <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block mt-1">{facilityName}</span>
                        </div>
                      </td>
                      <td className="py-3 px-5 text-slate-600 font-semibold uppercase tracking-wider">{shift.specialty}</td>
                      <td className="py-3 px-5">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 uppercase tracking-wider">
                          <Clock className="h-3.5 w-3.5 text-slate-400" />
                          {shift.shift} Shift
                        </span>
                      </td>
                      <td className="py-3 px-5">
                        <span className={`inline-flex px-2 py-0.5 border rounded text-[10px] font-bold uppercase tracking-wider ${statusStyles}`}>
                          {shift.status}
                        </span>
                      </td>
                      <td className="py-3 px-5 text-right">
                        {isAuthorized ? (
                          <div className="flex items-center justify-end gap-1.5">
                            {updatingId === shift.id ? (
                              <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
                            ) : (
                              <>
                                <button
                                  onClick={() => handleUpdateStatus(shift.id, 'Present')}
                                  disabled={shift.status === 'Present'}
                                  className={`px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider transition-all border ${
                                    shift.status === 'Present'
                                      ? 'bg-blue-50 text-blue-800 border-blue-200'
                                      : 'bg-white hover:bg-slate-50 text-slate-600 border-slate-200'
                                  }`}
                                >
                                  Present
                                </button>
                                <button
                                  onClick={() => handleUpdateStatus(shift.id, 'On Call')}
                                  disabled={shift.status === 'On Call'}
                                  className={`px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider transition-all border ${
                                    shift.status === 'On Call'
                                      ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
                                      : 'bg-white hover:bg-slate-50 text-slate-600 border-slate-200'
                                  }`}
                                >
                                  On Call
                                </button>
                                <button
                                  onClick={() => handleUpdateStatus(shift.id, 'On Leave')}
                                  disabled={shift.status === 'On Leave'}
                                  className={`px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider transition-all border ${
                                    shift.status === 'On Leave'
                                      ? 'bg-rose-50 text-rose-800 border-rose-200'
                                      : 'bg-white hover:bg-slate-50 text-slate-600 border-slate-200'
                                  }`}
                                >
                                  Leave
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
