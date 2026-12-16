export interface SchedulePerson {
  id: string;
  name: string;
  email: string;
}

export interface ScheduleShift {
  staffId: string;
  day: string;
  shift: string;
  tasks: string[];
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function buildScheduleMessage(input: {
  course: string;
  weekLabel: string;
  staff: SchedulePerson[];
  entries: ScheduleShift[];
  excludeIds?: string[];
}): { to: string[]; text: string; missingEmail: string[] } {
  const excluded = new Set(input.excludeIds ?? []);
  const crew = input.staff.filter(person => !excluded.has(person.id));
  const missingEmail = crew.filter(person => !EMAIL_RE.test(person.email.trim())).map(person => person.name);
  const lines = [
    `Weekly schedule — ${input.course}`,
    input.weekLabel,
    "",
  ];
  for (const person of crew) {
    lines.push(person.name);
    const shifts = input.entries.filter(entry => entry.staffId === person.id);
    if (shifts.length === 0) lines.push("  No shifts listed");
    for (const shift of shifts) {
      const tasks = shift.tasks.length ? ` — ${shift.tasks.join(", ")}` : "";
      lines.push(`  ${shift.day}: ${shift.shift}${tasks}`);
    }
    lines.push("");
  }
  lines.push("Sent from Green Guardian AI.");
  return {
    to: missingEmail.length ? [] : crew.map(person => person.email.trim()),
    text: lines.join("\n"),
    missingEmail,
  };
}
