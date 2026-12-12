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
  notes: SmartNote[],
  subject: string,
  area?: string,
  limit = 2,
): SmartNote[] {
  const subjectWords = new Set(words(subject));
  const today = new Date();

  return notes
    .map(note => {
      const noteWords = new Set([
        ...words(note.content),
        ...note.tags.flatMap(words),
      ]);
      const keywordMatches = [...subjectWords].filter(word => noteWords.has(word)).length;
      const areaMatch =
        area &&
        area !== "all" &&
        note.area.toLowerCase().includes(area.toLowerCase());
      const noteDate = new Date(`${note.date}T12:00:00`);
      const sameSeasonLastYear =
        noteDate.getFullYear() < today.getFullYear() &&
        Math.abs(noteDate.getMonth() - today.getMonth()) <= 1;

      const relatedByContent = keywordMatches > 0;

      return {
        note,
        score:
          keywordMatches * 3 +
          (areaMatch && relatedByContent ? 2 : 0) +
          (sameSeasonLastYear && relatedByContent ? 4 : 0),
      };
    })
    .filter(result => result.score > 0)
    .sort((a, b) => b.score - a.score || b.note.date.localeCompare(a.note.date))
    .slice(0, limit)
    .map(result => result.note);
}
