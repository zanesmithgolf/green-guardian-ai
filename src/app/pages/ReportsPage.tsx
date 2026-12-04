import React, { useState } from "react";
import { FileText, Download, Mail, Check, Printer, ChevronDown, ChevronUp } from "lucide-react";
import { useApp } from "../App";

export function ReportsPage() {
  const { tasks, notices, staff, prescriptions, budgetEntries, annualBudget, accountName, accountCourse } = useApp();
  const [emailTo, setEmailTo] = useState("gm@pineridgegolf.com");
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [sections, setSections] = useState({
    overview: true,
    tasks: true,
    notices: true,
    chemicals: true,
    budget: true,
    staffing: false,
  });
  const [dateRange, setDateRange] = useState({ start: "2026-06-16", end: "2026-06-30" });
  const [reportType, setReportType] = useState<"weekly" | "monthly" | "custom">("weekly");

  const toggleSection = (key: keyof typeof sections) =>
    setSections(s => ({ ...s, [key]: !s[key] }));

  const sendReport = () => {
    setSending(true);
    setTimeout(() => { setSending(false); setSent(true); setTimeout(() => setSent(false), 3000); }, 1200);
  };

  const completedTasks = tasks.filter(t => t.status === "completed");
  const pendingTasks = tasks.filter(t => t.status === "pending");
  const spent = budgetEntries.reduce((s, e) => s + e.amount, 0);
  const activeNotices = notices.filter(n => n.active);

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 pb-24 lg:pb-6">
      <div className="flex items-center justify-between mb-5">
        <div>
          <h1 className="text-2xl font-bold" style={{ fontFamily: "'Libre Baskerville', serif" }}>Maintenance Reports</h1>
          <p className="text-muted-foreground text-sm mt-0.5">Generate and share professional maintenance summaries</p>
        </div>
        <FileText size={20} className="text-muted-foreground" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Report builder */}
        <div className="space-y-4">
          <div className="bg-card rounded-xl border border-border p-4">
            <h3 className="font-bold text-sm mb-3" style={{ fontFamily: "'Libre Baskerville', serif" }}>Report Builder</h3>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Report Type</label>
                <div className="flex gap-1 mt-1">
                  {(["weekly", "monthly", "custom"] as const).map(t => (
                    <button key={t} onClick={() => setReportType(t)}
                      className={`flex-1 py-1.5 rounded-lg text-xs font-medium capitalize border transition-all ${reportType === t ? "text-primary-foreground border-transparent" : "border-border text-muted-foreground"}`}
                      style={reportType === t ? { background: "var(--primary)" } : {}}>
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">From</label>
                  <input type="date" value={dateRange.start} onChange={e => setDateRange(d => ({ ...d, start: e.target.value }))}
                    className="w-full mt-1 px-2 py-1.5 rounded-lg border border-border bg-background text-xs focus:outline-none" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">To</label>
                  <input type="date" value={dateRange.end} onChange={e => setDateRange(d => ({ ...d, end: e.target.value }))}
                    className="w-full mt-1 px-2 py-1.5 rounded-lg border border-border bg-background text-xs focus:outline-none" />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2 block">Include Sections</label>
                <div className="space-y-1.5">
                  {(Object.entries(sections) as [keyof typeof sections, boolean][]).map(([key, val]) => (
                    <label key={key} className="flex items-center gap-2 cursor-pointer">
                      <div onClick={() => toggleSection(key)}
                        className="w-4 h-4 rounded border flex items-center justify-center flex-shrink-0 transition-all"
                        style={{ background: val ? "var(--primary)" : "transparent", borderColor: val ? "var(--primary)" : "var(--border)" }}>
                        {val && <Check size={10} className="text-white" />}
                      </div>
                      <span className="text-xs capitalize">{key === "chemicals" ? "Chemical Applications" : key === "staffing" ? "Staff Summary" : key.charAt(0).toUpperCase() + key.slice(1)}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="bg-card rounded-xl border border-border p-4">
            <h3 className="font-bold text-sm mb-3" style={{ fontFamily: "'Libre Baskerville', serif" }}>Deliver Report</h3>
            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Email To</label>
                <input value={emailTo} onChange={e => setEmailTo(e.target.value)}
                  className="w-full mt-1 px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none" />
              </div>
              <button onClick={sendReport} disabled={sending}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium text-primary-foreground transition-all"
                style={{ background: sent ? "#16a34a" : "var(--primary)" }}>
                {sent ? <><Check size={14} /> Sent!</> : sending ? "Sending..." : <><Mail size={14} /> Email Report</>}
              </button>
              <button className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium border border-border hover:bg-muted transition-colors">
                <Download size={14} /> Download PDF
              </button>
              <button className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium border border-border hover:bg-muted transition-colors">
                <Printer size={14} /> Print
              </button>
            </div>
          </div>
        </div>

        {/* Report preview */}
        <div className="lg:col-span-2">
          <div className="bg-card rounded-xl border border-border overflow-hidden">
            {/* Report header */}
            <div className="p-6 border-b border-border" style={{ background: "var(--primary)" }}>
              <div className="flex items-start justify-between">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-widest mb-1" style={{ color: "rgba(255,255,255,0.6)" }}>Maintenance Report</div>
                  <h2 className="text-xl font-bold text-white" style={{ fontFamily: "'Libre Baskerville', serif" }}>{accountCourse ?? "Your Course"}</h2>
                  <p className="text-sm mt-0.5" style={{ color: "rgba(255,255,255,0.7)" }}>
                    {new Date(dateRange.start + "T12:00:00").toLocaleDateString("en-US", { month: "long", day: "numeric" })} – {new Date(dateRange.end + "T12:00:00").toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}
                  </p>
                </div>
                <div className="text-right">
                  <div className="text-sm font-medium text-white">{accountName ?? "Superintendent"}</div>
                  <div className="text-xs" style={{ color: "rgba(255,255,255,0.6)" }}>Head Superintendent</div>
                  <div className="text-xs mt-1" style={{ color: "rgba(255,255,255,0.6)" }}>Generated: June 23, 2026</div>
                </div>
              </div>
            </div>

            <div className="p-5 space-y-5">

              {/* Overview */}
              {sections.overview && (
                <div>
                  <h3 className="font-bold text-sm uppercase tracking-wide text-muted-foreground mb-3">Executive Summary</h3>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {[
                      { label: "Tasks Completed", val: completedTasks.length, color: "#16a34a" },
                      { label: "Tasks Pending", val: pendingTasks.length, color: "#b5870c" },
                      { label: "Active Notices", val: activeNotices.length, color: "#2980b9" },
                      { label: "Active Prescriptions", val: prescriptions.filter(p => p.status === "active").length, color: "var(--primary)" },
                    ].map(({ label, val, color }) => (
                      <div key={label} className="text-center p-3 rounded-xl" style={{ background: color + "10" }}>
                        <div className="text-2xl font-bold tabular-nums" style={{ fontFamily: "'DM Mono', monospace", color }}>{val}</div>
                        <div className="text-xs text-muted-foreground mt-0.5">{label}</div>
                      </div>
                    ))}
                  </div>
                  <p className="text-sm text-muted-foreground mt-3 leading-relaxed">
                    Course conditions are satisfactory. Greens are rolling at Stimpmeter 10–10.5. Dollar Spot pressure is elevated — fungicide application scheduled this week. Bermuda fairways showing good growth and are being managed on schedule. Weather has been mostly cooperative with some rain delays mid-week.
                  </p>
                </div>
              )}

              {/* Tasks */}
              {sections.tasks && (
                <div className="border-t border-border pt-5">
                  <h3 className="font-bold text-sm uppercase tracking-wide text-muted-foreground mb-3">Completed & Upcoming Work</h3>
                  <div className="space-y-1">
                    {tasks.slice(0, 6).map(t => (
                      <div key={t.id} className="flex items-center gap-2 py-1.5 text-sm border-b border-border last:border-0">
                        <div className={`w-2 h-2 rounded-full flex-shrink-0 ${t.status === "completed" ? "bg-green-500" : t.status === "in-progress" ? "bg-amber-500" : "bg-border"}`} />
                        <span className={`flex-1 ${t.status === "completed" ? "line-through text-muted-foreground" : ""}`}>{t.title}</span>
                        <span className="text-xs text-muted-foreground capitalize">{t.area}</span>
                        <span className="text-xs text-muted-foreground">{t.date}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Notices */}
              {sections.notices && (
                <div className="border-t border-border pt-5">
                  <h3 className="font-bold text-sm uppercase tracking-wide text-muted-foreground mb-3">Active Course Notices</h3>
                  <div className="space-y-1.5">
                    {activeNotices.map(n => (
                      <div key={n.id} className="flex gap-2 text-sm">
                        <span>{n.type === "cart" ? "🚗" : n.type === "warning" ? "⚠️" : "📋"}</span>
                        <span>{n.text}</span>
                      </div>
                    ))}
                    {activeNotices.length === 0 && <p className="text-sm text-muted-foreground">No active notices.</p>}
                  </div>
                </div>
              )}

              {/* Chemicals */}
              {sections.chemicals && (
                <div className="border-t border-border pt-5">
                  <h3 className="font-bold text-sm uppercase tracking-wide text-muted-foreground mb-3">Chemical Applications</h3>
                  <div className="space-y-2">
                    {prescriptions.map(p => (
                      <div key={p.id} className="flex items-start gap-2 text-sm py-1.5 border-b border-border last:border-0">
                        <div className="flex-1">
                          <div className="font-medium">{p.problem}</div>
                          <div className="text-xs text-muted-foreground">{p.product} @ {p.rate}</div>
                        </div>
                        <div className="text-right text-xs text-muted-foreground">{p.createdAt}</div>
                      </div>
                    ))}
                    {prescriptions.length === 0 && <p className="text-sm text-muted-foreground">No chemical applications this period.</p>}
                  </div>
                </div>
              )}

              {/* Budget */}
              {sections.budget && (
                <div className="border-t border-border pt-5">
                  <h3 className="font-bold text-sm uppercase tracking-wide text-muted-foreground mb-3">Budget Summary</h3>
                  <div className="grid grid-cols-3 gap-3 mb-3">
                    <div className="text-center p-2 rounded-xl" style={{ background: "var(--muted)" }}>
                      <div className="text-xs text-muted-foreground">Annual Budget</div>
                      <div className="font-bold tabular-nums" style={{ fontFamily: "'DM Mono', monospace" }}>${annualBudget.toLocaleString()}</div>
                    </div>
                    <div className="text-center p-2 rounded-xl" style={{ background: "var(--muted)" }}>
                      <div className="text-xs text-muted-foreground">YTD Spent</div>
                      <div className="font-bold tabular-nums" style={{ fontFamily: "'DM Mono', monospace" }}>${spent.toLocaleString()}</div>
                    </div>
                    <div className="text-center p-2 rounded-xl" style={{ background: "#16a34a10" }}>
                      <div className="text-xs text-muted-foreground">Remaining</div>
                      <div className="font-bold tabular-nums" style={{ fontFamily: "'DM Mono', monospace", color: "#16a34a" }}>${(annualBudget - spent).toLocaleString()}</div>
                    </div>
                  </div>
                  <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "var(--muted)" }}>
                    <div className="h-full rounded-full" style={{ width: `${Math.round((spent / annualBudget) * 100)}%`, background: "var(--primary)" }} />
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">{Math.round((spent / annualBudget) * 100)}% of annual budget used</p>
                </div>
              )}

              {/* Staffing */}
              {sections.staffing && (
                <div className="border-t border-border pt-5">
                  <h3 className="font-bold text-sm uppercase tracking-wide text-muted-foreground mb-3">Staff Summary</h3>
                  <div className="space-y-1">
                    {staff.map(s => (
                      <div key={s.id} className="flex items-center gap-2 text-sm py-1 border-b border-border last:border-0">
                        <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: s.color }} />
                        <span className="flex-1 font-medium">{s.name}</span>
                        <span className="text-xs text-muted-foreground">{s.role}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="border-t border-border pt-4 text-xs text-muted-foreground">
                <p>Report prepared by {accountName ?? 'Superintendent'} — {accountCourse ?? 'Golf Course'}</p>
                <p>Generated by TurfPro on June 23, 2026</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
