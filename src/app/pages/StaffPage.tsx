import React, { useMemo, useState } from "react";
import { Users, Plus, X, Mail, Phone, Bell, Check, ChevronDown, ChevronLeft, ChevronRight, Shield, User } from "lucide-react";
import { useApp, StaffMember, Task } from "../App";
import { addDays, formatWeekRange, isoDate, startOfWeek } from "../utils/dates";
import { buildScheduleMessage } from "../lib/schedule-email";
import { requestAppEmail } from "../lib/email-client";
import { emailAuth } from "../lib/session";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

interface ScheduleEntry {
  staffId: string;
  day: string;
  shift: string;
  tasks: string[];
}

const INITIAL_SCHEDULE: ScheduleEntry[] = [
  { staffId: "s2", day: "Mon", shift: "5:30am–2:00pm", tasks: ["Mow greens", "Roll greens"] },
  { staffId: "s3", day: "Mon", shift: "6:00am–2:30pm", tasks: ["Apply pre-emergent fairways 1-9"] },
  { staffId: "s4", day: "Mon", shift: "6:00am–2:30pm", tasks: ["Check bunker drainage", "Blow paths"] },
  { staffId: "s2", day: "Tue", shift: "5:30am–2:00pm", tasks: ["Mow greens", "Verticut approaches"] },
  { staffId: "s3", day: "Tue", shift: "6:00am–2:30pm", tasks: ["Fertilize tee boxes"] },
  { staffId: "s4", day: "Tue", shift: "6:00am–2:30pm", tasks: ["Mow rough — back 9"] },
  { staffId: "s5", day: "Tue", shift: "7:00am–3:30pm", tasks: ["Irrigation audit — holes 10-18"] },
  { staffId: "s2", day: "Wed", shift: "5:30am–2:00pm", tasks: ["Mow greens", "Topdress"] },
  { staffId: "s3", day: "Wed", shift: "6:00am–2:30pm", tasks: ["Apply fungicide greens"] },
  { staffId: "s4", day: "Wed", shift: "6:00am–2:30pm", tasks: ["Mow fairways 1-9"] },
  { staffId: "s2", day: "Thu", shift: "5:30am–2:00pm", tasks: ["Mow greens", "Roll greens"] },
  { staffId: "s4", day: "Thu", shift: "6:00am–2:30pm", tasks: ["Verticut fairways"] },
  { staffId: "s5", day: "Thu", shift: "7:00am–3:30pm", tasks: ["Irrigation repairs"] },
  { staffId: "s2", day: "Fri", shift: "5:30am–2:00pm", tasks: ["Mow greens", "Set pins"] },
  { staffId: "s3", day: "Fri", shift: "6:00am–2:30pm", tasks: ["Spray rough — pre-emergent"] },
  { staffId: "s4", day: "Fri", shift: "OFF", tasks: [] },
  { staffId: "s2", day: "Sat", shift: "5:00am–1:30pm", tasks: ["Mow greens", "Roll greens", "Set pins"] },
  { staffId: "s4", day: "Sat", shift: "6:00am–2:30pm", tasks: ["Blow paths", "Rake bunkers"] },
  { staffId: "s2", day: "Sun", shift: "5:00am–1:30pm", tasks: ["Mow greens", "Set pins"] },
  { staffId: "s4", day: "Sun", shift: "6:00am–2:30pm", tasks: ["Rake bunkers", "General cleanup"] },
];

function StaffBadge({ member }: { member: StaffMember }) {
  const initials = member.name.split(" ").map(n => n[0]).join("");
  return (
    <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white flex-shrink-0"
      style={{ background: member.color }}>
      {initials}
    </div>
  );
}

export function StaffPage() {
  const { staff, setStaff, tasks, accountCourse } = useApp();
  const [weekOffset, setWeekOffset] = useState(0);
  const weekStart = useMemo(() => startOfWeek(weekOffset), [weekOffset]);
  const weekDays = DAYS.map((_, index) => addDays(weekStart, index));
  const weekDates = weekDays.map(date => date.toLocaleDateString("en-US", { month: "short", day: "numeric" }));
  const todayIso = isoDate();
  const [schedule] = useState<ScheduleEntry[]>(INITIAL_SCHEDULE);
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedMember, setSelectedMember] = useState<StaffMember | null>(null);
  const [showSendModal, setShowSendModal] = useState(false);
  const [sendMethod, setSendMethod] = useState<"email" | "push">("email");
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const [newMember, setNewMember] = useState({ name: "", role: "", email: "", access: "staff" as "admin" | "staff" });

  const addMember = () => {
    if (!newMember.name.trim()) return;
    const colors = ["#1c4428", "#2980b9", "#8e44ad", "#b5870c", "#c0392b", "#16a34a"];
    setStaff(prev => [...prev, {
      id: `s${Date.now()}`,
      ...newMember,
      color: colors[prev.length % colors.length],
    }]);
    setNewMember({ name: "", role: "", email: "", access: "staff" });
    setShowAddModal(false);
  };

  const sendSchedule = async () => {
    if (sending) return;
    setSendError("");
    if (sendMethod === "push") {
      setSendError("Push notifications are not available. Choose Email to send the schedule. Nothing was sent.");
      return;
    }
    const message = buildScheduleMessage({
      course: accountCourse || "Your course",
      weekLabel: formatWeekRange(weekStart),
      staff,
      entries: schedule,
      excludeIds: ["s1"],
    });
    if (message.missingEmail.length > 0) {
      const verb = message.missingEmail.length === 1 ? "has" : "have";
      setSendError(`${message.missingEmail.join(", ")} ${verb} no email address. Add one before sending. Nothing was sent.`);
      return;
    }
    if (message.to.length === 0) {
      setSendError("There is nobody to email. Nothing was sent.");
      return;
    }
    setSending(true);
    const auth = await emailAuth();
    if ("error" in auth) {
      setSending(false);
      setSent(false);
      setSendError(auth.error);
      return;
    }
    const result = await requestAppEmail({
      kind: "schedule",
      to: message.to,
      subject: `Weekly schedule — ${accountCourse || "Your course"} — ${formatWeekRange(weekStart)}`,
      text: message.text,
      accessToken: auth.token,
      clientRequestId: crypto.randomUUID(),
    });
    setSending(false);
    if (!result.sent) {
      setSent(false);
      setSendError(result.error);
      return;
    }
    setSent(true);
    setTimeout(() => { setSent(false); setShowSendModal(false); }, 2000);
  };

  const getMemberSchedule = (memberId: string) =>
    schedule.filter(s => s.staffId === memberId);

  const getMemberTasks = (memberName: string) =>
    tasks.filter(t => (t.assignedTo ?? []).includes(memberName) && t.status !== "completed");

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 pb-24 lg:pb-6">
      <div className="flex items-center justify-between mb-5">
        <div>
          <h1 className="text-2xl font-bold" style={{ fontFamily: "'Libre Baskerville', serif" }}>Staff Scheduling</h1>
          <p className="text-muted-foreground text-sm mt-0.5">Manage your crew, schedules, and daily duties</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setShowSendModal(true)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium border border-border bg-card hover:bg-muted transition-colors">
            <Bell size={14} /> Send Schedule
          </button>
          <button onClick={() => setShowAddModal(true)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium text-primary-foreground"
            style={{ background: "var(--primary)" }}>
            <Plus size={14} /> Add Staff
          </button>
        </div>
      </div>

      {/* Staff roster */}
      <div className="bg-card rounded-xl border border-border mb-5">
        <div className="p-4 border-b border-border flex items-center justify-between">
          <h2 className="font-bold text-sm" style={{ fontFamily: "'Libre Baskerville', serif" }}>Crew Roster — {staff.length} members</h2>
        </div>
        <div className="divide-y divide-border">
          {staff.map(member => {
            const pendingTasks = getMemberTasks(member.name);
            return (
              <div key={member.id} className="flex items-center gap-3 px-4 py-3 hover:bg-muted/50 transition-colors cursor-pointer"
                onClick={() => setSelectedMember(selectedMember?.id === member.id ? null : member)}>
                <StaffBadge member={member} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-sm">{member.name}</span>
                    {member.access === "admin" && (
                      <span className="text-xs px-1.5 py-0.5 rounded font-semibold" style={{ background: "var(--primary)" + "15", color: "var(--primary)" }}>
                        <Shield size={9} className="inline mr-0.5" />Admin
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-muted-foreground">{member.role}</div>
                </div>
                <div className="text-right">
                  <div className="text-xs text-muted-foreground">{member.email}</div>
                  {pendingTasks.length > 0 && (
                    <div className="text-xs mt-0.5" style={{ color: "#b5870c" }}>{pendingTasks.length} pending tasks</div>
                  )}
                </div>
                <ChevronDown size={14} className="text-muted-foreground" />
              </div>
            );
          })}
        </div>
      </div>

      {/* Selected member expanded */}
      {selectedMember && (
        <div className="bg-card rounded-xl border border-border mb-5 overflow-hidden">
          <div className="flex items-center gap-3 p-4 border-b border-border" style={{ background: selectedMember.color + "08" }}>
            <StaffBadge member={selectedMember} />
            <div>
              <div className="font-bold">{selectedMember.name}</div>
              <div className="text-xs text-muted-foreground">{selectedMember.role}</div>
            </div>
            <button onClick={() => setSelectedMember(null)} className="ml-auto text-muted-foreground hover:text-foreground"><X size={16} /></button>
          </div>
          <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">This Week's Schedule</div>
              <div className="space-y-1.5">
                {DAYS.map((day, i) => {
                  const entry = getMemberSchedule(selectedMember.id).find(s => s.day === day);
                  return (
                    <div key={day} className="flex items-start gap-2 text-xs">
                      <span className="w-8 font-semibold text-muted-foreground">{day}</span>
                      {entry ? (
                        <div>
                          <span className="font-medium" style={{ color: entry.shift === "OFF" ? "var(--muted-foreground)" : "var(--foreground)" }}>{entry.shift}</span>
                          {entry.tasks.length > 0 && (
                            <div className="text-muted-foreground">{entry.tasks.join(", ")}</div>
                          )}
                        </div>
                      ) : <span className="text-muted-foreground">—</span>}
                    </div>
                  );
                })}
              </div>
            </div>
            <div>
              <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">Assigned Tasks</div>
              <div className="space-y-1.5">
                {getMemberTasks(selectedMember.name).length === 0
                  ? <p className="text-xs text-muted-foreground">No pending tasks.</p>
                  : getMemberTasks(selectedMember.name).map(t => (
                  <div key={t.id} className="flex items-start gap-2 p-2 rounded-lg text-xs" style={{ background: "var(--muted)" }}>
                    <div className="flex-1">
                      <div className="font-medium">{t.title}</div>
                      <div className="text-muted-foreground">{t.date} — {t.area}</div>
                    </div>
                    <span className={`px-1.5 py-0.5 rounded font-semibold capitalize ${t.priority === "high" ? "bg-red-50 text-red-600" : "bg-amber-50 text-amber-600"}`}>{t.priority}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Weekly schedule grid */}
      <div className="bg-card rounded-xl border border-border overflow-hidden">
        <div className="p-4 border-b border-border flex items-center justify-between gap-3">
          <h2 className="font-bold text-sm" style={{ fontFamily: "'Libre Baskerville', serif" }}>Week of {formatWeekRange(weekStart)}</h2>
          <div className="flex items-center gap-1">
            <button type="button" onClick={() => setWeekOffset(offset => offset - 1)}
              className="p-1.5 rounded-lg border border-border hover:bg-muted" aria-label="Previous week">
              <ChevronLeft size={14} />
            </button>
            <button type="button" onClick={() => setWeekOffset(0)}
              className="px-2 py-1 rounded-lg text-xs font-medium border border-border hover:bg-muted">
              This week
            </button>
            <button type="button" onClick={() => setWeekOffset(offset => offset + 1)}
              className="p-1.5 rounded-lg border border-border hover:bg-muted" aria-label="Next week">
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr style={{ background: "var(--muted)" }}>
                <th className="text-left px-3 py-2 font-semibold text-muted-foreground w-32">Staff</th>
                {DAYS.map((d, i) => {
                  const isToday = isoDate(weekDays[i]) === todayIso;
                  return (
                  <th key={d} className="text-center px-2 py-2 font-semibold min-w-[80px]"
                    style={{ color: isToday ? "var(--primary)" : "var(--muted-foreground)" }}>
                    <div>{d}</div>
                    <div className="font-normal opacity-60">{weekDates[i]}</div>
                  </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {staff.filter(s => s.id !== "s1").map(member => (
                <tr key={member.id} className="hover:bg-muted/30 transition-colors">
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-1.5">
                      <StaffBadge member={member} />
                      <span className="font-medium truncate">{member.name.split(" ")[0]}</span>
                    </div>
                  </td>
                  {DAYS.map(day => {
                    const entry = getMemberSchedule(member.id).find(s => s.day === day);
                    return (
                      <td key={day} className="px-2 py-2 text-center">
                        {entry ? (
                          <div className="rounded px-1 py-1" style={{ background: entry.shift === "OFF" ? "var(--muted)" : member.color + "15" }}>
                            <div className="font-medium" style={{ color: entry.shift === "OFF" ? "var(--muted-foreground)" : member.color }}>
                              {entry.shift === "OFF" ? "OFF" : entry.shift.split("–")[0]}
                            </div>
                            {entry.tasks.length > 0 && (
                              <div className="text-muted-foreground truncate max-w-[70px]">{entry.tasks[0]}</div>
                            )}
                          </div>
                        ) : <span className="text-muted-foreground">—</span>}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Staff Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="bg-card rounded-2xl border border-border w-full max-w-sm p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold" style={{ fontFamily: "'Libre Baskerville', serif" }}>Add Staff Member</h3>
              <button onClick={() => setShowAddModal(false)}><X size={18} /></button>
            </div>
            <div className="space-y-3">
              {[
                { label: "Full Name", key: "name", placeholder: "John Smith" },
                { label: "Role / Title", key: "role", placeholder: "Equipment Operator" },
                { label: "Email", key: "email", placeholder: "john@club.com" },
              ].map(({ label, key, placeholder }) => (
                <div key={key}>
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">{label}</label>
                  <input value={(newMember as any)[key]} onChange={e => setNewMember(m => ({ ...m, [key]: e.target.value }))}
                    placeholder={placeholder}
                    className="w-full mt-1 px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
                </div>
              ))}
              <div>
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Access Level</label>
                <select value={newMember.access} onChange={e => setNewMember(m => ({ ...m, access: e.target.value as any }))}
                  className="w-full mt-1 px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none">
                  <option value="staff">Staff — View tasks only</option>
                  <option value="admin">Admin — Full access</option>
                </select>
              </div>
            </div>
            <div className="flex gap-2 mt-4">
              <button onClick={() => setShowAddModal(false)} className="flex-1 py-2 rounded-lg border border-border text-sm hover:bg-muted">Cancel</button>
              <button onClick={addMember} className="flex-1 py-2 rounded-lg text-sm font-medium text-primary-foreground" style={{ background: "var(--primary)" }}>Add</button>
            </div>
          </div>
        </div>
      )}

      {/* Send Schedule Modal */}
      {showSendModal && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="bg-card rounded-2xl border border-border w-full max-w-sm p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold" style={{ fontFamily: "'Libre Baskerville', serif" }}>Send Weekly Schedule</h3>
              <button onClick={() => setShowSendModal(false)}><X size={18} /></button>
            </div>
            <div className="flex gap-2 mb-4">
              {(["email", "push"] as const).map(m => (
                <button key={m} onClick={() => setSendMethod(m)}
                  className={`flex-1 py-2 rounded-lg text-sm font-medium capitalize border transition-all ${sendMethod === m ? "text-primary-foreground border-transparent" : "border-border text-muted-foreground"}`}
                  style={sendMethod === m ? { background: "var(--primary)" } : {}}>
                  {m === "email" ? "📧 Email" : "🔔 Push"}
                </button>
              ))}
            </div>
            <div className="space-y-2 mb-4">
              <p className="text-xs text-muted-foreground">Will send to:</p>
              {staff.filter(s => s.id !== "s1").map(s => (
                <div key={s.id} className="flex items-center gap-2 text-sm">
                  <Check size={12} style={{ color: "#16a34a" }} />
                  <StaffBadge member={s} />
                  <span>{s.name}</span>
                  <span className="text-xs text-muted-foreground ml-auto">{s.email}</span>
                </div>
              ))}
            </div>
            {sendError && (
              <p className="text-xs leading-relaxed mb-3" style={{ color: "#dc2626" }}>{sendError}</p>
            )}
            <button onClick={sendSchedule} disabled={sent || sending}
              className="w-full py-2 rounded-lg text-sm font-medium text-primary-foreground transition-all disabled:opacity-70"
              style={{ background: sent ? "#16a34a" : "var(--primary)" }}>
              {sent ? "✓ Sent!" : sending ? "Sending..." : `Send via ${sendMethod === "email" ? "Email" : "Push Notification"}`}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
