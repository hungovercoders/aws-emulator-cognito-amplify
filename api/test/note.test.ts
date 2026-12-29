import assert from "node:assert/strict";
import { test } from "node:test";
import { parseNote } from "../src/note.ts";

test("accepts a note and trims the beer", () => {
  assert.deepEqual(parseNote('{"beer":" IPA ","rating":4}'), { note: { beer: "IPA", rating: 4 } });
});

for (const body of [undefined, "", "{", "null", "[]", '{"rating":4}', '{"beer":" ","rating":4}', '{"beer":"IPA","rating":6}', '{"beer":"IPA","rating":2.5}', '{"beer":"IPA","rating":"4"}']) {
  test(`refuses ${body}`, () => assert.ok("error" in parseNote(body)));
}
