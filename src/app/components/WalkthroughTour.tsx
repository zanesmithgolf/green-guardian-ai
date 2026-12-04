import React, { useState } from "react";
import {
  LayoutDashboard, CalendarDays, CloudSun, Sparkles, FlaskConical,
  Users, FileText, Settings, X, ChevronRight, ChevronLeft,
  Leaf, Check, HelpCircle
} from "lucide-react";
import { Page } from "../App";

interface Step {
  page: Page | null;
  icon: React.FC<any>;
  iconColor: string;
  title: string;
  body: string;
  tip?: string;
}

const STEPS: Step[] = [
  {
    page: null,
    icon: Leaf,
    iconColor: "#228B22",
    title: "Welcome to Green Guardian AI",
    body: "Your intelligent turf management platform. This quick tour will walk you through each section of the app so you can get the most out of it from day one.",
    tip: "You can re-launch this tour anytime from the ? button in the sidebar.",
  },
  {
    page: "dashboard",
    icon: LayoutDashboard,
    iconColor: "#228B22",
    title: "Today’s Recommended Actions",
    body: "Start every morning here. Green Guardian prioritizes exactly what needs attention today from live weather, turf settings, maintenance history, and your Smart Notes. Schedule an action or mark it done in one click.",
    tip: "Related notes, including observations from the same season last year, appear beside the advice they can inform.",
  },
  {
    page: "dashboard",
    icon: Sparkles,
    iconColor: "#228B22",
    title: "Log Conditions Without Leaving the Dashboard",
    body: "Use Log Green Speed or Log Moisture / Humidity to save a reading, date, and optional field note. New readings immediately inform your course history and decision context.",
    tip: "The floating Smart Assist button keeps these logs available from every page.",
  },
  {
    page: "calendar",
    icon: CalendarDays,
    iconColor: "#2980b9",
    title: "Calendar — Schedule Everything",
    body: "Add and manage daily, weekly, and seasonal maintenance tasks. Assign one person, several team members, or a full crew, and keep recurring routines visible.",
    tip: "Tasks added from Today’s Recommended Actions appear here with instructions pre-filled.",
  },
  {
    page: "weather",
    icon: CloudSun,
    iconColor: "#0ea5e9",
    title: "Weather Intelligence — Live & Accurate",
    body: "Real-time conditions from Open-Meteo for your exact course location. Includes hourly and 7-day forecasts, a frost delay predictor with actual soil temperature, rain delay risk score, and live NWS thunderstorm alerts.",
    tip: "The Lightning & Storm Alerts panel pulls directly from the National Weather Service — the same data your local TV station uses.",
  },
  {
    page: "recommendations",
    icon: Sparkles,
    iconColor: "#7c3aed",
    title: "Recommendations — Your AI Agronomist",
    body: "The app continuously analyses live weather, your grass types, Stimpmeter target, play volume, and your maintenance history to generate specific, actionable recommendations. Accept one and it goes straight to your calendar.",
    tip: "Change your grass type or Stimp target in Settings and watch the recommendations update in real time.",
  },
  {
    page: "chemicals",
    icon: FlaskConical,
    iconColor: "#c0392b",
    title: "Chemicals — Prescriptions & Disease Library",
    body: "Log a turf problem (fungus, pest, weed) from the Disease & Pest Library and the app generates an exact product, rate, timing, and application method. The prescription is saved and a task is added to your calendar automatically.",
    tip: "The library includes Dollar Spot, Brown Patch, Pythium, Grubs, Crabgrass, Fairy Ring, and more — each with photos and conditions.",
  },
  {
    page: "staff",
    icon: Users,
    iconColor: "#b5870c",
    title: "Staff Scheduling — Manage Your Crew",
    body: "Build weekly schedules for each crew member, assign tasks, and send the full schedule by email or push notification. Staff log in with limited access and only see their own duties and course notices.",
    tip: "Add as many staff as you need. Admin accounts see everything; staff accounts only see their own schedule.",
  },
  {
    page: "reports",
    icon: FileText,
    iconColor: "#228B22",
    title: "Reports — Professional & Ready to Email",
    body: "Generate a maintenance report covering completed tasks, upcoming work, chemical applications, active notices, and budget summary. Choose your sections, set the date range, and email it directly to your GM or ownership.",
    tip: "Reports include your course name and superintendent info — ready to share with no extra formatting needed.",
  },
  {
    page: "settings",
    icon: Settings,
    iconColor: "#64748b",
    title: "Settings — Tune the App to Your Course",
    body: "Set your grass types for each area (greens, fairways, rough, tees), configure your Stimpmeter target and mowing height, set play volume, track your annual budget and expenses, and view a live estimated Stimp based on all current factors.",
    tip: "Every setting you change here updates your recommendations and Stimp estimate instantly — no save button needed.",
  },
  {
    page: "dashboard",
    icon: Check,
    iconColor: "#16a34a",
    title: "You're all set!",
    body: "Green Guardian AI is ready to help you manage The Legends at Chateau Elan more efficiently. Start by reviewing your first batch of smart recommendations, or add today's tasks to the calendar.",
    tip: "Questions? Use the ? button in the sidebar to re-run this tour at any time.",
  },
];

interface WalkthroughTourProps {
  onClose: () => void;
  onNavigate: (page: Page) => void;
}

export function WalkthroughTour({ onClose, onNavigate }: WalkthroughTourProps) {
  const [step, setStep] = useState(0);
  const current = STEPS[step];
  const isFirst = step === 0;
  const isLast = step === STEPS.length - 1;
  const Icon = current.icon;

  const advance = () => {
    if (isLast) { onClose(); return; }
    const next = STEPS[step + 1];
    if (next.page) onNavigate(next.page);
    setStep(s => s + 1);
  };

  const back = () => {
    if (isFirst) return;
    const prev = STEPS[step - 1];
    if (prev.page) onNavigate(prev.page);
    setStep(s => s - 1);
  };

  return (
    <>
      {/* Dim overlay — doesn't block the page, just darkens it */}
      <div className="fixed inset-0 z-40 pointer-events-none"
        style={{ background: "rgba(0,0,0,0.45)" }} />

      {/* Tour card — fixed bottom center on mobile, bottom-left on desktop */}
      <div className="fixed z-50 bottom-20 lg:bottom-6 left-0 right-0 lg:left-auto lg:right-auto lg:w-[420px]
        mx-4 lg:mx-0 lg:ml-64 pointer-events-auto"
        style={{ maxWidth: "calc(100vw - 2rem)" }}>

        <div className="bg-white rounded-2xl shadow-2xl border border-border overflow-hidden">
          {/* Progress bar */}
          <div className="h-1 w-full" style={{ background: "#e2e8f0" }}>
            <div className="h-full transition-all duration-500 rounded-full"
              style={{ width: `${((step + 1) / STEPS.length) * 100}%`, background: "#228B22" }} />
          </div>

          <div className="p-5">
            {/* Header */}
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                  style={{ background: current.iconColor + "15" }}>
                  <Icon size={20} style={{ color: current.iconColor }} />
                </div>
                <div>
                  <div className="text-xs font-semibold text-muted-foreground">
                    Step {step + 1} of {STEPS.length}
                  </div>
                  <h3 className="font-bold text-slate-900 leading-tight" style={{ fontFamily: "'Libre Baskerville', serif" }}>
                    {current.title}
                  </h3>
                </div>
              </div>
              <button onClick={onClose} className="text-slate-400 hover:text-slate-600 transition-colors flex-shrink-0 ml-2">
                <X size={18} />
              </button>
            </div>

            {/* Body */}
            <p className="text-sm text-slate-600 leading-relaxed mb-3">{current.body}</p>

            {/* Tip */}
            {current.tip && (
              <div className="flex items-start gap-2 p-2.5 rounded-lg text-xs text-slate-500 mb-4"
                style={{ background: "#f8fafc" }}>
                <span className="text-base leading-none mt-0.5">💡</span>
                <span>{current.tip}</span>
              </div>
            )}

            {/* Navigation */}
            <div className="flex items-center justify-between">
              <button onClick={onClose}
                className="text-xs text-slate-400 hover:text-slate-600 transition-colors">
                Skip tour
              </button>

              {/* Step dots */}
              <div className="flex gap-1">
                {STEPS.map((_, i) => (
                  <div key={i} className="rounded-full transition-all duration-300"
                    style={{
                      width: i === step ? 16 : 6,
                      height: 6,
                      background: i === step ? "#228B22" : i < step ? "#228B2260" : "#e2e8f0",
                    }} />
                ))}
              </div>

              <div className="flex gap-2">
                {!isFirst && (
                  <button onClick={back}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium border border-border hover:bg-slate-50 transition-colors">
                    <ChevronLeft size={13} /> Back
                  </button>
                )}
                <button onClick={advance}
                  className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold text-white transition-opacity hover:opacity-90"
                  style={{ background: "#228B22" }}>
                  {isLast ? "Get Started" : "Next"}
                  {!isLast && <ChevronRight size={13} />}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

// ── Persistent help button ────────────────────────────────────────────────────
export function TourHelpButton({ onClick }: { onClick: () => void }) {
  return (
    <button onClick={onClick}
      className="flex items-center gap-2 w-full px-5 py-2 text-xs opacity-50 hover:opacity-80 transition-opacity text-left"
      style={{ color: "var(--sidebar-foreground)" }}>
      <HelpCircle size={13} /> Take the tour
    </button>
  );
}
