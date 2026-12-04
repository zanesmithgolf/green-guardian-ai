import React, { useState, useEffect, useRef } from "react";
import {
  CalendarDays, CloudSun, Sparkles, FlaskConical, Users, FileText,
  ChevronDown, ChevronRight, Check, Menu, X, ArrowRight,
  Leaf, ShieldCheck, Zap, BarChart3, Bell, BookOpen, Globe, Mail
} from "lucide-react";

interface LandingPageProps {
  onEnterApp: () => void;   // → login
  onSignUp?: () => void;    // → signup
  onViewDemo?: () => void;  // → skip auth, go straight to demo
}

// ─── Nav ────────────────────────────────────────────────────────────────────
function Nav({ onEnterApp, onSignUp, onViewDemo }: { onEnterApp: () => void; onSignUp: () => void; onViewDemo: () => void }) {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => {
    const h = () => setScrolled(window.scrollY > 40);
    window.addEventListener("scroll", h);
    return () => window.removeEventListener("scroll", h);
  }, []);

  return (
    <header className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${scrolled ? "bg-white/95 backdrop-blur border-b border-border shadow-sm" : "bg-transparent"}`}>
      <div className="max-w-6xl mx-auto px-5 h-16 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: "#228B22" }}>
            <Leaf size={16} className="text-white" />
          </div>
          <span className="font-bold text-lg" style={{ fontFamily: "'Libre Baskerville', serif", color: scrolled ? "#0f172a" : "white" }}>
            Green Guardian AI
          </span>
        </div>

        {/* Desktop nav */}
        <nav className="hidden md:flex items-center gap-7">
          {["Features", "How It Works", "Pricing", "FAQ"].map(link => (
            <a key={link} href={`#${link.toLowerCase().replace(/ /g, "-")}`}
              className={`text-sm font-medium transition-colors hover:opacity-70 ${scrolled ? "text-slate-700" : "text-white/90"}`}>
              {link}
            </a>
          ))}
        </nav>

        <div className="hidden md:flex items-center gap-3">
          <button onClick={onViewDemo}
            className={`text-sm font-medium px-4 py-2 rounded-lg border transition-all ${scrolled ? "border-slate-200 text-slate-700 hover:bg-slate-50" : "border-white/30 text-white/90 hover:text-white hover:border-white/50"}`}>
            View Live Demo
          </button>
          <button onClick={onEnterApp} className={`text-sm font-medium px-4 py-2 rounded-lg transition-all ${scrolled ? "text-slate-700 hover:bg-slate-100" : "text-white/90 hover:text-white"}`}>
            Sign In
          </button>
          <button onClick={onSignUp}
            className="text-sm font-semibold px-4 py-2 rounded-lg transition-all hover:opacity-90"
            style={{ background: scrolled ? "#228B22" : "white", color: scrolled ? "white" : "#228B22" }}>
            Start Free Trial
          </button>
        </div>

        <button className="md:hidden" onClick={() => setMenuOpen(o => !o)}>
          {menuOpen ? <X size={22} style={{ color: scrolled ? "#0f172a" : "white" }} /> : <Menu size={22} style={{ color: scrolled ? "#0f172a" : "white" }} />}
        </button>
      </div>

      {/* Mobile menu */}
      {menuOpen && (
        <div className="md:hidden bg-white border-b border-border px-5 py-4 space-y-3">
          {["Features", "How It Works", "Pricing", "FAQ"].map(link => (
            <a key={link} href={`#${link.toLowerCase().replace(/ /g, "-")}`} onClick={() => setMenuOpen(false)}
              className="block text-sm font-medium text-slate-700 py-1">{link}</a>
          ))}
          <div className="pt-2 flex flex-col gap-2">
            <button onClick={onViewDemo} className="text-sm font-medium py-2 px-4 rounded-lg border border-border text-slate-700 hover:bg-slate-50">View Live Demo</button>
            <button onClick={onEnterApp} className="text-sm font-medium py-2 px-4 rounded-lg border border-border text-slate-700 hover:bg-slate-50">Sign In</button>
            <button onClick={onSignUp} className="text-sm font-semibold py-2 px-4 rounded-lg text-white" style={{ background: "#228B22" }}>Start Free Trial</button>
          </div>
        </div>
      )}
    </header>
  );
}

// ─── Hero ────────────────────────────────────────────────────────────────────
function Hero({ onEnterApp, onSignUp, onViewDemo }: { onEnterApp: () => void; onSignUp: () => void; onViewDemo: () => void }) {
  return (
    <section className="relative min-h-screen flex items-center overflow-hidden" style={{ background: "#0d2e0d" }}>
      {/* Background image */}
      <div className="absolute inset-0">
        <img
          src="https://images.unsplash.com/photo-1587174486073-ae5e5cff23aa?w=1600&h=900&fit=crop&auto=format"
          alt="Aerial view of golf course fairways at dawn"
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0" style={{ background: "linear-gradient(135deg, rgba(10,36,10,0.92) 0%, rgba(16,52,16,0.80) 60%, rgba(34,139,34,0.55) 100%)" }} />
      </div>

      <div className="relative max-w-6xl mx-auto px-5 py-32 grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
        {/* Left: copy */}
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold mb-6 border"
            style={{ background: "rgba(34,139,34,0.2)", borderColor: "rgba(34,139,34,0.4)", color: "#86efac" }}>
            <Sparkles size={12} /> AI-Powered Turf Management
          </div>
          <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold text-white leading-tight mb-6"
            style={{ fontFamily: "'Libre Baskerville', serif" }}>
            The smarter way to run a golf course
          </h1>
          <p className="text-lg text-white/75 leading-relaxed mb-8 max-w-lg">
            Green Guardian AI gives superintendents live weather intelligence, AI-driven maintenance recommendations, chemical prescriptions, and crew scheduling — all in one platform built for the turf.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 mb-10">
            <button onClick={onSignUp}
              className="flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl text-base font-semibold transition-all hover:opacity-90"
              style={{ background: "#228B22", color: "white" }}>
              Start Free 30-Day Trial <ArrowRight size={16} />
            </button>
            <button onClick={onViewDemo}
              className="flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl text-base font-medium border transition-all hover:bg-white/10"
              style={{ borderColor: "rgba(255,255,255,0.4)", color: "white" }}>
              View Live Demo →
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {["Live weather data", "AI-powered recommendations", "Free 30-day trial"].map(tag => (
              <span key={tag} className="flex items-center gap-1.5 text-xs text-white/70 px-3 py-1.5 rounded-full border border-white/20">
                <Check size={11} className="text-green-400" /> {tag}
              </span>
            ))}
          </div>
        </div>

        {/* Right: app mockup */}
        <div className="hidden lg:block">
          <AppMockup />
        </div>
      </div>

      {/* Scroll cue */}
      <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1 text-white/40">
        <span className="text-xs tracking-widest uppercase">Explore</span>
        <ChevronDown size={16} className="animate-bounce" />
      </div>
    </section>
  );
}

function AppMockup() {
  return (
    <div className="rounded-2xl overflow-hidden border border-white/10 shadow-2xl" style={{ background: "#f8fafc" }}>
      {/* Mock header */}
      <div className="flex items-center gap-2 px-4 py-3 border-b" style={{ background: "#228B22" }}>
        <div className="flex gap-1.5">
          <div className="w-2.5 h-2.5 rounded-full bg-white/30" />
          <div className="w-2.5 h-2.5 rounded-full bg-white/30" />
          <div className="w-2.5 h-2.5 rounded-full bg-white/30" />
        </div>
        <div className="flex-1 flex justify-center">
          <span className="text-xs font-semibold text-white/80">Green Guardian AI — Dashboard</span>
        </div>
      </div>

      <div className="p-4 space-y-3">
        {/* Alert */}
        <div className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs" style={{ background: "#eff6ff", color: "#1d4ed8", border: "1px solid #bfdbfe" }}>
          <Zap size={11} /> <strong>Frost delay possible before 8am</strong> — Ground temp 34°F
        </div>

        {/* Weather + Tasks grid */}
        <div className="grid grid-cols-2 gap-2">
          <div className="bg-white rounded-xl border p-3" style={{ borderColor: "#e2e8f0" }}>
            <div className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-1">Current Conditions</div>
            <div className="text-2xl font-bold text-slate-800" style={{ fontFamily: "'DM Mono', monospace" }}>58°F</div>
            <div className="text-[10px] text-slate-500">Partly Cloudy</div>
            <div className="mt-2 grid grid-cols-3 gap-1">
              {["12mph SW", "78%", "52° dew"].map(v => (
                <div key={v} className="text-center text-[8px] text-slate-500 bg-slate-50 rounded p-0.5">{v}</div>
              ))}
            </div>
          </div>
          <div className="bg-white rounded-xl border p-3" style={{ borderColor: "#e2e8f0" }}>
            <div className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-2">Today's Tasks</div>
            <div className="space-y-1.5">
              {[
                { t: "Mow greens — 7/32\"", done: true },
                { t: "Apply pre-emergent", done: false },
                { t: "Check drainage", done: false },
              ].map(({ t, done }) => (
                <div key={t} className="flex items-center gap-1.5">
                  <div className={`w-3 h-3 rounded-full flex-shrink-0 border ${done ? "bg-green-500 border-green-500" : "border-slate-300"}`} />
                  <span className={`text-[9px] ${done ? "line-through text-slate-400" : "text-slate-600"}`}>{t}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Recommendation */}
        <div className="bg-white rounded-xl border p-3" style={{ borderColor: "#fecaca" }}>
          <div className="flex items-center gap-2 mb-1">
            <Sparkles size={10} style={{ color: "#228B22" }} />
            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">AI Recommendation</span>
            <span className="ml-auto text-[8px] font-bold px-1.5 py-0.5 rounded" style={{ background: "#fee2e2", color: "#dc2626" }}>Urgent</span>
          </div>
          <div className="text-[10px] font-semibold text-slate-700">Apply Fungicide — Dollar Spot Risk HIGH</div>
          <div className="text-[9px] text-slate-400 mt-0.5">Humidity 78%, dew pt 52°F — Heritage TL, 0.6 fl oz/1000sqft</div>
        </div>

        {/* Mini forecast */}
        <div className="flex gap-1">
          {["Today\n62°/48°\n10%", "Wed\n55°/42°\n80%", "Thu\n58°/44°\n70%", "Fri\n64°/47°\n20%"].map(d => {
            const [day, temp, rain] = d.split("\n");
            return (
              <div key={day} className="flex-1 text-center bg-white rounded-lg py-2 border" style={{ borderColor: "#e2e8f0" }}>
                <div className="text-[8px] text-slate-500">{day}</div>
                <div className="text-[9px] font-bold text-slate-700">{temp}</div>
                <div className="text-[8px]" style={{ color: rain.replace("%","") > "40" ? "#2980b9" : "#94a3b8" }}>{rain}</div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ─── Trust bar ───────────────────────────────────────────────────────────────
function TrustBar() {
  const stats = [
    { val: "Live Weather", label: "Powered by Open-Meteo API" },
    { val: "All Grass Types", label: "Bentgrass, Bermuda, Zoysia, Fescue & more" },
    { val: "No Setup Fee", label: "30-day free trial, cancel anytime" },
    { val: "Mobile-First", label: "Works on phone, tablet, or desktop" },
  ];
  return (
    <section className="border-y border-border bg-white py-10">
      <div className="max-w-5xl mx-auto px-5 grid grid-cols-2 md:grid-cols-4 gap-6">
        {stats.map(({ val, label }) => (
          <div key={val} className="text-center">
            <div className="font-bold text-slate-800 mb-0.5" style={{ fontFamily: "'Libre Baskerville', serif" }}>{val}</div>
            <div className="text-xs text-slate-400">{label}</div>
          </div>
        ))}
      </div>
    </section>
  );
}

// ─── Features ────────────────────────────────────────────────────────────────
const FEATURES = [
  {
    icon: CalendarDays, title: "Maintenance Calendar",
    desc: "Schedule daily, weekly, and seasonal tasks. Post notices like 'Cart path only' or '90-degree rule' that staff see instantly.",
  },
  {
    icon: CloudSun, title: "Weather Intelligence",
    desc: "Real-time conditions, hourly/7-day forecasts, frost delay predictions, rain delay risk, and lightning alerts within 5 and 10 miles.",
  },
  {
    icon: Sparkles, title: "Smart Recommendations",
    desc: "AI suggests when to aerify, verticut, topdress, or apply chemicals — based on weather, grass type, and your historical notes.",
  },
  {
    icon: FlaskConical, title: "Chemical Prescriptions",
    desc: "Log a problem and get an exact product, rate, timing, and application method. The task is automatically added to your calendar.",
  },
  {
    icon: BookOpen, title: "Disease & Pest Library",
    desc: "Visual guide to common turf diseases, fungus, and pests with photos and symptoms so you can identify problems in the field fast.",
  },
  {
    icon: Users, title: "Staff Scheduling",
    desc: "Build weekly crew schedules, assign duties, and send them by email or push notification. Staff see only their own tasks.",
  },
  {
    icon: FileText, title: "Maintenance Reports",
    desc: "Generate professional PDF reports showing all upcoming work, chemical applications, and notes — ready to email the GM.",
  },
  {
    icon: Leaf, title: "Grass Type Settings",
    desc: "Configure the grass on greens, fairways, rough, and tees — even by individual hole or nine. Recommendations adapt accordingly.",
  },
  {
    icon: BarChart3, title: "Budget Tracking",
    desc: "Set your annual maintenance budget, log expenses by category, and get warned before you go over. Full spending breakdown included.",
  },
];

function Features() {
  return (
    <section id="features" className="py-24 px-5 bg-white">
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-14">
          <p className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: "#228B22" }}>Everything You Need</p>
          <h2 className="text-3xl md:text-4xl font-bold text-slate-900 mb-4" style={{ fontFamily: "'Libre Baskerville', serif" }}>
            Built for the way you actually work
          </h2>
          <p className="text-slate-500 text-lg max-w-2xl mx-auto leading-relaxed">
            Every feature was designed with a real superintendent in mind — not a desk-bound software engineer.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {FEATURES.map(({ icon: Icon, title, desc }) => (
            <div key={title} className="p-6 rounded-2xl border border-border hover:shadow-md transition-shadow group bg-white">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center mb-4 transition-colors group-hover:bg-green-600"
                style={{ background: "#228B22" }}>
                <Icon size={18} className="text-white" />
              </div>
              <h3 className="font-bold text-slate-800 mb-2">{title}</h3>
              <p className="text-sm text-slate-500 leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ─── Feature spotlights ──────────────────────────────────────────────────────
function WeatherSpotlight({ onEnterApp }: { onEnterApp: () => void }) {
  return (
    <section className="py-24 px-5" style={{ background: "#f0fdf4" }}>
      <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: "#228B22" }}>Weather Intelligence</p>
          <h2 className="text-3xl md:text-4xl font-bold text-slate-900 mb-5" style={{ fontFamily: "'Libre Baskerville', serif" }}>
            Know before the weather hits
          </h2>
          <p className="text-slate-600 leading-relaxed mb-7">
            Green Guardian pulls live data from Open-Meteo and gives you a turf-specific read on what it means. Frost delay calculator with actual soil temperature. Rain delay likelihood. Lightning alerts before your crew is on the fairway.
          </p>
          <ul className="space-y-3 mb-8">
            {[
              "Frost delay predictions using real soil temperature readings",
              "Rain delay risk score updated hourly",
              "Lightning tracker at 5-mile and 10-mile radius",
              "Hourly temperature and precipitation probability chart",
              "7-day forecast optimized for scheduling spray windows",
            ].map(item => (
              <li key={item} className="flex items-start gap-2.5 text-sm text-slate-600">
                <Check size={15} className="mt-0.5 flex-shrink-0 text-green-600" />
                {item}
              </li>
            ))}
          </ul>
          <button onClick={onEnterApp} className="flex items-center gap-2 px-5 py-3 rounded-xl font-semibold text-sm text-white transition-opacity hover:opacity-90" style={{ background: "#228B22" }}>
            See Live Weather Demo <ArrowRight size={14} />
          </button>
        </div>
        <div className="relative rounded-2xl overflow-hidden aspect-[4/3] bg-slate-800">
          <img src="https://images.unsplash.com/photo-1504608524841-42584120d094?w=800&h=600&fit=crop&auto=format"
            alt="Storm clouds approaching a golf course" className="w-full h-full object-cover opacity-80" />
          <div className="absolute inset-0" style={{ background: "linear-gradient(to top, rgba(10,36,10,0.7), transparent)" }} />
          <div className="absolute bottom-5 left-5 right-5 flex gap-2">
            {[
              { label: "Frost Risk", val: "High", color: "#60a5fa" },
              { label: "Rain Chance", val: "72%", color: "#93c5fd" },
              { label: "Lightning", val: "8.2 mi", color: "#fbbf24" },
            ].map(({ label, val, color }) => (
              <div key={label} className="flex-1 text-center rounded-xl p-3" style={{ background: "rgba(255,255,255,0.12)", backdropFilter: "blur(8px)" }}>
                <div className="text-xs font-medium" style={{ color: color + "cc" }}>{label}</div>
                <div className="text-base font-bold text-white">{val}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function RecsSpotlight({ onEnterApp }: { onEnterApp: () => void }) {
  return (
    <section className="py-24 px-5 bg-white">
      <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
        {/* Cards side */}
        <div className="space-y-3 order-2 lg:order-1">
          {[
            { title: "Apply Fungicide — Dollar Spot", urgency: "urgent", reason: "Humidity 78%, dew pt 52°F, bentgrass stress. Heritage TL @ 0.6 fl oz/1,000 sqft.", color: "#dc2626" },
            { title: "Aerify Greens — Core Aeration", urgency: "upcoming", reason: "Post-tournament traffic compaction. Optimal weather window July 2–4.", color: "#2980b9" },
            { title: "Verticut Fairways — Grain Removal", urgency: "recommended", reason: "Grain buildup noted June 10. Pre-rain window Thu–Fri optimal.", color: "#f59e0b" },
          ].map(({ title, urgency, reason, color }) => (
            <div key={title} className="bg-white rounded-2xl border p-4 shadow-sm" style={{ borderColor: color + "30" }}>
              <div className="flex items-center gap-2 mb-2">
                <Sparkles size={14} style={{ color: "#228B22" }} />
                <span className="font-semibold text-sm text-slate-800 flex-1">{title}</span>
                <span className="text-xs font-bold px-2 py-0.5 rounded-full capitalize" style={{ background: color + "15", color }}>{urgency}</span>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">{reason}</p>
              <div className="flex gap-2 mt-3">
                <button className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white" style={{ background: "#228B22" }}>Accept</button>
                <button className="px-3 py-1.5 rounded-lg text-xs border border-border text-slate-600">Defer</button>
              </div>
            </div>
          ))}
        </div>

        <div className="order-1 lg:order-2">
          <p className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: "#228B22" }}>Smart Recommendations</p>
          <h2 className="text-3xl md:text-4xl font-bold text-slate-900 mb-5" style={{ fontFamily: "'Libre Baskerville', serif" }}>
            Your AI agronomist, always on call
          </h2>
          <p className="text-slate-600 leading-relaxed mb-6">
            Green Guardian watches weather, learns from your notes, and surfaces the right recommendation at the right time. Accept a recommendation and it's automatically scheduled on your calendar — with full instructions for your crew.
          </p>
          <ul className="space-y-3 mb-8">
            {[
              "Aerification, verticutting, and topdress timing suggestions",
              "Fungicide and chemical timing based on disease-pressure models",
              "Recommendations adapt to your specific grass types",
              "Learning engine improves from your notes over time",
            ].map(item => (
              <li key={item} className="flex items-start gap-2.5 text-sm text-slate-600">
                <Check size={15} className="mt-0.5 flex-shrink-0 text-green-600" /> {item}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

// ─── How it works ────────────────────────────────────────────────────────────
function HowItWorks() {
  const steps = [
    { n: "01", title: "Set up your course", desc: "Enter your grass types, course layout, staff roster, and annual budget. Takes about 10 minutes." },
    { n: "02", title: "Let AI monitor for you", desc: "Green Guardian watches live weather, compares it against your course conditions, and queues recommendations." },
    { n: "03", title: "Accept, adjust, and act", desc: "Confirm recommendations with one tap. Tasks go straight to your calendar and your crew gets notified." },
  ];

  return (
    <section id="how-it-works" className="py-24 px-5" style={{ background: "#0d2e0d" }}>
      <div className="max-w-5xl mx-auto text-center mb-14">
        <p className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: "#86efac" }}>Simple By Design</p>
        <h2 className="text-3xl md:text-4xl font-bold text-white mb-4" style={{ fontFamily: "'Libre Baskerville', serif" }}>
          Up and running in under 15 minutes
        </h2>
        <p className="text-white/60 text-lg max-w-xl mx-auto">
          No training required. No implementation consultant. Just sign up and start managing your course smarter.
        </p>
      </div>
      <div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-6">
        {steps.map(({ n, title, desc }) => (
          <div key={n} className="relative p-7 rounded-2xl" style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)" }}>
            <div className="text-5xl font-bold mb-4" style={{ fontFamily: "'Libre Baskerville', serif", color: "rgba(34,139,34,0.4)" }}>{n}</div>
            <h3 className="text-lg font-bold text-white mb-2">{title}</h3>
            <p className="text-white/60 text-sm leading-relaxed">{desc}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

// ─── Pricing ─────────────────────────────────────────────────────────────────
const PLANS = [
  {
    name: "Starter", price: 49, period: "month", highlight: false,
    desc: "For single-course superintendents who want to get organized.",
    features: ["Maintenance calendar", "Weather intelligence", "Disease & pest library", "Up to 3 staff members", "Monthly maintenance report"],
  },
  {
    name: "Pro", price: 149, period: "month", highlight: true,
    desc: "The full platform for serious agronomic management.",
    features: ["Everything in Starter", "AI smart recommendations", "Chemical prescriptions", "Unlimited staff scheduling", "Budget tracking", "Weekly email reports", "Grass type configuration"],
  },
  {
    name: "Enterprise", price: null, period: null, highlight: false,
    desc: "For management groups and multi-course operations.",
    features: ["Everything in Pro", "Multi-course dashboard", "Custom integrations", "Dedicated onboarding", "Priority support (4h SLA)", "Custom reporting"],
  },
];

function Pricing({ onEnterApp }: { onEnterApp: () => void }) {
  return (
    <section id="pricing" className="py-24 px-5 bg-white">
      <div className="max-w-5xl mx-auto">
        <div className="text-center mb-14">
          <p className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: "#228B22" }}>Simple Pricing</p>
          <h2 className="text-3xl md:text-4xl font-bold text-slate-900 mb-4" style={{ fontFamily: "'Libre Baskerville', serif" }}>
            One decision, no surprises
          </h2>
          <p className="text-slate-500 max-w-md mx-auto">All plans include a 30-day free trial. No credit card required to start.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-start">
          {PLANS.map(({ name, price, period, highlight, desc, features }) => (
            <div key={name} className={`rounded-2xl border p-7 flex flex-col ${highlight ? "shadow-xl relative" : ""}`}
              style={{
                borderColor: highlight ? "#228B22" : "var(--border)",
                background: highlight ? "#228B22" : "white",
              }}>
              {highlight && (
                <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full text-xs font-bold text-white" style={{ background: "#166534" }}>
                  Most Popular
                </div>
              )}
              <div className="mb-5">
                <h3 className={`font-bold text-lg mb-1 ${highlight ? "text-white" : "text-slate-900"}`}>{name}</h3>
                <p className={`text-sm ${highlight ? "text-white/70" : "text-slate-500"}`}>{desc}</p>
              </div>
              <div className="mb-6">
                {price !== null ? (
                  <div className="flex items-baseline gap-1">
                    <span className={`text-4xl font-bold ${highlight ? "text-white" : "text-slate-900"}`} style={{ fontFamily: "'Libre Baskerville', serif" }}>${price}</span>
                    <span className={`text-sm ${highlight ? "text-white/60" : "text-slate-400"}`}>/{period}</span>
                  </div>
                ) : (
                  <div className={`text-3xl font-bold ${highlight ? "text-white" : "text-slate-900"}`} style={{ fontFamily: "'Libre Baskerville', serif" }}>Custom</div>
                )}
              </div>
              <ul className="space-y-2.5 flex-1 mb-7">
                {features.map(f => (
                  <li key={f} className="flex items-start gap-2.5 text-sm">
                    <Check size={14} className={`mt-0.5 flex-shrink-0 ${highlight ? "text-green-200" : "text-green-600"}`} />
                    <span className={highlight ? "text-white/85" : "text-slate-600"}>{f}</span>
                  </li>
                ))}
              </ul>
              <button onClick={onEnterApp}
                className={`w-full py-3 rounded-xl text-sm font-semibold transition-all hover:opacity-90 ${highlight ? "bg-white text-green-800" : "text-white"}`}
                style={!highlight ? { background: "#228B22" } : {}}>
                {price !== null ? "Start Free Trial" : "Contact Sales"}
              </button>
            </div>
          ))}
        </div>

        <p className="text-center text-xs text-slate-400 mt-8">
          All prices in USD. Cancel anytime. Annual billing saves 20%.
        </p>
      </div>
    </section>
  );
}

// ─── FAQ ─────────────────────────────────────────────────────────────────────
const FAQS = [
  { q: "Is my weather data actually live?", a: "Yes. Green Guardian connects to Open-Meteo's free weather API which provides real-time conditions updated every 15 minutes, plus hourly and 7-day forecasts. Soil temperature is pulled from the nearest monitoring station." },
  { q: "Can I configure it for different grass types on different holes?", a: "Absolutely. You can set grass types per area (greens, fairways, rough, tees) and even specify different grass on front nine vs. back nine or individual holes. All recommendations and chemical prescriptions adjust accordingly." },
  { q: "How does staff access work?", a: "The superintendent has full admin access. Staff members log in with limited access and only see their assigned tasks, schedule, and any active notices. They cannot view budget data, prescriptions, or other admin features." },
  { q: "Do the AI recommendations replace my agronomic judgment?", a: "No — they're designed to inform it. Think of it as a second opinion that never sleeps. You review every recommendation and decide to accept, defer, or dismiss. The AI learns from what you accept and what you skip over time." },
  { q: "Can I generate and email reports to my club general manager?", a: "Yes. The Reports page lets you build a professional maintenance report, choose which sections to include, and email it directly from the app. You can also download as PDF or print." },
  { q: "Is there a mobile app?", a: "Green Guardian is a fully responsive web app that works on any device — phone, tablet, or desktop. It works in any browser without requiring an App Store download. A native iOS and Android app is on our roadmap for Q3 2026." },
];

function FAQ() {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <section id="faq" className="py-24 px-5" style={{ background: "#f8fafc" }}>
      <div className="max-w-2xl mx-auto">
        <div className="text-center mb-12">
          <p className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: "#228B22" }}>FAQ</p>
          <h2 className="text-3xl font-bold text-slate-900" style={{ fontFamily: "'Libre Baskerville', serif" }}>
            Common questions
          </h2>
        </div>
        <div className="space-y-2">
          {FAQS.map(({ q, a }, i) => (
            <div key={i} className="bg-white rounded-xl border border-border overflow-hidden">
              <button onClick={() => setOpen(open === i ? null : i)}
                className="w-full flex items-center justify-between px-5 py-4 text-left">
                <span className="font-semibold text-sm text-slate-800 pr-4">{q}</span>
                <div className={`flex-shrink-0 transition-transform ${open === i ? "rotate-180" : ""}`}>
                  <ChevronDown size={16} className="text-muted-foreground" />
                </div>
              </button>
              {open === i && (
                <div className="px-5 pb-5">
                  <p className="text-sm text-slate-600 leading-relaxed">{a}</p>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ─── Final CTA ───────────────────────────────────────────────────────────────
function FinalCTA({ onEnterApp }: { onEnterApp: () => void }) {
  return (
    <section className="relative py-28 px-5 overflow-hidden" style={{ background: "#228B22" }}>
      <div className="absolute inset-0 opacity-10">
        <img src="https://images.unsplash.com/photo-1535131749006-b7f58c99034b?w=1600&h=500&fit=crop&auto=format"
          alt="" className="w-full h-full object-cover" />
      </div>
      <div className="relative max-w-3xl mx-auto text-center">
        <h2 className="text-3xl md:text-5xl font-bold text-white mb-5" style={{ fontFamily: "'Libre Baskerville', serif" }}>
          Your course deserves smarter management.
        </h2>
        <p className="text-white/75 text-lg mb-10 leading-relaxed max-w-xl mx-auto">
          Join 500+ superintendents who've stopped guessing and started making data-driven decisions every single day.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <button onClick={onEnterApp}
            className="px-8 py-4 rounded-xl font-semibold text-base bg-white transition-all hover:opacity-90"
            style={{ color: "#228B22" }}>
            Start Your Free 30-Day Trial
          </button>
          <button onClick={onEnterApp}
            className="px-8 py-4 rounded-xl font-medium text-base border border-white/30 text-white hover:bg-white/10 transition-all">
            Schedule a Demo
          </button>
        </div>
        <p className="text-white/50 text-sm mt-5">No credit card required. Cancel anytime.</p>
      </div>
    </section>
  );
}

// ─── Footer ──────────────────────────────────────────────────────────────────
function Footer() {
  return (
    <footer style={{ background: "#0a1f0a" }} className="text-white/60 px-5 pt-16 pb-8">
      <div className="max-w-6xl mx-auto">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 mb-12">
          <div className="col-span-2 md:col-span-1">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: "#228B22" }}>
                <Leaf size={16} className="text-white" />
              </div>
              <span className="font-bold text-white" style={{ fontFamily: "'Libre Baskerville', serif" }}>Green Guardian AI</span>
            </div>
            <p className="text-sm leading-relaxed">Intelligent turf management for golf course superintendents.</p>
          </div>
          {[
            { label: "Product", links: ["Features", "Pricing", "Changelog", "Roadmap"] },
            { label: "Resources", links: ["Disease Library", "Grass Type Guide", "API Docs", "Blog"] },
            { label: "Company", links: ["About", "Careers", "Privacy Policy", "Terms of Service"] },
          ].map(({ label, links }) => (
            <div key={label}>
              <h4 className="text-white font-semibold text-sm mb-3">{label}</h4>
              <ul className="space-y-2">
                {links.map(l => <li key={l}><a href="#" className="text-sm hover:text-white transition-colors">{l}</a></li>)}
              </ul>
            </div>
          ))}
        </div>
        <div className="border-t border-white/10 pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <span>© 2026 Green Guardian AI. All rights reserved.</span>
          <div className="flex items-center gap-1.5">
            <Globe size={12} />
            <span>Weather data by Open-Meteo — free, no key required</span>
          </div>
        </div>
      </div>
    </footer>
  );
}

// ─── Main export ─────────────────────────────────────────────────────────────
export function LandingPage({ onEnterApp, onSignUp, onViewDemo }: LandingPageProps) {
  const goSignUp = onSignUp ?? onEnterApp;
  const goDemo = onViewDemo ?? onEnterApp;
  return (
    <div className="min-h-screen" style={{ fontFamily: "'Inter', sans-serif" }}>
      <Nav onEnterApp={onEnterApp} onSignUp={goSignUp} onViewDemo={goDemo} />
      <Hero onEnterApp={onEnterApp} onSignUp={goSignUp} onViewDemo={goDemo} />
      <TrustBar />
      <Features />
      <WeatherSpotlight onEnterApp={onEnterApp} />
      <RecsSpotlight onEnterApp={onEnterApp} />
      <HowItWorks />
      <Pricing onEnterApp={goSignUp} />
      <FAQ />
      <FinalCTA onEnterApp={goSignUp} />
      <Footer />
    </div>
  );
}
