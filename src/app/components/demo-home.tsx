import React, { useState, useEffect } from 'react';
import {
  Thermometer,
  Wind,
  Droplets,
  AlertTriangle,
  Calendar,
  CheckCircle2,
  FlaskConical,
  MapPin,
  Leaf,
  Clock,
  Plus,
  Zap,
  TrendingUp,
  Activity,
  Target,
  Users,
  BookOpen,
  RotateCcw,
  PlayCircle,
  ArrowRight,
  Sparkles,
  Bell,
  ExternalLink
} from 'lucide-react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar
} from 'recharts';

interface Task {
  id: string;
  title: string;
  date: string;
  time: string;
  type: string;
  assignedTo: string[];
}

const INITIAL_DEMO_DATA = {
  weather: {
    temperature: 86,
    humidity: 78,
    windSpeed: 6.5,
    precipitation: 40,
    conditions: 'Hot & Humid',
    location: 'Atlanta, GA'
  },
  tasks: [
    { id: '1', title: 'Greens Mowing - TifEagle', date: 'Today', time: '5:30 AM', type: 'mowing', assignedTo: ['John', 'Mike'] },
    { id: '2', title: 'Aerify Greens 1-9 (High Moisture)', date: 'Thursday', time: '6:00 AM', type: 'aerification', assignedTo: ['Team A', 'Team B'] },
    { id: '3', title: 'Brown Patch Fungicide - Greens 5,7,14', date: 'Today', time: '7:00 AM', type: 'spraying', assignedTo: ['Tom'] },
    { id: '4', title: 'Verticutting Practice Green', date: 'Friday', time: '8:00 AM', type: 'verticutting', assignedTo: ['Sarah'] },
    { id: '5', title: 'Monitor Dollar Spot Symptoms', date: 'Today', time: '2:00 PM', type: 'scouting', assignedTo: ['Mike'] }
  ],
  moistureReadings: [
    { location: 'Green #1', value: 24, status: 'optimal' },
    { location: 'Green #5', value: 32, status: 'critical' },
    { location: 'Green #7', value: 29, status: 'high' },
    { location: 'Green #9', value: 21, status: 'optimal' },
    { location: 'Green #14', value: 35, status: 'critical' },
    { location: 'Fairway #3', value: 27, status: 'high' }
  ],
  greenSpeeds: [
    { green: 'Green #1', speed: 10.2, target: 10.5 },
    { green: 'Green #5', speed: 9.4, target: 10.5 },
    { green: 'Green #9', speed: 10.8, target: 10.5 },
    { green: 'Green #14', speed: 9.6, target: 10.5 }
  ],
  notes: [
    { id: '1', title: 'Atlanta Summer Disease Pressure', content: 'Humidity at 82% for 3 consecutive days → Brown patch outbreak on Greens #5, #7, #14. Applied Azoxystrobin + contact fungicide. Bermuda shows stress in low-cut areas.' },
    { id: '2', title: 'Aerify This Week - Critical', content: 'Soil moisture >30% on 3 greens. Compaction evident. Core aeration scheduled Thursday 6 AM when temps are cooler. TifEagle recovery should be 5-7 days with PGR in system.' },
    { id: '3', title: 'Spray Window Perfect This Morning', content: 'Applied curative fungicide at 7 AM: 78°F, wind 4mph, humidity 65%. Perfect conditions = minimal drift, good coverage. Used 50 gallons/acre for penetration.' }
  ],
  chemicals: [
    { trigger: 'High Humidity (78%) + Warm Temps', product: 'Azoxystrobin (Heritage) + Daconil', rate: '1 oz + 6 oz/1000 sq ft', timing: 'Apply Immediately' },
    { trigger: 'Soil Moisture >30% - Greens 5,14', product: 'Core Aeration - 3/4" tines', rate: '4x4 spacing', timing: 'This Week (Thu)' },
    { trigger: 'Bermuda Growth Surge', product: 'Primo Maxx (PGR)', rate: '0.5 oz/1000 sq ft', timing: 'Tomorrow AM' },
    { trigger: 'Dollar Spot Observed', product: 'Propiconazole (Banner Maxx)', rate: '1 oz/1000 sq ft', timing: 'Next 24 Hours' }
  ]
};

export const DemoHome = ({ onNavigateToSmart }: { onNavigateToSmart?: () => void }) => {
  const [demoData, setDemoData] = useState(INITIAL_DEMO_DATA);
  const [showAddTaskModal, setShowAddTaskModal] = useState(false);
  const [showChemicalAdvisor, setShowChemicalAdvisor] = useState(false);
  const [showMoistureLog, setShowMoistureLog] = useState(false);
  const [newTask, setNewTask] = useState({ title: '', date: '', time: '', type: 'mowing' });
  const [newMoisture, setNewMoisture] = useState({ location: '', value: '' });

  const resetDemo = () => {
    if (window.confirm('Reset demo to original Atlanta course data? This will clear all changes you made.')) {
      setDemoData(INITIAL_DEMO_DATA);
      localStorage.removeItem('green-guardian-demo-data');
      // Show success message
      const banner = document.createElement('div');
      banner.className = 'fixed top-32 left-1/2 transform -translate-x-1/2 bg-emerald-500 text-white px-6 py-3 rounded-xl shadow-2xl z-50 font-bold flex items-center gap-2';
      banner.innerHTML = '<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path></svg> Demo Reset Complete!';
      document.body.appendChild(banner);
      setTimeout(() => banner.remove(), 3000);
    }
  };

  // Load demo data from localStorage if available
  useEffect(() => {
    const stored = localStorage.getItem('green-guardian-demo-data');
    if (stored) {
      try {
        setDemoData(JSON.parse(stored));
      } catch (e) {
        console.error('Error loading demo data:', e);
      }
    }
  }, []);

  // Save demo data to localStorage
  const saveDemoData = (data: typeof demoData) => {
    localStorage.setItem('green-guardian-demo-data', JSON.stringify(data));
    setDemoData(data);
  };

  const handleAddTask = () => {
    if (!newTask.title || !newTask.date) return;
    
    const updatedTasks = [
      ...demoData.tasks,
      {
        id: Date.now().toString(),
        title: newTask.title,
        date: newTask.date,
        time: newTask.time || '8:00 AM',
        type: newTask.type,
        assignedTo: ['Demo User']
      }
    ];
    
    saveDemoData({ ...demoData, tasks: updatedTasks });
    setNewTask({ title: '', date: '', time: '', type: 'mowing' });
    setShowAddTaskModal(false);
  };

  const handleLogMoisture = () => {
    if (!newMoisture.location || !newMoisture.value) return;
    
    const value = parseInt(newMoisture.value);
    const status = value > 28 ? 'critical' : value > 25 ? 'high' : 'optimal';
    
    const updatedReadings = [
      ...demoData.moistureReadings,
      {
        location: newMoisture.location,
        value,
        status
      }
    ];
    
    saveDemoData({ ...demoData, moistureReadings: updatedReadings });
    setNewMoisture({ location: '', value: '' });
    setShowMoistureLog(false);
  };

  const chartData = [
    { time: '6AM', temp: 76, moisture: 32 },
    { time: '9AM', temp: 82, moisture: 30 },
    { time: '12PM', temp: 88, moisture: 28 },
    { time: '3PM', temp: 86, moisture: 29 },
    { time: '6PM', temp: 81, moisture: 31 },
    { time: '9PM', temp: 78, moisture: 33 }
  ];

  const getAdviceCards = () => {
    const advice = [];

    // High humidity disease alert
    if (demoData.weather.humidity > 70) {
      advice.push({
        title: 'Critical: Brown Patch Risk',
        description: `Humidity at ${demoData.weather.humidity}% with ${demoData.weather.temperature}°F temps creates ideal brown patch conditions on Bermuda. Apply curative fungicide within 24 hours.`,
        priority: 'critical',
        icon: <AlertTriangle className="w-5 h-5" />
      });
    } else if (demoData.weather.humidity > 65) {
      advice.push({
        title: 'Apply Preventive Fungicide',
        description: `Humidity at ${demoData.weather.humidity}% increases disease risk. Recommend applying Daconil or Azoxystrobin as preventive measure.`,
        priority: 'high',
        icon: <FlaskConical className="w-5 h-5" />
      });
    }

    // Soil moisture / aerification
    const highMoistureGreens = demoData.moistureReadings.filter(r => r.status === 'critical' || r.status === 'high');
    if (highMoistureGreens.length > 0) {
      const criticalCount = demoData.moistureReadings.filter(r => r.status === 'critical').length;
      advice.push({
        title: 'Aerify This Week',
        description: `${highMoistureGreens.length} greens with elevated moisture (${criticalCount} critical >30%). Core aeration on Thursday 6AM will improve drainage and reduce compaction before disease pressure increases.`,
        priority: 'critical',
        icon: <Target className="w-5 h-5" />
      });
    }

    // Green speed management
    const slowGreens = demoData.greenSpeeds.filter(g => g.speed < g.target - 0.5);
    if (slowGreens.length > 0) {
      advice.push({
        title: 'Roll Greens This Morning',
        description: `${slowGreens.length} greens below target speed (${slowGreens[0]?.green} at ${slowGreens[0]?.speed}ft vs ${slowGreens[0]?.target}ft target). Double roll recommended to reach tournament speeds without lowering HOC.`,
        priority: 'medium',
        icon: <Activity className="w-5 h-5" />
      });
    }

    // Weather-based spray window
    if (demoData.weather.windSpeed < 8 && demoData.weather.precipitation < 30) {
      advice.push({
        title: 'Optimal Spray Window Now',
        description: `Perfect conditions for chemical application: ${demoData.weather.windSpeed} mph wind, ${demoData.weather.precipitation}% rain chance. Apply scheduled treatments before 10 AM for best results.`,
        priority: 'high',
        icon: <CheckCircle2 className="w-5 h-5" />
      });
    }

    return advice;
  };

  const adviceCards = getAdviceCards();

  return (
    <div className="pt-20 pb-20 px-4 md:px-8 bg-slate-50 min-h-screen">{/* Changed from pt-24 to pt-20 */}
      {/* Demo Banner */}
      <div className="fixed top-[72px] left-0 right-0 z-40 bg-gradient-to-r from-[#228B22] to-[#1a6b1a] shadow-xl border-b-2 border-[#1a6b1a]">
        <div className="max-w-7xl mx-auto px-4 md:px-8 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-1">
            <div className="w-10 h-10 bg-white/20 backdrop-blur-sm rounded-xl flex items-center justify-center">
              <Sparkles className="w-6 h-6 text-white" />
            </div>
            <div>
              <p className="text-white font-black text-sm md:text-lg">Green Guardian Demo – Test the full superintendent app, no login needed</p>
              <p className="text-green-100 text-xs md:text-sm hidden md:block">Try all features with realistic Atlanta Bermuda course data • Changes save temporarily</p>
            </div>
          </div>
          <button
            onClick={resetDemo}
            className="bg-white/20 hover:bg-white/30 text-white px-3 md:px-4 py-2 md:py-2.5 rounded-xl font-bold text-xs md:text-sm flex items-center gap-2 transition-colors border border-white/30"
          >
            <RotateCcw className="w-4 h-4" />
            <span className="hidden sm:inline">Reset Demo</span>
          </button>
        </div>
      </div>

      <div className="max-w-7xl mx-auto mt-20 min-w-0">{/* Changed from mt-16 to mt-20 to account for demo banner */}
        {/* Header */}
        <div className="bg-white rounded-3xl p-6 md:p-8 shadow-sm border border-slate-200 mb-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="flex h-2 w-2 rounded-full bg-emerald-500 animate-pulse"></span>
                <span className="text-[10px] font-black text-emerald-600 uppercase tracking-[0.2em]">Live Demo</span>
              </div>
              <h1 className="text-3xl md:text-4xl font-black text-slate-900 tracking-tight">Course Dashboard</h1>
              <div className="flex flex-wrap items-center gap-4 text-slate-500 text-sm font-medium">
                <span className="flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-[#228B22]" /> {demoData.weather.location}
                </span>
                <span className="w-1.5 h-1.5 rounded-full bg-slate-300"></span>
                <span className="flex items-center gap-1.5">
                  <Leaf className="w-4 h-4 text-[#228B22]" /> TifEagle Bermuda
                </span>
                <span className="w-1.5 h-1.5 rounded-full bg-slate-300"></span>
                <span className="flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-[#228B22]" /> Updated just now
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Smart AI Dashboard Promo */}
        {onNavigateToSmart && (
          <div
            onClick={onNavigateToSmart}
            className="bg-gradient-to-br from-[#228B22] via-[#2d9f2d] to-[#1a6b1a] rounded-3xl p-8 mb-8 shadow-xl cursor-pointer transform hover:scale-[1.01] transition-all group relative overflow-hidden"
          >
            <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full blur-3xl -mr-32 -mt-32 group-hover:bg-white/20 transition-colors"></div>
            <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-14 h-14 bg-white/20 backdrop-blur-sm rounded-2xl flex items-center justify-center">
                    <Zap className="w-8 h-8 text-white" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="bg-yellow-400 text-yellow-900 text-xs font-black px-2 py-1 rounded-full uppercase tracking-wider flex items-center gap-1">
                        <Sparkles className="w-3 h-3" />
                        NEW
                      </span>
                    </div>
                    <h2 className="text-3xl font-black text-white">Smart AI Dashboard</h2>
                  </div>
                </div>
                <p className="text-white/90 text-lg font-medium leading-relaxed mb-4">
                  Get real-time sensors, moisture readings, green speeds, and instant AI recommendations like{' '}
                  <span className="font-bold">"Aerify greens this week because soil moisture is high"</span>
                </p>
                <div className="flex flex-wrap gap-3">
                  <div className="bg-white/20 backdrop-blur-sm px-3 py-2 rounded-lg text-white text-sm font-bold flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4" />
                    Live Weather
                  </div>
                  <div className="bg-white/20 backdrop-blur-sm px-3 py-2 rounded-lg text-white text-sm font-bold flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4" />
                    Sensor Monitoring
                  </div>
                  <div className="bg-white/20 backdrop-blur-sm px-3 py-2 rounded-lg text-white text-sm font-bold flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4" />
                    One-Click Actions
                  </div>
                </div>
              </div>
              <button className="bg-white text-[#228B22] px-8 py-4 rounded-2xl font-black text-lg flex items-center gap-3 shadow-2xl hover:shadow-3xl transform hover:scale-105 transition-all">
                Launch Smart Dashboard
                <ArrowRight className="w-6 h-6" />
              </button>
            </div>
          </div>
        )}

        {/* Current Weather - Quick Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <div className="bg-gradient-to-br from-blue-500 to-blue-600 rounded-2xl p-6 text-white shadow-lg">
            <div className="flex items-center justify-between mb-4">
              <Thermometer className="w-6 h-6" />
              <span className="text-xs font-bold bg-white/20 px-2 py-1 rounded-full">LIVE</span>
            </div>
            <div className="text-4xl font-black mb-1">{demoData.weather.temperature}°F</div>
            <p className="text-blue-100 text-sm">Temperature</p>
          </div>

          <div className="bg-gradient-to-br from-cyan-500 to-cyan-600 rounded-2xl p-6 text-white shadow-lg">
            <div className="flex items-center justify-between mb-4">
              <Droplets className="w-6 h-6" />
              <span className="text-xs font-bold bg-white/20 px-2 py-1 rounded-full">LIVE</span>
            </div>
            <div className="text-4xl font-black mb-1">{demoData.weather.humidity}%</div>
            <p className="text-cyan-100 text-sm">Humidity</p>
          </div>

          <div className="bg-gradient-to-br from-purple-500 to-purple-600 rounded-2xl p-6 text-white shadow-lg">
            <div className="flex items-center justify-between mb-4">
              <Wind className="w-6 h-6" />
              <span className="text-xs font-bold bg-white/20 px-2 py-1 rounded-full">LIVE</span>
            </div>
            <div className="text-4xl font-black mb-1">{demoData.weather.windSpeed}</div>
            <p className="text-purple-100 text-sm">Wind (mph)</p>
          </div>

          <div className="bg-gradient-to-br from-emerald-500 to-emerald-600 rounded-2xl p-6 text-white shadow-lg">
            <div className="flex items-center justify-between mb-4">
              <Activity className="w-6 h-6" />
              <span className="text-xs font-bold bg-white/20 px-2 py-1 rounded-full">AVG</span>
            </div>
            <div className="text-4xl font-black mb-1">10.3'</div>
            <p className="text-emerald-100 text-sm">Green Speed</p>
          </div>
        </div>

        {/* Smart Advice Cards */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Bell className="w-6 h-6 text-[#228B22]" />
              <h2 className="text-2xl font-bold text-slate-800">Smart Recommendations</h2>
              <span className="bg-[#228B22] text-white text-xs font-bold px-2 py-1 rounded-full">
                {adviceCards.length}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {adviceCards.map((card, idx) => (
              <div
                key={idx}
                className={`bg-white rounded-2xl p-6 shadow-sm border-l-4 hover:shadow-md transition-all cursor-pointer ${
                  card.priority === 'critical'
                    ? 'border-red-500'
                    : card.priority === 'high'
                    ? 'border-orange-500'
                    : 'border-blue-500'
                }`}
              >
                <div className="flex items-start gap-3 mb-3">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center text-white ${
                      card.priority === 'critical'
                        ? 'bg-red-500'
                        : card.priority === 'high'
                        ? 'bg-orange-500'
                        : 'bg-blue-500'
                    }`}
                  >
                    {card.icon}
                  </div>
                  <div className="flex-1">
                    <h3 className="font-bold text-slate-800 mb-1">{card.title}</h3>
                    <p className="text-sm text-slate-600">{card.description}</p>
                  </div>
                </div>
                <button className="w-full bg-slate-900 hover:bg-slate-800 text-white py-2 px-4 rounded-lg font-bold text-sm transition-colors flex items-center justify-center gap-2">
                  Take Action
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Main Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 min-w-0">
          {/* Left Column - Tasks & Chemical Advisor */}
          <div className="lg:col-span-2 space-y-8 min-w-0">
            {/* Upcoming Tasks */}
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-[#228B22]" />
                  <h3 className="font-bold text-slate-800 text-lg">Maintenance Calendar</h3>
                </div>
                <button
                  onClick={() => setShowAddTaskModal(true)}
                  className="bg-[#228B22] hover:bg-[#1a6b1a] text-white px-4 py-2 rounded-lg font-bold text-sm flex items-center gap-2 transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  Add Task
                </button>
              </div>

              <div className="space-y-3">
                {demoData.tasks.map((task) => (
                  <div key={task.id} className="flex items-center gap-4 p-4 bg-slate-50 rounded-xl border border-slate-200 hover:border-[#228B22] transition-colors">
                    <div
                      className={`w-12 h-12 rounded-lg flex items-center justify-center text-white ${
                        task.type === 'mowing'
                          ? 'bg-emerald-500'
                          : task.type === 'aerification'
                          ? 'bg-blue-500'
                          : task.type === 'verticutting'
                          ? 'bg-purple-500'
                          : 'bg-orange-500'
                      }`}
                    >
                      <Calendar className="w-6 h-6" />
                    </div>
                    <div className="flex-1">
                      <h4 className="font-bold text-slate-800">{task.title}</h4>
                      <p className="text-sm text-slate-500">
                        {task.date} at {task.time}
                      </p>
                      <div className="flex items-center gap-2 mt-2">
                        <Users className="w-3 h-3 text-slate-400" />
                        <span className="text-xs text-slate-600">{task.assignedTo.join(', ')}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Chemical Advisor Teaser */}
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-2">
                  <FlaskConical className="w-5 h-5 text-[#228B22]" />
                  <h3 className="font-bold text-slate-800 text-lg">Chemical Prescriber</h3>
                </div>
                <button
                  onClick={() => setShowChemicalAdvisor(true)}
                  className="text-[#228B22] hover:underline font-bold text-sm flex items-center gap-1"
                >
                  View All
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3">
                {demoData.chemicals.slice(0, 2).map((chem, idx) => (
                  <div key={idx} className="p-4 bg-gradient-to-r from-slate-50 to-emerald-50 rounded-xl border border-emerald-200">
                    <div className="flex items-start justify-between mb-2">
                      <div>
                        <p className="text-xs font-bold text-emerald-700 uppercase">{chem.trigger}</p>
                        <h4 className="font-bold text-slate-800 mt-1">{chem.product}</h4>
                      </div>
                      <span className="bg-emerald-500 text-white text-xs font-bold px-2 py-1 rounded-full">
                        {chem.timing}
                      </span>
                    </div>
                    <p className="text-sm text-slate-600">Rate: {chem.rate}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Historical Notes */}
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
              <div className="flex items-center gap-2 mb-6">
                <BookOpen className="w-5 h-5 text-[#228B22]" />
                <h3 className="font-bold text-slate-800 text-lg">Learning from History</h3>
              </div>

              <div className="space-y-3">
                {demoData.notes.map((note) => (
                  <div key={note.id} className="p-4 bg-blue-50 rounded-xl border border-blue-200">
                    <h4 className="font-bold text-slate-800 mb-1 text-sm">{note.title}</h4>
                    <p className="text-sm text-slate-600">{note.content}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right Column - Moisture & Green Speed */}
          <div className="space-y-8 min-w-0">
            {/* Moisture Readings */}
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-2">
                  <Droplets className="w-5 h-5 text-[#228B22]" />
                  <h3 className="font-bold text-slate-800">Soil Moisture</h3>
                </div>
                <button
                  onClick={() => setShowMoistureLog(true)}
                  className="text-[#228B22] hover:underline font-bold text-sm"
                >
                  + Log
                </button>
              </div>

              <div className="space-y-3">
                {demoData.moistureReadings.map((reading, idx) => (
                  <div
                    key={idx}
                    className={`p-4 rounded-xl border ${
                      reading.status === 'critical'
                        ? 'bg-red-50 border-red-200'
                        : reading.status === 'high'
                        ? 'bg-orange-50 border-orange-200'
                        : 'bg-emerald-50 border-emerald-200'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-bold text-sm text-slate-800">{reading.location}</span>
                      <span className="font-bold text-slate-800">{reading.value}%</span>
                    </div>
                    <div className="w-full h-2 bg-white/50 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-current rounded-full"
                        style={{ width: `${Math.min(reading.value * 2.5, 100)}%` }}
                      />
                    </div>
                    <p className="text-xs mt-2 uppercase font-bold tracking-wider">
                      {reading.status}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Green Speed Tracking */}
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
              <div className="flex items-center gap-2 mb-6">
                <Target className="w-5 h-5 text-[#228B22]" />
                <h3 className="font-bold text-slate-800">Green Speed Monitor</h3>
              </div>

              <div className="space-y-4">
                {demoData.greenSpeeds.map((green, idx) => (
                  <div key={idx} className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                    <div className="flex items-center justify-between mb-3">
                      <span className="font-bold text-sm text-slate-800">{green.green}</span>
                    </div>
                    <div className="flex items-center gap-4">
                      <div>
                        <p className="text-xs text-slate-500 mb-1">Current</p>
                        <p
                          className={`text-2xl font-black ${
                            green.speed < green.target - 0.5
                              ? 'text-orange-600'
                              : green.speed > green.target + 0.5
                              ? 'text-blue-600'
                              : 'text-emerald-600'
                          }`}
                        >
                          {green.speed}'
                        </p>
                      </div>
                      <div className="flex-1">
                        <p className="text-xs text-slate-500 mb-2">Target: {green.target}'</p>
                        <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#228B22] rounded-full"
                            style={{ width: `${(green.speed / (green.target + 2)) * 100}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* 24h Trends */}
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200 min-w-0">
              <div className="flex items-center gap-2 mb-6">
                <TrendingUp className="w-5 h-5 text-[#228B22]" />
                <h3 className="font-bold text-slate-800">Today's Trends</h3>
              </div>

              <div className="w-full" style={{ width: '100%', height: '192px' }}>
                <ResponsiveContainer width="100%" height={192}>
                  <LineChart data={chartData}>
                    <CartesianGrid key="grid-trends" strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis key="xaxis-trends" dataKey="time" tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                    <YAxis key="yaxis-trends" tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} width={30} />
                    <Tooltip
                      key="tooltip-trends"
                      contentStyle={{
                        borderRadius: '8px',
                        border: 'none',
                        boxShadow: '0 4px 6px rgba(0,0,0,0.1)',
                        fontSize: '12px'
                      }}
                    />
                    <Line key="line-temp" type="monotone" dataKey="temp" stroke="#3b82f6" strokeWidth={2} dot={false} />
                    <Line key="line-moisture" type="monotone" dataKey="moisture" stroke="#06b6d4" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>

        {/* Call to Action Section */}
        <div className="mt-16 bg-gradient-to-br from-slate-900 to-slate-800 rounded-3xl p-12 text-center text-white shadow-2xl">
          <h2 className="text-3xl md:text-4xl font-black mb-4">Ready to use Green Guardian on your own course?</h2>
          <p className="text-slate-300 text-lg mb-8 max-w-2xl mx-auto">
            Connect your real weather data, team members, and course details to get personalized recommendations
          </p>
          <div className="flex flex-col md:flex-row items-center justify-center gap-4">
            <button className="bg-[#228B22] hover:bg-[#1a6b1a] text-white px-8 py-4 rounded-2xl font-black text-lg flex items-center gap-3 shadow-xl hover:shadow-2xl transform hover:scale-105 transition-all">
              <CheckCircle2 className="w-6 h-6" />
              Sign up free – Connect my course
            </button>
            <button className="bg-white/10 hover:bg-white/20 border-2 border-white/20 text-white px-8 py-4 rounded-2xl font-black text-lg flex items-center gap-3 shadow-xl hover:shadow-2xl transform hover:scale-105 transition-all">
              <PlayCircle className="w-6 h-6" />
              Watch 2-minute video
            </button>
          </div>
        </div>
      </div>

      {/* Add Task Modal */}
      {showAddTaskModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6">
            <h3 className="text-xl font-bold text-slate-800 mb-4">Add New Task</h3>
            <div className="space-y-4">
              <input
                type="text"
                placeholder="Task title (e.g., Greens Mowing)"
                value={newTask.title}
                onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
                className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:ring-2 focus:ring-[#228B22] outline-none"
              />
              <input
                type="text"
                placeholder="Date (e.g., Tomorrow, Friday)"
                value={newTask.date}
                onChange={(e) => setNewTask({ ...newTask, date: e.target.value })}
                className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:ring-2 focus:ring-[#228B22] outline-none"
              />
              <input
                type="text"
                placeholder="Time (e.g., 8:00 AM)"
                value={newTask.time}
                onChange={(e) => setNewTask({ ...newTask, time: e.target.value })}
                className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:ring-2 focus:ring-[#228B22] outline-none"
              />
              <select
                value={newTask.type}
                onChange={(e) => setNewTask({ ...newTask, type: e.target.value })}
                className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:ring-2 focus:ring-[#228B22] outline-none"
              >
                <option value="mowing">Mowing</option>
                <option value="aerification">Aerification</option>
                <option value="verticutting">Verticutting</option>
                <option value="spraying">Spraying</option>
                <option value="scouting">Scouting/Monitoring</option>
              </select>
            </div>
            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setShowAddTaskModal(false)}
                className="flex-1 px-4 py-3 bg-slate-100 text-slate-700 rounded-xl font-bold hover:bg-slate-200 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleAddTask}
                className="flex-1 px-4 py-3 bg-[#228B22] text-white rounded-xl font-bold hover:bg-[#1a6b1a] transition-colors"
              >
                Add Task
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Chemical Advisor Modal */}
      {showChemicalAdvisor && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-bold text-slate-800">Chemical Recommendations</h3>
              <button
                onClick={() => setShowChemicalAdvisor(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                ✕
              </button>
            </div>
            <div className="space-y-4">
              {demoData.chemicals.map((chem, idx) => (
                <div key={idx} className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <p className="text-xs font-bold text-[#228B22] uppercase">{chem.trigger}</p>
                      <h4 className="font-bold text-slate-800 text-lg mt-1">{chem.product}</h4>
                    </div>
                    <span className="bg-[#228B22] text-white text-xs font-bold px-3 py-1 rounded-full">
                      {chem.timing}
                    </span>
                  </div>
                  <p className="text-sm text-slate-600 mb-3">Application Rate: {chem.rate}</p>
                  <button className="w-full bg-slate-900 text-white py-2 px-4 rounded-lg font-bold text-sm hover:bg-slate-800 transition-colors">
                    Add to Schedule
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Log Moisture Modal */}
      {showMoistureLog && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6">
            <h3 className="text-xl font-bold text-slate-800 mb-4">Log Moisture Reading</h3>
            <div className="space-y-4">
              <input
                type="text"
                placeholder="Location (e.g., Green #12)"
                value={newMoisture.location}
                onChange={(e) => setNewMoisture({ ...newMoisture, location: e.target.value })}
                className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:ring-2 focus:ring-[#228B22] outline-none"
              />
              <input
                type="number"
                placeholder="Moisture % (e.g., 24)"
                value={newMoisture.value}
                onChange={(e) => setNewMoisture({ ...newMoisture, value: e.target.value })}
                className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:ring-2 focus:ring-[#228B22] outline-none"
              />
            </div>
            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setShowMoistureLog(false)}
                className="flex-1 px-4 py-3 bg-slate-100 text-slate-700 rounded-xl font-bold hover:bg-slate-200 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleLogMoisture}
                className="flex-1 px-4 py-3 bg-[#228B22] text-white rounded-xl font-bold hover:bg-[#1a6b1a] transition-colors"
              >
                Log Reading
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sign Up CTA - Bottom of Page */}
      <div className="max-w-7xl mx-auto mt-16 mb-8">
        <div className="bg-gradient-to-br from-[#228B22] via-[#2d9f2d] to-[#1a6b1a] rounded-3xl p-8 md:p-12 shadow-2xl relative overflow-hidden">
          <div className="absolute top-0 right-0 w-96 h-96 bg-white/10 rounded-full blur-3xl -mr-48 -mt-48"></div>
          <div className="absolute bottom-0 left-0 w-64 h-64 bg-black/10 rounded-full blur-3xl -ml-32 -mb-32"></div>

          <div className="relative z-10 text-center max-w-3xl mx-auto">
            <div className="inline-block mb-6">
              <span className="bg-yellow-400 text-yellow-900 text-sm font-black px-4 py-2 rounded-full uppercase tracking-wider flex items-center gap-2">
                <Sparkles className="w-4 h-4" />
                Limited Time Offer
              </span>
            </div>

            <h2 className="text-4xl md:text-5xl font-black text-white mb-6 leading-tight">
              I Want This For My Course
            </h2>

            <p className="text-white/90 text-lg md:text-xl mb-8 leading-relaxed">
              Join 200+ superintendents using Green Guardian to save time, reduce chemical waste, and make data-driven decisions.
              Get started with a <span className="font-black text-yellow-300">14-day free trial</span> – no credit card required.
            </p>

            <div className="flex flex-col sm:flex-row gap-4 justify-center items-center mb-6">
              <div className="flex items-center gap-2 text-white">
                <CheckCircle2 className="w-5 h-5 text-green-300" />
                <span className="font-bold">Live weather integration</span>
              </div>
              <div className="flex items-center gap-2 text-white">
                <CheckCircle2 className="w-5 h-5 text-green-300" />
                <span className="font-bold">Smart recommendations</span>
              </div>
              <div className="flex items-center gap-2 text-white">
                <CheckCircle2 className="w-5 h-5 text-green-300" />
                <span className="font-bold">Team collaboration</span>
              </div>
            </div>

            <button className="bg-white text-[#228B22] px-10 py-5 rounded-2xl font-black text-xl flex items-center justify-center gap-3 shadow-2xl hover:shadow-3xl transform hover:scale-105 transition-all mx-auto group">
              Sign Up Free – 14 Day Trial
              <ArrowRight className="w-6 h-6 group-hover:translate-x-1 transition-transform" />
            </button>

            <p className="text-white/70 text-sm mt-6">
              No credit card required • Cancel anytime • Full access to all features
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};