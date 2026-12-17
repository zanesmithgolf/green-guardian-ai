import React, { useState, useMemo } from "react";
import { ChevronLeft, ChevronRight, Plus, X, CheckCircle2, Circle, Clock, Bell, Trash2, Trophy, Users, Sparkles, RefreshCw, StickyNote } from "lucide-react";
import { useApp, Task, Notice, CourseEvent } from "../App";
import { computeRecommendations } from "../utils/recommendations";
import { findRelatedNotes } from "../utils/smartNotes";
import { toast } from "sonner";
import { Checkbox } from "../components/ui/checkbox";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];

const TASK_TYPE_COLORS: Record<string, string> = {
  daily: "#1c4428", weekly: "#2980b9", seasonal: "#8e44ad", chemical: "#c0392b", special: "#b5870c",
};

const AREA_LABELS: Record<string, string> = {
  greens: "Greens", fairways: "Fairways", rough: "Rough",
  tees: "Tees", bunkers: "Bunkers", all: "All Areas",
};

const RECURRENCE_LABELS: Record<string, string> = {
  daily: "Daily", weekly: "Weekly", biweekly: "Every 2 weeks", monthly: "Monthly", none: "One-time",
};

function getDaysInMonth(year: number, month: number) { return new Date(year, month + 1, 0).getDate(); }
function getStartDay(year: number, month: number) { return new Date(year, month, 1).getDay(); }
function formatDate(year: number, month: number, day: number) {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

interface TaskFormData {
  title: string; type: Task["type"]; area: Task["area"];
  assignedTo: string[]; notes: string; priority: Task["priority"];
  recurrence: Task["recurrence"];
  maintenanceType: NonNullable<Task["maintenanceType"]>;
}

const defaultForm: TaskFormData = {
  title: "", type: "daily", area: "greens", assignedTo: [], notes: "", priority: "medium", recurrence: "none", maintenanceType: "mowing",
};

export function CalendarPage() {
  const { tasks, setTasks, notices, setNotices, staff, events, setEvents, grassConfig, courseSettings, weather, weeklyRounds, smartNotes, setSmartNotes, moistureLogs, greenSpeedLogs, annualBudget, budgetEntries } = useApp();
  const today = new Date();
  const todayStr = today.toISOString().slice(0, 10);

  const [year, setYear]               = useState(today.getFullYear());
  const [month, setMonth]             = useState(today.getMonth());
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [showNoticeModal, setShowNoticeModal] = useState(false);
  const [showEventModal, setShowEventModal] = useState(false);
  const [form, setForm]               = useState<TaskFormData>(defaultForm);
  const [noticeText, setNoticeText]   = useState("");
  const [noticeType, setNoticeType]   = useState<Notice["type"]>("general");
  const [eventForm, setEventForm]     = useState({ title: "", golferCount: "", type: "event" as CourseEvent["type"], notes: "" });
  const [noteTask, setNoteTask]       = useState<Task | null>(null);
  const [taskNote, setTaskNote]       = useState("");

  const daysInMonth = getDaysInMonth(year, month);
  const startDay = getStartDay(year, month);

  const prevMonth = () => { if (month === 0) { setMonth(11); setYear(y => y - 1); } else setMonth(m => m - 1); };
  const nextMonth = () => { if (month === 11) { setMonth(0); setYear(y => y + 1); } else setMonth(m => m + 1); };

  const addTask = () => {
    if (!form.title.trim()) return;
    const newTask: Task = {
      id: `t${Date.now()}`, title: form.title, date: selectedDate,
      type: form.type, area: form.area,
      assignedTo: form.assignedTo,
      status: "pending", notes: form.notes, priority: form.priority,
      recurrence: form.recurrence,
      maintenanceType: form.maintenanceType,
    };
    setTasks(prev => [...prev, newTask]);
    setForm(defaultForm);
    setShowTaskModal(false);
    toast.success(`Task added — ${form.title}`, { description: `${selectedDate} · ${form.area}` });
  };

  const addNotice = () => {
    if (!noticeText.trim()) return;
    setNotices(prev => [...prev, { id: `n${Date.now()}`, text: noticeText, type: noticeType, active: true }]);
    setNoticeText(""); setShowNoticeModal(false);
  };

  const addEvent = () => {
    if (!eventForm.title.trim()) return;
    setEvents(prev => [...prev, {
      id: `ev${Date.now()}`, title: eventForm.title, date: selectedDate,
      golferCount: parseInt(eventForm.golferCount) || 0,
      type: eventForm.type, notes: eventForm.notes,
    }]);
    setEventForm({ title: "", golferCount: "", type: "event", notes: "" });
    setShowEventModal(false);
  };

  const toggleTaskStatus = (id: string) => {
    setTasks(prev => prev.map(t => {
      if (t.id !== id) return t;
      const next: Task["status"] = t.status === "pending" ? "in-progress" : t.status === "in-progress" ? "completed" : "pending";
      return { ...t, status: next };
    }));
  };

  const deleteTask = (id: string) => setTasks(prev => prev.filter(t => t.id !== id));
  const deleteEvent = (id: string) => setEvents(prev => prev.filter(e => e.id !== id));

  const toggleAssignee = (name: string) => {
    setForm(current => ({
      ...current,
      assignedTo: (current.assignedTo ?? []).includes(name)
        ? current.assignedTo.filter(person => person !== name)
        : [...current.assignedTo, name],
    }));
  };

  const saveTaskNote = () => {
    if (!noteTask || !taskNote.trim()) return;
    setSmartNotes(prev => [{
      id: `sn${Date.now()}`, content: taskNote.trim(), date: todayStr,
      category: noteTask.type === "chemical" ? "spray" : "maintenance",
      tags: noteTask.title.toLowerCase().split(/\s+/).filter(word => word.length > 4).slice(0, 4),
      area: noteTask.area, influencesRecs: true,
    }, ...prev]);
    toast.success("Smart Note added to task", { description: noteTask.title });
    setTaskNote("");
    setNoteTask(null);
  };

  const selectedTasks = tasks.filter(t => t.date === selectedDate);
  const selectedEvents = events.filter(e => e.date === selectedDate);
  const recurringTasks = tasks.filter(task => task.recurrence && task.recurrence !== "none");

  const calendarCells: (number | null)[] = [];
  for (let i = 0; i < startDay; i++) calendarCells.push(null);
  for (let d = 1; d <= daysInMonth; d++) calendarCells.push(d);
  while (calendarCells.length % 7 !== 0) calendarCells.push(null);

  // Smart suggestions from recommendations engine
  const allRecs = useMemo(() =>
    computeRecommendations(grassConfig, weather, courseSettings, tasks, events, weeklyRounds, {
      smartNotes, moistureLogs, greenSpeedLogs, staffCount: staff.length, annualBudget,
      budgetSpent: budgetEntries.reduce((sum, entry) => sum + entry.amount, 0),
    }),
    [grassConfig, weather, courseSettings, tasks, events, weeklyRounds, smartNotes, moistureLogs, greenSpeedLogs, staff.length, annualBudget, budgetEntries]
  );
  const suggestions = allRecs.filter(r => r.urgency !== "upcoming").slice(0, 4);

  const addSuggestionAsTask = (rec: typeof allRecs[0]) => {
    const newTask: Task = {
      id: `t${Date.now()}`, title: rec.title, date: rec.suggestedDate,
      type: rec.taskType, area: rec.area === "all" ? "all" : rec.area,
      assignedTo: [], status: "pending", notes: rec.detail,
      priority: rec.taskPriority,
    };
    setTasks(prev => [...prev, newTask]);
    setSelectedDate(rec.suggestedDate);
    toast.success(`"${rec.title}" added to calendar`, { description: rec.suggestedDate });
  };

  const urgencyColor: Record<string, string> = { urgent: "#dc2626", recommended: "#f59e0b", upcoming: "#2980b9" };

  return (
    <div className="max-w-6xl mx-auto px-4 py-6 pb-28 lg:pb-8">
      <div className="flex items-center justify-between mb-5 flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold" style={{ fontFamily: "'Libre Baskerville', serif" }}>Maintenance Calendar</h1>
          <p className="text-muted-foreground text-sm mt-0.5">Schedule tasks, routines, and course events</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button onClick={() => setShowNoticeModal(true)}
            className="flex items-center gap-1.5 px-3 py-2.5 rounded-lg text-sm font-medium border border-border bg-card hover:bg-muted transition-colors">
            <Bell size={14} /> Notice
          </button>
          <button onClick={() => setShowEventModal(true)}
            className="flex items-center gap-1.5 px-3 py-2.5 rounded-lg text-sm font-medium border transition-colors"
            style={{ color: "#d97706", borderColor: "#d9770640", background: "#d9770608" }}>
            <Trophy size={14} /> Event
          </button>
          <button onClick={() => setShowTaskModal(true)}
            className="flex items-center gap-1.5 px-3 py-2.5 rounded-lg text-sm font-medium text-white"
            style={{ background: "var(--primary)" }}>
            <Plus size={14} /> Add Task
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Calendar grid */}
        <div className="lg:col-span-2 bg-card rounded-xl border border-border p-4">
          <div className="flex items-center justify-between mb-4">
            <button onClick={prevMonth} className="p-2 rounded-lg hover:bg-muted"><ChevronLeft size={16} /></button>
            <h2 className="text-base font-bold" style={{ fontFamily: "'Libre Baskerville', serif" }}>{MONTHS[month]} {year}</h2>
            <button onClick={nextMonth} className="p-2 rounded-lg hover:bg-muted"><ChevronRight size={16} /></button>
          </div>

          <div className="grid grid-cols-7 mb-1">
            {DAYS.map(d => <div key={d} className="text-center text-xs font-semibold text-muted-foreground py-1">{d}</div>)}
          </div>

          <div className="grid grid-cols-7 gap-0.5">
            {calendarCells.map((day, i) => {
              if (day === null) return <div key={`e${i}`} />;
              const dateStr = formatDate(year, month, day);
              const dayTasks = tasks.filter(t => t.date === dateStr);
              const dayEvents = events.filter(e => e.date === dateStr);
              const isToday = dateStr === todayStr;
              const isSelected = dateStr === selectedDate;
              const hasEvent = dayEvents.length > 0;
              const hasSuggestion = suggestions.some(s => s.suggestedDate === dateStr);

              return (
                <button key={dateStr} onClick={() => setSelectedDate(dateStr)}
                  className={`relative min-h-[52px] p-1 rounded-lg text-left transition-all border ${isSelected ? "ring-2 ring-primary" : "border-transparent"}`}
                  style={{
                    background: hasEvent ? "#d9770608" : hasSuggestion && !isSelected ? "#228B2208" : "transparent",
                    borderColor: isSelected ? "var(--primary)" : hasEvent ? "#d97706" : "transparent",
                  }}>
                  <span className={`text-xs leading-none block ${isToday ? "w-5 h-5 rounded-full flex items-center justify-center text-white text-xs font-bold" : ""}`}
                    style={isToday ? { background: "var(--primary)" } : {}}>
                    {day}
                  </span>
                  {hasEvent && <div className="text-[8px] font-bold truncate mt-0.5" style={{ color: "#d97706" }}>🏌️ {dayEvents[0].title.slice(0, 8)}</div>}
                  {hasSuggestion && !hasEvent && <div className="text-[8px] font-medium mt-0.5" style={{ color: "#228B22" }}>✨ suggested</div>}
                  <div className="flex flex-wrap gap-0.5 mt-0.5">
                    {dayTasks.slice(0, 3).map(t => (
                      <div key={t.id} className="w-1.5 h-1.5 rounded-full" style={{ background: TASK_TYPE_COLORS[t.type] }} />
                    ))}
                    {dayTasks.length > 3 && <span className="text-[9px] text-muted-foreground">+{dayTasks.length - 3}</span>}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-3 mt-4 pt-3 border-t border-border">
            {Object.entries(TASK_TYPE_COLORS).map(([type, color]) => (
              <div key={type} className="flex items-center gap-1.5">
                <div className="w-2 h-2 rounded-full" style={{ background: color }} />
                <span className="text-xs text-muted-foreground capitalize">{type}</span>
              </div>
            ))}
            <div className="flex items-center gap-1.5">
              <div className="text-[10px]">✨</div>
              <span className="text-xs text-muted-foreground">AI suggested</span>
            </div>
          </div>
        </div>

        {/* Right panel */}
        <div className="flex flex-col gap-4">
          {/* Selected day */}
          <div className="bg-card rounded-xl border border-border p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-bold text-sm" style={{ fontFamily: "'Libre Baskerville', serif" }}>
                {new Date(selectedDate + "T12:00:00").toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
              </h3>
              <button onClick={() => setShowTaskModal(true)} className="p-1.5 rounded-lg hover:bg-muted">
                <Plus size={14} />
              </button>
            </div>

            {selectedEvents.map(ev => (
              <div key={ev.id} className="flex items-start gap-2 p-2.5 rounded-lg mb-2 border"
                style={{ background: "#d9770608", borderColor: "#d9770640" }}>
                <Trophy size={13} className="mt-0.5 flex-shrink-0" style={{ color: "#d97706" }} />
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-bold capitalize" style={{ color: "#d97706" }}>{ev.type}: {ev.title}</div>
                  {ev.golferCount > 0 && <div className="text-[10px] text-muted-foreground flex items-center gap-1"><Users size={9} /> {ev.golferCount} golfers</div>}
                </div>
                <button onClick={() => deleteEvent(ev.id)} className="text-muted-foreground hover:text-red-500"><Trash2 size={11} /></button>
              </div>
            ))}

            {selectedTasks.length === 0 && selectedEvents.length === 0
              ? <p className="text-sm text-muted-foreground py-3 text-center">No tasks — click + to add one.</p>
              : <div className="space-y-1.5">
                {selectedTasks.map(task => (
                  <div key={task.id} className="p-2.5 rounded-lg border border-border">
                    <div className="flex items-start gap-2">
                      <button onClick={() => toggleTaskStatus(task.id)} className="mt-0.5 flex-shrink-0 p-0.5">
                        {task.status === "completed"
                          ? <CheckCircle2 size={14} style={{ color: "#16a34a" }} />
                          : task.status === "in-progress"
                          ? <Clock size={14} style={{ color: "#b5870c" }} />
                          : <Circle size={14} className="text-muted-foreground" />}
                      </button>
                      <div className="flex-1 min-w-0">
                        <div className={`text-xs font-medium ${task.status === "completed" ? "line-through text-muted-foreground" : ""}`}>{task.title}</div>
                        <div className="flex items-center gap-1 mt-0.5 flex-wrap">
                          <div className="w-1.5 h-1.5 rounded-full" style={{ background: TASK_TYPE_COLORS[task.type] }} />
                          <span className="text-[10px] text-muted-foreground">{AREA_LABELS[task.area]}</span>
                          {task.maintenanceType && <span className="text-[10px] text-muted-foreground capitalize">· {task.maintenanceType}</span>}
                          {task.assignedTo.length > 0 && <span className="text-[10px] text-muted-foreground">· {task.assignedTo.join(", ")}</span>}
                          {task.recurrence && task.recurrence !== "none" && (
                            <span className="text-[10px] flex items-center gap-0.5" style={{ color: "#228B22" }}>
                              <RefreshCw size={8} /> Repeats {RECURRENCE_LABELS[task.recurrence]}
                            </span>
                          )}
                        </div>
                        {task.notes && <p className="text-[10px] text-muted-foreground mt-1 italic line-clamp-1">{task.notes}</p>}
                        {findRelatedNotes(smartNotes, `${task.title} ${task.notes}`, task.area, 1)[0] && (
                          <p className="text-[10px] text-muted-foreground mt-1 line-clamp-1">
                            Past note: {findRelatedNotes(smartNotes, `${task.title} ${task.notes}`, task.area, 1)[0].content}
                          </p>
                        )}
                        <button onClick={() => setNoteTask(task)} className="text-[10px] font-medium text-primary mt-1 flex items-center gap-1">
                          <StickyNote size={9} /> Add Smart Note
                        </button>
                      </div>
                      <button onClick={() => deleteTask(task.id)} className="text-muted-foreground hover:text-red-500"><Trash2 size={11} /></button>
                    </div>
                  </div>
                ))}
              </div>}
          </div>

          {recurringTasks.length > 0 && (
            <div className="bg-card rounded-xl border border-border p-4">
              <div className="flex items-center gap-2 mb-3">
                <RefreshCw size={14} className="text-primary" />
                <h3 className="font-bold text-sm">Recurring Routines</h3>
              </div>
              <div className="space-y-2">
                {recurringTasks.slice(0, 5).map(task => (
                  <div key={task.id} className="flex items-start justify-between gap-3 rounded-lg bg-muted p-2.5">
                    <div>
                      <div className="text-xs font-semibold">{task.title}</div>
                      <div className="text-[10px] text-muted-foreground mt-0.5">
                        {AREA_LABELS[task.area]} · {task.assignedTo.join(", ") || "Unassigned"}
                      </div>
                    </div>
                    <span className="text-[10px] font-semibold text-primary whitespace-nowrap">
                      {RECURRENCE_LABELS[task.recurrence!]}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Smart Suggestions panel */}
          {suggestions.length > 0 && (
            <div className="bg-card rounded-xl border border-border p-4">
              <div className="flex items-center gap-2 mb-3">
                <Sparkles size={14} style={{ color: "#228B22" }} />
                <h3 className="font-bold text-sm" style={{ fontFamily: "'Libre Baskerville', serif" }}>AI Suggestions</h3>
              </div>
              <div className="space-y-2">
                {suggestions.map(rec => {
                  const color = urgencyColor[rec.urgency];
                  const alreadyAdded = tasks.some(t => t.title === rec.title && t.date === rec.suggestedDate);
                  return (
                    <div key={rec.id} className="p-2.5 rounded-lg border" style={{ borderColor: color + "30", background: color + "06" }}>
                      <div className="flex items-start gap-2">
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-semibold leading-tight">{rec.title}</div>
                          <div className="text-[10px] text-muted-foreground mt-0.5 line-clamp-1">{rec.reason}</div>
                          <div className="text-[10px] mt-0.5" style={{ color: "var(--muted-foreground)" }}>
                            Best date: {new Date(rec.suggestedDate + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                          </div>
                        </div>
                        <button
                          onClick={() => !alreadyAdded && addSuggestionAsTask(rec)}
                          disabled={alreadyAdded}
                          className="text-xs px-2 py-1.5 rounded-lg font-semibold flex-shrink-0 transition-all"
                          style={alreadyAdded
                            ? { background: "#16a34a15", color: "#16a34a" }
                            : { background: color + "15", color }}>
                          {alreadyAdded ? "✓ Added" : "+ Add"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
              <p className="text-[10px] text-muted-foreground mt-2 italic">Powered by live weather + course settings</p>
            </div>
          )}

          {/* Notices board */}
          <div className="bg-card rounded-xl border border-border p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-bold text-sm" style={{ fontFamily: "'Libre Baskerville', serif" }}>Notice Board</h3>
              <button onClick={() => setShowNoticeModal(true)} className="p-1.5 rounded-lg hover:bg-muted"><Plus size={14} /></button>
            </div>
            <div className="space-y-1.5">
              {notices.filter(n => n.active).map(n => (
                <div key={n.id} className="flex items-start gap-2 p-2 rounded-lg" style={{ background: "var(--muted)" }}>
                  <span className="text-sm">{n.type === "cart" ? "🚗" : n.type === "warning" ? "⚠️" : "📋"}</span>
                  <p className="text-xs flex-1">{n.text}</p>
                  <button onClick={() => setNotices(prev => prev.map(x => x.id === n.id ? { ...x, active: false } : x))}
                    className="text-muted-foreground hover:text-foreground text-xs flex-shrink-0">✕</button>
                </div>
              ))}
              {notices.filter(n => n.active).length === 0 && <p className="text-xs text-muted-foreground">No active notices.</p>}
            </div>
          </div>
        </div>
      </div>

      {/* Add Task Modal */}
      {showTaskModal && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-end sm:items-center justify-center p-4">
          <div className="bg-card rounded-2xl border border-border w-full max-w-md p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold" style={{ fontFamily: "'Libre Baskerville', serif" }}>Add Task</h3>
              <button onClick={() => setShowTaskModal(false)}><X size={18} /></button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Task Title</label>
                <input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
                  placeholder='e.g. Mow greens — 7/32"'
                  className="w-full mt-1 px-3 py-2.5 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Maintenance Type</label>
                  <select value={form.maintenanceType} onChange={e => setForm(f => ({ ...f, maintenanceType: e.target.value as NonNullable<Task["maintenanceType"]> }))}
                    className="w-full mt-1 px-3 py-2.5 rounded-lg border border-border bg-background text-sm focus:outline-none">
                    <option value="mowing">Mowing</option>
                    <option value="aerification">Aerification</option>
                    <option value="verticutting">Verticutting</option>
                    <option value="chemical">Chemical Application</option>
                    <option value="fertilizer">Fertilizer</option>
                    <option value="irrigation">Irrigation</option>
                    <option value="other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Area</label>
                  <select value={form.area} onChange={e => setForm(f => ({ ...f, area: e.target.value as Task["area"] }))}
                    className="w-full mt-1 px-3 py-2.5 rounded-lg border border-border bg-background text-sm focus:outline-none">
                    {Object.entries(AREA_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Recurrence</label>
                  <select value={form.recurrence} onChange={e => setForm(f => ({ ...f, recurrence: e.target.value as Task["recurrence"] }))}
                    className="w-full mt-1 px-3 py-2.5 rounded-lg border border-border bg-background text-sm focus:outline-none">
                    {Object.entries(RECURRENCE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Priority</label>
                  <select value={form.priority} onChange={e => setForm(f => ({ ...f, priority: e.target.value as Task["priority"] }))}
                    className="w-full mt-1 px-3 py-2.5 rounded-lg border border-border bg-background text-sm focus:outline-none">
                    <option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Assign Team Members or Crew</label>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  <button
                    type="button"
                    onClick={() => setForm(current => ({ ...current, assignedTo: staff.filter(member => member.access === "staff").map(member => member.name) }))}
                    className="px-2.5 py-1.5 rounded-lg border border-border bg-muted text-xs font-medium">
                    Full crew
                  </button>
                  <button
                    type="button"
                    onClick={() => setForm(current => ({ ...current, assignedTo: staff.filter(member => /spray|irrigation/i.test(member.role)).map(member => member.name) }))}
                    className="px-2.5 py-1.5 rounded-lg border border-border bg-muted text-xs font-medium">
                    Specialty crew
                  </button>
                  <button
                    type="button"
                    onClick={() => setForm(current => ({ ...current, assignedTo: [] }))}
                    className="px-2.5 py-1.5 rounded-lg border border-border bg-muted text-xs font-medium">
                    Clear
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2">
                  {staff.map(member => (
                    <label key={member.id} className="flex items-center gap-2 rounded-lg border border-border p-2 text-sm">
                      <Checkbox
                        checked={(form.assignedTo ?? []).includes(member.name)}
                        onCheckedChange={() => toggleAssignee(member.name)}
                      />
                      <span>
                        <span className="font-medium">{member.name}</span>
                        <span className="block text-xs text-muted-foreground">{member.role}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Notes / Instructions</label>
                <textarea value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
                  rows={2} placeholder="Optional instructions for staff..."
                  className="w-full mt-1 px-3 py-2 rounded-lg border border-border bg-background text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary/30" />
              </div>
              <div className="text-xs text-muted-foreground bg-muted px-3 py-2 rounded-lg">
                Scheduling for: <strong>{new Date(selectedDate + "T12:00:00").toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}</strong>
                {form.recurrence && form.recurrence !== "none" && <> · <span style={{ color: "#228B22" }}>Repeats {RECURRENCE_LABELS[form.recurrence]?.toLowerCase()}</span></>}
              </div>
            </div>
            <div className="flex gap-2 mt-4">
              <button onClick={() => setShowTaskModal(false)} className="flex-1 py-2.5 rounded-lg border border-border text-sm hover:bg-muted">Cancel</button>
              <button onClick={addTask} className="flex-1 py-2.5 rounded-lg text-sm font-semibold text-white" style={{ background: "var(--primary)" }}>Add Task</button>
            </div>
          </div>
        </div>
      )}

      {noteTask && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-end sm:items-center justify-center p-4">
          <div className="bg-card rounded-2xl border border-border w-full max-w-sm p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-bold">Add Smart Note</h3>
                <p className="text-xs text-muted-foreground mt-1">{noteTask.title}</p>
              </div>
              <button onClick={() => setNoteTask(null)}><X size={18} /></button>
            </div>
            <textarea
              value={taskNote}
              onChange={event => setTaskNote(event.target.value)}
              rows={4}
              placeholder="What did the crew observe or change?"
              className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
            <div className="flex gap-2 mt-4">
              <button onClick={() => setNoteTask(null)} className="flex-1 py-2.5 rounded-lg border border-border text-sm">Cancel</button>
              <button onClick={saveTaskNote} disabled={!taskNote.trim()} className="flex-1 py-2.5 rounded-lg bg-primary text-primary-foreground text-sm font-semibold disabled:opacity-50">Save note</button>
            </div>
          </div>
        </div>
      )}

      {/* Add Notice Modal */}
      {showNoticeModal && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-end sm:items-center justify-center p-4">
          <div className="bg-card rounded-2xl border border-border w-full max-w-sm p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold" style={{ fontFamily: "'Libre Baskerville', serif" }}>Post Notice</h3>
              <button onClick={() => setShowNoticeModal(false)}><X size={18} /></button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Notice Type</label>
                <select value={noticeType} onChange={e => setNoticeType(e.target.value as Notice["type"])}
                  className="w-full mt-1 px-3 py-2.5 rounded-lg border border-border bg-background text-sm focus:outline-none">
                  <option value="general">📋 General</option>
                  <option value="cart">🚗 Cart Rule</option>
                  <option value="warning">⚠️ Warning</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Message</label>
                <textarea value={noticeText} onChange={e => setNoticeText(e.target.value)} rows={3}
                  placeholder="e.g. Cart path only — fairways wet"
                  className="w-full mt-1 px-3 py-2 rounded-lg border border-border bg-background text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary/30" />
              </div>
            </div>
            <div className="flex gap-2 mt-4">
              <button onClick={() => setShowNoticeModal(false)} className="flex-1 py-2.5 rounded-lg border border-border text-sm hover:bg-muted">Cancel</button>
              <button onClick={addNotice} className="flex-1 py-2.5 rounded-lg text-sm font-semibold text-white" style={{ background: "var(--primary)" }}>Post</button>
            </div>
          </div>
        </div>
      )}

      {/* Add Event Modal */}
      {showEventModal && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-end sm:items-center justify-center p-4">
          <div className="bg-card rounded-2xl border border-border w-full max-w-sm p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold" style={{ fontFamily: "'Libre Baskerville', serif" }}>Add Course Event</h3>
              <button onClick={() => setShowEventModal(false)}><X size={18} /></button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Event Name</label>
                <input value={eventForm.title} onChange={e => setEventForm(f => ({ ...f, title: e.target.value }))}
                  placeholder="e.g. Member-Guest Tournament"
                  className="w-full mt-1 px-3 py-2.5 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Type</label>
                  <select value={eventForm.type} onChange={e => setEventForm(f => ({ ...f, type: e.target.value as CourseEvent["type"] }))}
                    className="w-full mt-1 px-3 py-2.5 rounded-lg border border-border bg-background text-sm focus:outline-none">
                    <option value="event">Event</option><option value="tournament">Tournament</option>
                    <option value="outing">Outing</option><option value="league">League Day</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Golfer Count</label>
                  <input type="number" value={eventForm.golferCount} onChange={e => setEventForm(f => ({ ...f, golferCount: e.target.value }))}
                    placeholder="e.g. 144"
                    className="w-full mt-1 px-3 py-2.5 rounded-lg border border-border bg-background text-sm focus:outline-none" />
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Notes</label>
                <textarea value={eventForm.notes} onChange={e => setEventForm(f => ({ ...f, notes: e.target.value }))} rows={2}
                  className="w-full mt-1 px-3 py-2 rounded-lg border border-border bg-background text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary/30" />
              </div>
              <p className="text-xs text-muted-foreground bg-muted px-3 py-2 rounded-lg">
                Golfer count is factored into maintenance recommendations — higher traffic triggers tighter aerification and cultural practice intervals.
              </p>
            </div>
            <div className="flex gap-2 mt-4">
              <button onClick={() => setShowEventModal(false)} className="flex-1 py-2.5 rounded-lg border border-border text-sm hover:bg-muted">Cancel</button>
              <button onClick={addEvent} className="flex-1 py-2.5 rounded-lg text-sm font-semibold text-white" style={{ background: "#d97706" }}>Add Event</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
