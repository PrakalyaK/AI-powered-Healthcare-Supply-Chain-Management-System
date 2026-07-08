/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { 
  LayoutDashboard, 
  Pill, 
  TrendingUp, 
  Bed, 
  Users, 
  FlaskConical, 
  Sparkles, 
  FileText, 
  MessageSquareCode, 
  LogOut, 
  Bell, 
  Activity, 
  Heart,
  Menu,
  X,
  User as UserIcon,
  ShieldCheck,
  Building,
  RefreshCw,
  Truck,
  Settings as SettingsIcon
} from 'lucide-react';
import { User, Alert } from './types';
import Auth from './components/Auth';
import Dashboard from './components/Dashboard';
import Inventory from './components/Inventory';
import PatientFootfall from './components/PatientFootfall';
import BedAvailability from './components/BedAvailability';
import DoctorManagement from './components/DoctorManagement';
import LabTests from './components/LabTests';
import Redistribution from './components/Redistribution';
import TransferTracking from './components/TransferTracking';
import UnderperformingCentres from './components/UnderperformingCentres';
import Assistant from './components/Assistant';
import Settings from './components/Settings';
import Reports from './components/Reports';

const tabToPath: Record<string, string> = {
  dashboard: '/',
  inventory: '/inventory',
  footfall: '/footfall',
  beds: '/beds',
  doctors: '/doctors',
  labs: '/labs',
  redistribution: '/ai-allocations',
  tracking: '/tracking',
  underperforming: '/underperforming',
  assistant: '/assistant',
  reports: '/reports',
  settings: '/settings',
};

const pathToTab: Record<string, string> = {
  '/': 'dashboard',
  '/dashboard': 'dashboard',
  '/inventory': 'inventory',
  '/footfall': 'footfall',
  '/beds': 'beds',
  '/doctors': 'doctors',
  '/labs': 'labs',
  '/ai-allocations': 'redistribution',
  '/tracking': 'tracking',
  '/underperforming': 'underperforming',
  '/assistant': 'assistant',
  '/reports': 'reports',
  '/settings': 'settings',
};

const tabRoles: Record<string, string[]> = {
  dashboard: ['District Admin', 'PHC Admin', 'CHC Admin', 'Doctor'],
  inventory: ['District Admin', 'PHC Admin', 'CHC Admin', 'Pharmacist'],
  footfall: ['District Admin', 'PHC Admin', 'CHC Admin', 'Doctor'],
  beds: ['District Admin', 'PHC Admin', 'CHC Admin', 'Doctor'],
  doctors: ['District Admin', 'PHC Admin', 'CHC Admin', 'Doctor'],
  labs: ['District Admin', 'PHC Admin', 'CHC Admin', 'Lab Technician'],
  redistribution: ['District Admin', 'PHC Admin', 'CHC Admin'],
  tracking: ['District Admin', 'PHC Admin', 'CHC Admin'],
  underperforming: ['District Admin'],
  assistant: ['District Admin', 'PHC Admin', 'CHC Admin', 'Doctor', 'Pharmacist', 'Lab Technician'],
  reports: ['District Admin', 'PHC Admin', 'CHC Admin'],
  settings: ['District Admin', 'PHC Admin', 'CHC Admin'],
};

export default function App() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [selectedTab, setSelectedTab] = useState<string>('dashboard');
  const [selectedCenterId, setSelectedCenterId] = useState<string>('');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [activeAlerts, setActiveAlerts] = useState<Alert[]>([]);
  const [alertsLoading, setAlertsLoading] = useState(false);
  const [seenNotificationIds, setSeenNotificationIds] = useState<Set<string>>(new Set());
  const seenNotificationIdsRef = useRef<Set<string>>(new Set());
  const [latestToast, setLatestToast] = useState<{ id: string; message: string } | null>(null);

  // Load session or credentials if any (for simple hackathon prototype, state is managed in-memory)
  useEffect(() => {
    const saved = localStorage.getItem('hc_user');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setCurrentUser(parsed);
        // If a specific center admin, lock centerId
        if (parsed.centerId) {
          setSelectedCenterId(parsed.centerId);
        }
      } catch (e) {
        console.error('Failed to parse cached user:', e);
      }
    }
  }, []);

  // Synchronize state-based selectedTab with window.location.pathname
  useEffect(() => {
    if (currentUser) {
      const path = window.location.pathname;
      const matchedTab = pathToTab[path] || 'dashboard';
      const allowedRoles = tabRoles[matchedTab] || [];
      if (allowedRoles.includes(currentUser.role)) {
        setSelectedTab(matchedTab);
      } else {
        setSelectedTab('dashboard');
      }
    }
  }, [currentUser]);

  useEffect(() => {
    if (currentUser) {
      const targetPath = tabToPath[selectedTab] || '/';
      if (window.location.pathname !== targetPath) {
        window.history.pushState(null, '', targetPath);
      }
    }
  }, [selectedTab, currentUser]);

  useEffect(() => {
    const handlePopState = () => {
      if (currentUser) {
        const path = window.location.pathname;
        const matchedTab = pathToTab[path] || 'dashboard';
        const allowedRoles = tabRoles[matchedTab] || [];
        if (allowedRoles.includes(currentUser.role)) {
          setSelectedTab(matchedTab);
        }
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [currentUser]);

  const handleLoginSuccess = (user: User) => {
    setCurrentUser(user);
    localStorage.setItem('hc_user', JSON.stringify(user));
    if (user.centerId) {
      setSelectedCenterId(user.centerId);
    } else {
      setSelectedCenterId('');
    }
  };

  const handleLogout = () => {
    setCurrentUser(null);
    localStorage.removeItem('hc_user');
    setSelectedTab('dashboard');
    setSelectedCenterId('');
  };

  // Fetch alerts for top-bar indicators
  const fetchActiveAlerts = async () => {
    if (!currentUser) return;
    setAlertsLoading(true);
    try {
      const response = await fetch('/api/alerts');
      if (response.ok) {
        const data = await response.json();
        // Filters out resolved ones
        setActiveAlerts(data.filter((a: Alert) => !a.resolved));
      }
    } catch (err) {
      console.warn('Failed to poll alerts (possibly server restarting):', err);
    } finally {
      setAlertsLoading(false);
    }
  };

  useEffect(() => {
    fetchActiveAlerts();
    const interval = setInterval(fetchActiveAlerts, 15000); // Poll every 15s for warnings
    return () => clearInterval(interval);
  }, [currentUser]);

  // Poll for logistics notifications and trigger live toasts for state transitions
  useEffect(() => {
    if (!currentUser) return;

    const pollNotifications = async () => {
      try {
        const res = await fetch('/api/notifications');
        if (res.ok) {
          const data = await res.json();
          if (data && data.length > 0) {
            const prevSeen = seenNotificationIdsRef.current;
            // Find any notification we haven't seen yet
            const unseen = data.find((n: any) => !prevSeen.has(n.id));
            
            if (unseen) {
              // If we already loaded some notifications previously, this is a live status change!
              if (prevSeen.size > 0) {
                setLatestToast({ id: unseen.id, message: unseen.message });
                // Auto-clear toast after 5 seconds
                setTimeout(() => {
                  setLatestToast(null);
                }, 5000);
              }
              
              // Bulk add all currently fetched IDs to seen set
              const updatedSet = new Set(prevSeen);
              data.forEach((n: any) => updatedSet.add(n.id));
              
              seenNotificationIdsRef.current = updatedSet;
              setSeenNotificationIds(updatedSet);
            }
          }
        }
      } catch (err) {
        console.warn('Failed to poll telemetry notifications (possibly server restarting):', err);
      }
    };

    pollNotifications();
    const interval = setInterval(pollNotifications, 4000); // Check every 4s
    return () => clearInterval(interval);
  }, [currentUser]);

  if (!currentUser) {
    return <Auth onLoginSuccess={handleLoginSuccess} />;
  }

  // Sidebar Menu Items
  const menuItems = [
    { id: 'dashboard', label: 'District Dashboard', icon: LayoutDashboard, roles: ['District Admin', 'PHC Admin', 'CHC Admin', 'Doctor'] },
    { id: 'inventory', label: 'Medicine Inventory', icon: Pill, roles: ['District Admin', 'PHC Admin', 'CHC Admin', 'Pharmacist'] },
    { id: 'footfall', label: 'Patient Predictions', icon: TrendingUp, roles: ['District Admin', 'PHC Admin', 'CHC Admin', 'Doctor'] },
    { id: 'beds', label: 'Clinical Bed Status', icon: Bed, roles: ['District Admin', 'PHC Admin', 'CHC Admin', 'Doctor'] },
    { id: 'doctors', label: 'Physician Schedules', icon: Users, roles: ['District Admin', 'PHC Admin', 'CHC Admin', 'Doctor'] },
    { id: 'labs', label: 'Diagnostic Lab Logs', icon: FlaskConical, roles: ['District Admin', 'PHC Admin', 'CHC Admin', 'Lab Technician'] },
    { id: 'redistribution', label: 'AI Allocations', icon: Sparkles, roles: ['District Admin', 'PHC Admin', 'CHC Admin'] },
    { id: 'tracking', label: 'Transfer Tracking & Logistics', icon: Truck, roles: ['District Admin', 'PHC Admin', 'CHC Admin'] },
    { id: 'underperforming', label: 'Performance Scores', icon: FileText, roles: ['District Admin'] },
    { id: 'assistant', label: 'Multilingual Assistant', icon: MessageSquareCode, roles: ['District Admin', 'PHC Admin', 'CHC Admin', 'Doctor', 'Pharmacist', 'Lab Technician'] },
    { id: 'reports', label: 'Operational Reports', icon: FileText, roles: ['District Admin', 'PHC Admin', 'CHC Admin'] },
    { id: 'settings', label: 'Control Settings', icon: SettingsIcon, roles: ['District Admin', 'PHC Admin', 'CHC Admin'] }
  ];

  const allowedMenuItems = menuItems.filter(item => item.roles.includes(currentUser.role));

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* 1. Sidebar Panel */}
      <aside 
        className={`fixed inset-y-0 left-0 z-30 w-64 bg-slate-900 border-r border-slate-800 text-slate-300 transform transition-transform duration-200 ease-in-out md:translate-x-0 md:static flex flex-col justify-between ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex flex-col flex-1 overflow-y-auto">
          {/* App Title & Brand Header */}
          <div className="h-16 flex items-center justify-between px-6 border-b border-slate-800 shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 bg-blue-600 rounded flex items-center justify-center font-bold text-white text-sm shrink-0">H+</div>
              <div>
                <h1 className="text-white font-bold text-xs leading-tight tracking-tight">HEALTH<br/>DISTRICT AI</h1>
              </div>
            </div>
            <button 
              onClick={() => setSidebarOpen(false)}
              className="p-1 hover:bg-slate-800 rounded-lg md:hidden text-slate-400"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* User profile capsule */}
          <div className="p-4 mx-3 my-4 bg-slate-800/40 rounded-lg border border-slate-800 flex items-center gap-3 shrink-0">
            <div className="h-9 w-9 rounded-lg bg-blue-500/10 text-blue-400 flex items-center justify-center border border-blue-500/20">
              <UserIcon className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0 flex-1">
              <h4 className="font-bold text-slate-100 text-xs truncate">{currentUser.name}</h4>
              <span className="text-[9px] text-slate-400 font-bold block mt-0.5 uppercase tracking-wider flex items-center gap-1">
                <ShieldCheck className="h-3 w-3 text-blue-400" />
                {currentUser.role}
              </span>
            </div>
          </div>

          {/* Nav list */}
          <nav className="px-3 space-y-1 flex-1">
            {allowedMenuItems.map((item) => {
              const Icon = item.icon;
              const isSelected = selectedTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setSelectedTab(item.id);
                    setSidebarOpen(false); // Close on mobile
                  }}
                  className={`w-full flex items-center gap-3 px-4 py-2.5 text-xs font-bold rounded-lg transition-all ${
                    isSelected 
                      ? 'bg-blue-600 text-white shadow-md shadow-blue-500/10' 
                      : 'hover:bg-slate-800 hover:text-slate-100 text-slate-400'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom indicator & sign-out */}
        <div className="p-4 border-t border-slate-800 space-y-3 bg-slate-900 shrink-0">
          <div className="p-3 bg-slate-800/60 border border-slate-700/50 rounded-lg">
            <p className="text-[9px] uppercase tracking-widest font-bold text-slate-500 mb-1.5">AI Agent Active</p>
            <div className="flex items-center gap-2">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              <p className="text-[11px] font-semibold text-emerald-400">Predictive Models Live</p>
            </div>
          </div>

          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 border border-slate-800 hover:border-rose-900/50 hover:bg-rose-950/20 hover:text-rose-400 text-xs font-bold rounded-lg text-slate-400 transition-all"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign Out Terminal</span>
          </button>
        </div>
      </aside>

      {/* 2. Main Content Wrapper */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top bar header */}
        <header className="h-16 bg-white border-b border-slate-100 flex items-center justify-between px-6 z-10">
          <div className="flex items-center gap-4">
            <button
              onClick={() => setSidebarOpen(true)}
              className="p-2 border border-slate-200 rounded-lg hover:bg-slate-50 md:hidden text-slate-600"
            >
              <Menu className="h-5 w-5" />
            </button>
            
            {/* Context breadcrumb */}
            <div className="hidden sm:flex items-center gap-2 text-xs font-semibold text-slate-500">
              <Building className="h-4 w-4 text-slate-400" />
              <span>Facility Cluster:</span>
              <span className="bg-slate-100 text-slate-800 px-2.5 py-1 rounded-lg font-bold">
                {currentUser.centerId 
                  ? currentUser.centerName 
                  : 'District Command-Level (All Sites)'}
              </span>
            </div>
          </div>

          {/* Quick Indicators (Alert Counts, Status) */}
          <div className="flex items-center gap-4">
            <button 
              onClick={fetchActiveAlerts}
              className="p-2 rounded-lg text-slate-400 hover:text-slate-600 relative hover:bg-slate-50"
              title="Refresh alerts console"
            >
              {alertsLoading ? (
                <RefreshCw className="h-4 w-4 animate-spin text-blue-600" />
              ) : (
                <Bell className="h-4 w-4" />
              )}
              {activeAlerts.length > 0 && (
                <span className="absolute top-1 right-1 h-2 w-2 rounded-full bg-rose-500 animate-ping" />
              )}
            </button>
            
            {/* Quick Status Pill */}
            <div className="hidden md:flex items-center gap-1.5 px-3 py-1 bg-emerald-50 text-emerald-800 rounded-full text-[10px] font-bold border border-emerald-100">
              <Activity className="h-3.5 w-3.5" />
              <span>PHC NET: ONLINE</span>
            </div>
          </div>
        </header>

        {/* 3. Routing Canvas */}
        <main className="flex-1 p-6 overflow-y-auto max-w-7xl w-full mx-auto">
          {selectedTab === 'dashboard' && (
            <Dashboard 
              selectedCenterId={selectedCenterId} 
              onSelectCenter={setSelectedCenterId}
              onSelectTab={setSelectedTab} 
              currentUser={currentUser}
            />
          )}

          {selectedTab === 'inventory' && (
            <Inventory 
              currentUser={currentUser} 
              selectedCenterId={selectedCenterId} 
              onSelectCenter={setSelectedCenterId} 
            />
          )}

          {selectedTab === 'footfall' && (
            <PatientFootfall 
              currentUser={currentUser} 
              selectedCenterId={selectedCenterId} 
              onSelectCenter={setSelectedCenterId} 
            />
          )}

          {selectedTab === 'beds' && (
            <BedAvailability 
              currentUser={currentUser} 
              selectedCenterId={selectedCenterId} 
              onSelectCenter={setSelectedCenterId}
              onSelectTab={setSelectedTab}
            />
          )}

          {selectedTab === 'doctors' && (
            <DoctorManagement 
              currentUser={currentUser} 
              selectedCenterId={selectedCenterId} 
              onSelectCenter={setSelectedCenterId} 
            />
          )}

          {selectedTab === 'labs' && (
            <LabTests 
              currentUser={currentUser} 
              selectedCenterId={selectedCenterId} 
              onSelectCenter={setSelectedCenterId} 
            />
          )}

          {selectedTab === 'redistribution' && (currentUser.role === 'District Admin' || currentUser.role === 'PHC Admin' || currentUser.role === 'CHC Admin') && (
            <Redistribution currentUser={currentUser} />
          )}

          {selectedTab === 'tracking' && (
            <TransferTracking currentUser={currentUser} />
          )}

          {selectedTab === 'underperforming' && currentUser.role === 'District Admin' && (
            <UnderperformingCentres currentUser={currentUser} />
          )}

          {selectedTab === 'assistant' && (
            <Assistant currentUser={currentUser} />
          )}

          {selectedTab === 'reports' && (
            <Reports currentUser={currentUser} />
          )}

          {selectedTab === 'settings' && (
            <Settings currentUser={currentUser} onUpdateUser={(updated) => {
              setCurrentUser(updated);
              localStorage.setItem('hc_user', JSON.stringify(updated));
            }} />
          )}
        </main>
      </div>

      {/* 4. Global Sliding Toast Notification Console */}
      {latestToast && (
        <div className="fixed bottom-6 right-6 z-50 max-w-sm w-full bg-slate-900 text-white rounded-lg shadow-2xl border border-slate-800 p-4 animate-bounce flex gap-3.5 items-start">
          <div className="p-2 bg-blue-600/20 text-blue-400 rounded border border-blue-500/25 shrink-0">
            <Truck className="h-5 w-5 animate-pulse" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase font-black tracking-widest text-blue-400">Logistics Telemetry</span>
              <button 
                onClick={() => setLatestToast(null)}
                className="text-slate-500 hover:text-slate-300 transition-colors"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <p className="text-xs text-slate-200 mt-1 font-bold leading-relaxed">{latestToast.message}</p>
          </div>
        </div>
      )}
    </div>
  );
}
