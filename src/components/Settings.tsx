/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { 
  Building, 
  User as UserIcon, 
  Map, 
  Image, 
  Mail, 
  Phone, 
  Globe, 
  Bell, 
  Key, 
  Plus, 
  CheckCircle, 
  Sliders, 
  Lock 
} from 'lucide-react';
import { User } from '../types';

interface SettingsProps {
  currentUser: User;
  onUpdateUser: (user: User) => void;
}

export default function Settings({ currentUser, onUpdateUser }: SettingsProps) {
  const [activeTab, setActiveTab] = useState<'facility' | 'profile' | 'notifications' | 'languages'>('facility');
  const [hospitalName, setHospitalName] = useState(currentUser.centerName || 'PHC Alandur Facility Hub');
  const [districtName, setDistrictName] = useState('District Central');
  const [contactEmail, setContactEmail] = useState(currentUser.email || 'alandur@phc.gov.in');
  const [contactPhone, setContactPhone] = useState('+91 44 2234 5678');
  const [logoUrl, setLogoUrl] = useState('https://images.unsplash.com/photo-1516549655169-df83a0774514?auto=format&fit=crop&w=120&h=120&q=80');
  const [adminName, setAdminName] = useState(currentUser.name || 'Dr. Anjali Sharma');
  const [adminPassword, setAdminPassword] = useState('admin123');
  const [selectedLanguage, setSelectedLanguage] = useState<'en' | 'ta' | 'hi'>('en');
  
  // Notification States
  const [emailAlerts, setEmailAlerts] = useState(true);
  const [smsAlerts, setSmsAlerts] = useState(true);
  const [criticalPush, setCriticalPush] = useState(true);
  const [reorderAutomated, setReorderAutomated] = useState(false);

  const [savedSuccess, setSavedSuccess] = useState(false);

  const triggerSaveNotification = () => {
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 3000);
  };

  const handleFacilitySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateUser({
      ...currentUser,
      centerName: hospitalName,
      email: contactEmail,
    });
    triggerSaveNotification();
  };

  const handleProfileSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateUser({
      ...currentUser,
      name: adminName,
    });
    triggerSaveNotification();
  };

  return (
    <div className="space-y-6 font-sans">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between border-b border-slate-200 pb-5">
        <div>
          <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">Control Console &bull; Settings</p>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">System Configuration Center</h1>
        </div>
        {savedSuccess && (
          <div className="mt-4 md:mt-0 flex items-center gap-2 bg-emerald-50 text-emerald-800 border border-emerald-100 px-3.5 py-1.5 rounded-lg text-xs font-bold animate-pulse">
            <CheckCircle className="h-4 w-4 text-emerald-600" />
            <span>Settings Saved Successfully!</span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
        {/* Navigation Sidebar */}
        <div className="bg-white border border-slate-200 rounded-lg p-3 space-y-1">
          <button
            onClick={() => setActiveTab('facility')}
            className={`w-full flex items-center gap-3 px-3 py-2.5 text-xs font-bold rounded-lg transition-all ${
              activeTab === 'facility'
                ? 'bg-blue-600 text-white shadow-md'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Building className="h-4 w-4" />
            <span>Facility & District</span>
          </button>
          <button
            onClick={() => setActiveTab('profile')}
            className={`w-full flex items-center gap-3 px-3 py-2.5 text-xs font-bold rounded-lg transition-all ${
              activeTab === 'profile'
                ? 'bg-blue-600 text-white shadow-md'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <UserIcon className="h-4 w-4" />
            <span>Profile Credentials</span>
          </button>
          <button
            onClick={() => setActiveTab('notifications')}
            className={`w-full flex items-center gap-3 px-3 py-2.5 text-xs font-bold rounded-lg transition-all ${
              activeTab === 'notifications'
                ? 'bg-blue-600 text-white shadow-md'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Bell className="h-4 w-4" />
            <span>Notification Hub</span>
          </button>
          <button
            onClick={() => setActiveTab('languages')}
            className={`w-full flex items-center gap-3 px-3 py-2.5 text-xs font-bold rounded-lg transition-all ${
              activeTab === 'languages'
                ? 'bg-blue-600 text-white shadow-md'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Globe className="h-4 w-4" />
            <span>Language & Region</span>
          </button>
        </div>

        {/* Content Form Block */}
        <div className="bg-white border border-slate-200 rounded-lg p-6 lg:col-span-3">
          {activeTab === 'facility' && (
            <form onSubmit={handleFacilitySubmit} className="space-y-6">
              <div>
                <h3 className="text-sm font-bold text-slate-900 tracking-tight mb-1">Facility Parameters</h3>
                <p className="text-xs text-slate-400">Configure global metadata for this healthcare facility node.</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                    Facility Hub Name
                  </label>
                  <div className="relative">
                    <Building className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                    <input
                      type="text"
                      value={hospitalName}
                      onChange={(e) => setHospitalName(e.target.value)}
                      className="block w-full pl-9 pr-3 py-2 border border-slate-200 rounded-lg text-slate-900 sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                    District Jurisdiction
                  </label>
                  <div className="relative">
                    <Map className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                    <input
                      type="text"
                      value={districtName}
                      onChange={(e) => setDistrictName(e.target.value)}
                      className="block w-full pl-9 pr-3 py-2 border border-slate-200 rounded-lg text-slate-900 sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                    Operations Email Address
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                    <input
                      type="email"
                      value={contactEmail}
                      onChange={(e) => setContactEmail(e.target.value)}
                      className="block w-full pl-9 pr-3 py-2 border border-slate-200 rounded-lg text-slate-900 sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                    Hotline Contact Number
                  </label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                    <input
                      type="text"
                      value={contactPhone}
                      onChange={(e) => setContactPhone(e.target.value)}
                      className="block w-full pl-9 pr-3 py-2 border border-slate-200 rounded-lg text-slate-900 sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    />
                  </div>
                </div>
              </div>

              {/* Logo Upload Section */}
              <div className="border-t border-slate-100 pt-6">
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-3">
                  Government Facility Logo
                </label>
                <div className="flex items-center gap-4">
                  <img
                    src={logoUrl}
                    alt="Logo Preview"
                    className="h-16 w-16 rounded-lg object-cover border border-slate-200 bg-slate-50"
                  />
                  <div className="space-y-1.5">
                    <input
                      type="text"
                      value={logoUrl}
                      onChange={(e) => setLogoUrl(e.target.value)}
                      className="block w-64 px-3 py-1.5 border border-slate-200 rounded-md text-xs text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                      placeholder="Logo Image URL"
                    />
                    <p className="text-[10px] text-slate-400 font-mono">Image dimensions: 200x200 pixels recommended.</p>
                  </div>
                </div>
              </div>

              <div className="border-t border-slate-100 pt-6 flex justify-end">
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg shadow-sm transition-all uppercase tracking-wider"
                >
                  Save Facility Profile
                </button>
              </div>
            </form>
          )}

          {activeTab === 'profile' && (
            <form onSubmit={handleProfileSubmit} className="space-y-6">
              <div>
                <h3 className="text-sm font-bold text-slate-900 tracking-tight mb-1">Admin Profile Credentials</h3>
                <p className="text-xs text-slate-400">Manage user access identities and credential policies.</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                    Operator Identity
                  </label>
                  <div className="relative">
                    <UserIcon className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                    <input
                      type="text"
                      value={adminName}
                      onChange={(e) => setAdminName(e.target.value)}
                      className="block w-full pl-9 pr-3 py-2 border border-slate-200 rounded-lg text-slate-900 sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                    Operational Username
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                    <input
                      type="text"
                      disabled
                      value={currentUser.username}
                      className="block w-full pl-9 pr-3 py-2 border border-slate-200 rounded-lg bg-slate-50 text-slate-400 sm:text-sm cursor-not-allowed"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                    Access Password (Demo Override)
                  </label>
                  <div className="relative">
                    <Key className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                    <input
                      type="password"
                      value={adminPassword}
                      onChange={(e) => setAdminPassword(e.target.value)}
                      className="block w-full pl-9 pr-3 py-2 border border-slate-200 rounded-lg text-slate-900 sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    />
                  </div>
                </div>
              </div>

              <div className="border-t border-slate-100 pt-6 flex justify-end">
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg shadow-sm transition-all uppercase tracking-wider"
                >
                  Update Credentials
                </button>
              </div>
            </form>
          )}

          {activeTab === 'notifications' && (
            <div className="space-y-6">
              <div>
                <h3 className="text-sm font-bold text-slate-900 tracking-tight mb-1">Notification Routing Control</h3>
                <p className="text-xs text-slate-400">Configure real-time dispatch routes for operational alerts.</p>
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between p-3 border border-slate-100 rounded-lg">
                  <div>
                    <h4 className="text-xs font-bold text-slate-900">Email Dispatcher</h4>
                    <p className="text-[11px] text-slate-400">Route critical stock depletions directly to the nodal email inbox.</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={emailAlerts}
                    onChange={(e) => {
                      setEmailAlerts(e.target.checked);
                      triggerSaveNotification();
                    }}
                    className="h-4 w-4 text-blue-600 border-slate-200 rounded"
                  />
                </div>

                <div className="flex items-center justify-between p-3 border border-slate-100 rounded-lg">
                  <div>
                    <h4 className="text-xs font-bold text-slate-900">SMS Broadcast Terminal</h4>
                    <p className="text-[11px] text-slate-400">Send doctor shortage and emergency surge alerts via SMS to on-call lists.</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={smsAlerts}
                    onChange={(e) => {
                      setSmsAlerts(e.target.checked);
                      triggerSaveNotification();
                    }}
                    className="h-4 w-4 text-blue-600 border-slate-200 rounded"
                  />
                </div>

                <div className="flex items-center justify-between p-3 border border-slate-100 rounded-lg">
                  <div>
                    <h4 className="text-xs font-bold text-slate-900">In-Browser Real-Time Popups</h4>
                    <p className="text-[11px] text-slate-400">Display high-priority red alert boxes on the dashboard console immediately.</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={criticalPush}
                    onChange={(e) => {
                      setCriticalPush(e.target.checked);
                      triggerSaveNotification();
                    }}
                    className="h-4 w-4 text-blue-600 border-slate-200 rounded"
                  />
                </div>

                <div className="flex items-center justify-between p-3 border border-slate-100 rounded-lg">
                  <div>
                    <h4 className="text-xs font-bold text-slate-900">Autonomous Reorder Despatches</h4>
                    <p className="text-[11px] text-slate-400">Generate and transmit auto-procurement slips for medicines when predicted depletion &lt; 5 days.</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={reorderAutomated}
                    onChange={(e) => {
                      setReorderAutomated(e.target.checked);
                      triggerSaveNotification();
                    }}
                    className="h-4 w-4 text-blue-600 border-slate-200 rounded"
                  />
                </div>
              </div>
            </div>
          )}

          {activeTab === 'languages' && (
            <div className="space-y-6">
              <div>
                <h3 className="text-sm font-bold text-slate-900 tracking-tight mb-1">Language & Region Preferences</h3>
                <p className="text-xs text-slate-400">Configure operational language maps for the UI and AI summarizer.</p>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedLanguage('en');
                    triggerSaveNotification();
                  }}
                  className={`p-4 border rounded-lg text-center flex flex-col items-center gap-2 transition-all ${
                    selectedLanguage === 'en'
                      ? 'border-blue-500 bg-blue-50/40 text-blue-800'
                      : 'border-slate-150 hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <span className="text-lg font-bold">English</span>
                  <span className="text-[10px] text-slate-400 uppercase tracking-widest font-mono">Latin Script</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedLanguage('ta');
                    triggerSaveNotification();
                  }}
                  className={`p-4 border rounded-lg text-center flex flex-col items-center gap-2 transition-all ${
                    selectedLanguage === 'ta'
                      ? 'border-blue-500 bg-blue-50/40 text-blue-800'
                      : 'border-slate-150 hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <span className="text-lg font-bold">தமிழ்</span>
                  <span className="text-[10px] text-slate-400 uppercase tracking-widest font-mono">Tamil Script</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedLanguage('hi');
                    triggerSaveNotification();
                  }}
                  className={`p-4 border rounded-lg text-center flex flex-col items-center gap-2 transition-all ${
                    selectedLanguage === 'hi'
                      ? 'border-blue-500 bg-blue-50/40 text-blue-800'
                      : 'border-slate-150 hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <span className="text-lg font-bold">हिन्दी</span>
                  <span className="text-[10px] text-slate-400 uppercase tracking-widest font-mono">Devanagari</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
