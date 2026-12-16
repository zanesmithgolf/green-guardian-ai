import React, { useEffect, useMemo, useRef, useState } from "react";
import { FileText, Download, Mail, Check, Printer } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "../App";
import { addDays, formatLongDate, isoDate, startOfWeek } from "../utils/dates";
import { downloadTextPdf } from "../utils/simplePdf";
import { requestAppEmail } from "../lib/email-client";
import { emailAuth } from "../lib/session";

function rangeFor(type: "weekly" | "monthly"): { start: string; end: string } {
  const now = new Date();
  if (type === "monthly") {
    const start = new Date(now.getFullYear(), now.getMonth(), 1, 12);
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 12);
    return { start: isoDate(start), end: isoDate(end) };
  }
  const start = startOfWeek(0, now);
  return { start: isoDate(start), end: isoDate(addDays(start, 6)) };
}

function inRange(iso: string, start: string, end: string): boolean {
  return iso >= start && iso <= end;
}

export function ReportsPage() {
  const { tasks, notices, staff, prescriptions, budgetEntries, annualBudget, accountName, accountCourse, accountEmail, weather } = useApp();
  const [emailTo, setEmailTo] = useState(accountEmail || "");
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const sendErrorRef = useRef<HTMLParagraphElement>(null);
  const [sections, setSections] = useState({
    overview: true,
    tasks: true,
    notices: true,
    chemicals: true,
    budget: true,
    staffing: false,
  });
  const [dateRange, setDateRange] = useState(rangeFor("weekly"));
  const [reportType, setReportType] = useState<"weekly" | "monthly" | "custom">("weekly");
  const generatedLabel = formatLongDate();

  const toggleSection = (key: keyof typeof sections) =>
    setSections(s => ({ ...s, [key]: !s[key] }));

  useEffect(() => {
    if (sendError) sendErrorRef.current?.scrollIntoView({ block: "center" });
  }, [sendError]);

  const sendReport = async () => {
    if (sending) return;
    setSendError("");
    const to = emailTo.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
      const message = "Enter a valid email address. Nothing was sent.";
      setSendError(message);
      toast.error("Report was not emailed", { description: message });
      return;
    }
    setSending(true);
    const auth = await emailAuth();
    if ("error" in auth) {
      setSending(false);
      setSent(false);
      setSendError(auth.error);
      toast.error("Report was not emailed", { description: auth.error });
      return;
    }
    const result = await requestAppEmail({
      kind: "report",
      to: [to],
      subject: `Maintenance report — ${courseLabel}`,
      text: reportLines.join("\n"),
      accessToken: auth.token,
      clientRequestId: crypto.randomUUID(),
    });
    setSending(false);
    if (!result.sent) {
      setSent(false);
      setSendError(result.error);
      toast.error("Report was not emailed", { description: result.error });
      return;
    }
    setSent(true);
    toast.success("Report emailed", { description: `Sent to ${to}.` });
    setTimeout(() => setSent(false), 3000);
  };

  const rangedTasks = tasks.filter(t => inRange(t.date, dateRange.start, dateRange.end));
  const rangedPrescriptions = prescriptions.filter(p => inRange(p.createdAt, dateRange.start, dateRange.end));
  const rangedBudget = budgetEntries.filter(e => inRange(e.date, dateRange.start, dateRange.end));
  const completedTasks = rangedTasks.filter(t => t.status === "completed");
  const pendingTasks = rangedTasks.filter(t => t.status === "pending");
  const spent = rangedBudget.reduce((s, e) => s + e.amount, 0);
  const activeNotices = notices.filter(n => n.active);
  const courseLabel = accountCourse || "Your Course";
  const author = accountName || "Superintendent";
  const periodLabel = `${new Date(dateRange.start + "T12:00:00").toLocaleDateString("en-US", { month: "long", day: "numeric" })} – ${new Date(dateRange.end + "T12:00:00").toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}`;
  const temp = weather.current?.temp;
  const summaryText = `${completedTasks.length} task${completedTasks.length === 1 ? "" : "s"} completed and ${pendingTasks.length} still open between ${periodLabel}. ${activeNotices.length} course notice${activeNotices.length === 1 ? " is" : "s are"} active. ${rangedPrescriptions.filter(p => p.status === "active").length} prescription${rangedPrescriptions.filter(p => p.status === "active").length === 1 ? "" : "s"} logged in this period.${temp != null ? ` Live air temperature is ${temp}°F.` : ""}`;

  const reportLines = useMemo(() => {
    const lines = [
      "Green Guardian AI",
      "Maintenance Report",
      courseLabel,
      periodLabel,
      `Prepared by ${author}`,
      `Generated: ${generatedLabel}`,
      "",
    ];
    if (sections.overview) {
      lines.push("EXECUTIVE SUMMARY", summaryText, "");
      lines.push(`Tasks completed: ${completedTasks.length}`, `Tasks pending: ${pendingTasks.length}`, `Active notices: ${activeNotices.length}`, "");
    }
    if (sections.tasks) {
      lines.push("COMPLETED & UPCOMING WORK");
      if (rangedTasks.length === 0) lines.push("No tasks in this date range.");
      rangedTasks.slice(0, 40).forEach(t => lines.push(`- [${t.status}] ${t.title} (${t.area}, ${t.date})`));
      lines.push("");
    }
    if (sections.notices) {
      lines.push("ACTIVE COURSE NOTICES");
      if (activeNotices.length === 0) lines.push("No active notices.");
      activeNotices.forEach(n => lines.push(`- ${n.text}`));
      lines.push("");
    }
    if (sections.chemicals) {
      lines.push("CHEMICAL APPLICATIONS");
      if (rangedPrescriptions.length === 0) lines.push("No chemical applications this period.");
      rangedPrescriptions.forEach(p => lines.push(`- ${p.problem}: ${p.product} @ ${p.rate} (${p.createdAt})`));
      lines.push("");
    }
    if (sections.budget) {
      lines.push("BUDGET SUMMARY");
      lines.push(`Annual budget: $${annualBudget.toLocaleString()}`);
      lines.push(`Spent in period: $${spent.toLocaleString()}`);
      lines.push(`Remaining: $${(annualBudget - spent).toLocaleString()}`);
      lines.push("");
    }
    if (sections.staffing) {
      lines.push("STAFF SUMMARY");
      if (staff.length === 0) lines.push("No staff on the roster.");
      staff.forEach(s => lines.push(`- ${s.name} — ${s.role}`));
      lines.push("");
    }
    lines.push(`Report prepared by ${author} — ${courseLabel}`);
    lines.push(`Generated by Green Guardian AI on ${generatedLabel}`);
    return lines;
  }, [sections, summaryText, courseLabel, periodLabel, author, generatedLabel, completedTasks.length, pendingTasks.length, activeNotices, rangedTasks, rangedPrescriptions, annualBudget, spent, staff]);

  const downloadPdf = () => {
    const slug = courseLabel.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "course";
    downloadTextPdf(`${slug}-maintenance-report.pdf`, reportLines);
    toast.success("Report downloaded", { description: "Check your downloads folder for the PDF." });
  };

  const printReport = () => {
    const iframe = document.createElement("iframe");
    iframe.setAttribute("title", "Print maintenance report");
    iframe.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
    document.body.appendChild(iframe);
    const doc = iframe.contentDocument ?? iframe.contentWindow?.document;
    if (!doc) {
      iframe.remove();
      toast.error("Could not open the print view. Use Download PDF instead.");
      return;
    }
    const body = reportLines.map(line => `<p style="margin:0 0 6px;font:14px/1.45 Georgia,serif">${line.replace(/&/g, "&amp;").replace(/</g, "&lt;") || "&nbsp;"}</p>`).join("");
    doc.open();
    doc.write(`<!doctype html><html><head><title>Maintenance Report</title></head><body style="margin:40px;color:#111">${body}</body></html>`);
    doc.close();
    window.setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      window.setTimeout(() => iframe.remove(), 1500);
    }, 200);
  };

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
                    <button key={t} onClick={() => { setReportType(t); if (t !== "custom") setDateRange(rangeFor(t)); }}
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
                <input value={emailTo} onChange={e => setEmailTo(e.target.value)} placeholder="name@yourcourse.com"
                  className="w-full mt-1 px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none" />
              </div>
              {sendError && (
                <p ref={sendErrorRef} className="text-xs leading-relaxed" style={{ color: "#dc2626" }}>{sendError}</p>
              )}
              <button onClick={sendReport} disabled={sending}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium text-primary-foreground transition-all disabled:opacity-70"
                style={{ background: sent ? "#16a34a" : "var(--primary)" }}>
                {sent ? <><Check size={14} /> Sent!</> : sending ? "Sending..." : <><Mail size={14} /> Email Report</>}
              </button>
              <button type="button" onClick={downloadPdf} className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium border border-border hover:bg-muted transition-colors">
                <Download size={14} /> Download PDF
              </button>
              <button type="button" onClick={printReport} className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium border border-border hover:bg-muted transition-colors">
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
                  <div className="text-xs mt-1" style={{ color: "rgba(255,255,255,0.6)" }}>Generated: {generatedLabel}</div>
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
                  <p className="text-sm text-muted-foreground mt-3 leading-relaxed">{summaryText}</p>
                </div>
              )}

              {/* Tasks */}
              {sections.tasks && (
                <div className="border-t border-border pt-5">
                  <h3 className="font-bold text-sm uppercase tracking-wide text-muted-foreground mb-3">Completed & Upcoming Work</h3>
                  <div className="space-y-1">
                    {rangedTasks.length === 0 && <p className="text-sm text-muted-foreground">No tasks in this date range.</p>}
                    {rangedTasks.slice(0, 8).map(t => (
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
                    {rangedPrescriptions.map(p => (
                      <div key={p.id} className="flex items-start gap-2 text-sm py-1.5 border-b border-border last:border-0">
                        <div className="flex-1">
                          <div className="font-medium">{p.problem}</div>
                          <div className="text-xs text-muted-foreground">{p.product} @ {p.rate}</div>
                        </div>
                        <div className="text-right text-xs text-muted-foreground">{p.createdAt}</div>
                      </div>
                    ))}
                    {rangedPrescriptions.length === 0 && <p className="text-sm text-muted-foreground">No chemical applications this period.</p>}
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
                    <div className="h-full rounded-full" style={{ width: `${annualBudget > 0 ? Math.min(100, Math.round((spent / annualBudget) * 100)) : 0}%`, background: "var(--primary)" }} />
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">{annualBudget > 0 ? Math.round((spent / annualBudget) * 100) : 0}% of annual budget used</p>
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
                <p>Generated by Green Guardian AI on {generatedLabel}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
