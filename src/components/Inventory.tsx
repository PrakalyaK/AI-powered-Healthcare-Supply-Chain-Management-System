/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { 
  Search, 
  Plus, 
  Edit, 
  Sparkles, 
  TrendingDown, 
  Package, 
  Calendar, 
  AlertTriangle, 
  CheckCircle,
  Clock,
  ArrowRight,
  Filter,
  Loader2,
  RefreshCw,
  PlusCircle
} from 'lucide-react';
import { MedicineStock, HealthCenter, User } from '../types';

interface InventoryProps {
  currentUser: User;
  selectedCenterId: string;
  onSelectCenter: (id: string) => void;
}

export default function Inventory({ currentUser, selectedCenterId, onSelectCenter }: InventoryProps) {
  const [centers, setCenters] = useState<HealthCenter[]>([]);
  const [inventory, setInventory] = useState<MedicineStock[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [loading, setLoading] = useState(true);

  // Forms states
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedItem, setSelectedItem] = useState<MedicineStock | null>(null);

  // Form Fields
  const [formName, setFormName] = useState('');
  const [formCategory, setFormCategory] = useState('Analgesics / Antipyretics');
  const [formCurrentStock, setFormCurrentStock] = useState(1000);
  const [formMinStock, setFormMinStock] = useState(800);
  const [formDailyUsage, setFormDailyUsage] = useState(60);
  const [formExpiryDate, setFormExpiryDate] = useState('');
  const [formIncomingStock, setFormIncomingStock] = useState(0);
  const [formCenterId, setFormCenterId] = useState('');

  const fetchInventory = async () => {
    setLoading(true);
    try {
      const [resCenters, resInventory] = await Promise.all([
        fetch('/api/centers'),
        fetch(`/api/inventory${selectedCenterId ? `?centerId=${selectedCenterId}` : ''}`)
      ]);
      setCenters(await resCenters.json());
      setInventory(await resInventory.json());
    } catch (err) {
      console.warn('Failed to fetch inventory (possibly server restarting):', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInventory();
  }, [selectedCenterId]);

  const handleOpenEdit = (item: MedicineStock) => {
    setSelectedItem(item);
    setFormName(item.name);
    setFormCategory(item.category);
    setFormCurrentStock(item.currentStock);
    setFormMinStock(item.minRequiredStock);
    setFormDailyUsage(item.dailyUsage);
    setFormExpiryDate(item.expiryDate);
    setFormIncomingStock(item.incomingStock);
    setShowEditModal(true);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItem) return;

    try {
      const response = await fetch(`/api/inventory/${selectedItem.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentStock: Number(formCurrentStock),
          minRequiredStock: Number(formMinStock),
          dailyUsage: Number(formDailyUsage),
          incomingStock: Number(formIncomingStock),
          expiryDate: formExpiryDate
        }),
      });

      if (response.ok) {
        setShowEditModal(false);
        fetchInventory();
      }
    } catch (err) {
      console.error('Failed to update inventory item', err);
    }
  };

  const handleOpenAdd = () => {
    setFormName('');
    setFormCategory('Analgesics / Antipyretics');
    setFormCurrentStock(1000);
    setFormMinStock(800);
    setFormDailyUsage(50);
    setFormIncomingStock(0);
    setFormCenterId(currentUser.centerId || centers[0]?.id || 'c1');
    
    const nextYear = new Date();
    nextYear.setFullYear(nextYear.getFullYear() + 1);
    setFormExpiryDate(nextYear.toISOString().split('T')[0]);
    
    setShowAddModal(true);
  };

  const handleSaveAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const response = await fetch('/api/inventory', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          centerId: formCenterId,
          name: formName,
          category: formCategory,
          currentStock: Number(formCurrentStock),
          minRequiredStock: Number(formMinStock),
          dailyUsage: Number(formDailyUsage),
          expiryDate: formExpiryDate,
          incomingStock: Number(formIncomingStock)
        }),
      });

      if (response.ok) {
        setShowAddModal(false);
        fetchInventory();
      }
    } catch (err) {
      console.error('Failed to add inventory item', err);
    }
  };

  // --- Filtering ---
  const filteredInventory = inventory.filter(item => {
    const matchesSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          item.category.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory === 'All' || item.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const categories = ['All', 'Analgesics / Antipyretics', 'Antibiotics', 'Anti-diabetics', 'Cardiovascular', 'NSAIDs', 'Rehydration', 'Antihistamines'];

  return (
    <div className="space-y-6 font-sans">
      {/* Header and Quick Filters Row */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between border-b border-slate-200 pb-5">
        <div>
          <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">Inventory Management &bull; Predictive Logic</p>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Medicine Inventory Terminal</h1>
        </div>
        <div className="mt-4 md:mt-0 flex flex-wrap gap-3">
          {/* Facility Filter */}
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
            onClick={handleOpenAdd}
            className="inline-flex items-center px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold uppercase tracking-wider rounded-lg shadow-sm transition-all"
          >
            <Plus className="h-4 w-4 mr-2" />
            Add Formulary Item
          </button>
        </div>
      </div>

      {/* Advanced Search Bar and Categories Tabs */}
      <div className="bg-white border border-slate-200 p-4 rounded-lg shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute inset-y-0 left-0 pl-3.5 h-full w-5 text-slate-400 flex items-center justify-center pointer-events-none" />
            <input
              type="text"
              placeholder="Search essential medicine formulary or drug classification..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-lg text-xs font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 placeholder-slate-400 text-slate-900"
            />
          </div>
          
          <div className="flex overflow-x-auto gap-1.5 pb-1 md:pb-0 scrollbar-none">
            {categories.map(cat => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider rounded-lg whitespace-nowrap transition-all border ${
                  selectedCategory === cat 
                    ? 'bg-blue-50 text-blue-700 border-blue-100 shadow-sm' 
                    : 'text-slate-500 hover:bg-slate-50 border-transparent'
                }`}
              >
                {cat.split(' ')[0]} {/* Shorten name for display */}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Inventory Table Container */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-24 bg-white border border-slate-200 rounded-lg">
          <RefreshCw className="h-8 w-8 text-blue-600 animate-spin mb-3" />
          <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Forecasting drug supply lifespans...</p>
        </div>
      ) : filteredInventory.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 bg-white border border-slate-200 rounded-lg text-center">
          <Package className="h-12 w-12 text-slate-300 mb-4" />
          <h3 className="text-slate-800 font-bold text-sm uppercase tracking-wider">No Medicines Found</h3>
          <p className="text-slate-400 text-xs mt-1 max-w-sm">
            Adjust your search keywords or filter settings to display formulary items.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-150">
              <thead>
                <tr className="text-left text-[10px] font-bold text-slate-400 uppercase tracking-widest bg-slate-50 border-b border-slate-200">
                  <th className="py-3 px-6 font-semibold">Drug Description</th>
                  <th className="py-3 px-6 font-semibold">Inventory Status</th>
                  <th className="py-3 px-6 font-semibold">Consumption Velocity</th>
                  <th className="py-3 px-6 font-semibold">AI Demand Projections</th>
                  <th className="py-3 px-6 font-semibold text-right">Operations</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredInventory.map(item => {
                  const daysLeft = item.predictedStockoutDays ?? 30;
                  const facilityName = centers.find(c => c.id === item.centerId)?.name || 'Unknown Center';
                  
                  // Status Colors
                  let statusBadge = 'bg-blue-50 text-blue-700 border-blue-100';
                  let statusText = 'Stable Stock';
                  if (daysLeft < 5) {
                    statusBadge = 'bg-rose-50 text-rose-700 border-rose-150 animate-pulse';
                    statusText = 'Emergency';
                  } else if (daysLeft < 12) {
                    statusBadge = 'bg-amber-50 text-amber-700 border-amber-150';
                    statusText = 'Low Stock';
                  }

                  return (
                    <tr key={item.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="py-3 px-6">
                        <div>
                          <h4 className="font-bold text-slate-950 flex items-center gap-1.5 text-xs">
                            {item.name}
                          </h4>
                          <div className="flex flex-wrap items-center gap-1.5 mt-1 text-[10px] text-slate-400">
                            <span className="font-bold uppercase text-slate-500">{item.category}</span>
                            <span>&bull;</span>
                            <span className="bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded uppercase font-bold tracking-wider">{facilityName}</span>
                          </div>
                        </div>
                      </td>
                      
                      <td className="py-3 px-6">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold font-mono text-slate-900">{item.currentStock} units</span>
                            <span className={`inline-flex px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider rounded border ${statusBadge}`}>
                              {statusText}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-400 mt-1 flex items-center gap-1">
                            <span>Safety Limit: <span className="font-mono">{item.minRequiredStock}</span></span>
                            {item.incomingStock > 0 && (
                              <span className="text-blue-600 font-bold font-mono">(+{item.incomingStock} transit)</span>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-6 text-slate-600">
                        <div>
                          <span className="font-bold text-slate-900 font-mono">{item.dailyUsage} units</span> / day
                          <div className="text-[11px] text-slate-400 mt-1 flex items-center gap-1">
                            <Calendar className="h-3.5 w-3.5 text-slate-400" />
                            <span className="font-mono">Exp: {item.expiryDate}</span>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-6">
                        <div className="bg-slate-50/70 p-2.5 rounded-lg border border-slate-200 max-w-[240px]">
                          <div className="flex items-center justify-between text-[11px] mb-1">
                            <span className="text-slate-400">Lifespan prediction:</span>
                            <span className={`font-bold font-mono ${daysLeft < 7 ? 'text-rose-600' : 'text-slate-950'}`}>
                              {daysLeft} days
                            </span>
                          </div>
                          
                          {daysLeft < 10 ? (
                            <div className="text-[10px] text-rose-600 font-bold flex items-center gap-1">
                              <AlertTriangle className="h-3 w-3 animate-bounce" />
                              <span>Reorder: {item.suggestedReorderQty} units</span>
                            </div>
                          ) : (
                            <div className="text-[10px] text-blue-600 font-bold flex items-center gap-1">
                              <Sparkles className="h-3 w-3" />
                              <span>Stable ({item.confidenceScore}%)</span>
                            </div>
                          )}
                          <div className="text-[9px] text-slate-400 mt-1 font-mono">
                            Forecast depletion: {item.predictedStockoutDate}
                          </div>
                        </div>
                      </td>

                      <td className="py-4 px-6 text-right">
                        <button
                          onClick={() => handleOpenEdit(item)}
                          className="inline-flex items-center px-3 py-1.5 border border-slate-200 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 rounded-lg transition-all"
                        >
                          <Edit className="h-3.5 w-3.5 mr-1" />
                          Adjust Stock
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 1. Modal: Adjust/Edit Stock */}
      {showEditModal && selectedItem && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-2xl border border-slate-200 max-w-md w-full p-6 animate-in fade-in zoom-in-95 duration-150">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2 uppercase tracking-wider">
              <Package className="h-5 w-5 text-blue-600" />
              Adjust Operational Stock limits
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              Currently editing formulary values for **{selectedItem.name}** at center level.
            </p>

            <form onSubmit={handleSaveEdit} className="space-y-4 mt-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Current Stock (units)</label>
                  <input
                    type="number"
                    value={formCurrentStock}
                    onChange={(e) => setFormCurrentStock(Number(e.target.value))}
                    className="mt-1 block w-full border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono focus:ring-blue-500/20 focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Min Safety Limit (units)</label>
                  <input
                    type="number"
                    value={formMinStock}
                    onChange={(e) => setFormMinStock(Number(e.target.value))}
                    className="mt-1 block w-full border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono focus:ring-blue-500/20 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Daily Usage rate</label>
                  <input
                    type="number"
                    value={formDailyUsage}
                    onChange={(e) => setFormDailyUsage(Number(e.target.value))}
                    className="mt-1 block w-full border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono focus:ring-blue-500/20 focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Transit Stock (reorders)</label>
                  <input
                    type="number"
                    value={formIncomingStock}
                    onChange={(e) => setFormIncomingStock(Number(e.target.value))}
                    className="mt-1 block w-full border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono focus:ring-blue-500/20 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Batch Expiry Date</label>
                <input
                  type="date"
                  value={formExpiryDate}
                  onChange={(e) => setFormExpiryDate(e.target.value)}
                  className="mt-1 block w-full border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono focus:ring-blue-500/20 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="px-4 py-2 text-xs font-bold uppercase tracking-wider text-slate-500 hover:bg-slate-50 rounded-lg transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold uppercase tracking-wider rounded-lg shadow-sm transition-all animate-none"
                >
                  Apply Settings
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 2. Modal: Add Formulary Item */}
      {showAddModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-2xl border border-slate-200 max-w-md w-full p-6 animate-in fade-in zoom-in-95 duration-150">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2 uppercase tracking-wider">
              <PlusCircle className="h-5 w-5 text-blue-600" />
              Add Item to Medical Formulary
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              Configure stock entries for medical distribution batching.
            </p>

            <form onSubmit={handleSaveAdd} className="space-y-4 mt-4">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Health Center Destination</label>
                <select
                  value={formCenterId}
                  onChange={(e) => setFormCenterId(e.target.value)}
                  disabled={currentUser.role !== 'District Admin'}
                  className="mt-1 block w-full border border-slate-200 rounded-lg px-3 py-2 text-xs font-semibold uppercase text-slate-700 focus:ring-blue-500/20 focus:border-blue-500 focus:outline-none"
                >
                  {centers.map(c => (
                    <option key={c.id} value={c.id}>{c.name.toUpperCase()}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Drug Name & Dosage Strength</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Paracetamol 500mg"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="mt-1 block w-full border border-slate-200 rounded-lg px-3 py-2 text-xs focus:ring-blue-500/20 focus:border-blue-500 focus:outline-none font-medium"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Therapeutic Category</label>
                <select
                  value={formCategory}
                  onChange={(e) => setFormCategory(e.target.value)}
                  className="mt-1 block w-full border border-slate-200 rounded-lg px-3 py-2 text-xs font-semibold text-slate-700 focus:ring-blue-500/20 focus:border-blue-500 focus:outline-none"
                >
                  <option value="Analgesics / Antipyretics">Analgesics / Antipyretics</option>
                  <option value="Antibiotics">Antibiotics</option>
                  <option value="Anti-diabetics">Anti-diabetics</option>
                  <option value="Cardiovascular">Cardiovascular</option>
                  <option value="NSAIDs">NSAIDs</option>
                  <option value="Rehydration">Rehydration</option>
                  <option value="Antihistamines">Antihistamines</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Initial Stock (units)</label>
                  <input
                    type="number"
                    value={formCurrentStock}
                    onChange={(e) => setFormCurrentStock(Number(e.target.value))}
                    className="mt-1 block w-full border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono focus:ring-blue-500/20 focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Daily Usage rate</label>
                  <input
                    type="number"
                    value={formDailyUsage}
                    onChange={(e) => setFormDailyUsage(Number(e.target.value))}
                    className="mt-1 block w-full border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono focus:ring-blue-500/20 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Safety Minimum limit</label>
                  <input
                    type="number"
                    value={formMinStock}
                    onChange={(e) => setFormMinStock(Number(e.target.value))}
                    className="mt-1 block w-full border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono focus:ring-blue-500/20 focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Batch Expiry Date</label>
                  <input
                    type="date"
                    value={formExpiryDate}
                    onChange={(e) => setFormExpiryDate(e.target.value)}
                    className="mt-1 block w-full border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono focus:ring-blue-500/20 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 text-xs font-bold uppercase tracking-wider text-slate-500 hover:bg-slate-50 rounded-lg transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold uppercase tracking-wider rounded-lg shadow-sm transition-all animate-none"
                >
                  Save to Formulary
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
