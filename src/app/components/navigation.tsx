import React, { useState } from 'react';
import { 
  Home, 
  LayoutDashboard, 
  CloudSun, 
  FlaskConical, 
  Settings, 
  Menu, 
  X, 
  User,
  Bell,
  CalendarCheck,
  Zap
} from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export type Page = 'home' | 'dashboard' | 'smart' | 'tasks' | 'forecasts' | 'chemicals' | 'settings';

interface NavigationProps {
  activePage: Page;
  setActivePage: (page: Page) => void;
  isScrolled: boolean;
}

export const Navigation = ({ activePage, setActivePage, isScrolled }: NavigationProps) => {
  const [isOpen, setIsOpen] = useState(false);

  const navItems = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'smart', label: 'Smart AI', icon: Zap },
    { id: 'tasks', label: 'Tasks', icon: CalendarCheck },
    { id: 'forecasts', label: 'Forecasts', icon: CloudSun },
    { id: 'chemicals', label: 'Chemicals', icon: FlaskConical },
    { id: 'settings', label: 'Settings', icon: Settings },
  ] as const;

  return (
    <nav
      className={cn(
        "fixed top-0 left-0 right-0 z-[100] transition-all duration-300 px-4 md:px-8 py-4",
        "bg-white/98 backdrop-blur-xl shadow-lg border-b",
        isScrolled ? "border-slate-200 shadow-xl" : "border-slate-200/50"
      )}
    >
      <div className="max-w-7xl mx-auto flex items-center justify-between">
        {/* Logo */}
        <div 
          className="flex items-center gap-2 cursor-pointer group"
          onClick={() => setActivePage('home')}
        >
          <div className="w-10 h-10 bg-[#228B22] rounded-lg flex items-center justify-center text-white transform group-hover:rotate-12 transition-transform">
            <svg 
              viewBox="0 0 24 24" 
              fill="none" 
              stroke="currentColor" 
              strokeWidth="2.5" 
              strokeLinecap="round" 
              strokeLinejoin="round" 
              className="w-6 h-6"
            >
              <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" />
              <line x1="4" y1="22" x2="4" y2="15" />
            </svg>
          </div>
          <span className="text-xl font-bold tracking-tight text-[#228B22]">
            Green Guardian
          </span>
        </div>

        {/* Desktop Nav */}
        <div className="hidden md:flex items-center gap-1">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => setActivePage(item.id)}
              className={cn(
                "px-4 py-2 rounded-full text-sm font-medium transition-colors flex items-center gap-2",
                activePage === item.id
                  ? "bg-[#228B22] text-white"
                  : "text-slate-600 hover:bg-slate-100"
              )}
            >
              <item.icon className="w-4 h-4" />
              {item.label}
            </button>
          ))}
          
          <div className="ml-4 pl-4 border-l border-slate-200 flex items-center gap-3">
            <button className="p-2 rounded-full transition-colors relative text-slate-600 hover:bg-slate-100">
              <Bell className="w-5 h-5" />
              <span className="absolute top-2 right-2 w-2 h-2 bg-red-500 rounded-full border-2 border-white"></span>
            </button>
            <button className="flex items-center gap-2 p-1 pr-3 rounded-full border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors">
              <div className="w-8 h-8 rounded-full bg-[#90EE90] flex items-center justify-center text-[#228B22]">
                <User className="w-5 h-5" />
              </div>
              <span className="text-sm font-medium">Supt. Mike</span>
            </button>
          </div>
        </div>

        {/* Mobile Toggle */}
        <button 
          className="md:hidden p-2 rounded-lg text-slate-600"
          onClick={() => setIsOpen(!isOpen)}
        >
          {isOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {/* Mobile Menu */}
      {isOpen && (
        <div className="md:hidden absolute top-full left-0 right-0 bg-white/98 backdrop-blur-xl border-t border-slate-200 shadow-2xl p-4 flex flex-col gap-2 max-h-[calc(100vh-72px)] overflow-y-auto">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => {
                setActivePage(item.id);
                setIsOpen(false);
              }}
              className={cn(
                "p-3 rounded-xl text-base font-medium flex items-center gap-3 transition-colors",
                activePage === item.id
                  ? "bg-[#228B22] text-white"
                  : "text-slate-600 hover:bg-slate-50"
              )}
            >
              <item.icon className="w-5 h-5" />
              {item.label}
            </button>
          ))}
          <div className="pt-2 mt-2 border-t border-slate-100">
            <button className="w-full p-3 rounded-xl text-slate-600 flex items-center gap-3">
              <User className="w-5 h-5" />
              My Profile
            </button>
          </div>
        </div>
      )}
    </nav>
  );
};