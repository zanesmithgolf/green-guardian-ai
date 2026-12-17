import React, { useState } from "react";
import {
  CheckCircle2, Circle, Clock, MapPin, Leaf, Sun, CloudRain,
  ChevronDown, ChevronUp, User, Calendar, Check, AlertCircle,
} from "lucide-react";
import { useApp, Task } from "../App";
import { toast } from "sonner";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

function today() {
  const d = new Date();
  return d.toISOString().slice(0, 10);
}

function formatDate(iso: string) {
  const d = new Date(iso + "T12:00:00");
  return `${DAYS[d.getDay()]}, ${MONTHS[d.getMonth()]} ${d.getDate()}`;
}

const AREA_ICON: Record<string, string> = {
  greens: "🌿", fairways: "⛳", rough: "🌱", tees: "🟩", bunkers: "🏖", all: "📍",
};

const STATUS_CONFIG = {
  "pending":     { label: "To Do",        color: "#64748b", bg: "#f8fafc" },
  "in-progress": { label: "In Progress",  color: "#d97706", bg: "#fffbeb" },
  "completed":   { label: "Done",         color: "#16a34a", bg: "#f0fdf4" },
};

interface StaffDailyViewProps {
  staffName: string;
  courseName: string;
  onSignOut: () => void;
}

export function StaffDailyView({ staffName, courseName, onSignOut }: StaffDailyViewProps) {
  const { tasks, setTasks, weather, staff } = useApp();
  const [tab, setTab] = useState<"today" | "week">("today");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const todayStr = today();
  const staffMember = staff.find(s => s.name === staffName);

  // Tasks assigned to this staff member
  const myTasks = tasks.filter(t =>
    t.assignedTo?.some(name => (name ?? "").toLowerCase() === staffName.toLowerCase())
  );
  const todayTasks = myTasks.filter(t => t.date === todayStr);
  const weekTasks  = myTasks.filter(t => t.date >= todayStr && t.date <= addDays(todayStr, 6));

  function addDays(dateStr: string, n: number): string {
    const d = new Date(dateStr + "T12:00:00");
    d.setDate(d.getDate() + n);
    return d.toISOString().slice(0, 10);
  }

  const advanceStatus = (taskId: string) => {
    setTasks(prev => prev.map(t => {
      if (t.id !== taskId) return t;
      const next: Task["status"] =
        t.status === "pending" ? "in-progress" :
        t.status === "in-progress" ? "completed" : "completed";
      const label = next === "in-progress" ? "Started" : "Completed";
      toast.success(`${label}: ${t.title}`);
      return { ...t, status: next };
    }));
  };

  const completedToday = todayTasks.filter(t => t.status === "completed").length;
  const totalToday = todayTasks.length;

  const initials = staffName.split(" ").map(n => n[0]).join("").slice(0, 2).toUpperCase();
  const memberColor = staffMember?.color ?? "#228B22";

  const displayName = staffName.split(" ")[0];
  const hourNow = new Date().getHours();
  const greeting = hourNow < 12 ? "Good morning" : hourNow < 17 ? "Good afternoon" : "Good evening";

  return (
    <div className="min-h-screen bg-background" style={{ fontFamily: "'Inter', sans-serif" }}>
      {/* Top bar */}
      <header className="sticky top-0 z-20 bg-card border-b border-border">
        <div className="max-w-lg mx-auto px-4 py-3 flex items-center gap-3">
          <div className="w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold text-white flex-shrink-0"
            style={{ background: memberColor }}>
            {initials}
          </div>
          <div className="flex-1 min-w-0">
            <div className="font-bold text-sm leading-tight truncate" style={{ fontFamily: "'Libre Baskerville', serif" }}>
              Green Guardian
            </div>
            <div className="text-xs text-muted-foreground truncate">{courseName}</div>
          </div>
          <button onClick={onSignOut} className="text-xs text-muted-foreground hover:text-foreground px-2 py-1 rounded border border-border hover:bg-muted transition-colors">
            Sign out
          </button>
        </div>
      </header>

      <div className="max-w-lg mx-auto px-4 pt-5 pb-20">
        {/* Greeting */}
        <div className="mb-5">
          <h1 className="text-2xl font-bold" style={{ fontFamily: "'Libre Baskerville', serif" }}>
            {greeting}, {displayName}.
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {formatDate(todayStr)} · {courseName}
          </p>
        </div>

        {/* Today progress bar */}
        {totalToday > 0 && (
          <div className="bg-card rounded-2xl border border-border p-4 mb-5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-semibold">Today's Progress</span>
              <span className="text-sm font-bold tabular-nums" style={{ color: completedToday === totalToday ? "#16a34a" : "#228B22" }}>
                {completedToday} / {totalToday} done
              </span>
            </div>
            <div className="h-2.5 rounded-full overflow-hidden" style={{ background: "var(--muted)" }}>
              <div className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${totalToday > 0 ? (completedToday / totalToday) * 100 : 0}%`,
                  background: completedToday === totalToday ? "#16a34a" : "#228B22",
                }} />
            </div>
            {completedToday === totalToday && totalToday > 0 && (
              <p className="text-xs text-center mt-2 font-semibold" style={{ color: "#16a34a" }}>
                ✓ All tasks complete — great work!
              </p>
            )}
          </div>
        )}

        {/* Weather strip */}
        {weather.current && (
          <div className="flex items-center gap-3 px-4 py-2.5 rounded-xl border border-border bg-card mb-5 text-sm">
            <Sun size={16} style={{ color: "#f59e0b" }} />
            <span className="font-semibold">{weather.current.temp}°F</span>
            <span className="text-muted-foreground">·</span>
            <span className="text-muted-foreground">Wind {weather.current.windSpeed} mph</span>
            <span className="text-muted-foreground">·</span>
            {(weather.daily[0]?.rain ?? 0) > 50
              ? <span className="text-blue-600 font-medium flex items-center gap-1"><CloudRain size={13} /> {weather.daily[0].rain}% rain</span>
              : <span style={{ color: "#228B22" }} className="font-medium">Good conditions</span>}
          </div>
        )}

        {/* Tab selector */}
        <div className="flex gap-1 p-1 rounded-xl border border-border bg-card mb-5 w-fit">
          {([
            { id: "today" as const, label: `Today (${todayTasks.length})` },
            { id: "week"  as const, label: `This Week (${weekTasks.length})` },
          ]).map(t => (
            <button key={t.id} onClick={() => setTab(t.id)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${tab === t.id ? "text-white shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
              style={tab === t.id ? { background: "var(--primary)" } : {}}>
              {t.label}
            </button>
          ))}
        </div>

        {/* Task list */}
        {(() => {
          const display = tab === "today" ? todayTasks : weekTasks;
          if (display.length === 0) {
            return (
              <div className="text-center py-16 text-muted-foreground">
                <CheckCircle2 size={36} className="mx-auto mb-3 opacity-25" />
                <p className="font-medium">No tasks assigned {tab === "today" ? "today" : "this week"}.</p>
                <p className="text-sm mt-1 opacity-70">Check back later or contact your superintendent.</p>
              </div>
            );
          }

          const grouped = display.reduce((acc, t) => {
            const key = t.date;
            if (!acc[key]) acc[key] = [];
            acc[key].push(t);
            return acc;
          }, {} as Record<string, Task[]>);

          const sortedDates = Object.keys(grouped).sort();

          return (
            <div className="space-y-5">
              {sortedDates.map(date => (
                <div key={date}>
                  {tab === "week" && (
                    <div className="flex items-center gap-2 mb-2">
                      <Calendar size={12} className="text-muted-foreground" />
                      <span className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                        {date === todayStr ? "Today" : formatDate(date)}
                      </span>
                    </div>
                  )}
                  <div className="space-y-2.5">
                    {grouped[date].map(task => {
                      const sc = STATUS_CONFIG[task.status];
                      const isExpanded = expandedId === task.id;
                      const isDone = task.status === "completed";

                      return (
                        <div key={task.id}
                          className="bg-card rounded-2xl border overflow-hidden transition-all"
                          style={{ borderColor: isDone ? "#16a34a30" : task.priority === "high" ? "#dc262625" : "var(--border)" }}>

                          {/* Priority stripe */}
                          {task.priority === "high" && !isDone && (
                            <div className="h-1" style={{ background: "#dc2626" }} />
                          )}
                          {isDone && <div className="h-1" style={{ background: "#16a34a" }} />}

                          <div className="p-4">
                            <div className="flex items-start gap-3">
                              {/* Status icon */}
                              <button onClick={() => advanceStatus(task.id)}
                                className="mt-0.5 flex-shrink-0 hover:scale-110 transition-transform">
                                {isDone
                                  ? <CheckCircle2 size={22} style={{ color: "#16a34a" }} />
                                  : task.status === "in-progress"
                                    ? <Circle size={22} style={{ color: "#d97706", fill: "#fffbeb" }} />
                                    : <Circle size={22} className="text-muted-foreground" />}
                              </button>

                              <div className="flex-1 min-w-0">
                                <h3 className={`font-semibold text-sm leading-snug ${isDone ? "line-through text-muted-foreground" : ""}`}>
                                  {task.title}
                                </h3>
                                <div className="flex items-center gap-2 mt-1 flex-wrap">
                                  <span className="text-xs px-2 py-0.5 rounded-full font-medium"
                                    style={{ background: sc.bg, color: sc.color }}>
                                    {sc.label}
                                  </span>
                                  <span className="text-xs text-muted-foreground flex items-center gap-1">
                                    <MapPin size={9} /> {AREA_ICON[task.area]} {task.area.charAt(0).toUpperCase() + task.area.slice(1)}
                                  </span>
                                  {task.type === "chemical" && (
                                    <span className="text-xs font-semibold px-1.5 py-0.5 rounded" style={{ background: "#fef2f2", color: "#dc2626" }}>
                                      Chemical
                                    </span>
                                  )}
                                </div>
                              </div>

                              {task.notes && (
                                <button onClick={() => setExpandedId(isExpanded ? null : task.id)}
                                  className="p-1 text-muted-foreground flex-shrink-0">
                                  {isExpanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                                </button>
                              )}
                            </div>

                            {/* Notes expansion */}
                            {isExpanded && task.notes && (
                              <div className="mt-3 pt-3 border-t border-border">
                                <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">Instructions</div>
                                <p className="text-sm leading-relaxed text-slate-700">{task.notes}</p>
                              </div>
                            )}

                            {/* Action button */}
                            {!isDone && (
                              <button onClick={() => advanceStatus(task.id)}
                                className="mt-3 w-full flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-sm font-semibold transition-all hover:opacity-90"
                                style={task.status === "in-progress"
                                  ? { background: "#16a34a", color: "white" }
                                  : { background: "#228B22", color: "white" }}>
                                <Check size={14} />
                                {task.status === "pending" ? "Start Task" : "Mark Complete"}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          );
        })()}

        {/* Empty state for no assignments */}
        {myTasks.length === 0 && (
          <div className="text-center py-16 text-muted-foreground">
            <User size={40} className="mx-auto mb-3 opacity-20" />
            <p className="font-semibold">No tasks assigned to you yet.</p>
            <p className="text-sm mt-1 opacity-70">Your superintendent will assign tasks from the Staff page.</p>
          </div>
        )}
      </div>
    </div>
  );
}
