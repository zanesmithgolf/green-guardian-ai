import React, { useState } from 'react';
import { MapPin, Navigation, ArrowRight, ShieldCheck, Thermometer, Wind } from 'lucide-react';
import { ImageWithFallback } from '@/app/components/figma/ImageWithFallback';

interface LandingPageProps {
  onGetStarted: () => void;
}

export const LandingPage = ({ onGetStarted }: LandingPageProps) => {
  const [zipCode, setZipCode] = useState('30004');
  const [isDetecting, setIsDetecting] = useState(false);

  const handleAutoDetect = () => {
    setIsDetecting(true);
    setTimeout(() => {
      setZipCode('30004'); // Mock detection for Alpharetta
      setIsDetecting(false);
    }, 1500);
  };

  return (
    <div className="flex flex-col min-h-screen">
      {/* Hero Section */}
      <section className="relative min-h-screen flex items-center justify-center overflow-hidden pt-24 md:pt-32 pb-40">
        {/* Background Image */}
        <div className="absolute inset-0 z-0 w-full h-full">
          <ImageWithFallback
            src="https://images.unsplash.com/photo-1590421004947-4b6b42170cd1?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxsdXNoJTIwZ3JlZW4lMjBnb2xmJTIwY291cnNlJTIwZmFpcndheXxlbnwxfHx8fDE3Njk5ODI4NjR8MA&ixlib=rb-4.1.0&q=80&w=1080"
            alt="Golf Course"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 w-full h-full bg-gradient-to-b from-black/60 via-black/40 to-[#228B22]/20" />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-4 md:px-8 text-center text-white">
          <h1 className="font-extrabold mb-6 leading-tight text-[50px] mt-56 md:mt-64">
            Optimize Your Golf Course with <br className="hidden md:block" />
            <span className="text-[rgb(144,238,147)]">Smart Turf Insights</span>
          </h1>
          <p className="text-lg md:text-xl text-white/90 mb-10 max-w-3xl mx-auto font-light leading-relaxed mt-8">
            Frost delays, green covers, chemical sprays – all based on real-time weather and soil data. 
            Tailored specifically for superintendents managing premium greens.
          </p>

          <div className="max-w-md mx-auto bg-white p-4 rounded-2xl border-2 border-[#228B22] shadow-[0_20px_50px_rgba(0,0,0,0.3)] mt-12 mb-32 relative z-50">
            <div className="flex flex-col md:flex-row gap-3">
              <div className="relative flex-1">
                <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                <input
                  type="text"
                  value={zipCode}
                  onChange={(e) => setZipCode(e.target.value)}
                  placeholder="Enter Zip Code"
                  className="w-full bg-slate-50 border border-slate-200 focus:ring-2 focus:ring-[#228B22] text-slate-900 placeholder-slate-400 pl-11 pr-4 py-4 rounded-xl outline-none text-base"
                />
              </div>
              <div className="flex gap-2">
                <button
                  onClick={handleAutoDetect}
                  disabled={isDetecting}
                  className="bg-slate-100 hover:bg-slate-200 text-slate-700 px-5 py-4 rounded-xl flex items-center justify-center transition-colors border border-slate-200"
                  title="Auto-detect location"
                >
                  <Navigation className={`w-5 h-5 ${isDetecting ? 'animate-pulse' : ''}`} />
                </button>
                <button 
                  onClick={onGetStarted}
                  className="bg-[#228B22] hover:bg-[#1a6b1a] text-white px-8 py-4 rounded-xl font-extrabold flex items-center justify-center gap-2 transition-all hover:scale-[1.02] active:scale-[0.98] shadow-lg shadow-[#228B22]/30 whitespace-nowrap"
                >
                  Get Started
                  <ArrowRight className="w-5 h-5" />
                </button>
              </div>
            </div>
          </div>
          <p className="mt-4 text-sm text-white/60 italic">
            Currently optimized for GA-30004 region
          </p>
        </div>
      </section>

      {/* Quick Features */}
      <section className="py-20 bg-white px-4 md:px-8 mt-32">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-12">
            <div className="flex flex-col items-center text-center p-6">
              <div className="w-16 h-16 bg-[#228B22]/10 rounded-2xl flex items-center justify-center text-[#228B22] mb-6">
                <ShieldCheck className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-bold mb-3 text-slate-800">Precision Protection</h3>
              <p className="text-slate-600">
                Advanced frost risk modeling predicts exact windows for course opening and green coverage needs.
              </p>
            </div>
            <div className="flex flex-col items-center text-center p-6">
              <div className="w-16 h-16 bg-[#228B22]/10 rounded-2xl flex items-center justify-center text-[#228B22] mb-6">
                <Wind className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-bold mb-3 text-slate-800">Optimal Spraying</h3>
              <p className="text-slate-600">
                Don't waste chemicals. We analyze wind speed, humidity, and rain forecasts to find your perfect spray window.
              </p>
            </div>
            <div className="flex flex-col items-center text-center p-6">
              <div className="w-16 h-16 bg-[#228B22]/10 rounded-2xl flex items-center justify-center text-[#228B22] mb-6">
                <Thermometer className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-bold mb-3 text-slate-800">Soil Intelligence</h3>
              <p className="text-slate-600">
                Real-time tracking of 4" and 8" soil depths to monitor nutrient uptake and dormancy transitions.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="bg-slate-50 py-20 px-4">
        <div className="max-w-4xl mx-auto bg-[#228B22] rounded-[2rem] p-10 md:p-16 text-center text-white relative overflow-hidden">
          <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full -mr-32 -mt-32" />
          <div className="absolute bottom-0 left-0 w-64 h-64 bg-white/5 rounded-full -ml-32 -mb-32" />
          
          <h2 className="text-3xl md:text-4xl font-bold mb-6">Ready to upgrade your maintenance?</h2>
          <p className="text-white/80 text-lg mb-10">
            Join 500+ superintendents who use Green Guardian to save an average of 15% on chemical costs.
          </p>
          <button 
            onClick={onGetStarted}
            className="bg-white text-[#228B22] px-10 py-4 rounded-full font-bold text-lg hover:shadow-lg transition-shadow"
          >
            Create Your Course Dashboard
          </button>
        </div>
      </section>
    </div>
  );
};