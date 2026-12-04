import React, { useState } from 'react';
import { 
  CloudRain, 
  CloudSun, 
  Sun, 
  Wind, 
  Snowflake, 
  ArrowUp, 
  ArrowDown, 
  CheckCircle2, 
  AlertCircle,
  Clock,
  LayoutGrid,
  List
} from 'lucide-react';
import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  BarChart,
  Bar,
  Legend
} from 'recharts';

const mockForecastData = [
  { day: 'Sun', high: 45, low: 22, rain: 0, wind: 8, risk: 'High' },
  { day: 'Mon', high: 48, low: 28, rain: 10, wind: 12, risk: 'Med' },
  { day: 'Tue', high: 52, low: 32, rain: 40, wind: 15, risk: 'Low' },
  { day: 'Wed', high: 55, low: 40, rain: 80, wind: 10, risk: 'None' },
  { day: 'Thu', high: 50, low: 35, rain: 20, wind: 5, risk: 'Low' },
  { day: 'Fri', high: 58, low: 38, rain: 0, wind: 6, risk: 'None' },
  { day: 'Sat', high: 62, low: 42, rain: 0, wind: 4, risk: 'None' },
];

const mockHourlyData = Array.from({ length: 24 }).map((_, i) => ({
  time: `${i}:00`,
  temp: 20 + Math.sin(i / 4) * 15 + (i > 12 ? 10 : 0),
  wind: 5 + Math.random() * 5,
  humidity: 40 + Math.cos(i / 6) * 30,
}));

export const ForecastPage = () => {
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');

  return (
    <div className="pt-20 pb-20 px-4 md:px-8 bg-slate-50 min-h-screen">{/* Changed from pt-32 to pt-20 for consistent fixed nav */}
      <div className="max-w-7xl mx-auto min-w-0">
        <header className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-slate-800">Weather Intelligence</h1>
            <p className="text-slate-500">7-Day outlook and detailed turf-specific variables</p>
          </div>
          <div className="flex bg-white rounded-lg p-1 border border-slate-200">
            <button 
              onClick={() => setViewMode('grid')}
              className={`p-2 rounded-md ${viewMode === 'grid' ? 'bg-[#228B22] text-white' : 'text-slate-400 hover:text-slate-600'}`}
            >
              <LayoutGrid className="w-5 h-5" />
            </button>
            <button 
              onClick={() => setViewMode('table')}
              className={`p-2 rounded-md ${viewMode === 'table' ? 'bg-[#228B22] text-white' : 'text-slate-400 hover:text-slate-600'}`}
            >
              <List className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* 7-Day Forecast */}
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-4 mb-8">
          {mockForecastData.map((day, idx) => (
            <div key={idx} className="bg-white rounded-2xl p-4 shadow-sm border border-slate-200 flex flex-col items-center text-center">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-3">{day.day}</span>
              <div className="mb-3">
                {day.rain > 30 ? (
                  <CloudRain className="w-10 h-10 text-blue-500" />
                ) : day.low < 30 ? (
                  <Snowflake className="w-10 h-10 text-blue-400" />
                ) : day.high > 60 ? (
                  <Sun className="w-10 h-10 text-amber-500" />
                ) : (
                  <CloudSun className="w-10 h-10 text-[#228B22]" />
                )}
              </div>
              <div className="flex items-center gap-2 mb-2">
                <span className="font-bold text-slate-800">{day.high}°</span>
                <span className="text-slate-400">{day.low}°</span>
              </div>
              <div className="w-full h-px bg-slate-100 my-2" />
              <div className="flex flex-col gap-1 w-full">
                <div className="flex justify-between text-[10px] font-bold text-slate-500">
                  <span>RISK</span>
                  <span className={
                    day.risk === 'High' ? 'text-red-500' : 
                    day.risk === 'Med' ? 'text-orange-500' : 
                    day.risk === 'Low' ? 'text-blue-500' : 'text-emerald-500'
                  }>{day.risk}</span>
                </div>
                <div className="flex justify-between text-[10px] font-bold text-slate-500">
                  <span>RAIN</span>
                  <span className="text-slate-800">{day.rain}%</span>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Interactive Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 w-full min-w-0">
          <div className="lg:col-span-2 space-y-8 min-w-0">
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200 min-w-0">
              <div className="flex items-center justify-between mb-8">
                <h3 className="font-bold text-slate-800 flex items-center gap-2">
                  <Clock className="w-5 h-5 text-[#228B22]" />
                  Hourly Conditions (Next 24h)
                </h3>
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-slate-400">
                    <span className="w-3 h-3 bg-[#228B22] rounded-full"></span> Temp
                  </div>
                  <div className="flex items-center gap-1.5 text-xs font-medium text-slate-400">
                    <span className="w-3 h-3 bg-blue-400 rounded-full"></span> Humidity
                  </div>
                </div>
              </div>
              <div className="w-full" style={{ width: '100%', height: '320px' }}>
                <ResponsiveContainer width="100%" height={320}>
                  <AreaChart data={mockHourlyData}>
                    <defs>
                      <linearGradient id="colorTemp" x1="0" y1="0" x2="0" y2="1">
                        <stop key="temp-stop-1" offset="5%" stopColor="#228B22" stopOpacity={0.1}/>
                        <stop key="temp-stop-2" offset="95%" stopColor="#228B22" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid key="grid-hourly" strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis 
                      key="xaxis-hourly"
                      dataKey="time" 
                      tick={{fontSize: 12, fill: '#94a3b8'}}
                      axisLine={false}
                      tickLine={false}
                      interval={3}
                    />
                    <YAxis 
                      key="yaxis-hourly"
                      tick={{fontSize: 12, fill: '#94a3b8'}}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip 
                      key="tooltip-hourly"
                      contentStyle={{borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)'}}
                    />
                    <Area 
                      key="area-temp"
                      type="monotone" 
                      dataKey="temp" 
                      stroke="#228B22" 
                      strokeWidth={3}
                      fillOpacity={1} 
                      fill="url(#colorTemp)" 
                    />
                    <Area 
                      key="area-humidity"
                      type="monotone" 
                      dataKey="humidity" 
                      stroke="#60a5fa" 
                      strokeWidth={2}
                      strokeDasharray="5 5"
                      fill="transparent"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200 min-w-0">
              <h3 className="font-bold text-slate-800 mb-6 flex items-center gap-2">
                <Wind className="w-5 h-5 text-[#228B22]" />
                Wind Velocity Outlook
              </h3>
              <div className="w-full" style={{ width: '100%', height: '192px' }}>
                <ResponsiveContainer width="100%" height={192}>
                  <BarChart data={mockForecastData}>
                    <CartesianGrid key="grid-wind" strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis 
                      key="xaxis-wind"
                      dataKey="day" 
                      tick={{fontSize: 12, fill: '#94a3b8'}}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis 
                      key="yaxis-wind"
                      tick={{fontSize: 12, fill: '#94a3b8'}}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip 
                      key="tooltip-wind"
                      cursor={{fill: '#f8fafc'}}
                      contentStyle={{borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)'}}
                    />
                    <Bar key="bar-wind" dataKey="wind" fill="#228B22" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="space-y-6 min-w-0">
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
              <h3 className="font-bold text-slate-800 mb-6">Turf Impact Summary</h3>
              <div className="space-y-6">
                <div className="flex gap-4 p-4 bg-emerald-50 rounded-xl">
                  <div className="w-10 h-10 bg-[#228B22] text-white rounded-lg flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <div>
                    <h4 className="font-bold text-emerald-900 text-sm">Optimal Spraying Window</h4>
                    <p className="text-xs text-emerald-700 mt-1">Monday morning (6-11 AM) presents perfect conditions for fungicide application.</p>
                  </div>
                </div>

                <div className="flex gap-4 p-4 bg-blue-50 rounded-xl">
                  <div className="w-10 h-10 bg-blue-500 text-white rounded-lg flex items-center justify-center shrink-0">
                    <Snowflake className="w-6 h-6" />
                  </div>
                  <div>
                    <h4 className="font-bold text-blue-900 text-sm">Frost Management</h4>
                    <p className="text-xs text-blue-700 mt-1">Slight frost risk Sunday and Monday. Greens should be monitored from 5 AM.</p>
                  </div>
                </div>

                <div className="flex gap-4 p-4 bg-orange-50 rounded-xl">
                  <div className="w-10 h-10 bg-orange-500 text-white rounded-lg flex items-center justify-center shrink-0">
                    <AlertCircle className="w-6 h-6" />
                  </div>
                  <div>
                    <h4 className="font-bold text-orange-900 text-sm">Rain Delay Warning</h4>
                    <p className="text-xs text-orange-700 mt-1">Significant rain expected Wednesday. Consider delaying scheduled aeration.</p>
                  </div>
                </div>
              </div>

              <div className="mt-8 pt-6 border-t border-slate-100">
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-4">Evapotranspiration (ET)</h4>
                <div className="flex items-end gap-2">
                  <span className="text-3xl font-bold text-slate-800">0.14"</span>
                  <span className="text-sm text-slate-500 mb-1">Daily Average</span>
                </div>
                <p className="text-xs text-slate-500 mt-2">Current ET rates are stable. No additional irrigation required today.</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};