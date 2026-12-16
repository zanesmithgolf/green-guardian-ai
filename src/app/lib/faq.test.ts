import assert from "node:assert/strict";
import test from "node:test";
import { FAQS } from "./faq.ts";

function answer(question: string): string {
  const item = FAQS.find(entry => entry.q === question);
  assert.ok(item, question);
  return item.a;
}

test("the FAQ does not promise learned recommendations, a sensor, or a native app", () => {
  assert.match(answer("Is my weather data actually live?"), /every 10 minutes/);
  assert.doesNotMatch(answer("Is my weather data actually live?"), /monitoring station/);
  assert.doesNotMatch(answer("Do the AI recommendations replace my agronomic judgment?"), /learns from what you accept/);
  assert.match(answer("Can I generate and email reports to my club general manager?"), /does not say the report was sent/);
  assert.doesNotMatch(answer("Is there a mobile app?"), /Q3 2026|App Store/);
});
