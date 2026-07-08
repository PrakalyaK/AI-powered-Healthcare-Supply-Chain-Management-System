/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { 
  Sparkles, 
  ArrowRight, 
  CheckCircle, 
  XCircle, 
  Pill, 
  Bed, 
  Users, 
  AlertTriangle, 
  RefreshCw, 
  Plus,
  Loader2,
  Clock,
  MapPin,
  ChevronRight
} from 'lucide-react';
import { ResourceRedistribution, HealthCenter, User } from '../types';

interface RedistributionProps {
  currentUser: User;
}

export default function Redistribution({ currentUser }: RedistributionProps) {
  const [centers, setCenters] = useState<HealthCenter[]>([]);
  const [activeRedists, setActiveRedists] = useState<ResourceRedistribution[]>([]);
  const [aiProposals, setAiProposals] = useState<Omit<ResourceRedistribution, 'id' | 'date' | 'status'>[]>([]);
  const [loading, setLoading] = useState(true);
  const [submittingId, setSubmittingId] = useState<string | null>(null);

  // Manual Transfer Form State
  const [showManualForm, setShowManualForm] = useState(false);
  const [formFromId, setFormFromId] = useState('');
  const [formToId, setFormToId] = useState('');
  const [formType, setFormType] = useState<'Medicine' | 'Bed' | 'Doctor' | 'Equipment' | 'Lab Kit'>('Medicine');
  const [formItemName, setFormItemName] = useState('Paracetamol 500mg');
  const [formQty, setFormQty] = useState(100);
  const [formReason, setFormReason] = useState('');
  const [formLoading, setFormLoading] = useState(false);

  const fetchRedistributions = async () => {
    setLoading(true);
    try {
      const [resCenters, resRedist] = await Promise.all([
        fetch('/api/centers'),
        fetch('/api/redistribution')
      ]);
      setCenters(await resCenters.json() || []);
      
      const redistData = await resRedist.json();
      setActiveRedists(redistData?.active || []);
      setAiProposals(redistData?.aiProposals || []);
    } catch (err) {
      console.warn('Failed to load redistributions (possibly server restarting):', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRedistributions();
  }, []);

  const handleUpdateStatus = async (id: string, status: 'Approved' | 'Rejected') => {
    setSubmittingId(id);
    try {
      const response = await fetch(`/api/redistribution/${id}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status })
      });

      if (response.ok) {
        fetchRedistributions(); // Re-fetch to apply physical changes and recalculate AI proposals!
      }
    } catch (err) {
      console.error('Failed to update redistribution status:', err);
    } finally {
      setSubmittingId(null);
    }
  };

  const handleApplyProposal = async (proposal: Omit<ResourceRedistribution, 'id' | 'date' | 'status'>) => {
    try {
      const response = await fetch('/api/redistribution', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(proposal)
      });

      if (response.ok) {
        fetchRedistributions();
      }
    } catch (err) {
      console.error('Failed to apply redistribution proposal', err);
    }
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (formFromId === formToId) {
      alert('Source and Target facilities must be distinct.');
      return;
    }
    setFormLoading(true);

    const fromName = centers.find(c => c.id === formFromId)?.name || '';
    const toName = centers.find(c => c.id === formToId)?.name || '';

    try {
      const response = await fetch('/api/redistribution', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fromCenterId: formFromId,
          fromCenterName: fromName,
          toCenterId: formToId,
          toCenterName: toName,
          itemType: formType,
          itemName: formItemName,
          quantity: Number(formQty),
          reasoning: formReason || `Manual redistribution logged by ${currentUser.name}.`
        })
      });

      if (response.ok) {
        setShowManualForm(false);
        setFormReason('');
        fetchRedistributions();
      }
    } catch (err) {
      console.error('Failed to file manual transfer:', err);
    } finally {
      setFormLoading(false);
    }
  };

  const handleOpenManual = () => {
    setFormFromId(centers[0]?.id || 'c1');
    setFormToId(centers[1]?.id || 'c2');
    setFormType('Medicine');
    setFormItemName('Paracetamol 500mg');
    setFormQty(500);
    setFormReason('');
    setShowManualForm(true);
  };

  // Stats
  const pendingTransfers = activeRedists.filter(r => r.status === 'Pending');
  const completedTransfers = activeRedists.filter(r => r.status === 'Approved');

  return (
    <div className="space-y-6 font-sans">
      {/* Header and Controls */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between border-b border-slate-200 pb-5">
        <div>
          <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">AI Redistribution Solver &bull; Active Transfers</p>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">AI Resource Redistributions</h1>
        </div>
        <div className="mt-4 md:mt-0 flex gap-3">
          <button
            onClick={fetchRedistributions}
            className="inline-flex items-center px-4 py-2 border border-slate-200 text-xs font-bold uppercase tracking-wider text-slate-700 bg-white hover:bg-slate-50 rounded-lg shadow-sm transition-all"
          >
            <RefreshCw className="h-4 w-4 mr-2" />
            Recalculate AI Proposals
          </button>
          
          <button
            onClick={handleOpenManual}
            className="inline-flex items-center px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold uppercase tracking-wider rounded-lg shadow-md transition-all"
          >
            <Plus className="h-4 w-4 mr-2" />
            File Manual Transfer
          </button>
        </div>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="bg-white border border-slate-200 p-6 rounded-lg shadow-sm">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Automated AI Drafts</span>
          <h3 className="text-xl font-bold text-blue-700 mt-2 font-mono">{aiProposals.length} SOLUTIONS</h3>
          <p className="text-[11px] text-slate-400 mt-1">Sourced from real-time scarcity matching</p>
        </div>

        <div className="bg-white border border-slate-200 p-6 rounded-lg shadow-sm">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Awaiting Sign-off</span>
          <h3 className="text-xl font-bold text-amber-600 mt-2 font-mono">{pendingTransfers.length} TRANSFERS</h3>
          <p className="text-[11px] text-slate-400 mt-1">Requires District Admin approval</p>
        </div>

        <div className="bg-white border border-slate-200 p-6 rounded-lg shadow-sm">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Successfully Completed</span>
          <h3 className="text-xl font-bold text-emerald-700 mt-2 font-mono">{completedTransfers.length} RE-ROUTED</h3>
          <p className="text-[11px] text-slate-400 mt-1">Active deliveries carried out</p>
        </div>
      </div>

      {/* Main Grid: AI Recommendations on Left, Pending List on Right */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 bg-white border border-slate-200 rounded-lg">
          <Loader2 className="h-8 w-8 text-blue-600 animate-spin mb-3" />
          <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Running regional redistribution matrix solvers...</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          {/* AI Recommendations Panel */}
          <div className="bg-white border border-slate-200 p-6 rounded-lg shadow-sm space-y-4">
            <div className="flex items-center justify-between mb-4 border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-bold text-slate-900 text-sm flex items-center gap-1.5 uppercase tracking-wider">
                  <Sparkles className="h-4 w-4 text-blue-500" />
                  AI Resource Redistribution Solver
                </h3>
              </div>
            </div>

            {aiProposals.length === 0 ? (
              <div className="py-16 text-center border-2 border-dashed border-slate-100 rounded-lg flex flex-col items-center justify-center">
                <CheckCircle className="h-10 w-10 text-emerald-500 mb-2.5" />
                <h4 className="font-semibold text-slate-800 text-xs uppercase tracking-wider">Balanced Operational Matrix</h4>
                <p className="text-xs text-slate-400 max-w-sm mt-1">
                  Surpluses and deficits are balanced. No urgent redistribution maneuvers are suggested by the model.
                </p>
              </div>
            ) : (
              <div className="space-y-4 max-h-[500px] overflow-y-auto pr-1">
                {aiProposals.map((proposal, idx) => {
                  return (
                    <div 
                      key={idx} 
                      className="p-5 border border-blue-100 bg-blue-50/10 rounded-lg flex flex-col justify-between gap-4"
                    >
                      <div>
                        {/* Source -> Target Mapping */}
                        <div className="flex items-center gap-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                          <span className="flex items-center gap-1 text-slate-800">
                            <MapPin className="h-3.5 w-3.5 text-slate-400" />
                            {proposal.fromCenterName}
                          </span>
                          <ArrowRight className="h-3.5 w-3.5 text-blue-400" />
                          <span className="flex items-center gap-1 text-slate-800 font-bold">
                            <MapPin className="h-3.5 w-3.5 text-blue-500" />
                            {proposal.toCenterName}
                          </span>
                        </div>

                        {/* Content item descriptor */}
                        <div className="flex items-center gap-2 mt-3">
                          <div className="p-2 rounded bg-blue-50 text-blue-700 border border-blue-100">
                            {proposal.itemType === 'Medicine' && <Pill className="h-4 w-4" />}
                            {proposal.itemType === 'Bed' && <Bed className="h-4 w-4" />}
                            {proposal.itemType === 'Doctor' && <Users className="h-4 w-4" />}
                          </div>
                          <div>
                            <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider">
                              {proposal.quantity} x {proposal.itemName}
                            </h4>
                            <span className="text-[10px] uppercase font-bold text-blue-600 tracking-wider">
                              Suggested AI Redistribution
                            </span>
                          </div>
                        </div>

                        {/* Reasoning */}
                        <p className="text-xs text-slate-600 mt-2.5 leading-relaxed bg-white p-3 rounded border border-slate-100">
                          {proposal.reasoning}
                        </p>
                      </div>

                      {/* CTA */}
                      <div className="flex justify-end border-t border-slate-100 pt-3">
                        <button
                          onClick={() => handleApplyProposal(proposal)}
                          disabled={currentUser.role !== 'District Admin' && currentUser.role !== 'PHC Admin' && currentUser.role !== 'CHC Admin'}
                          className="inline-flex items-center text-[10px] font-bold uppercase tracking-wider text-white bg-blue-600 hover:bg-blue-700 px-3.5 py-1.5 rounded-lg shadow-md transition-all disabled:opacity-50"
                        >
                          Stage Redistribution Proposal
                          <ChevronRight className="h-3.5 w-3.5 ml-1" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Pending / Active Rerouting List */}
          <div className="bg-white border border-slate-200 p-6 rounded-lg shadow-sm flex flex-col justify-between">
            <div>
              <h3 className="font-bold text-slate-900 text-sm mb-1 uppercase tracking-wider">Transfer Registry & Sign-off</h3>
              <p className="text-xs text-slate-400 mb-4">
                Verify staged transfers and approve physical reallocations of equipment, drugs, and staff.
              </p>

              {activeRedists.length === 0 ? (
                <div className="py-24 text-center">
                  <Clock className="h-10 w-10 text-slate-300 mx-auto mb-2.5" />
                  <h4 className="font-bold text-slate-800 text-xs uppercase tracking-wider">No Active Transfers</h4>
                  <p className="text-xs text-slate-400 max-w-xs mx-auto mt-1">
                    Staged or pending transfers will appear here for security clearance.
                  </p>
                </div>
              ) : (
                <div className="space-y-4 max-h-[450px] overflow-y-auto pr-1">
                  {activeRedists.map(item => {
                    const isPending = item.status === 'Pending';
                    const isApproved = item.status === 'Approved';

                    let cardStyles = 'border-slate-100';
                    let badgeStyles = 'bg-slate-50 text-slate-500 border-slate-200';
                    if (isApproved) {
                      cardStyles = 'border-emerald-100 bg-emerald-50/10';
                      badgeStyles = 'bg-emerald-50 text-emerald-700 border-emerald-200';
                    } else if (item.status === 'Rejected') {
                      cardStyles = 'border-slate-150 bg-slate-50/20';
                      badgeStyles = 'bg-slate-100 text-slate-600 border-slate-200';
                    } else {
                      cardStyles = 'border-amber-100 bg-amber-50/10';
                      badgeStyles = 'bg-amber-50 text-amber-700 border-amber-200 animate-pulse';
                    }

                    return (
                      <div key={item.id} className={`p-4 border rounded-lg space-y-3 ${cardStyles}`}>
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">{item.date}</span>
                          <span className={`px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider border rounded ${badgeStyles}`}>
                            {item.status}
                          </span>
                        </div>

                        <div className="text-xs">
                          <div className="font-bold text-slate-800 flex items-center gap-1.5 mb-1 uppercase tracking-wider">
                            <span>{item.fromCenterName}</span>
                            <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                            <span className="text-blue-600">{item.toCenterName}</span>
                          </div>
                          
                          <div className="font-semibold text-slate-900 mt-2 flex items-center gap-1.5 uppercase tracking-wider">
                            <span className="text-slate-500 font-bold">Item:</span>
                            <span>{item.quantity} x {item.itemName} ({item.itemType})</span>
                          </div>
                          
                          <p className="text-xs text-slate-500 italic mt-1 bg-white p-2 rounded border border-slate-100">
                            {item.reasoning}
                          </p>
                        </div>

                        {isPending && (
                          <div className="flex justify-end gap-2 border-t border-slate-50 pt-2">
                            {submittingId === item.id ? (
                              <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
                            ) : (
                              <>
                                <button
                                  onClick={() => handleUpdateStatus(item.id, 'Rejected')}
                                  disabled={currentUser.role !== 'District Admin' && currentUser.role !== 'PHC Admin' && currentUser.role !== 'CHC Admin'}
                                  className="inline-flex items-center text-[10px] font-bold uppercase tracking-wider text-rose-600 hover:bg-rose-50 px-2.5 py-1.5 rounded transition-all"
                                >
                                  <XCircle className="h-3.5 w-3.5 mr-1" />
                                  Deny Transfer
                                </button>
                                <button
                                  onClick={() => handleUpdateStatus(item.id, 'Approved')}
                                  disabled={currentUser.role !== 'District Admin' && currentUser.role !== 'PHC Admin' && currentUser.role !== 'CHC Admin'}
                                  className="inline-flex items-center text-[10px] font-bold uppercase tracking-wider text-white bg-blue-600 hover:bg-blue-700 px-2.5 py-1.5 rounded transition-all"
                                >
                                  <CheckCircle className="h-3.5 w-3.5 mr-1" />
                                  Approve & Deliver
                                </button>
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 text-center border-t border-slate-100 pt-3 mt-4">
              * Note: Approving a pending allocation physically updates target medicine stocks, physician rosters, or beds available.
            </div>
          </div>
        </div>
      )}

      {/* Manual allocation modal form */}
      {showManualForm && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-2xl border border-slate-200 max-w-md w-full p-6 animate-in fade-in zoom-in-95 duration-150">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2 uppercase tracking-wider">
              <Plus className="h-5 w-5 text-blue-600" />
              File Manual Resource Transfer
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              Directly stage a relocation manifest from a source to a target health center.
            </p>

            <form onSubmit={handleManualSubmit} className="space-y-4 mt-4 text-xs">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Source (From)</label>
                  <select
                    value={formFromId}
                    onChange={(e) => setFormFromId(e.target.value)}
                    className="mt-1 block w-full border border-slate-200 rounded px-3 py-2 text-xs focus:ring-blue-500/20 focus:border-blue-500 focus:outline-none uppercase font-semibold tracking-wider"
                  >
                    {centers.map(c => (
                      <option key={c.id} value={c.id}>{c.name.toUpperCase()}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Destination (To)</label>
                  <select
                    value={formToId}
                    onChange={(e) => setFormToId(e.target.value)}
                    className="mt-1 block w-full border border-slate-200 rounded px-3 py-2 text-xs focus:ring-blue-500/20 focus:border-blue-500 focus:outline-none uppercase font-semibold tracking-wider"
                  >
                    {centers.map(c => (
                      <option key={c.id} value={c.id}>{c.name.toUpperCase()}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Asset Type</label>
                  <select
                    value={formType}
                    onChange={(e) => {
                      const t = e.target.value as any;
                      setFormType(t);
                      if (t === 'Medicine') setFormItemName('Paracetamol 500mg');
                      else if (t === 'Bed') setFormItemName('Inpatient Hospital Bed Space');
                      else if (t === 'Equipment') setFormItemName('High-Flow Oxygen Concentrator');
                      else if (t === 'Lab Kit') setFormItemName('Dengue Diagnostic Kit');
                      else setFormItemName('General Practitioner Shift');
                    }}
                    className="mt-1 block w-full border border-slate-200 rounded px-3 py-2 text-xs focus:ring-blue-500/20 focus:border-blue-500 focus:outline-none uppercase font-semibold tracking-wider"
                  >
                    <option value="Medicine">Medicine</option>
                    <option value="Bed">Bed Space</option>
                    <option value="Doctor">Doctor Shift</option>
                    <option value="Equipment">Medical Equipment</option>
                    <option value="Lab Kit">Diagnostic Lab Kit</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Quantity</label>
                  <input
                    type="number"
                    value={formQty}
                    onChange={(e) => setFormQty(Number(e.target.value))}
                    className="mt-1 block w-full border border-slate-200 rounded px-3 py-2 text-xs focus:ring-blue-500/20 focus:border-blue-500 focus:outline-none font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Item Name / Specialty</label>
                <input
                  type="text"
                  value={formItemName}
                  onChange={(e) => setFormItemName(e.target.value)}
                  className="mt-1 block w-full border border-slate-200 rounded px-3 py-2 text-xs focus:ring-blue-500/20 focus:border-blue-500 focus:outline-none font-medium uppercase tracking-wider"
                  placeholder="e.g. Paracetamol 500mg, Orthopedic Shift"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Clinical / Logistical Reasoning</label>
                <textarea
                  value={formReason}
                  onChange={(e) => setFormReason(e.target.value)}
                  className="mt-1 block w-full border border-slate-200 rounded px-3 py-2 text-xs focus:ring-blue-500/20 focus:border-blue-500 focus:outline-none h-20"
                  placeholder="Enter medical/supply justification..."
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowManualForm(false)}
                  className="px-4 py-2 text-[10px] font-bold uppercase tracking-wider text-slate-500 hover:bg-slate-50 rounded transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={formLoading}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-bold uppercase tracking-wider rounded shadow-md transition-all flex items-center gap-1.5"
                >
                  {formLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Stage Transfer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
