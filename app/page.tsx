import LocationSearch from '@/components/LocationSearch';

export default function Home() {
  return (
    <main className="min-h-screen bg-[#F8FAF5] font-sans text-gray-900 bg-[url('/background-graphic.png')] bg-cover bg-center bg-no-repeat">
      <div className="max-w-5xl mx-auto px-6 py-12">
        
        {/* Header / Logo */}
        <div className="flex justify-between items-center mb-16">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-primary rounded-xl flex items-center justify-center">
              🌱
            </div>
            <div>
              <h1 className="text-3xl font-bold text-primary tracking-tight">Green Guardian AI</h1>
              <p className="text-xs text-gray-500 -mt-1">Turf Intelligence</p>
            </div>
          </div>
        </div>

        {/* Hero Section */}
        <div className="text-center mb-16">
          <h2 className="text-[52px] leading-[58px] font-semibold text-gray-900 mb-4">
            Optimize Your Golf Course
          </h2>
          <p className="text-2xl text-gray-600 max-w-2xl mx-auto">
            Frost delays • Green covers • Spray timing • Chemical recommendations
          </p>
          <p className="text-gray-500 mt-2">Powered by real-time soil & weather data</p>
        </div>

        {/* Location Card */}
        <div className="max-w-lg mx-auto bg-white rounded-3xl shadow-xl p-10 text-gray-900">
          <h3 className="text-xl font-semibold mb-6 text-center">Enter Course Location</h3>
          <LocationSearch variant="hero" initialQuery="30004" />
        </div>

        {/* Footer Disclaimer */}
        <div className="text-center mt-16 text-gray-400 text-sm space-y-2">
          <p>Recommendations are for guidance only • Always follow local regulations</p>
          <p className="mx-auto max-w-lg">
            Course locations © OpenStreetMap contributors via OpenGolfAPI (ODbL). ZIP centroids © GeoNames (CC BY 4.0).
          </p>
        </div>
      </div>
    </main>
  );
}