import React from 'react';
import { 
  Bell, 
  MapPin, 
  Thermometer, 
  Leaf, 
  Mail, 
  Smartphone,
  Save,
  Globe,
  Lock,
  User,
  ShieldCheck,
  FlaskConical,
  ChevronRight
} from 'lucide-react';

export const SettingsPage = () => {
  return (
    <div className="pt-20 pb-20 px-4 md:px-8 bg-slate-50 min-h-screen">{/* Changed from pt-32 to pt-20 for consistent fixed nav */}
      <div className="max-w-4xl mx-auto">
        <header className="mb-8">
          <h1 className="text-3xl font-bold text-slate-800">Settings</h1>
          <p className="text-slate-500">Manage your course profile and notification preferences</p>
        </header>

        <div className="space-y-6">
          {/* Course Configuration */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="p-6 border-b border-slate-100">
              <h3 className="font-bold text-slate-800 flex items-center gap-2">
                <Leaf className="w-5 h-5 text-[#228B22]" />
                Course Profile
              </h3>
            </div>
            <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700">Course Location</label>
                <div className="relative">
                  <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input 
                    type="text" 
                    defaultValue="Alpharetta, GA 30004"
                    className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-[#228B22] outline-none text-sm"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700">Grass Type</label>
                <select className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-[#228B22] outline-none text-sm appearance-none cursor-pointer">
                  <option>Bermudagrass (TifEagle)</option>
                  <option>Bentgrass (Penn A-4)</option>
                  <option>Zoysiagrass (Zeon)</option>
                  <option>Kentucky Bluegrass</option>
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700">Mow Height (Inches)</label>
                <input 
                  type="number" 
                  step="0.001"
                  defaultValue="0.110"
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-[#228B22] outline-none text-sm"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700">Measurement Units</label>
                <div className="flex bg-slate-50 p-1 rounded-xl border border-slate-200">
                  <button className="flex-1 py-2 text-sm font-bold bg-white text-[#228B22] rounded-lg shadow-sm">Imperial (°F, mph)</button>
                  <button className="flex-1 py-2 text-sm font-bold text-slate-500">Metric (°C, km/h)</button>
                </div>
              </div>
            </div>
          </div>

          {/* Notifications */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="p-6 border-b border-slate-100">
              <h3 className="font-bold text-slate-800 flex items-center gap-2">
                <Bell className="w-5 h-5 text-[#228B22]" />
                Alert Preferences
              </h3>
            </div>
            <div className="p-6 space-y-4">
              {[
                { label: 'Frost Delay Alerts', desc: 'Notify when overnight temps drop below 32°F', icon: Thermometer },
                { label: 'Chemical Spray Window', desc: 'Alert when optimal wind/humidity windows open', icon: FlaskConical },
                { label: 'Green Cover Warnings', desc: 'Critical low temp alerts requiring action', icon: ShieldCheck },
              ].map((item, idx) => (
                <div key={idx} className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl">
                  <div className="flex gap-4">
                    <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center text-[#228B22] shadow-sm">
                      <item.icon className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-slate-800">{item.label}</p>
                      <p className="text-xs text-slate-500">{item.desc}</p>
                    </div>
                  </div>
                  <div className="relative inline-flex items-center cursor-pointer">
                    <input type="checkbox" defaultChecked className="sr-only peer" />
                    <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#228B22]"></div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Account Security */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="p-6 border-b border-slate-100">
              <h3 className="font-bold text-slate-800 flex items-center gap-2">
                <Lock className="w-5 h-5 text-[#228B22]" />
                Security & Access
              </h3>
            </div>
            <div className="p-6 space-y-4">
              <button className="w-full flex items-center justify-between p-4 hover:bg-slate-50 transition-colors rounded-xl border border-transparent hover:border-slate-100 group">
                <div className="flex items-center gap-3">
                  <Mail className="w-5 h-5 text-slate-400 group-hover:text-[#228B22]" />
                  <span className="text-sm font-medium text-slate-700">Change Password</span>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-300" />
              </button>
              <button className="w-full flex items-center justify-between p-4 hover:bg-slate-50 transition-colors rounded-xl border border-transparent hover:border-slate-100 group">
                <div className="flex items-center gap-3">
                  <Smartphone className="w-5 h-5 text-slate-400 group-hover:text-[#228B22]" />
                  <span className="text-sm font-medium text-slate-700">Two-Factor Authentication</span>
                </div>
                <span className="text-xs font-bold text-emerald-500 bg-emerald-50 px-2 py-1 rounded">Enabled</span>
              </button>
            </div>
          </div>

          <div className="flex justify-end pt-4">
            <button className="bg-[#228B22] text-white px-8 py-3 rounded-xl font-bold flex items-center gap-2 hover:bg-[#1a6b1a] transition-all shadow-lg shadow-[#228B22]/20">
              <Save className="w-5 h-5" />
              Save All Changes
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};