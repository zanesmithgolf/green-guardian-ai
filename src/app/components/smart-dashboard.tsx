import React, { useState, useEffect, useMemo } from 'react';
import {
  Cloud,
  Droplets,
  Thermometer,
  Wind,
  Activity,
  TrendingUp,
  TrendingDown,
  AlertCircle,
  CheckCircle2,
  Zap,
  Calendar,
  MapPin,
  RefreshCw,
  Gauge,
  Target,
  Lightbulb,
  ArrowRight,
  Info,
  CloudRain,
  Sun,
  FlaskConical,
  Clock,
  Plus,
  X,
  RotateCcw
} from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from 'recharts';
import { SmartNotes } from './smart-notes';

interface WeatherData {
  temperature: number;
  humidity: number;
  windSpeed: number;
  precipitation: number;
  conditions: string;
  forecast: string;
  feelsLike: number;
  uvIndex: number;
  location?: string;
}

interface ForecastDay {
  date: string;
  tempHigh: number;
  tempLow: number;
  precipitationChance: number;
  weatherCode: number;
  condition: string;
}

interface MoistureReading {
  location: string;
  value: number;
  status: 'low' | 'optimal' | 'high' | 'critical';
  trend: 'up' | 'down' | 'stable';
}

interface GreenSpeed {
  green: string;
  speed: number; // in feet
  target: number;
  lastMow: string;
}

interface MoistureLog {
  id: string;
  timestamp: number;
  location: string;
  value: number;
  status: 'low' | 'optimal' | 'high' | 'critical';
  notes?: string;
}

interface GreenSpeedLog {
  id: string;
  timestamp: number;
  green: string;
  speed: number;
  notes?: string;
}

interface Recommendation {
  id: string;
  priority: 'critical' | 'high' | 'medium' | 'low';
  title: string;
  description: string;
  action: string;
  reasoning: string;
  icon: React.ReactNode;
  color: string;
}

// WMO Weather interpretation codes
const getWeatherCondition = (code: number): string => {
  if (code === 0) return 'Clear';
  if (code <= 3) return 'Partly Cloudy';
  if (code <= 48) return 'Foggy';
  if (code <= 67) return 'Rainy';
  if (code <= 77) return 'Snowy';
  if (code <= 82) return 'Rain Showers';
  if (code <= 86) return 'Snow Showers';
  if (code <= 99) return 'Thunderstorm';
  return 'Unknown';
};

// Get user's geolocation
const getUserLocation = async (): Promise<{ lat: number; lon: number; city?: string }> => {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Geolocation not supported'));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          lat: position.coords.latitude,
          lon: position.coords.longitude
        });
      },
      (error) => {
        // Default to Alpharetta, GA
        console.warn('Geolocation failed, using default location:', error);
        resolve({ lat: 34.0754, lon: -84.2941, city: 'Alpharetta, GA' });
      },
      { timeout: 5000 }
    );
  });
};

// Fetch real weather data from Open-Meteo API (free, no API key needed)
const fetchWeatherData = async (): Promise<{ weather: WeatherData; forecast: ForecastDay[] }> => {
  try {
    const location = await getUserLocation();

    // Fetch weather from Open-Meteo
    const response = await fetch(
      `https://api.open-meteo.com/v1/forecast?` +
      `latitude=${location.lat}&longitude=${location.lon}` +
      `&current=temperature_2m,relative_humidity_2m,apparent_temperature,wind_speed_10m,weather_code` +
      `&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code` +
      `&temperature_unit=fahrenheit&wind_speed_unit=mph&precipitation_unit=inch` +
      `&timezone=auto&forecast_days=7`
    );

    if (!response.ok) {
      throw new Error('Weather API failed');
    }

    const data = await response.json();

    // Get city name via reverse geocoding
    let cityName = location.city || 'Your Location';
    try {
      const geoResponse = await fetch(
        `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${location.lat}&longitude=${location.lon}&localityLanguage=en`
      );
      if (geoResponse.ok) {
        const geoData = await geoResponse.json();
        cityName = `${geoData.city || geoData.locality}, ${geoData.principalSubdivisionCode || geoData.countryCode}`;
      }
    } catch (e) {
      console.warn('Geocoding failed', e);
    }

    const current = data.current;
    const daily = data.daily;

    // Process current weather
    const weather: WeatherData = {
      temperature: Math.round(current.temperature_2m),
      humidity: current.relative_humidity_2m,
      windSpeed: Math.round(current.wind_speed_10m * 10) / 10,
      precipitation: daily.precipitation_probability_max[0] || 0,
      conditions: getWeatherCondition(current.weather_code),
      forecast: getWeatherCondition(current.weather_code).toLowerCase(),
      feelsLike: Math.round(current.apparent_temperature),
      uvIndex: 5, // Open-Meteo requires different endpoint for UV
      location: cityName
    };

    // Process 5-day forecast
    const forecast: ForecastDay[] = daily.time.slice(0, 5).map((date: string, idx: number) => ({
      date,
      tempHigh: Math.round(daily.temperature_2m_max[idx]),
      tempLow: Math.round(daily.temperature_2m_min[idx]),
      precipitationChance: daily.precipitation_probability_max[idx] || 0,
      weatherCode: daily.weather_code[idx],
      condition: getWeatherCondition(daily.weather_code[idx])
    }));

    return { weather, forecast };
  } catch (error) {
    console.error('Weather fetch failed:', error);
    throw error;
  }
};

// Get fallback weather data synchronously
const getFallbackWeather = (): { weather: WeatherData; forecast: ForecastDay[] } => ({
  weather: {
    temperature: 72,
    humidity: 65,
    windSpeed: 8.5,
    precipitation: 20,
    conditions: 'Partly Cloudy',
    forecast: 'Clear skies expected',
    feelsLike: 70,
    uvIndex: 6,
    location: 'Demo Location'
  },
  forecast: [
    { date: new Date().toISOString().split('T')[0], tempHigh: 75, tempLow: 55, precipitationChance: 20, weatherCode: 2, condition: 'Partly Cloudy' },
    { date: new Date(Date.now() + 86400000).toISOString().split('T')[0], tempHigh: 78, tempLow: 58, precipitationChance: 10, weatherCode: 1, condition: 'Partly Cloudy' },
    { date: new Date(Date.now() + 172800000).toISOString().split('T')[0], tempHigh: 72, tempLow: 52, precipitationChance: 60, weatherCode: 61, condition: 'Rainy' },
    { date: new Date(Date.now() + 259200000).toISOString().split('T')[0], tempHigh: 70, tempLow: 50, precipitationChance: 40, weatherCode: 3, condition: 'Cloudy' },
    { date: new Date(Date.now() + 345600000).toISOString().split('T')[0], tempHigh: 76, tempLow: 56, precipitationChance: 15, weatherCode: 1, condition: 'Clear' }
  ]
});

// Generate moisture readings - with stable base values
const generateMoistureReadings = (previousReadings?: MoistureReading[]): MoistureReading[] => {
  // Use stable base values, only vary slightly if we have previous readings
  const baseReadings = [
    { location: 'Green #1', base: 22, variance: 2, status: 'optimal' as const, trend: 'stable' as const },
    { location: 'Green #5', base: 32, variance: 1.5, status: 'high' as const, trend: 'up' as const },
    { location: 'Green #9', base: 15, variance: 1, status: 'low' as const, trend: 'down' as const },
    { location: 'Green #14', base: 34, variance: 1, status: 'critical' as const, trend: 'up' as const },
    { location: 'Green #18', base: 24, variance: 1.5, status: 'optimal' as const, trend: 'stable' as const },
    { location: 'Fairway #3', base: 26, variance: 2, status: 'optimal' as const, trend: 'stable' as const },
  ];

  return baseReadings.map((reading, idx) => {
    // If we have previous readings, only vary slightly from them
    if (previousReadings && previousReadings[idx]) {
      const prevValue = previousReadings[idx].value;
      const change = (Math.random() - 0.5) * 0.5; // Very small change (+/- 0.25)
      return {
        ...previousReadings[idx],
        value: Math.max(10, Math.min(40, prevValue + change)) // Keep within realistic bounds
      };
    }
    
    // Initial load with slight random variance
    return {
      location: reading.location,
      value: reading.base + (Math.random() - 0.5) * reading.variance,
      status: reading.status,
      trend: reading.trend
    };
  });
};

// Generate green speed data - with stable values
const generateGreenSpeeds = (previousSpeeds?: GreenSpeed[]): GreenSpeed[] => {
  const baseGreens = [
    { green: 'Green #1', speed: 9.5, target: 10.5, lastMow: '8 hours ago' },
    { green: 'Green #5', speed: 10.8, target: 10.5, lastMow: '6 hours ago' },
    { green: 'Green #9', speed: 10.2, target: 10.5, lastMow: '7 hours ago' },
    { green: 'Green #14', speed: 9.8, target: 10.5, lastMow: '9 hours ago' },
    { green: 'Green #18', speed: 11.2, target: 10.5, lastMow: '5 hours ago' },
  ];

  // If we have previous speeds, only vary very slightly
  if (previousSpeeds && previousSpeeds.length > 0) {
    return previousSpeeds.map(green => ({
      ...green,
      speed: green.speed + (Math.random() - 0.5) * 0.1 // Very small change (+/- 0.05 feet)
    }));
  }

  return baseGreens;
};

// Historical data for trends
const generateHistoricalData = () => {
  return Array.from({ length: 24 }).map((_, i) => ({
    time: `${i}:00`,
    moisture: 20 + Math.sin(i / 4) * 8 + Math.random() * 3,
    temp: 55 + Math.sin(i / 3) * 15 + 10,
    speed: 9.5 + Math.sin(i / 6) * 1.5 + Math.random() * 0.5,
  }));
};

export const SmartDashboard = () => {
  const fallbackData = getFallbackWeather();
  const [weather, setWeather] = useState<WeatherData>(fallbackData.weather);
  const [forecast, setForecast] = useState<ForecastDay[]>(fallbackData.forecast);
  const [moistureReadings, setMoistureReadings] = useState<MoistureReading[]>(generateMoistureReadings());
  const [greenSpeeds, setGreenSpeeds] = useState<GreenSpeed[]>(generateGreenSpeeds());
  const [lastUpdate, setLastUpdate] = useState(new Date());
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isUsingDemoData, setIsUsingDemoData] = useState(false);
  const [moistureLogs, setMoistureLogs] = useState<MoistureLog[]>([]);
  const [greenSpeedLogs, setGreenSpeedLogs] = useState<GreenSpeedLog[]>([]);
  const [showMoistureForm, setShowMoistureForm] = useState(false);
  const [showSpeedForm, setShowSpeedForm] = useState(false);
  const [newMoistureLog, setNewMoistureLog] = useState({ location: '', value: '', notes: '' });
  const [newSpeedLog, setNewSpeedLog] = useState({ green: '', speed: '', notes: '' });
  const historicalData = useMemo(() => generateHistoricalData(), []);

  // Load logs from localStorage
  useEffect(() => {
    const storedMoisture = localStorage.getItem('green-guardian-moisture-logs');
    const storedSpeed = localStorage.getItem('green-guardian-speed-logs');
    if (storedMoisture) {
      try {
        setMoistureLogs(JSON.parse(storedMoisture));
      } catch (e) {
        console.error('Error loading moisture logs:', e);
      }
    }
    if (storedSpeed) {
      try {
        setGreenSpeedLogs(JSON.parse(storedSpeed));
      } catch (e) {
        console.error('Error loading speed logs:', e);
      }
    }
  }, []);

  // Initial weather load
  useEffect(() => {
    const loadWeather = async () => {
      try {
        const data = await fetchWeatherData();
        setWeather(data.weather);
        setForecast(data.forecast);
        setIsUsingDemoData(false);
        setLastUpdate(new Date());
      } catch (error) {
        console.error('Failed to load weather, using demo data:', error);
        const demoData = getFallbackWeather();
        setWeather(demoData.weather);
        setForecast(demoData.forecast);
        setIsUsingDemoData(true);
      }
    };
    loadWeather();
  }, []);

  // Auto-refresh every 5 minutes
  useEffect(() => {
    const interval = setInterval(async () => {
      try {
        const data = await fetchWeatherData();
        setWeather(data.weather);
        setForecast(data.forecast);
        setIsUsingDemoData(false);
      } catch (error) {
        console.warn('Weather refresh failed');
      }
      setMoistureReadings(prev => generateMoistureReadings(prev));
      setGreenSpeeds(prev => generateGreenSpeeds(prev));
      setLastUpdate(new Date());
    }, 300000); // 5 minutes

    return () => clearInterval(interval);
  }, []);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      const data = await fetchWeatherData();
      setWeather(data.weather);
      setForecast(data.forecast);
      setIsUsingDemoData(false);
    } catch (error) {
      console.error('Weather refresh failed:', error);
      const demoData = getFallbackWeather();
      setWeather(demoData.weather);
      setForecast(demoData.forecast);
      setIsUsingDemoData(true);
    }
    setMoistureReadings(prev => generateMoistureReadings(prev));
    setGreenSpeeds(prev => generateGreenSpeeds(prev));
    setLastUpdate(new Date());

    setTimeout(() => setIsRefreshing(false), 1000);
  };

  const handleLogMoisture = () => {
    if (!newMoistureLog.location || !newMoistureLog.value) return;

    const value = parseFloat(newMoistureLog.value);
    const status: MoistureLog['status'] =
      value > 30 ? 'critical' :
      value > 28 ? 'high' :
      value < 15 ? 'low' : 'optimal';

    const log: MoistureLog = {
      id: Date.now().toString(),
      timestamp: Date.now(),
      location: newMoistureLog.location,
      value,
      status,
      notes: newMoistureLog.notes
    };

    const updatedLogs = [log, ...moistureLogs];
    setMoistureLogs(updatedLogs);
    localStorage.setItem('green-guardian-moisture-logs', JSON.stringify(updatedLogs));
    setNewMoistureLog({ location: '', value: '', notes: '' });
    setShowMoistureForm(false);
  };

  const handleLogSpeed = () => {
    if (!newSpeedLog.green || !newSpeedLog.speed) return;

    const log: GreenSpeedLog = {
      id: Date.now().toString(),
      timestamp: Date.now(),
      green: newSpeedLog.green,
      speed: parseFloat(newSpeedLog.speed),
      notes: newSpeedLog.notes
    };

    const updatedLogs = [log, ...greenSpeedLogs];
    setGreenSpeedLogs(updatedLogs);
    localStorage.setItem('green-guardian-speed-logs', JSON.stringify(updatedLogs));
    setNewSpeedLog({ green: '', speed: '', notes: '' });
    setShowSpeedForm(false);
  };

  const handleResetDemoData = () => {
    if (window.confirm('Reset all demo data? This will clear all logs, notes, and temporary data.')) {
      localStorage.removeItem('green-guardian-moisture-logs');
      localStorage.removeItem('green-guardian-speed-logs');
      localStorage.removeItem('green-guardian-notes');
      localStorage.removeItem('green-guardian-demo-data');
      setMoistureLogs([]);
      setGreenSpeedLogs([]);

      // Show success message
      const banner = document.createElement('div');
      banner.className = 'fixed top-32 left-1/2 transform -translate-x-1/2 bg-emerald-500 text-white px-6 py-3 rounded-xl shadow-2xl z-[200] font-bold flex items-center gap-2';
      banner.innerHTML = '<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path></svg> All Demo Data Reset!';
      document.body.appendChild(banner);
      setTimeout(() => banner.remove(), 3000);
    }
  };

  // Smart recommendation engine - truly intelligent with specific actions
  const recommendations: Recommendation[] = useMemo(() => {
    const recs: Recommendation[] = [];
    const today = new Date();
    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

    // Get upcoming good weather days from forecast
    const upcomingDryDays = forecast.filter(day => day.precipitationChance < 30);
    const nextDryDay = upcomingDryDays[0];

    // CRITICAL: Disease outbreak risk (combines weather + humidity + historical patterns)
    if (weather.humidity > 75 && weather.temperature > 70) {
      const isExtreme = weather.humidity > 85 && weather.temperature > 75;
      recs.push({
        id: 'disease-critical',
        priority: 'critical',
        title: isExtreme ? 'URGENT: Brown Patch Outbreak Likely' : 'Disease Alert: Brown Patch Risk',
        description: `${weather.temperature}°F + ${weather.humidity}% humidity = same conditions as last month's dollar spot outbreak on Greens #5, #7`,
        action: isExtreme ? 'Apply Heritage SC at 1oz/1000 NOW' : 'Apply Preventive Fungicide Today',
        reasoning: `Current: ${weather.temperature}°F, ${weather.humidity}% RH. Historical data shows brown patch appears within 48hrs under these conditions. Apply Azoxystrobin (Heritage SC) at 1 oz/1000 sq ft OR Propiconazole (Banner MAXX) at 1 oz/1000 sq ft. Tank-mix with contact fungicide (Daconil 6 oz/1000) for curative action. Apply in early AM (6-8 AM) before temps exceed 85°F.`,
        icon: <AlertCircle className="w-5 h-5" />,
        color: 'red'
      });
    } else if (weather.humidity > 65 && weather.temperature > 65) {
      // Preventive window
      recs.push({
        id: 'disease-preventive',
        priority: 'high',
        title: 'Apply Preventive Fungicide This Week',
        description: `${weather.humidity}% humidity rising - disease pressure building`,
        action: 'Apply Heritage SC at 0.4 oz/1000',
        reasoning: `Current conditions (${weather.temperature}°F, ${weather.humidity}% RH) favor fungal activity. Preventive application of Azoxystrobin (Heritage SC) at 0.4 oz/1000 sq ft will protect for 21-28 days. Best applied ${nextDryDay ? new Date(nextDryDay.date).toLocaleDateString('en-US', { weekday: 'long' }) + ' morning' : 'on next dry day'} when winds < 8 mph and temps below 80°F.`,
        icon: <FlaskConical className="w-5 h-5" />,
        color: 'orange'
      });
    }

    // CRITICAL: Aerification with specific timing
    const highMoistureGreens = moistureReadings.filter(r => r.status === 'critical' || r.status === 'high');
    if (highMoistureGreens.length >= 2) {
      const criticalCount = moistureReadings.filter(r => r.status === 'critical').length;
      const avgMoisture = Math.round(highMoistureGreens.reduce((sum, r) => sum + r.value, 0) / highMoistureGreens.length);

      // Find best day for aeration (low precip chance)
      const bestAerationDay = forecast.find(day => day.precipitationChance < 20 && day.tempHigh < 85);
      const aerationDate = bestAerationDay ? new Date(bestAerationDay.date) : new Date(today.getTime() + 2 * 86400000);
      const aerationDayName = dayNames[aerationDate.getDay()];

      recs.push({
        id: 'aeration',
        priority: criticalCount >= 2 ? 'critical' : 'high',
        title: `Aerify Greens ${aerationDayName} Morning`,
        description: `${highMoistureGreens.length} greens (${criticalCount} critical) averaging ${avgMoisture}% moisture - same as last month before successful aeration`,
        action: `Core Aeration: ${aerationDayName} 6-10 AM`,
        reasoning: `Greens ${highMoistureGreens.map(g => g.location).join(', ')} showing elevated moisture (${avgMoisture}% avg, target 18-25%). Compaction evident from moisture retention. Use 5/8" hollow tines on 3x3 spacing. Best window: ${aerationDayName} early AM when temps are ${bestAerationDay?.tempLow || 65}°F and ${bestAerationDay?.precipitationChance || 10}% rain chance. Recovery: 5-7 days with PGR in system.`,
        icon: <Target className="w-5 h-5" />,
        color: 'red'
      });
    }

    // Spray window optimization
    const goodSprayConditions = weather.humidity < 70 && weather.windSpeed < 10 && weather.precipitation < 30;
    if (goodSprayConditions && weather.temperature > 50 && weather.temperature < 85) {
      recs.push({
        id: 'spray-window',
        priority: 'high',
        title: 'Perfect Spray Window Right Now',
        description: `${weather.temperature}°F, ${weather.humidity}% RH, ${weather.windSpeed} mph wind - ideal for chemical apps`,
        action: 'Apply Scheduled Treatments Today',
        reasoning: `Current conditions perfect for application: ${weather.temperature}°F (ideal 60-80°F range), ${weather.humidity}% humidity (ideal <70%), ${weather.windSpeed} mph winds (safe <10 mph), ${weather.precipitation}% rain chance. Products will dry properly with minimal drift. Apply fungicides, PGRs, or herbicides between now and 10 AM. Spray volume: 2 gal/1000 sq ft for best coverage.`,
        icon: <Droplets className="w-5 h-5" />,
        color: 'green'
      });
    }

    // Green speed management with specific timing
    const slowGreens = greenSpeeds.filter(g => g.speed < g.target - 0.5);
    if (slowGreens.length >= 2) {
      recs.push({
        id: 'rolling',
        priority: 'high',
        title: 'Double Roll Greens This Morning',
        description: `${slowGreens.length} greens running slow (${slowGreens[0].green}: ${slowGreens[0].speed}ft vs ${slowGreens[0].target}ft target)`,
        action: 'Roll After Mowing - 2 Passes',
        reasoning: `Greens ${slowGreens.map(g => g.green).join(', ')} below tournament speed. Double roll (2 perpendicular passes) after morning mow will add 6-12" stimp without lowering HOC. Best results with morning dew present. Current moisture levels (${Math.round(moistureReadings[0]?.value || 22)}%) are optimal for rolling - not too wet, not too dry.`,
        icon: <Activity className="w-5 h-5" />,
        color: 'blue'
      });
    }

    // Verticutting recommendation based on growth patterns
    if (weather.temperature > 70 && weather.temperature < 88) {
      const nextWeekDay = new Date(today.getTime() + 7 * 86400000);
      const nextWeekName = dayNames[nextWeekDay.getDay()];

      recs.push({
        id: 'verticutting',
        priority: 'medium',
        title: `Verticut Fairways Next ${nextWeekName}`,
        description: 'Growth rate optimal for verticutting - temps in sweet spot for Bermuda recovery',
        action: `Schedule Verticutting: Next ${nextWeekName}`,
        reasoning: `Current temps (${weather.temperature}°F) ideal for Bermuda growth and recovery. Verticut fairways at 1/8" depth with 1" spacing to reduce thatch and improve ball lie. Forecast shows ${forecast[6]?.tempHigh || 75}°F next week - perfect for 7-day recovery window. Apply 0.5 lb N/1000 immediately after to accelerate healing.`,
        icon: <TrendingUp className="w-5 h-5" />,
        color: 'purple'
      });
    }

    // Irrigation adjustment based on ET and forecast
    const dryAreas = moistureReadings.filter(r => r.status === 'low');
    const upcomingRain = forecast.slice(0, 3).some(day => day.precipitationChance > 60);

    if (dryAreas.length > 0 && !upcomingRain) {
      const avgDryness = Math.round(dryAreas.reduce((sum, r) => sum + r.value, 0) / dryAreas.length);
      recs.push({
        id: 'irrigation',
        priority: 'medium',
        title: 'Increase Irrigation Runtime 20%',
        description: `${dryAreas.length} areas at ${avgDryness}% moisture - no rain in 3-day forecast`,
        action: 'Add 4 Minutes to Cycle Times',
        reasoning: `Areas ${dryAreas.map(r => r.location).join(', ')} below optimal moisture (${avgDryness}% vs 20-25% target). ET rate at ${weather.temperature}°F suggests 0.15" daily water requirement. No significant rain forecast (${forecast[0]?.precipitationChance}% today, ${forecast[1]?.precipitationChance}% tomorrow). Increase runtime by 20% (typically 4 min) to bring moisture levels back to optimal range.`,
        icon: <Droplets className="w-5 h-5" />,
        color: 'cyan'
      });
    } else if (upcomingRain && dryAreas.length === 0) {
      recs.push({
        id: 'irrigation-reduce',
        priority: 'low',
        title: 'Reduce Irrigation - Rain Coming',
        description: `${forecast.find(d => d.precipitationChance > 60)?.precipitationChance}% rain chance in next 48hrs, moisture levels good`,
        action: 'Cut Runtimes 50% Today',
        reasoning: `Current moisture optimal across all zones. Forecast shows ${forecast.find(d => d.precipitationChance > 60)?.precipitationChance}% chance of rain on ${new Date(forecast.find(d => d.precipitationChance > 60)?.date || today).toLocaleDateString('en-US', { weekday: 'long' })}. Reduce irrigation tonight to avoid overwatering and runoff.`,
        icon: <CheckCircle2 className="w-5 h-5" />,
        color: 'green'
      });
    }

    // PGR application timing
    const needsPGR = weather.temperature > 75 && weather.temperature < 90;
    if (needsPGR && greenSpeeds.some(g => g.speed > g.target + 0.3)) {
      recs.push({
        id: 'pgr',
        priority: 'medium',
        title: 'Apply Primo Maxx for Growth Control',
        description: `${weather.temperature}°F temps = peak Bermuda growth - regulate now before scalping risk`,
        action: 'Apply Primo at 0.5 oz/1000',
        reasoning: `Current temps (${weather.temperature}°F) in prime Bermuda growth range. Apply Primo Maxx at 0.5 oz/1000 sq ft to reduce clipping yield 50% and improve stress tolerance. Best applied in early AM with 2 gal/1000 spray volume. Regulation lasts 14-21 days. Helps maintain green speeds without aggressive mowing that could stress turf.`,
        icon: <Zap className="w-5 h-5" />,
        color: 'green'
      });
    }

    return recs.sort((a, b) => {
      const priorityOrder = { critical: 0, high: 1, medium: 2, low: 3 };
      return priorityOrder[a.priority] - priorityOrder[b.priority];
    });
  }, [weather, forecast, moistureReadings, greenSpeeds]);

  const getMoistureStatusColor = (status: string) => {
    switch (status) {
      case 'critical': return 'bg-red-50 border-red-200 text-red-700';
      case 'high': return 'bg-orange-50 border-orange-200 text-orange-700';
      case 'optimal': return 'bg-emerald-50 border-emerald-200 text-emerald-700';
      case 'low': return 'bg-blue-50 border-blue-200 text-blue-700';
      default: return 'bg-slate-50 border-slate-200 text-slate-700';
    }
  };

  const getPriorityStyles = (priority: string) => {
    switch (priority) {
      case 'critical': return 'bg-red-600 border-red-700';
      case 'high': return 'bg-orange-500 border-orange-600';
      case 'medium': return 'bg-blue-500 border-blue-600';
      case 'low': return 'bg-emerald-500 border-emerald-600';
      default: return 'bg-slate-500 border-slate-600';
    }
  };

  return (
    <div className="pt-20 pb-20 px-4 md:px-8 bg-slate-50 min-h-screen">{/* Changed from pt-32 to pt-20 for consistent fixed nav */}
      <div className="max-w-[1600px] mx-auto min-w-0">
        {/* Header */}
        <header className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-slate-800 flex items-center gap-3">
              <Zap className="w-8 h-8 text-[#228B22]" />
              Smart Dashboard
            </h1>
            <div className="flex items-center gap-3 mt-1">
              <p className="text-slate-500 flex items-center gap-2">
                <MapPin className="w-4 h-4" />
                {weather.location || 'Alpharetta Country Club, GA'}
              </p>
              {isUsingDemoData && (
                <span className="bg-amber-100 text-amber-700 text-xs font-bold px-2 py-1 rounded-full flex items-center gap-1">
                  <AlertCircle className="w-3 h-3" />
                  Demo Data
                </span>
              )}
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className="text-xs text-slate-400">Last updated</p>
              <p className="text-sm font-bold text-slate-700">{lastUpdate.toLocaleTimeString()}</p>
            </div>
            {isUsingDemoData && (
              <button
                onClick={handleRefresh}
                disabled={isRefreshing}
                className="bg-[#228B22] hover:bg-[#1a6b1a] text-white px-4 py-3 rounded-xl font-bold text-sm flex items-center gap-2 transition-colors disabled:opacity-50 shadow-lg shadow-[#228B22]/20"
              >
                <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
                Refresh Weather
              </button>
            )}
            <button
              onClick={handleResetDemoData}
              className="bg-slate-800 hover:bg-slate-700 text-white px-4 py-3 rounded-xl font-bold text-sm flex items-center gap-2 transition-colors"
              title="Reset all demo data"
            >
              <RotateCcw className="w-4 h-4" />
              <span className="hidden sm:inline">Reset Demo</span>
            </button>
            <button
              onClick={handleRefresh}
              disabled={isRefreshing}
              className="bg-white border border-slate-200 p-3 rounded-xl hover:bg-slate-50 transition-colors disabled:opacity-50"
              title="Refresh all data"
            >
              <RefreshCw className={`w-5 h-5 text-slate-600 ${isRefreshing ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </header>

        {/* Real-time Weather */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <div className="bg-gradient-to-br from-blue-500 to-blue-600 rounded-2xl p-6 text-white shadow-lg">
            <div className="flex items-center justify-between mb-4">
              <Thermometer className="w-6 h-6" />
              <span className="text-xs font-bold bg-white/20 px-2 py-1 rounded-full">LIVE</span>
            </div>
            <div className="text-4xl font-black mb-1">{weather.temperature}°F</div>
            <p className="text-blue-100 text-sm">Temperature</p>
          </div>

          <div className="bg-gradient-to-br from-cyan-500 to-cyan-600 rounded-2xl p-6 text-white shadow-lg">
            <div className="flex items-center justify-between mb-4">
              <Droplets className="w-6 h-6" />
              <span className="text-xs font-bold bg-white/20 px-2 py-1 rounded-full">LIVE</span>
            </div>
            <div className="text-4xl font-black mb-1">{weather.humidity}%</div>
            <p className="text-cyan-100 text-sm">Humidity</p>
          </div>

          <div className="bg-gradient-to-br from-purple-500 to-purple-600 rounded-2xl p-6 text-white shadow-lg">
            <div className="flex items-center justify-between mb-4">
              <Wind className="w-6 h-6" />
              <span className="text-xs font-bold bg-white/20 px-2 py-1 rounded-full">LIVE</span>
            </div>
            <div className="text-4xl font-black mb-1">{weather.windSpeed}</div>
            <p className="text-purple-100 text-sm">Wind (mph)</p>
          </div>

          <div className="bg-gradient-to-br from-indigo-500 to-indigo-600 rounded-2xl p-6 text-white shadow-lg">
            <div className="flex items-center justify-between mb-4">
              <Cloud className="w-6 h-6" />
              <span className="text-xs font-bold bg-white/20 px-2 py-1 rounded-full">LIVE</span>
            </div>
            <div className="text-4xl font-black mb-1">{weather.precipitation}%</div>
            <p className="text-indigo-100 text-sm">Rain Chance</p>
          </div>
        </div>

        {/* Smart Recommendations - Featured */}
        <div className="mb-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
            <div className="flex items-center gap-2">
              <Lightbulb className="w-6 h-6 text-[#228B22]" />
              <h2 className="text-2xl font-bold text-slate-800">Smart AI Recommendations</h2>
              <span className="bg-[#228B22] text-white text-xs font-bold px-2 py-1 rounded-full">
                {recommendations.length} Active
              </span>
            </div>
            <div className="flex items-center gap-3 text-xs">
              <div className="flex items-center gap-1.5 bg-slate-100 px-3 py-2 rounded-lg">
                <Thermometer className="w-4 h-4 text-blue-600" />
                <span className="font-bold text-slate-700">{weather.temperature}°F</span>
              </div>
              <div className="flex items-center gap-1.5 bg-slate-100 px-3 py-2 rounded-lg">
                <Droplets className="w-4 h-4 text-cyan-600" />
                <span className="font-bold text-slate-700">{weather.humidity}%</span>
              </div>
              <div className="flex items-center gap-1.5 bg-slate-100 px-3 py-2 rounded-lg">
                <Wind className="w-4 h-4 text-purple-600" />
                <span className="font-bold text-slate-700">{weather.windSpeed} mph</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {recommendations.map((rec) => (
              <div
                key={rec.id}
                className={`bg-white rounded-2xl p-6 shadow-sm border-l-4 hover:shadow-lg transition-all ${
                  rec.priority === 'critical' ? 'ring-2 ring-red-100 shadow-red-100/50' : ''
                }`}
                style={{ borderLeftColor: rec.color === 'red' ? '#ef4444' : rec.color === 'orange' ? '#f97316' : rec.color === 'blue' ? '#3b82f6' : rec.color === 'green' ? '#22c55e' : rec.color === 'purple' ? '#a855f7' : '#06b6d4' }}
              >
                <div className="flex items-start gap-4">
                  <div className={`w-12 h-12 rounded-xl flex items-center justify-center text-white ${getPriorityStyles(rec.priority)} ${
                    rec.priority === 'critical' ? 'animate-pulse' : ''
                  }`}>
                    {rec.icon}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex-1">
                        <h3 className="font-bold text-slate-800 text-lg leading-tight mb-1">{rec.title}</h3>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`text-[10px] font-bold px-2 py-1 rounded-full uppercase ${
                            rec.priority === 'critical' ? 'bg-red-100 text-red-700' :
                            rec.priority === 'high' ? 'bg-orange-100 text-orange-700' :
                            rec.priority === 'medium' ? 'bg-blue-100 text-blue-700' :
                            'bg-emerald-100 text-emerald-700'
                          }`}>
                            {rec.priority}
                          </span>
                          {rec.priority === 'critical' && (
                            <span className="text-[10px] font-bold px-2 py-1 rounded-full bg-amber-100 text-amber-700 flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              URGENT
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <p className="text-sm text-slate-600 mb-3 leading-relaxed">{rec.description}</p>

                    <div className={`rounded-lg p-3 mb-4 ${
                      rec.priority === 'critical' ? 'bg-red-50 border border-red-100' : 'bg-slate-50'
                    }`}>
                      <div className="flex items-center gap-2 mb-2">
                        <Info className={`w-4 h-4 ${rec.priority === 'critical' ? 'text-red-500' : 'text-slate-400'}`} />
                        <span className={`text-xs font-bold ${rec.priority === 'critical' ? 'text-red-700' : 'text-slate-700'}`}>
                          Superintendent Notes
                        </span>
                      </div>
                      <p className={`text-xs leading-relaxed ${rec.priority === 'critical' ? 'text-red-700' : 'text-slate-600'}`}>
                        {rec.reasoning}
                      </p>
                    </div>

                    <button className={`w-full py-3 px-4 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-all transform hover:scale-[1.02] active:scale-[0.98] ${
                      rec.priority === 'critical'
                        ? 'bg-red-600 hover:bg-red-700 text-white shadow-lg shadow-red-500/30'
                        : rec.priority === 'high'
                        ? 'bg-[#228B22] hover:bg-[#1a6b1a] text-white shadow-lg shadow-[#228B22]/30'
                        : 'bg-slate-900 hover:bg-slate-800 text-white'
                    }`}>
                      {rec.action}
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}

            {recommendations.length === 0 && (
              <div className="col-span-2 bg-emerald-50 rounded-2xl p-12 text-center border border-emerald-200">
                <CheckCircle2 className="w-16 h-16 text-emerald-500 mx-auto mb-4" />
                <h3 className="text-xl font-bold text-emerald-900 mb-2">All Systems Optimal</h3>
                <p className="text-emerald-700">No immediate actions required. Your course is in excellent condition!</p>
              </div>
            )}
          </div>
        </div>

        {/* Detailed Metrics */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 w-full min-w-0">
          {/* Soil Moisture Readings */}
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200 min-w-0">
            <div className="flex items-center justify-between mb-6">
              <h3 className="font-bold text-slate-800 flex items-center gap-2">
                <Droplets className="w-5 h-5 text-[#228B22]" />
                Soil Moisture Sensors
              </h3>
              <button
                onClick={() => setShowMoistureForm(true)}
                className="bg-[#228B22] hover:bg-[#1a6b1a] text-white px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Log
              </button>
            </div>
            <div className="space-y-3">
              {moistureReadings.map((reading, idx) => (
                <div key={idx} className={`p-4 rounded-xl border ${getMoistureStatusColor(reading.status)}`}>
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-bold text-sm">{reading.location}</span>
                    <div className="flex items-center gap-2">
                      {reading.trend === 'up' ? (
                        <TrendingUp className="w-4 h-4" />
                      ) : reading.trend === 'down' ? (
                        <TrendingDown className="w-4 h-4" />
                      ) : (
                        <Activity className="w-4 h-4" />
                      )}
                      <span className="font-bold">{Math.round(reading.value)}%</span>
                    </div>
                  </div>
                  <div className="w-full h-2 bg-white/50 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-current rounded-full transition-all duration-500"
                      style={{ width: `${Math.min(reading.value * 2.5, 100)}%` }}
                    />
                  </div>
                  <p className="text-xs mt-2 uppercase tracking-wider font-bold">{reading.status}</p>
                </div>
              ))}
            </div>

            {/* Moisture Log History */}
            {moistureLogs.length > 0 && (
              <div className="mt-6 pt-6 border-t border-slate-100">
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-3">Recent Logs</h4>
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {moistureLogs.slice(0, 10).map(log => (
                    <div key={log.id} className="text-xs p-2 bg-slate-50 rounded-lg">
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-bold text-slate-800">{log.location}</span>
                        <span className={`font-bold ${
                          log.status === 'critical' ? 'text-red-600' :
                          log.status === 'high' ? 'text-orange-600' :
                          log.status === 'low' ? 'text-blue-600' :
                          'text-emerald-600'
                        }`}>{log.value}%</span>
                      </div>
                      <div className="flex items-center justify-between text-slate-500">
                        <span>{new Date(log.timestamp).toLocaleDateString()}</span>
                        <span>{new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      </div>
                      {log.notes && <p className="mt-1 text-slate-600">{log.notes}</p>}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Green Speeds */}
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200 min-w-0">
            <div className="flex items-center justify-between mb-6">
              <h3 className="font-bold text-slate-800 flex items-center gap-2">
                <Gauge className="w-5 h-5 text-[#228B22]" />
                Green Speed Monitor
              </h3>
              <button
                onClick={() => setShowSpeedForm(true)}
                className="bg-[#228B22] hover:bg-[#1a6b1a] text-white px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Log
              </button>
            </div>
            <div className="space-y-4">
              {greenSpeeds.map((green, idx) => (
                <div key={idx} className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                  <div className="flex items-center justify-between mb-3">
                    <span className="font-bold text-sm text-slate-800">{green.green}</span>
                    <span className="text-xs text-slate-500">{green.lastMow}</span>
                  </div>
                  <div className="flex items-center gap-4 mb-2">
                    <div>
                      <p className="text-xs text-slate-500 mb-1">Current</p>
                      <p className={`text-2xl font-black ${
                        green.speed < green.target - 0.5 ? 'text-orange-600' :
                        green.speed > green.target + 0.5 ? 'text-blue-600' :
                        'text-emerald-600'
                      }`}>
                        {green.speed}'
                      </p>
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
                        <span>Target: {green.target}'</span>
                        <span className={`font-bold ${
                          green.speed < green.target - 0.5 ? 'text-orange-600' :
                          green.speed > green.target + 0.5 ? 'text-blue-600' :
                          'text-emerald-600'
                        }`}>
                          {green.speed < green.target ? '↓' : green.speed > green.target ? '↑' : '✓'} 
                          {Math.abs(green.speed - green.target).toFixed(1)}'
                        </span>
                      </div>
                      <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-[#228B22] rounded-full transition-all duration-500"
                          style={{ width: `${(green.speed / (green.target + 2)) * 100}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Green Speed Log History */}
            {greenSpeedLogs.length > 0 && (
              <div className="mt-6 pt-6 border-t border-slate-100">
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-3">Recent Logs</h4>
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {greenSpeedLogs.slice(0, 10).map(log => (
                    <div key={log.id} className="text-xs p-2 bg-slate-50 rounded-lg">
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-bold text-slate-800">{log.green}</span>
                        <span className="font-bold text-emerald-600">{log.speed}'</span>
                      </div>
                      <div className="flex items-center justify-between text-slate-500">
                        <span>{new Date(log.timestamp).toLocaleDateString()}</span>
                        <span>{new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      </div>
                      {log.notes && <p className="mt-1 text-slate-600">{log.notes}</p>}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Historical Trends */}
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200 min-w-0">
            <h3 className="font-bold text-slate-800 mb-6 flex items-center gap-2">
              <Activity className="w-5 h-5 text-[#228B22]" />
              24-Hour Trends
            </h3>
            
            <div className="space-y-6 w-full min-w-0">
              <div className="w-full min-w-0">
                <p className="text-xs font-bold text-slate-500 mb-3">SOIL MOISTURE</p>
                <div className="w-full" style={{ width: '100%', height: '128px' }}>
                  <ResponsiveContainer width="100%" height={128}>
                    <LineChart data={historicalData}>
                      <CartesianGrid key="grid-moisture-trend" strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                      <XAxis 
                        key="xaxis-moisture-trend"
                        dataKey="time" 
                        tick={{fontSize: 10, fill: '#94a3b8'}}
                        axisLine={false}
                        tickLine={false}
                        interval={5}
                      />
                      <YAxis 
                        key="yaxis-moisture-trend"
                        tick={{fontSize: 10, fill: '#94a3b8'}}
                        axisLine={false}
                        tickLine={false}
                        width={30}
                      />
                      <Tooltip 
                        key="tooltip-moisture-trend"
                        contentStyle={{borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px rgba(0,0,0,0.1)', fontSize: '12px'}}
                      />
                      <Line 
                        key="line-moisture"
                        type="monotone" 
                        dataKey="moisture" 
                        stroke="#06b6d4" 
                        strokeWidth={2}
                        dot={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="w-full min-w-0">
                <p className="text-xs font-bold text-slate-500 mb-3">TEMPERATURE</p>
                <div className="w-full" style={{ width: '100%', height: '128px' }}>
                  <ResponsiveContainer width="100%" height={128}>
                    <LineChart data={historicalData}>
                      <CartesianGrid key="grid-temp-trend" strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                      <XAxis 
                        key="xaxis-temp-trend"
                        dataKey="time" 
                        tick={{fontSize: 10, fill: '#94a3b8'}}
                        axisLine={false}
                        tickLine={false}
                        interval={5}
                      />
                      <YAxis 
                        key="yaxis-temp-trend"
                        tick={{fontSize: 10, fill: '#94a3b8'}}
                        axisLine={false}
                        tickLine={false}
                        width={30}
                      />
                      <Tooltip 
                        key="tooltip-temp-trend"
                        contentStyle={{borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px rgba(0,0,0,0.1)', fontSize: '12px'}}
                      />
                      <Line 
                        key="line-temp"
                        type="monotone" 
                        dataKey="temp" 
                        stroke="#f97316" 
                        strokeWidth={2}
                        dot={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="w-full min-w-0">
                <p className="text-xs font-bold text-slate-500 mb-3">GREEN SPEED AVG</p>
                <div className="w-full" style={{ width: '100%', height: '128px' }}>
                  <ResponsiveContainer width="100%" height={128}>
                    <BarChart data={historicalData}>
                      <CartesianGrid key="grid-speed-trend" strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                      <XAxis 
                        key="xaxis-speed-trend"
                        dataKey="time" 
                        tick={{fontSize: 10, fill: '#94a3b8'}}
                        axisLine={false}
                        tickLine={false}
                        interval={5}
                      />
                      <YAxis 
                        key="yaxis-speed-trend"
                        tick={{fontSize: 10, fill: '#94a3b8'}}
                        axisLine={false}
                        tickLine={false}
                        width={30}
                      />
                      <Tooltip 
                        key="tooltip-speed-trend"
                        contentStyle={{borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px rgba(0,0,0,0.1)', fontSize: '12px'}}
                      />
                      <Bar 
                        key="bar-speed"
                        dataKey="speed" 
                        fill="#228B22" 
                        radius={[4, 4, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Smart Notes Section */}
        <div className="mt-8">
          <SmartNotes
            currentWeather={{
              temperature: weather.temperature,
              humidity: weather.humidity,
              windSpeed: weather.windSpeed,
              precipitation: weather.precipitation
            }}
            currentMoisture={moistureReadings.reduce((sum, r) => sum + r.value, 0) / moistureReadings.length}
            currentGreenSpeed={greenSpeeds.reduce((sum, g) => sum + g.speed, 0) / greenSpeeds.length}
          />
        </div>

        {/* 5-Day Forecast */}
        <div className="mt-8">
          <h2 className="text-2xl font-bold text-slate-800 mb-4 flex items-center gap-2">
            <Calendar className="w-6 h-6 text-[#228B22]" />
            5-Day Weather Forecast
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            {forecast.map((day, idx) => {
              const date = new Date(day.date);
              const dayName = idx === 0 ? 'Today' : date.toLocaleDateString('en-US', { weekday: 'short' });

              return (
                <div key={idx} className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200 text-center">
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-3">{dayName}</p>
                  <p className="text-sm text-slate-500 mb-4">{date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</p>

                  <div className="mb-4">
                    {day.weatherCode <= 1 ? (
                      <Sun className="w-10 h-10 mx-auto text-amber-500" />
                    ) : day.weatherCode <= 3 ? (
                      <Cloud className="w-10 h-10 mx-auto text-slate-400" />
                    ) : day.weatherCode <= 67 ? (
                      <CloudRain className="w-10 h-10 mx-auto text-blue-500" />
                    ) : (
                      <CloudRain className="w-10 h-10 mx-auto text-blue-600" />
                    )}
                  </div>

                  <div className="flex justify-center items-center gap-2 mb-3">
                    <span className="text-2xl font-bold text-slate-800">{day.tempHigh}°</span>
                    <span className="text-lg text-slate-400">{day.tempLow}°</span>
                  </div>

                  <div className="pt-3 border-t border-slate-100">
                    <p className="text-xs text-slate-500">{day.condition}</p>
                    <p className="text-xs font-bold text-blue-600 mt-1">{day.precipitationChance}% rain</p>
                  </div>
                </div>
              );
            })}
          </div>

          {!isUsingDemoData && (
            <div className="mt-6 bg-emerald-50 rounded-xl p-4 border border-emerald-200">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 mt-0.5" />
                <div>
                  <p className="text-sm font-bold text-emerald-900">Live Weather Data Active</p>
                  <p className="text-xs text-emerald-700 mt-1">
                    Connected to Open-Meteo API • Location detected automatically • Updates every 5 minutes
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Moisture Logging Modal */}
        {showMoistureForm && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[150] flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-md w-full p-6">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-bold text-slate-800">Log Moisture Reading</h3>
                <button
                  onClick={() => {
                    setShowMoistureForm(false);
                    setNewMoistureLog({ location: '', value: '', notes: '' });
                  }}
                  className="text-slate-400 hover:text-slate-600"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-2">Location</label>
                  <input
                    type="text"
                    placeholder="e.g., Green #1, Fairway #5"
                    value={newMoistureLog.location}
                    onChange={(e) => setNewMoistureLog({ ...newMoistureLog, location: e.target.value })}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:ring-2 focus:ring-[#228B22] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-2">Moisture % (0-100)</label>
                  <input
                    type="number"
                    placeholder="e.g., 24"
                    min="0"
                    max="100"
                    value={newMoistureLog.value}
                    onChange={(e) => setNewMoistureLog({ ...newMoistureLog, value: e.target.value })}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:ring-2 focus:ring-[#228B22] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-2">Notes (optional)</label>
                  <textarea
                    placeholder="Add any observations..."
                    rows={3}
                    value={newMoistureLog.notes}
                    onChange={(e) => setNewMoistureLog({ ...newMoistureLog, notes: e.target.value })}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:ring-2 focus:ring-[#228B22] outline-none resize-none"
                  />
                </div>
              </div>
              <div className="flex gap-3 mt-6">
                <button
                  onClick={() => {
                    setShowMoistureForm(false);
                    setNewMoistureLog({ location: '', value: '', notes: '' });
                  }}
                  className="flex-1 px-4 py-3 bg-slate-100 text-slate-700 rounded-xl font-bold hover:bg-slate-200 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleLogMoisture}
                  className="flex-1 px-4 py-3 bg-[#228B22] text-white rounded-xl font-bold hover:bg-[#1a6b1a] transition-colors"
                >
                  Save Log
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Green Speed Logging Modal */}
        {showSpeedForm && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[150] flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-md w-full p-6">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-bold text-slate-800">Log Green Speed</h3>
                <button
                  onClick={() => {
                    setShowSpeedForm(false);
                    setNewSpeedLog({ green: '', speed: '', notes: '' });
                  }}
                  className="text-slate-400 hover:text-slate-600"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-2">Green</label>
                  <input
                    type="text"
                    placeholder="e.g., Green #1"
                    value={newSpeedLog.green}
                    onChange={(e) => setNewSpeedLog({ ...newSpeedLog, green: e.target.value })}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:ring-2 focus:ring-[#228B22] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-2">Speed (feet)</label>
                  <input
                    type="number"
                    placeholder="e.g., 10.5"
                    step="0.1"
                    value={newSpeedLog.speed}
                    onChange={(e) => setNewSpeedLog({ ...newSpeedLog, speed: e.target.value })}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:ring-2 focus:ring-[#228B22] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-2">Notes (optional)</label>
                  <textarea
                    placeholder="Add any observations..."
                    rows={3}
                    value={newSpeedLog.notes}
                    onChange={(e) => setNewSpeedLog({ ...newSpeedLog, notes: e.target.value })}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:ring-2 focus:ring-[#228B22] outline-none resize-none"
                  />
                </div>
              </div>
              <div className="flex gap-3 mt-6">
                <button
                  onClick={() => {
                    setShowSpeedForm(false);
                    setNewSpeedLog({ green: '', speed: '', notes: '' });
                  }}
                  className="flex-1 px-4 py-3 bg-slate-100 text-slate-700 rounded-xl font-bold hover:bg-slate-200 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleLogSpeed}
                  className="flex-1 px-4 py-3 bg-[#228B22] text-white rounded-xl font-bold hover:bg-[#1a6b1a] transition-colors"
                >
                  Save Log
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};