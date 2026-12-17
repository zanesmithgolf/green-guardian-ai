import type { SmartNote } from "../App";

const STOPWORDS = new Set([
  "about", "after", "again", "also", "area", "been", "before", "days", "from", "have",
  "high", "last", "more", "morning", "need", "next", "only", "that", "this", "today",
  "week", "weekend", "will", "with", "your",
]);

function words(value: string): string[] {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter(word => word.length > 3 && !STOPWORDS.has(word));
}

export function findRelatedNotes(
  notes: SmartNote[] | null | undefined,
  subject: string,
  area?: string,
  limit = 2,
): SmartNote[] {
  const subjectWords = new Set(words(subject));
  const today = new Date();
  const list = Array.isArray(notes) ? notes : [];

  return list
    .flatMap(note => {
      if (!note || typeof note !== "object") return [];
      const content = typeof note.content === "string" ? note.content : "";
      const tags = Array.isArray(note.tags) ? note.tags : [];
      const noteArea = typeof note.area === "string" ? note.area : "";
      const noteDateText = typeof note.date === "string" ? note.date : "";
      const noteWords = new Set([
        ...words(content),
        ...tags.flatMap(tag => words(typeof tag === "string" ? tag : "")),
      ]);
      const keywordMatches = [...subjectWords].filter(word => noteWords.has(word)).length;
      const areaMatch =
        area &&
        area !== "all" &&
        noteArea.toLowerCase().includes(area.toLowerCase());
      const noteDate = noteDateText ? new Date(`${noteDateText}T12:00:00`) : new Date(Number.NaN);
      const sameSeasonLastYear =
        !Number.isNaN(noteDate.getTime()) &&
        noteDate.getFullYear() < today.getFullYear() &&
        Math.abs(noteDate.getMonth() - today.getMonth()) <= 1;

      const relatedByContent = keywordMatches > 0;

      return [{
        note: { ...note, content, tags, area: noteArea, date: noteDateText },
        score:
          keywordMatches * 3 +
          (areaMatch && relatedByContent ? 2 : 0) +
          (sameSeasonLastYear && relatedByContent ? 4 : 0),
      }];
    })
    .filter(result => result.score > 0)
    .sort((a, b) => b.score - a.score || b.note.date.localeCompare(a.note.date))
    .slice(0, limit)
    .map(result => result.note);
}
