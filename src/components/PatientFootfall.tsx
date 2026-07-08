/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { 
  TrendingUp, 
  Users, 
  Calendar, 
  AlertTriangle, 
  CheckCircle, 
  Clock, 
  MapPin, 
  Filter,
  RefreshCw,
  Sparkles,
  HelpCircle,
  Stethoscope
} from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { HealthCenter, PatientForecast, User } from '../types';

interface PatientFootfallProps {
  currentUser: User;
  selectedCenterId: string;
  onSelectCenter: (id: string) => void;
}

interface ForecastPayload {
  centerId: string;
  centerName: string;
  historical: PatientForecast[];
  forecast: PatientForecast[];
}

export default function PatientFootfall({ currentUser, selectedCenterId, onSelectCenter }: PatientFootfallProps) {
  const [centers, setCenters] = useState<HealthCenter[]>([]);
  const [dataPayload, setDataPayload] = useState<ForecastPayload[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchForecast = async () => {
    setLoading(true);
    try {
      const [resCenters, resForecast] = await Promise.all([
        fetch('/api/centers'),
        fetch(`/api/patients/forecast${selectedCenterId ? `?centerId=${selectedCenterId}` : ''}`)
      ]);
      setCenters(await resCenters.json());
      setDataPayload(await resForecast.json());
    } catch (err) {
      console.warn('Failed to load patient loads data (possibly server restarting):', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchForecast();
  }, [selectedCenterId]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24">
        <RefreshCw className="h-8 w-8 text-blue-600 animate-spin mb-3" />
        <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Running seasonal ARIMA time-series projections...</p>
      </div>
    );
  }

  // Consolidated charting data across selected/all centers
  const chartData: any[] = [];
  
  // Format data for Recharts: combined historical + predicted timeline
  if (dataPayload.length > 0) {
    const payload = dataPayload[0]; // If "All Centers", we show the first one
    
    // Group all data points by date string (YYYY-MM-DD) to ensure alignment and prevent duplicate dates
    const dateMap: Record<string, { date: string; actual?: number; predicted?: number }> = {};
    
    payload.historical.forEach(h => {
      if (!dateMap[h.date]) {
        dateMap[h.date] = { date: h.date };
      }
      dateMap[h.date].actual = h.actualFootfall;
    });
    
    payload.forecast.forEach(f => {
      if (!dateMap[f.date]) {
        dateMap[f.date] = { date: f.date };
      }
      dateMap[f.date].predicted = f.predictedFootfall;
    });
    
    // Ensure dataset is always sorted in ascending date order before processing
    const sortedDates = Object.keys(dateMap).sort((a, b) => a.localeCompare(b));
    
    // Find the latest available real historical datapoint to align AI projections
    let lastHistoricalDate = '';
    let lastHistoricalVal = 0;
    
    for (let i = sortedDates.length - 1; i >= 0; i--) {
      const dStr = sortedDates[i];
      if (dateMap[dStr].actual !== undefined) {
        lastHistoricalDate = dStr;
        lastHistoricalVal = dateMap[dStr].actual!;
        break;
      }
    }
    
    // Ensure AI projections start EXACTLY from the last real historical datapoint (no gap, no shift)
    if (lastHistoricalDate && dateMap[lastHistoricalDate]) {
      dateMap[lastHistoricalDate].predicted = lastHistoricalVal;
    }
    
    // Convert sorted map back into consistent formatted data points for Recharts
    const combinedList = sortedDates.map(dStr => {
      const item = dateMap[dStr];
      const parts = dStr.split('-');
      const dateObj = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
      
      const isHistorical = item.actual !== undefined;
      const dateLabel = dateObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      
      return {
        dateLabel,
        'Actual Load': item.actual,
        'Predicted Load': item.predicted,
        type: isHistorical ? 'Historical' : 'Forecast'
      };
    });
    
    chartData.push(...combinedList);
  }

  // Active forecasts list
  const activeForecasts = dataPayload.flatMap(p => p.forecast);
  const totalWeeklyExpected = activeForecasts.reduce((acc, f) => acc + f.predictedFootfall, 0);
  const peakDays = activeForecasts.filter(f => f.peakDayAlert);
  
  // Max predicted load in next week
  const maxLoad = activeForecasts.length > 0 
    ? Math.max(...activeForecasts.map(f => f.predictedFootfall)) 
    : 0;

  const maxLoadDayItem = activeForecasts.find(f => f.predictedFootfall === maxLoad);
  const maxLoadDayLabel = maxLoadDayItem 
    ? (() => {
        const parts = maxLoadDayItem.date.split('-');
        const dateObj = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
        return dateObj.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
      })()
    : 'None';

  return (
    <div className="space-y-6 font-sans">
      {/* Header Bar */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between border-b border-slate-200 pb-5">
        <div>
          <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">Time-Series Forecasts &bull; ARIMA Model</p>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Outpatient Footfall Predictions</h1>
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
            onClick={fetchForecast}
            className="p-2 border border-slate-200 rounded-lg hover:bg-slate-50 transition-all text-slate-500"
            title="Recalculate Projections"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Highlights Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        {/* Metric 1 */}
        <div className="bg-white border border-slate-200 p-6 rounded-lg shadow-sm flex items-start gap-4">
          <div className="p-3 rounded-lg bg-blue-50 text-blue-600 border border-blue-100">
            <Users className="h-6 w-6" />
          </div>
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Weekly Predicted Load</span>
            <h3 className="text-xl font-bold text-slate-900 mt-1 font-mono">{totalWeeklyExpected} Patients</h3>
            <p className="text-[11px] text-slate-500 mt-1">Expected outpatient consultations</p>
          </div>
        </div>

        {/* Metric 2 */}
        <div className="bg-white border border-slate-200 p-6 rounded-lg shadow-sm flex items-start gap-4">
          <div className="p-3 rounded-lg bg-blue-50 text-blue-600 border border-blue-100">
            <Calendar className="h-6 w-6" />
          </div>
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Estimated Peak Load Day</span>
            <h3 className="text-xs font-bold uppercase text-slate-950 mt-1 truncate max-w-[200px]" title={maxLoadDayLabel}>
              {maxLoadDayLabel}
            </h3>
            <p className="text-[11px] text-rose-600 font-bold mt-1 flex items-center gap-1">
              <TrendingUp className="h-3.5 w-3.5" />
              <span>Predicted <span className="font-mono">{maxLoad}</span> concurrent outpatients</span>
            </p>
          </div>
        </div>

        {/* Metric 3 */}
        <div className="bg-white border border-slate-200 p-6 rounded-lg shadow-sm flex items-start gap-4">
          <div className={`p-3 rounded-lg border ${peakDays.length > 0 ? 'bg-amber-50 text-amber-600 border-amber-100 animate-pulse' : 'bg-blue-50 text-blue-600 border-blue-100'}`}>
            <AlertTriangle className="h-6 w-6" />
          </div>
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Peak Staffing Alerts</span>
            <h3 className="text-xl font-bold text-slate-900 mt-1 font-mono">{peakDays.length} Alert Days</h3>
            <p className="text-[11px] text-slate-500 mt-1">Concurrence exceeding safety ratio</p>
          </div>
        </div>
      </div>

      {/* Main Graph Area */}
      <div className="bg-white border border-slate-200 p-6 rounded-lg shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-6">
          <div>
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Clinical Load Projections (Outpatients)</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              14-day historical patient actual volume contrasted against 7-day predictive forward trend.
            </p>
          </div>
          
          <div className="flex items-center gap-4 text-xs font-semibold text-slate-500">
            <div className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full bg-slate-300"></span>
              <span className="text-[10px] uppercase font-bold tracking-wider">Historical Load</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full bg-blue-600"></span>
              <span className="text-[10px] uppercase font-bold tracking-wider text-blue-600">AI Projections</span>
            </div>
          </div>
        </div>

        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="colorActual" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#cbd5e1" stopOpacity={0.3}/>
                  <stop offset="95%" stopColor="#cbd5e1" stopOpacity={0.01}/>
                </linearGradient>
                <linearGradient id="colorPredict" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#2563eb" stopOpacity={0.3}/>
                  <stop offset="95%" stopColor="#2563eb" stopOpacity={0.01}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis dataKey="dateLabel" tick={{ fill: '#64748b', fontSize: 10 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: '#64748b', fontSize: 10 }} axisLine={false} tickLine={false} />
              <Tooltip 
                contentStyle={{ background: '#0f172a', border: 'none', borderRadius: '4px', color: '#fff', fontSize: '11px' }}
              />
              <Area type="monotone" dataKey="Actual Load" stroke="#94a3b8" strokeWidth={2} fillOpacity={1} fill="url(#colorActual)" />
              <Area type="monotone" dataKey="Predicted Load" stroke="#2563eb" strokeWidth={2.5} fillOpacity={1} fill="url(#colorPredict)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Detailed Projections Day Breakdown */}
      <div className="bg-white border border-slate-200 rounded-lg shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/50">
          <h3 className="font-bold text-slate-900 text-xs uppercase tracking-wider">7-Day Outpatient Staffing Directives</h3>
          <span className="text-[10px] font-bold text-blue-700 bg-blue-50 border border-blue-100 px-2.5 py-1 rounded flex items-center gap-1 uppercase tracking-wider">
            <Sparkles className="h-3 w-3" />
            Live Suggestions
          </span>
        </div>
        
        <div className="divide-y divide-slate-150">
          {activeForecasts.map((item, index) => {
            const parts = item.date.split('-');
            const dateObj = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
            const formattedDate = dateObj.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
            const isPeak = item.peakDayAlert;

            return (
              <div key={index} className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-slate-50/50 transition-colors">
                <div className="flex items-start gap-4">
                  <div className={`p-2.5 rounded border flex flex-col items-center justify-center text-center h-12 w-12 ${
                    isPeak ? 'bg-amber-50 text-amber-600 border-amber-150' : 'bg-slate-50 text-slate-500 border-slate-200'
                  }`}>
                    <span className="text-xs font-bold font-mono">{dateObj.toLocaleDateString('en-US', { day: 'numeric' })}</span>
                    <span className="text-[9px] font-bold uppercase">{dateObj.toLocaleDateString('en-US', { weekday: 'short' })}</span>
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-900 flex items-center gap-2 text-xs uppercase tracking-wider">
                      {formattedDate}
                      {isPeak && (
                        <span className="inline-flex px-1.5 py-0.5 text-[8px] font-bold bg-rose-50 text-rose-700 rounded border border-rose-150">
                          OPD PEAK LOAD
                        </span>
                      )}
                    </h4>
                    <p className="text-xs text-slate-400 mt-1">
                      Predicted OPD traffic: <span className="font-bold font-mono text-slate-700">{item.predictedFootfall} concurrent visits</span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 bg-slate-50/50 p-3 rounded-lg border border-slate-200 md:max-w-md w-full">
                  <div className={`p-1.5 rounded-md ${isPeak ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-500'}`}>
                    <Stethoscope className="h-4 w-4" />
                  </div>
                  <div className="text-[11px]">
                    <span className="font-bold text-slate-800 uppercase text-[9px] tracking-wider block mb-0.5">Staffing Suggestion</span>
                    <span className="text-slate-600 leading-normal">{item.resourceRecommendation}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
