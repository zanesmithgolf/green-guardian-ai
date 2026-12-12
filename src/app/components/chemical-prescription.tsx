import React, { useState, useMemo } from 'react';
import { 
  Beaker,
  Target,
  ShieldAlert,
  Calendar,
  AlertTriangle,
  CheckCircle2,
  Thermometer,
  Droplets,
  Wind,
  Info,
  ArrowRight,
  Leaf
} from 'lucide-react';
import { toast } from 'sonner';
import { GrassTypeCombobox } from './GrassTypeCombobox';
import { turfLabel, turfProfile, turfSusceptible, type DiseaseKey } from '../lib/turfgrass';

interface Recommendation {
  chemical: string;
  activeIngredient: string;
  applicationRate: string;
  waterVolume: string;
  timing: string;
  safetyNotes: string[];
  reentryInterval: string;
  effectiveness: number; // 1-100
  atlantaNotes: string;
  brand: string;
  alternativeProducts?: string[];
  conditionScore?: number; // Calculated score based on conditions
}

const WEATHER_CONDITIONS = ['Sunny & Hot (>85°F)', 'Warm (70-85°F)', 'Cool (50-70°F)', 'Cold (<50°F)'];
const HUMIDITY_LEVELS = ['Low (<40%)', 'Moderate (40-60%)', 'High (60-80%)', 'Very High (>80%)'];
const TURF_ISSUES = [
  'Dollar Spot',
  'Brown Patch',
  'Pythium Blight',
  'Spring Dead Spot',
  'Large Patch',
  'Take-All Root Rot',
  'Gray Leaf Spot',
  'Rust',
  'Summer Patch'
];

// Score recommendations based on conditions
const scoreRecommendation = (
  rec: Recommendation,
  grassType: string,
  weather: string,
  humidity: string,
  issue: string
): number => {
  let score = rec.effectiveness;

  // Humidity-based scoring
  const humidityLevel = humidity.includes('>80%') ? 'very-high' :
                       humidity.includes('60-80%') ? 'high' :
                       humidity.includes('40-60%') ? 'moderate' : 'low';

  // Adjust for humidity preferences
  if (issue === 'Brown Patch' && humidityLevel === 'very-high') score += 10;
  if (issue === 'Pythium Blight' && humidityLevel === 'very-high') score += 15;
  if (issue === 'Dollar Spot' && (humidityLevel === 'high' || humidityLevel === 'moderate')) score += 8;
  if (issue === 'Spring Dead Spot' && humidityLevel === 'moderate') score += 5;

  // Weather-based scoring
  if (weather.includes('>85°F') && issue === 'Brown Patch') score += 10;
  if (weather.includes('>85°F') && issue === 'Pythium Blight') score += 12;
  if (weather.includes('70-85°F') && issue === 'Dollar Spot') score += 8;

  const issueKey: Record<string, DiseaseKey> = {
    'Dollar Spot': 'dollar-spot',
    'Brown Patch': 'brown-patch',
    'Pythium Blight': 'pythium-blight',
    'Spring Dead Spot': 'spring-dead-spot',
    'Large Patch': 'large-patch',
    'Take-All Root Rot': 'take-all',
    'Gray Leaf Spot': 'gray-leaf-spot',
    'Rust': 'rust',
    'Summer Patch': 'summer-patch',
  };
  const turf = turfProfile(grassType);
  const key = issueKey[issue];
  if (key && turf.resolved) {
    const warm = turf.physiology === 'warm' || turf.physiology === 'overseed-bermuda';
    const susceptible = key === 'spring-dead-spot'
      ? turf.sdsHost
      : turfSusceptible(turf, key, warm ? 'warm' : 'cool') || turfSusceptible(turf, key, warm ? 'cool' : 'warm');
    score += susceptible ? 12 : -30;
  }

  return score;
};

function issueFitsGrass(grassType: string, issue: string): boolean {
  const issueKey: Record<string, DiseaseKey> = {
    'Dollar Spot': 'dollar-spot',
    'Brown Patch': 'brown-patch',
    'Pythium Blight': 'pythium-blight',
    'Spring Dead Spot': 'spring-dead-spot',
    'Large Patch': 'large-patch',
    'Take-All Root Rot': 'take-all',
    'Gray Leaf Spot': 'gray-leaf-spot',
    'Rust': 'rust',
    'Summer Patch': 'summer-patch',
  };
  const key = issueKey[issue];
  const turf = turfProfile(grassType);
  if (!key || !turf.resolved) return true;
  if (key === 'spring-dead-spot') return turf.sdsHost;
  return turfSusceptible(turf, key, 'cool') || turfSusceptible(turf, key, 'warm');
}

// Atlanta-specific recommendations database
const getRecommendations = (
  grassType: string,
  weather: string,
  humidity: string,
  issue: string
): Recommendation[] => {
  const recommendations: Record<string, Recommendation[]> = {
    'Dollar Spot': [
      {
        chemical: 'Propiconazole',
        activeIngredient: 'Propiconazole 14.3%',
        applicationRate: '1-2 fl oz per 1,000 sq ft',
        waterVolume: '2-4 gallons per 1,000 sq ft',
        timing: 'Apply at first sign of disease. Repeat every 14-21 days.',
        safetyNotes: [
          'Wear protective gloves and eyewear',
          'Do not apply if rain expected within 24 hours',
          'May cause temporary turf discoloration',
          'Keep children and pets off treated areas until dry'
        ],
        reentryInterval: '12 hours after application',
        effectiveness: 90,
        atlantaNotes: 'Most effective in Atlanta\'s humid spring and fall conditions (March-May, Sept-Nov). Dollar spot thrives when night temps drop below 60°F with heavy dew.',
        brand: 'Banner MAXX',
        alternativeProducts: ['Clearscape', 'Honor Guard']
      },
      {
        chemical: 'Azoxystrobin',
        activeIngredient: 'Azoxystrobin 22.9%',
        applicationRate: '0.4-0.9 fl oz per 1,000 sq ft',
        waterVolume: '2-4 gallons per 1,000 sq ft',
        timing: 'Apply preventively every 14-28 days during disease pressure.',
        safetyNotes: [
          'Wear respirator when mixing concentrate',
          'Do not apply more than 2 sequential applications',
          'Rotate with different mode of action fungicides',
          'Toxic to aquatic organisms - avoid runoff'
        ],
        reentryInterval: '4 hours after application',
        effectiveness: 85,
        atlantaNotes: 'Excellent for preventive programs in Atlanta. Best applied before dollar spot appears during spring transition (April-May) when humidity exceeds 70%.',
        brand: 'Heritage',
        alternativeProducts: ['Strobe', 'Quadris']
      },
      {
        chemical: 'Chlorothalonil',
        activeIngredient: 'Chlorothalonil 54%',
        applicationRate: '5.5-8.2 fl oz per 1,000 sq ft',
        waterVolume: '2-5 gallons per 1,000 sq ft',
        timing: 'Apply every 7-14 days when disease conditions are present.',
        safetyNotes: [
          'Contact fungicide - thorough coverage essential',
          'Wear protective clothing, gloves, and goggles',
          'Do not apply when temperature exceeds 90°F',
          'May cause eye and skin irritation - handle with care'
        ],
        reentryInterval: '12 hours after application',
        effectiveness: 82,
        atlantaNotes: 'Cost-effective option for Atlanta Bermuda greens with recurring dollar spot. Works best when applied preventively every 10-14 days during peak pressure (late spring/early fall).',
        brand: 'Daconil Ultrex',
        alternativeProducts: ['Echo', 'Manicure']
      }
    ],
    'Brown Patch': [
      {
        chemical: 'Pyraclostrobin',
        activeIngredient: 'Pyraclostrobin 23.3%',
        applicationRate: '0.5-1.0 fl oz per 1,000 sq ft',
        waterVolume: '2-6 gallons per 1,000 sq ft',
        timing: 'Apply when night temps consistently above 65°F with high humidity.',
        safetyNotes: [
          'Do not graze or feed clippings to livestock',
          'Use only as directed to prevent resistance',
          'Apply in early morning or evening to reduce stress',
          'Avoid spraying during extreme heat (>95°F)'
        ],
        reentryInterval: '12 hours after application',
        effectiveness: 92,
        atlantaNotes: 'Critical for Atlanta summers (June-August) when temperatures reach 85-95°F with 80%+ humidity. Brown patch peaks during hot, humid nights.',
        brand: 'Insignia',
        alternativeProducts: ['Pillar', 'Lexicon Intrinsic']
      },
      {
        chemical: 'Azoxystrobin + Propiconazole',
        activeIngredient: 'Azoxystrobin 7.3% + Propiconazole 11.7%',
        applicationRate: '2.0-4.0 fl oz per 1,000 sq ft',
        waterVolume: '2-4 gallons per 1,000 sq ft',
        timing: 'Begin applications when conditions favor disease. Reapply every 14-28 days.',
        safetyNotes: [
          'Combination product provides broader spectrum control',
          'Rotate to single-active products to prevent resistance',
          'Do not apply to newly seeded areas',
          'Store in original container in cool, dry place'
        ],
        reentryInterval: '12 hours after application',
        effectiveness: 95,
        atlantaNotes: 'Ideal combination for Atlanta\'s intense summer disease pressure. Use when both brown patch and dollar spot are present simultaneously.',
        brand: 'Headway',
        alternativeProducts: ['Strobe T', 'Twosome']
      },
      {
        chemical: 'Flutolanil',
        activeIngredient: 'Flutolanil 41.1%',
        applicationRate: '4-6 fl oz per 1,000 sq ft',
        waterVolume: '2-4 gallons per 1,000 sq ft',
        timing: 'Apply preventively when night temperatures remain above 65°F. Repeat every 14-21 days.',
        safetyNotes: [
          'Excellent brown patch control with long residual',
          'Apply before symptoms appear for best results',
          'Safe on all warm-season turfgrasses',
          'Irrigate lightly after application for penetration'
        ],
        reentryInterval: '12 hours after application',
        effectiveness: 88,
        atlantaNotes: 'Excellent choice for Atlanta Bermuda courses. Provides 3-4 weeks residual control during peak brown patch season (June-September). Best when applied before disease appears.',
        brand: 'ProStar',
        alternativeProducts: ['Contrast', 'Accrue']
      }
    ],
    'Pythium Blight': [
      {
        chemical: 'Mefenoxam',
        activeIngredient: 'Mefenoxam 22.4%',
        applicationRate: '0.5 fl oz per 1,000 sq ft',
        waterVolume: '2-4 gallons per 1,000 sq ft',
        timing: 'Apply preventively when temps exceed 80°F with high humidity. Repeat every 10-14 days.',
        safetyNotes: [
          'Pythium acts quickly - preventive applications critical',
          'Apply in early morning before dew dries',
          'Do not apply to stressed or wilted turf',
          'Immediate irrigation after application improves efficacy'
        ],
        reentryInterval: '12 hours after application',
        effectiveness: 88,
        atlantaNotes: 'Essential for Atlanta summer stress periods (July-August). Pythium explodes during extreme heat (>90°F) with afternoon thunderstorms common in Georgia.',
        brand: 'Subdue MAXX',
        alternativeProducts: ['Mefenoxam 2AQ', 'Ultra Flourish']
      },
      {
        chemical: 'Fosetyl-al',
        activeIngredient: 'Fosetyl-al 80%',
        applicationRate: '3-5 lbs per 1,000 sq ft',
        waterVolume: '5-10 gallons per 1,000 sq ft',
        timing: 'Apply every 21-28 days during pythium conditions.',
        safetyNotes: [
          'Systemic action provides longer residual',
          'Tank mix compatible with most fungicides',
          'May require higher water volumes for penetration',
          'Safe for use on all turfgrass species'
        ],
        reentryInterval: '4 hours after application',
        effectiveness: 82,
        atlantaNotes: 'Good resistance management option for Atlanta courses with recurring pythium. Works well in Georgia\'s clayey soils with systemic uptake.',
        brand: 'Signature',
        alternativeProducts: ['Chipco Signature', 'ProPhyt']
      },
      {
        chemical: 'Fluopicolide',
        activeIngredient: 'Fluopicolide 41.6%',
        applicationRate: '0.11-0.17 fl oz per 1,000 sq ft',
        waterVolume: '2-4 gallons per 1,000 sq ft',
        timing: 'Apply preventively during hot, humid weather. Can be tank-mixed with other fungicides.',
        safetyNotes: [
          'Newer mode of action - excellent resistance management',
          'Very effective against water molds and pythium',
          'Low application rates provide cost efficiency',
          'Tank mix with contact fungicides for enhanced control'
        ],
        reentryInterval: '12 hours after application',
        effectiveness: 90,
        atlantaNotes: 'Highly effective for Atlanta summer pythium outbreaks. Ideal during July-August heat spikes (95°F+) with afternoon thunderstorms. Works fast - stops pythium within 24 hours.',
        brand: 'Segway',
        alternativeProducts: ['Presidio']
      }
    ],
    'Spring Dead Spot': [
      {
        chemical: 'Propiconazole',
        activeIngredient: 'Propiconazole 14.3%',
        applicationRate: '2-4 fl oz per 1,000 sq ft',
        waterVolume: '4-6 gallons per 1,000 sq ft',
        timing: 'Apply in fall (September-October) when soil temps are 60-80°F. Second application 30 days later.',
        safetyNotes: [
          'Fall applications are crucial - spring treatments ineffective',
          'Apply with high water volume for root zone penetration',
          'Multiple year treatment program required',
          'Do not apply during dormancy'
        ],
        reentryInterval: '12 hours after application',
        effectiveness: 75,
        atlantaNotes: 'Most important fungicide program for Atlanta bermudagrass courses. Apply when bermuda is still actively growing but temperatures cooling (Sept-early Oct).',
        brand: 'Banner MAXX',
        alternativeProducts: ['Quali-Pro Propiconazole', 'Strider']
      },
      {
        chemical: 'Azoxystrobin',
        activeIngredient: 'Azoxystrobin 22.9%',
        applicationRate: '0.9-1.8 fl oz per 1,000 sq ft',
        waterVolume: '4-8 gallons per 1,000 sq ft',
        timing: 'Two applications: mid-September and mid-October at higher rates.',
        safetyNotes: [
          'Higher rates required for Spring Dead Spot control',
          'Use maximum label rate for best results',
          'Core aeration before application improves penetration',
          'Resistance concern - rotate modes of action'
        ],
        reentryInterval: '4 hours after application',
        effectiveness: 80,
        atlantaNotes: 'Very effective in Atlanta when applied correctly in fall. Target soil temps of 60-70°F typical in late September. Disease symptoms appear in spring (March-April) but infection occurs in fall.',
        brand: 'Heritage',
        alternativeProducts: ['Renown', 'Quilt Xcel']
      },
      {
        chemical: 'Fludioxonil',
        activeIngredient: 'Fludioxonil 16.7%',
        applicationRate: '0.5-1.0 fl oz per 1,000 sq ft',
        waterVolume: '4-6 gallons per 1,000 sq ft',
        timing: 'Apply in fall when soil temps are 60-70°F. Single application at full rate or two applications 30 days apart.',
        safetyNotes: [
          'Superior spring dead spot control on bermudagrass',
          'Long residual activity through winter',
          'Apply with adequate water volume for penetration',
          'May tank mix with other fungicides'
        ],
        reentryInterval: '12 hours after application',
        effectiveness: 85,
        atlantaNotes: 'Top performer for Atlanta Bermuda greens and fairways. One fall application (late Sept) provides season-long control. Critical to apply while bermuda is still actively growing.',
        brand: 'Medallion',
        alternativeProducts: ['Palladium', 'Reserve']
      }
    ],
    'Large Patch': [
      {
        chemical: 'Azoxystrobin',
        activeIngredient: 'Azoxystrobin 22.9%',
        applicationRate: '0.9 fl oz per 1,000 sq ft',
        waterVolume: '2-4 gallons per 1,000 sq ft',
        timing: 'Apply preventively in fall (Oct-Nov) when soil temps drop below 70°F.',
        safetyNotes: [
          'Primarily affects zoysiagrass and cool-season grasses',
          'Preventive applications more effective than curative',
          'Avoid excessive nitrogen in fall',
          'Improve drainage in affected areas'
        ],
        reentryInterval: '4 hours after application',
        effectiveness: 85,
        atlantaNotes: 'Common on Atlanta zoysia lawns during cool, wet fall/winter periods. Active when temps are 60-75°F (October-November and February-April in Georgia).',
        brand: 'Heritage',
        alternativeProducts: ['Strobe', 'Renown']
      }
    ],
    'Take-All Root Rot': [
      {
        chemical: 'Azoxystrobin + Propiconazole',
        activeIngredient: 'Azoxystrobin 7.3% + Propiconazole 11.7%',
        applicationRate: '3.0-4.0 fl oz per 1,000 sq ft',
        waterVolume: '4-6 gallons per 1,000 sq ft',
        timing: 'Apply monthly during spring and fall when disease is active.',
        safetyNotes: [
          'Root disease requires high water volume for penetration',
          'Cultural practices equally important (aeration, drainage)',
          'Long-term suppression program required',
          'pH management critical - maintain 6.0-6.5'
        ],
        reentryInterval: '12 hours after application',
        effectiveness: 70,
        atlantaNotes: 'Challenging disease in Atlanta bentgrass greens. Most active during cool, wet springs (March-May). Requires comprehensive management program.',
        brand: 'Headway',
        alternativeProducts: ['Trinity', 'Instrata']
      }
    ],
    'Gray Leaf Spot': [
      {
        chemical: 'Azoxystrobin',
        activeIngredient: 'Azoxystrobin 22.9%',
        applicationRate: '0.4-0.9 fl oz per 1,000 sq ft',
        waterVolume: '2-4 gallons per 1,000 sq ft',
        timing: 'Begin applications when night temps exceed 70°F. Repeat every 14 days.',
        safetyNotes: [
          'Severe disease on tall fescue and perennial ryegrass',
          'Reduce nitrogen during disease periods',
          'Mow frequently to remove infected tissue',
          'Maximum 2 sequential applications per season'
        ],
        reentryInterval: '4 hours after application',
        effectiveness: 90,
        atlantaNotes: 'Critical for Atlanta tall fescue lawns during summer stress (July-August). Disease explodes during hot, humid conditions typical of Georgia summers.',
        brand: 'Heritage',
        alternativeProducts: ['Headway', 'Reserve']
      }
    ],
    'Rust': [
      {
        chemical: 'Propiconazole',
        activeIngredient: 'Propiconazole 14.3%',
        applicationRate: '1.0 fl oz per 1,000 sq ft',
        waterVolume: '2-4 gallons per 1,000 sq ft',
        timing: 'Apply at first symptoms. Repeat every 14-21 days if needed.',
        safetyNotes: [
          'Usually not severe enough to warrant treatment',
          'Increase mowing frequency and nitrogen',
          'Irrigation management often sufficient',
          'Chemical control typically not cost-effective'
        ],
        reentryInterval: '12 hours after application',
        effectiveness: 85,
        atlantaNotes: 'Common in Atlanta during slow growth periods (late summer on cool-season grasses). Rarely requires chemical treatment - cultural practices usually sufficient.',
        brand: 'Banner MAXX',
        alternativeProducts: ['Bayleton', 'Armada']
      }
    ],
    'Summer Patch': [
      {
        chemical: 'Azoxystrobin',
        activeIngredient: 'Azoxystrobin 22.9%',
        applicationRate: '0.9-1.8 fl oz per 1,000 sq ft',
        waterVolume: '4-6 gallons per 1,000 sq ft',
        timing: 'Apply preventively in late spring. Second application 21-28 days later.',
        safetyNotes: [
          'High water volume essential for root zone penetration',
          'Multiple year control program necessary',
          'Avoid excessive nitrogen during stress',
          'Core aeration improves root health'
        ],
        reentryInterval: '4 hours after application',
        effectiveness: 72,
        atlantaNotes: 'Uncommon in Atlanta on bermudagrass but can affect cool-season grasses during heat stress. Most active when temps exceed 85°F with adequate moisture.',
        brand: 'Heritage',
        alternativeProducts: ['Insignia', 'Headway']
      }
    ]
  };

  // Get base recommendations for the issue
  const baseRecs = recommendations[issue] || [];

  // Score each recommendation based on all conditions
  const scoredRecs = baseRecs.map(rec => ({
    ...rec,
    conditionScore: scoreRecommendation(rec, grassType, weather, humidity, issue)
  }));

  // Sort by condition score (descending) and return top 2-3
  const topRecs = scoredRecs
    .sort((a, b) => b.conditionScore - a.conditionScore)
    .slice(0, 3);

  return topRecs;
};

export const ChemicalPrescription = () => {
  const [grassType, setGrassType] = useState('');
  const [weather, setWeather] = useState('');
  const [humidity, setHumidity] = useState('');
  const [issue, setIssue] = useState('');
  const [showResults, setShowResults] = useState(false);

  const recommendations = useMemo(() => {
    if (!grassType || !weather || !humidity || !issue) return [];
    return getRecommendations(grassType, weather, humidity, issue);
  }, [grassType, weather, humidity, issue]);

  const handleGetRecommendations = () => {
    if (!grassType || !weather || !humidity || !issue) {
      toast.error('Please fill in all fields to get recommendations');
      return;
    }
    setShowResults(true);
    const topRecs = recommendations.length;
    toast.success(`${topRecs} fungicide${topRecs > 1 ? 's' : ''} matched to your conditions - ranked by effectiveness`);
  };

  const handleReset = () => {
    setGrassType('');
    setWeather('');
    setHumidity('');
    setIssue('');
    setShowResults(false);
  };

  return (
    <div className="pt-20 pb-20 px-4 md:px-8 bg-slate-50 min-h-screen">{/* Changed from pt-32 to pt-20 for consistent fixed nav */}
      <div className="max-w-7xl mx-auto">
        <header className="mb-10">
          <h1 className="text-3xl font-bold text-slate-800">Chemical Prescription Tool</h1>
          <p className="text-slate-500">AI-powered fungicide recommendations matched to your grass type, humidity, and disease — optimized for Atlanta's climate</p>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Input Form */}
          <div className="lg:col-span-1 space-y-6">
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
              <h3 className="font-bold text-slate-800 mb-6 flex items-center gap-2">
                <Target className="w-5 h-5 text-[#228B22]" />
                Turf Conditions
              </h3>

              <div className="space-y-5">
                {/* Grass Type */}
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-2 flex items-center gap-2">
                    <Leaf className="w-4 h-4 text-[#228B22]" />
                    Grass Type
                  </label>
                  <GrassTypeCombobox ariaLabel="Grass type" value={grassType} onChange={setGrassType} />
                </div>

                {/* Weather Condition */}
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-2 flex items-center gap-2">
                    <Thermometer className="w-4 h-4 text-[#228B22]" />
                    Current Weather
                  </label>
                  <select
                    value={weather}
                    onChange={(e) => setWeather(e.target.value)}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:ring-2 focus:ring-[#228B22] focus:border-transparent outline-none transition-all"
                  >
                    <option value="">Select weather...</option>
                    {WEATHER_CONDITIONS.map(cond => (
                      <option key={cond} value={cond}>{cond}</option>
                    ))}
                  </select>
                </div>

                {/* Humidity Level */}
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-2 flex items-center gap-2">
                    <Droplets className="w-4 h-4 text-[#228B22]" />
                    Humidity Level
                  </label>
                  <select
                    value={humidity}
                    onChange={(e) => setHumidity(e.target.value)}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:ring-2 focus:ring-[#228B22] focus:border-transparent outline-none transition-all"
                  >
                    <option value="">Select humidity...</option>
                    {HUMIDITY_LEVELS.map(level => (
                      <option key={level} value={level}>{level}</option>
                    ))}
                  </select>
                </div>

                {/* Turf Issue */}
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-2 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-[#228B22]" />
                    Turf Issue
                  </label>
                  <select
                    value={issue}
                    onChange={(e) => setIssue(e.target.value)}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:ring-2 focus:ring-[#228B22] focus:border-transparent outline-none transition-all"
                  >
                    <option value="">Select issue...</option>
                    {TURF_ISSUES.map(iss => (
                      <option key={iss} value={iss}>{iss}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="mt-6 space-y-3">
                <button
                  onClick={handleGetRecommendations}
                  className="w-full bg-[#228B22] hover:bg-[#1a6b1a] text-white py-3 rounded-xl font-bold flex items-center justify-center gap-2 transition-all shadow-lg shadow-[#228B22]/20"
                >
                  <Beaker className="w-5 h-5" />
                  Get Recommendations
                </button>
                {showResults && (
                  <button
                    onClick={handleReset}
                    className="w-full bg-slate-100 hover:bg-slate-200 text-slate-700 py-3 rounded-xl font-bold transition-colors"
                  >
                    Reset Form
                  </button>
                )}
              </div>
            </div>

            {/* Atlanta Climate Info */}
            <div className="bg-blue-50 rounded-2xl p-6 border border-blue-100">
              <div className="flex items-center gap-2 text-blue-700 font-bold text-sm mb-3">
                <Info className="w-4 h-4" />
                Atlanta Climate Context
              </div>
              <p className="text-xs text-blue-700 leading-relaxed mb-3">
                Atlanta's humid subtropical climate creates ideal conditions for turf diseases, especially during:
              </p>
              <ul className="text-xs text-blue-700 space-y-2">
                <li className="flex items-start gap-2">
                  <span className="text-blue-500">•</span>
                  <span><strong>Spring:</strong> Dollar spot and gray leaf spot (March-May)</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-blue-500">•</span>
                  <span><strong>Summer:</strong> Brown patch and pythium (June-August)</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-blue-500">•</span>
                  <span><strong>Fall:</strong> Large patch and take-all (Sept-Nov)</span>
                </li>
              </ul>
            </div>
          </div>

          {/* Recommendations Results */}
          <div className="lg:col-span-2">
            {!showResults ? (
              <div className="bg-white rounded-2xl p-12 shadow-sm border border-slate-200 text-center">
                <div className="w-20 h-20 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-6">
                  <Beaker className="w-10 h-10 text-slate-400" />
                </div>
                <h3 className="text-xl font-bold text-slate-800 mb-3">Ready to Get Started</h3>
                <p className="text-slate-500 max-w-md mx-auto">
                  Fill in your turf conditions in the form to receive personalized fungicide recommendations based on Atlanta's climate and your specific situation.
                </p>
              </div>
            ) : recommendations.length === 0 ? (
              <div className="bg-amber-50 rounded-2xl p-12 border border-amber-200 text-center">
                <AlertTriangle className="w-16 h-16 text-amber-500 mx-auto mb-4" />
                <h3 className="text-xl font-bold text-amber-900 mb-3">No Recommendations Available</h3>
                <p className="text-amber-700">
                  We don't have specific recommendations for this combination of conditions yet. Please try different parameters or consult with a local agronomist.
                </p>
              </div>
            ) : (
              <div className="space-y-6">
                {/* Results Header */}
                <div className="bg-emerald-50 rounded-2xl p-6 border border-emerald-200">
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 bg-emerald-500 rounded-xl flex items-center justify-center flex-shrink-0">
                      <CheckCircle2 className="w-7 h-7 text-white" />
                    </div>
                    <div className="flex-1">
                      <h3 className="font-bold text-emerald-900 text-lg mb-1">
                        {recommendations.length} Recommendation{recommendations.length > 1 ? 's' : ''} Found
                      </h3>
                      {!issueFitsGrass(grassType, issue) && (
                        <p className="text-sm text-amber-800 mb-2">
                          {turfLabel(grassType)} is not a usual host for {issue}. Brown patch is a cool-season disease; bermudagrass and zoysiagrass get large patch in the 50–70°F soil window. Spring dead spot is a fall disease of bermudagrass.
                        </p>
                      )}
                      <p className="text-sm text-emerald-700 mb-2">
                        For <strong>{turfLabel(grassType)}</strong> experiencing <strong>{issue}</strong> in {weather} conditions with {humidity} humidity
                      </p>
                      <p className="text-xs text-emerald-600 font-medium">
                        Ranked by effectiveness for your specific conditions in Atlanta, GA
                      </p>
                    </div>
                  </div>
                </div>

                {/* Recommendation Cards */}
                {recommendations.map((rec, index) => (
                  <div key={index} className={`bg-white rounded-2xl shadow-sm overflow-hidden ${
                    index === 0 ? 'ring-2 ring-[#228B22] shadow-lg' : 'border border-slate-200'
                  }`}>
                    {/* Header */}
                    <div className={`bg-gradient-to-r p-6 text-white ${
                      index === 0
                        ? 'from-[#228B22] to-[#1a6b1a]'
                        : 'from-slate-700 to-slate-600'
                    }`}>
                      {index === 0 && (
                        <div className="mb-3">
                          <span className="bg-yellow-400 text-slate-900 text-xs font-black px-3 py-1 rounded-full inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" />
                            BEST MATCH FOR YOUR CONDITIONS
                          </span>
                        </div>
                      )}
                      <div className="flex items-start justify-between mb-4">
                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-2">
                            <h3 className="text-2xl font-bold">{rec.chemical}</h3>
                            <span className="bg-white/20 text-white text-xs font-bold px-3 py-1 rounded-full">
                              {rec.brand}
                            </span>
                          </div>
                          <p className="text-white/90 text-sm">{rec.activeIngredient}</p>
                        </div>
                        <div className="flex flex-col items-end">
                          <div className="text-xs text-white/80 mb-1">Effectiveness</div>
                          <div className="text-3xl font-black">{rec.effectiveness}%</div>
                        </div>
                      </div>
                      
                      {/* Effectiveness Bar */}
                      <div className="w-full h-2 bg-white/20 rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-white rounded-full transition-all duration-500"
                          style={{ width: `${rec.effectiveness}%` }}
                        />
                      </div>
                    </div>

                    <div className="p-6 space-y-6">
                      {/* Application Details */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="bg-blue-50 rounded-xl p-4 border border-blue-100">
                          <div className="flex items-center gap-2 text-blue-700 font-bold text-sm mb-2">
                            <Beaker className="w-4 h-4" />
                            Application Rate
                          </div>
                          <p className="text-blue-900 font-bold">{rec.applicationRate}</p>
                        </div>

                        <div className="bg-cyan-50 rounded-xl p-4 border border-cyan-100">
                          <div className="flex items-center gap-2 text-cyan-700 font-bold text-sm mb-2">
                            <Droplets className="w-4 h-4" />
                            Water Volume
                          </div>
                          <p className="text-cyan-900 font-bold">{rec.waterVolume}</p>
                        </div>

                        <div className="bg-purple-50 rounded-xl p-4 border border-purple-100">
                          <div className="flex items-center gap-2 text-purple-700 font-bold text-sm mb-2">
                            <Calendar className="w-4 h-4" />
                            Timing
                          </div>
                          <p className="text-purple-900 text-sm">{rec.timing}</p>
                        </div>

                        <div className="bg-orange-50 rounded-xl p-4 border border-orange-100">
                          <div className="flex items-center gap-2 text-orange-700 font-bold text-sm mb-2">
                            <ShieldAlert className="w-4 h-4" />
                            Re-entry Interval
                          </div>
                          <p className="text-orange-900 font-bold">{rec.reentryInterval}</p>
                        </div>
                      </div>

                      {/* Atlanta-Specific Notes */}
                      <div className="bg-emerald-50 rounded-xl p-5 border-l-4 border-emerald-500">
                        <div className="flex items-start gap-3">
                          <Info className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" />
                          <div>
                            <h4 className="font-bold text-emerald-900 mb-2 text-sm">Atlanta Climate Notes</h4>
                            <p className="text-sm text-emerald-800 leading-relaxed">{rec.atlantaNotes}</p>
                          </div>
                        </div>
                      </div>

                      {/* Safety Notes */}
                      <div>
                        <h4 className="font-bold text-slate-800 mb-3 flex items-center gap-2">
                          <ShieldAlert className="w-5 h-5 text-red-500" />
                          Safety Precautions
                        </h4>
                        <ul className="space-y-2">
                          {rec.safetyNotes.map((note, idx) => (
                            <li key={idx} className="flex items-start gap-3 text-sm text-slate-700">
                              <AlertTriangle className="w-4 h-4 text-amber-500 flex-shrink-0 mt-0.5" />
                              <span>{note}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      {/* Alternative Products */}
                      {rec.alternativeProducts && rec.alternativeProducts.length > 0 && (
                        <div className="bg-slate-50 rounded-xl p-5 border border-slate-200">
                          <h4 className="font-bold text-slate-800 mb-3 text-sm">Alternative Products (Same Active Ingredient)</h4>
                          <div className="flex flex-wrap gap-2">
                            {rec.alternativeProducts.map((alt, idx) => (
                              <span key={idx} className="bg-white border border-slate-200 text-slate-700 px-3 py-1 rounded-lg text-sm font-medium">
                                {alt}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ))}

                {/* Additional Resources */}
                <div className="bg-slate-900 rounded-2xl p-6 text-white">
                  <h4 className="font-bold mb-4 flex items-center gap-2">
                    <Info className="w-5 h-5" />
                    Important Reminders for Atlanta Superintendents
                  </h4>
                  <ul className="space-y-2 text-sm text-white/90">
                    <li className="flex items-start gap-2">
                      <span className="text-[#90EE90]">•</span>
                      <span>Always rotate fungicide modes of action to prevent resistance development</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-[#90EE90]">•</span>
                      <span>Georgia Department of Agriculture requires pesticide applicator licensing for commercial use</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-[#90EE90]">•</span>
                      <span>Keep accurate records of all applications for EPA and state compliance</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-[#90EE90]">•</span>
                      <span>Consider using integrated pest management (IPM) approaches alongside chemical controls</span>
                    </li>
                  </ul>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};