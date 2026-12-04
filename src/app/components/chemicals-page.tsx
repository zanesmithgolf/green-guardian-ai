import React, { useState } from 'react';
import { 
  Search, 
  Filter, 
  FlaskConical, 
  ArrowRight, 
  ShoppingCart, 
  Info,
  Bug,
  Leaf,
  Wind,
  Droplets,
  ChevronDown,
  AlertTriangle,
  CheckCircle2,
  Thermometer,
  Target,
  Beaker,
  ShieldAlert,
  Calendar
} from 'lucide-react';

interface Chemical {
  id: string;
  name: string;
  category: 'Fungicide' | 'Herbicide' | 'Insecticide' | 'Growth Regulator' | 'Wetting Agent';
  target: string;
  idealConditions: string;
  priceRange: string;
  brand: string;
}

const chemicals: Chemical[] = [
  { id: '1', name: 'Azoxystrobin', category: 'Fungicide', target: 'Spring Dead Spot, Brown Patch', idealConditions: 'Soil Temp 55-65°F', priceRange: '$$$', brand: 'Syngenta' },
  { id: '2', name: 'Primo Maxx', category: 'Growth Regulator', target: 'Growth Control', idealConditions: 'Active growth, no drought stress', priceRange: '$$', brand: 'Syngenta' },
  { id: '3', name: 'Segway', category: 'Fungicide', target: 'Pythium Blight', idealConditions: 'High humidity, temps >80°F', priceRange: '$$$$', brand: 'PBI-Gordon' },
  { id: '4', name: 'Ronstar G', category: 'Herbicide', target: 'Goosegrass, Crabgrass', idealConditions: 'Pre-emergent, apply before soil 55°F', priceRange: '$$', brand: 'Envu' },
  { id: '5', name: 'Tribute Total', category: 'Herbicide', target: 'Broadleaf weeds, Sedges', idealConditions: 'Low wind, high humidity', priceRange: '$$$', brand: 'Envu' },
  { id: '6', name: 'Fleet', category: 'Wetting Agent', target: 'Water Penetration', idealConditions: 'Prior to rain or irrigation', priceRange: '$', brand: 'Harrells' },
  { id: '7', name: 'Acelepryn', category: 'Insecticide', target: 'Grubs, Billbugs', idealConditions: 'Late spring application', priceRange: '$$$', brand: 'Syngenta' },
];

export const ChemicalsPage = () => {
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('All');

  const filtered = chemicals.filter(c => 
    (activeCategory === 'All' || c.category === activeCategory) &&
    (c.name.toLowerCase().includes(search.toLowerCase()) || c.target.toLowerCase().includes(search.toLowerCase()))
  );

  const categories = ['All', 'Fungicide', 'Herbicide', 'Insecticide', 'Growth Regulator', 'Wetting Agent'];

  return (
    <div className="pt-32 pb-20 px-4 md:px-8 bg-slate-50 min-h-screen">
      <div className="max-w-7xl mx-auto">
        <header className="mb-10">
          <h1 className="text-3xl font-bold text-slate-800">Chemical Database</h1>
          <p className="text-slate-500">Industry leading products matched to your specific turf conditions</p>
        </header>

        <div className="flex flex-col lg:flex-row gap-8">
          {/* Filters Sidebar */}
          <div className="lg:w-64 shrink-0 space-y-6">
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
              <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
                <Filter className="w-4 h-4 text-[#228B22]" />
                Categories
              </h3>
              <div className="space-y-1">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setActiveCategory(cat)}
                    className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-colors ${
                      activeCategory === cat 
                        ? 'bg-[#228B22] text-white font-bold' 
                        : 'text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-[#228B22]/5 rounded-2xl p-6 border border-[#228B22]/10">
              <div className="flex items-center gap-2 text-[#228B22] font-bold text-sm mb-3">
                <Info className="w-4 h-4" />
                Pro Tip
              </div>
              <p className="text-xs text-[#228B22]/80 leading-relaxed">
                Always check local regulations in Alpharetta, GA before applying herbicides. 
                Some products require state-specific licensing.
              </p>
            </div>
          </div>

          {/* Main Content */}
          <div className="flex-1 space-y-6">
            <div className="relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
              <input
                type="text"
                placeholder="Search by product name, active ingredient, or target pest..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-2xl pl-12 pr-4 py-4 text-slate-800 placeholder-slate-400 focus:ring-2 focus:ring-[#228B22] outline-none shadow-sm transition-shadow focus:shadow-md"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filtered.map((item) => (
                <div key={item.id} className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200 hover:border-[#228B22]/30 transition-all group">
                  <div className="flex justify-between items-start mb-4">
                    <div className={`p-2 rounded-xl flex items-center justify-center ${
                      item.category === 'Fungicide' ? 'bg-orange-50 text-orange-600' :
                      item.category === 'Herbicide' ? 'bg-emerald-50 text-emerald-600' :
                      item.category === 'Growth Regulator' ? 'bg-blue-50 text-blue-600' :
                      'bg-slate-50 text-slate-600'
                    }`}>
                      <FlaskConical className="w-6 h-6" />
                    </div>
                    <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">{item.brand}</span>
                  </div>
                  
                  <h3 className="text-xl font-bold text-slate-800 mb-1 group-hover:text-[#228B22] transition-colors">{item.name}</h3>
                  <div className="flex items-center gap-2 mb-4">
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                      item.category === 'Fungicide' ? 'bg-orange-100 text-orange-700' :
                      item.category === 'Herbicide' ? 'bg-emerald-100 text-emerald-700' :
                      item.category === 'Growth Regulator' ? 'bg-blue-100 text-blue-700' :
                      'bg-slate-100 text-slate-700'
                    }`}>
                      {item.category}
                    </span>
                    <span className="text-xs text-slate-400 font-medium">Price: {item.priceRange}</span>
                  </div>

                  <div className="space-y-3 mb-6">
                    <div className="flex items-start gap-2">
                      <Bug className="w-3.5 h-3.5 text-slate-400 mt-0.5" />
                      <div className="flex-1">
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Target Control</p>
                        <p className="text-sm text-slate-700">{item.target}</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-2">
                      <Leaf className="w-3.5 h-3.5 text-slate-400 mt-0.5" />
                      <div className="flex-1">
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Ideal Conditions</p>
                        <p className="text-sm text-slate-700">{item.idealConditions}</p>
                      </div>
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <button className="flex-1 bg-[#228B22] text-white py-2.5 rounded-xl text-sm font-bold flex items-center justify-center gap-2 hover:bg-[#1a6b1a] transition-colors">
                      <ShoppingCart className="w-4 h-4" />
                      Buy Online
                    </button>
                    <button className="px-4 py-2.5 bg-slate-100 text-slate-600 rounded-xl hover:bg-slate-200 transition-colors">
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}

              {filtered.length === 0 && (
                <div className="col-span-full py-20 text-center">
                  <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-4 text-slate-400">
                    <Search className="w-8 h-8" />
                  </div>
                  <h3 className="text-xl font-bold text-slate-800">No chemicals found</h3>
                  <p className="text-slate-500">Try adjusting your filters or search terms.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};