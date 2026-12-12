import assert from "node:assert/strict";
import test from "node:test";
import { findRelatedNotes } from "./smartNotes.ts";

test("related notes need a real shared word, not 'next' or the same area alone", () => {
  const notes = [
    {
      id: "speed",
      content: "Green speeds reading 10.2 this morning. Member-Guest is next weekend. Increase rolling.",
      date: "2026-12-10",
      category: "conditions" as const,
      tags: ["stimpmeter", "green speed", "rolling"],
      area: "greens",
      influencesRecs: true,
    },
    {
      id: "water",
      content: "Irrigation heads on 14 fairway showing uneven coverage.",
      date: "2026-12-09",
      category: "maintenance" as const,
      tags: ["irrigation", "fairways"],
      area: "fairways",
      influencesRecs: false,
    },
  ];
  const related = findRelatedNotes(
    notes,
    "Hold irrigation for forecast rain. The highest precipitation probability in the next three days is 89%.",
    "all",
    1,
  );
  assert.equal(related[0]?.id, "water");
});
