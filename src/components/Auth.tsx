/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Shield, Activity, Lock, User as UserIcon, Loader2 } from 'lucide-react';
import { User } from '../types';

interface AuthProps {
  onLoginSuccess: (user: User) => void;
}

export default function Auth({ onLoginSuccess }: AuthProps) {
  const [username, setUsername] = useState('district_admin');
  const [password, setPassword] = useState('admin123'); // Simple for demonstration/hackathon
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });

      let data: any = {};
      const contentType = response.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        data = await response.json();
      } else {
        const text = await response.text();
        console.error('Non-JSON response received from /api/auth/login:', text);
        throw new Error(`Server returned status ${response.status}: ${text.substring(0, 100)}`);
      }

      if (response.ok && data.success) {
        onLoginSuccess(data.user);
      } else {
        setError(data.message || 'Invalid operational credentials.');
      }
    } catch (err: any) {
      console.error('Authentication error details:', err);
      setError(`Connection to operations database failed: ${err.message || err}`);
    } finally {
      setLoading(false);
    }
  };

  const selectDemoUser = (user: string) => {
    setUsername(user);
    setPassword('admin123');
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8 font-sans">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <div className="inline-flex items-center justify-center h-16 w-16 rounded-lg bg-blue-600 text-white shadow-md shadow-blue-500/20 mb-4">
          <Activity className="h-8 w-8 animate-pulse" />
        </div>
        <h2 className="text-3xl font-bold text-slate-900 tracking-tight">
          HEALTH DISTRICT AI
        </h2>
        <p className="mt-2 text-xs font-bold text-slate-500 uppercase tracking-widest max-w">
          Operations Portal & Resource Redistribution Engine
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-4 border border-slate-200 rounded-lg sm:px-10">
          {error && (
            <div className="mb-4 bg-red-50 border border-red-150 text-red-700 px-4 py-3 rounded-lg text-sm" role="alert">
              {error}
            </div>
          )}

          <form className="space-y-6" onSubmit={handleSubmit}>
            <div>
              <label htmlFor="username" className="block text-xs font-bold text-slate-500 uppercase tracking-wider">
                Operational Username
              </label>
              <div className="mt-1.5 relative rounded-md shadow-sm">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <UserIcon className="h-5 w-5 text-slate-400" />
                </div>
                <input
                  id="username"
                  name="username"
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="block w-full pl-10 pr-3 py-2 border border-slate-200 rounded-lg text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 sm:text-sm font-medium"
                  placeholder="e.g. district_admin"
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="block text-xs font-bold text-slate-500 uppercase tracking-wider">
                Security Password
              </label>
              <div className="mt-1.5 relative rounded-md shadow-sm">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Lock className="h-5 w-5 text-slate-400" />
                </div>
                <input
                  id="password"
                  name="password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="block w-full pl-10 pr-3 py-2 border border-slate-200 rounded-lg text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 sm:text-sm"
                  placeholder="••••••••"
                />
              </div>
            </div>

            <div>
              <button
                type="submit"
                disabled={loading}
                className="w-full flex justify-center py-2.5 px-4 border border-transparent rounded-lg shadow-sm text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
              >
                {loading ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <>
                    <Shield className="h-5 w-5 mr-2" />
                    Sign In to Terminal
                  </>
                )}
              </button>
            </div>
          </form>

          <div className="mt-8 border-t border-slate-100 pt-6">
            <span className="text-[10px] font-bold text-slate-400 tracking-wider uppercase block text-center mb-3">
              Quick Operational Profiles (Demo Access)
            </span>
            <div className="grid grid-cols-3 gap-2 mb-2">
              <button
                type="button"
                onClick={() => selectDemoUser('district_admin')}
                className={`py-2 px-1 text-xs border rounded-lg text-center font-medium transition-all ${
                  username === 'district_admin'
                    ? 'border-blue-500 bg-blue-50 text-blue-700 font-bold'
                    : 'border-slate-200 hover:bg-slate-50 text-slate-600'
                }`}
              >
                District Admin
              </button>
              <button
                type="button"
                onClick={() => selectDemoUser('phc_alandur')}
                className={`py-2 px-1 text-xs border rounded-lg text-center font-medium transition-all ${
                  username === 'phc_alandur'
                    ? 'border-blue-500 bg-blue-50 text-blue-700 font-bold'
                    : 'border-slate-200 hover:bg-slate-50 text-slate-600'
                }`}
              >
                PHC Admin
              </button>
              <button
                type="button"
                onClick={() => selectDemoUser('chc_tambaram')}
                className={`py-2 px-1 text-xs border rounded-lg text-center font-medium transition-all ${
                  username === 'chc_tambaram'
                    ? 'border-blue-500 bg-blue-50 text-blue-700 font-bold'
                    : 'border-slate-200 hover:bg-slate-50 text-slate-600'
                }`}
              >
                CHC Admin
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => selectDemoUser('doctor_kumar')}
                className={`py-2 px-1 text-xs border rounded-lg text-center font-medium transition-all ${
                  username === 'doctor_kumar'
                    ? 'border-blue-500 bg-blue-50 text-blue-700 font-bold'
                    : 'border-slate-200 hover:bg-slate-50 text-slate-600'
                }`}
              >
                Doctor
              </button>
              <button
                type="button"
                onClick={() => selectDemoUser('pharmacist_sara')}
                className={`py-2 px-1 text-xs border rounded-lg text-center font-medium transition-all ${
                  username === 'pharmacist_sara'
                    ? 'border-blue-500 bg-blue-50 text-blue-700 font-bold'
                    : 'border-slate-200 hover:bg-slate-50 text-slate-600'
                }`}
              >
                Pharmacist
              </button>
              <button
                type="button"
                onClick={() => selectDemoUser('lab_tech_praveen')}
                className={`py-2 px-1 text-xs border rounded-lg text-center font-medium transition-all ${
                  username === 'lab_tech_praveen'
                    ? 'border-blue-500 bg-blue-50 text-blue-700 font-bold'
                    : 'border-slate-200 hover:bg-slate-50 text-slate-600'
                }`}
              >
                Lab Tech
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
