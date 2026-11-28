// THE WORLD - Saturday 28 November 2026.
// Entry program for make.fun competition news-image-20261128 ("Sum up 28
// November's world news in one image"). The front page itself is the file
// entry.png beside this program: five verified stories from Saturday 28
// November 2026 (Kunar school blast, Victoria election, Taiwan vote,
// the record drone night over Russia and Ukraine, the Riyadh missile
// intercept) plus an ALSO TODAY ticker. This program checks that picture
// against the gate's limits and copies it into the grader's output slot.
// It uses only the Node standard library, reaches no network, and writes
// the same bytes on every run.
//
// Local run: mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const PICTURE_NAME = "entry.png";
const BYTE_LIMIT = 1024 * 1024;
const EDGE_LIMIT = 1024;

const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
const sourcePath = new URL(`./${PICTURE_NAME}`, import.meta.url);
const targetPath = join(outDir, PICTURE_NAME);

const picture = readFileSync(sourcePath);
const problems = checkPicture(picture);
for (const problem of problems) console.error(problem);

mkdirSync(outDir, { recursive: true });
copyFileSync(sourcePath, targetPath);

// Read the copy back and prove it is the same picture: a run that wrote
// different bytes is a broken run, so it fails here instead of passing a
// bad file to the gate.
const written = readFileSync(targetPath);
if (!written.equals(picture)) {
  console.error(`copy mismatch: ${targetPath} differs from ${PICTURE_NAME}`);
  process.exit(1);
}
const digest = createHash("sha256").update(written).digest("hex");

const dims = readDimensions(picture);
console.log(
  `wrote ${targetPath} (${picture.length.toLocaleString("en-US")} bytes` +
    (dims ? `, ${dims.width}x${dims.height} px` : "") +
    `, sha256 ${digest})`,
);

// A JPEG's width and height from its first frame header, or null when the
// bytes are not a JPEG this reader understands. Walks the segment list
// from the start-of-image marker until a start-of-frame marker appears.
function readDimensions(bytes: Buffer): { width: number; height: number } | null {
  if (bytes.length < 3 || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) return null;
  let pos = 2;
  while (pos + 9 <= bytes.length && bytes[pos] === 0xff) {
    const marker = bytes[pos + 1]!;
    if (marker === 0xff) {
      pos += 1;
    } else if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) {
      pos += 2;
    } else if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { width: (bytes[pos + 7]! << 8) | bytes[pos + 8]!, height: (bytes[pos + 5]! << 8) | bytes[pos + 6]! };
    } else if (marker === 0xd9 || marker === 0xda) {
      return null;
    } else {
      pos += 2 + ((bytes[pos + 2]! << 8) | bytes[pos + 3]!);
    }
  }
  return null;
}

// Every gate limit the picture breaks, one line each; empty when it is
// inside them all. The gate itself still makes the final call.
function checkPicture(bytes: Buffer): string[] {
  const found: string[] = [];
  if (bytes.length > BYTE_LIMIT) {
    found.push(
      `picture over cap: ${PICTURE_NAME} is ${bytes.length.toLocaleString("en-US")} bytes (max ${BYTE_LIMIT.toLocaleString("en-US")})`,
    );
  }
  const dims = readDimensions(bytes);
  if (dims === null) {
    found.push(`picture unreadable: ${PICTURE_NAME} is not a JPEG whose size can be read`);
  } else if (dims.width > EDGE_LIMIT || dims.height > EDGE_LIMIT) {
    found.push(
      `picture over cap: ${PICTURE_NAME} is ${dims.width}x${dims.height} px (max ${EDGE_LIMIT}x${EDGE_LIMIT})`,
    );
  }
  return found;
}
