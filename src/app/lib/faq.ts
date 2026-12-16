export const FAQS: { q: string; a: string }[] = [
  {
    q: "Is my weather data actually live?",
    a: "Green Guardian loads current conditions, an hourly forecast, a 7-day forecast, and soil temperature from Open-Meteo for the course coordinates in Settings. The screen refreshes that feed about every 10 minutes. It is a weather model for that location, not a sensor installed on the course, and the page shows an error when Open-Meteo cannot be reached.",
  },
  {
    q: "Can I configure it for different grass types on different holes?",
    a: "Yes. You can set grass types per area (greens, fairways, rough, tees) and use different grass on the front nine, the back nine, or individual holes. Recommendations and chemical prescriptions follow those settings.",
  },
  {
    q: "How does staff access work?",
    a: "The superintendent has full admin access. Staff members log in with limited access and see their tasks, schedule, and active notices. They do not see budget data, prescriptions, or other admin features.",
  },
  {
    q: "Do the AI recommendations replace my agronomic judgment?",
    a: "No. Recommendations are calculated from your grass type, weather, task history, and notes. You review each one and accept, adjust, or skip it. The app does not train a model on those choices.",
  },
  {
    q: "Can I generate and email reports to my club general manager?",
    a: "The Reports page builds a maintenance report you can download as a PDF or print. Email Report sends that report only after Resend accepts it. If email is not configured, or Resend rejects the message, the button shows the error and does not say the report was sent. Until your own domain is verified, the onboarding@resend.dev sender can deliver only to the address on the Resend account.",
  },
  {
    q: "Is there a mobile app?",
    a: "Green Guardian is a responsive website. It works in the browser on a phone, tablet, or computer. There is no native iOS or Android app to install.",
  },
];
