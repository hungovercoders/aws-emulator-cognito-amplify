export interface NewNote {
  beer: string;
  rating: number;
}

/** A tasting note from a request body, or why it is not one. */
export function parseNote(body: string | undefined): { note: NewNote } | { error: string } {
  let value: unknown;
  try {
    value = JSON.parse(body ?? "");
  } catch {
    return { error: "The body must be JSON" };
  }
  const { beer, rating } = (value ?? {}) as Record<string, unknown>;
  if (typeof beer !== "string" || beer.trim() === "" || beer.length > 100) return { error: "beer must be 1 to 100 characters" };
  if (typeof rating !== "number" || !Number.isInteger(rating) || rating < 1 || rating > 5) return { error: "rating must be a whole number from 1 to 5" };
  return { note: { beer: beer.trim(), rating } };
}
