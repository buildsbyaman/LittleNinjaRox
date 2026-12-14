import assert from "node:assert/strict";
import test from "node:test";
import { certificatePresentation } from "../lib/certificate-details.ts";

test("certificatePresentation returns participation when position is empty", () => {
  for (const position of [undefined, "", "   "]) {
    const result = certificatePresentation({
      name: "Little Ninja Run",
      category: "Under 8",
      position,
    });
    assert.equal(result.kind, "participation");
    assert.equal(result.title, "Certificate of Participation");
    assert.equal(result.subtitle, "For showing true ninja spirit and successfully completing");
    assert.equal(result.activity, "Little Ninja Run · Under 8");
    assert.equal(result.position, "");
  }
});

test("certificatePresentation returns achievement with bold Position suffix", () => {
  const result = certificatePresentation({
    name: "Little Ninja Run",
    category: "Under 8",
    position: "  1st  ",
  });
  assert.equal(result.kind, "achievement");
  assert.equal(result.title, "Certificate of Achievement");
  assert.equal(result.subtitle, "For showing true ninja spirit and achieving 1st Position in");
  assert.deepEqual(result.subtitleParts, [
    { text: "For showing true ninja spirit and achieving ", bold: false },
    { text: "1st Position", bold: true },
    { text: " in", bold: false },
  ]);
  assert.equal(result.activity, "Little Ninja Run · Under 8");
  assert.equal(result.position, "1st");
  assert.equal(result.positionLabel, "1st Position");
});

test("certificatePresentation avoids duplicating trailing Position word", () => {
  const result = certificatePresentation({
    name: "Little Ninja Run",
    category: "Under 8",
    position: "2nd Position",
  });
  assert.equal(result.subtitle, "For showing true ninja spirit and achieving 2nd Position in");
  assert.deepEqual(result.subtitleParts, [
    { text: "For showing true ninja spirit and achieving ", bold: false },
    { text: "2nd Position", bold: true },
    { text: " in", bold: false },
  ]);
});

test("certificatePresentation omits duplicate or empty category from activity", () => {
  assert.equal(
    certificatePresentation({ name: "Little Ninja Run", category: "Little Ninja Run", position: "2nd" }).activity,
    "Little Ninja Run",
  );
  assert.equal(
    certificatePresentation({ name: "Little Ninja Run", category: "", position: "3rd" }).activity,
    "Little Ninja Run",
  );
});
