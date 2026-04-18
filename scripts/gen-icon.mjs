#!/usr/bin/env node
// 1024x1024 のトンボアイコンを生成する。背景透明 + 黄色の角丸正方形 + 抽象トンボ。
import { PNG } from "pngjs";
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";

const SIZE = 1024;
const png = new PNG({ width: SIZE, height: SIZE });

// Palette
const BG = [255, 213, 84, 255]; // warm yellow
const BODY = [40, 45, 70, 255]; // indigo
const WING = [255, 255, 255, 210]; // translucent white
const WING_EDGE = [40, 45, 70, 140];

function setPixel(x, y, rgba) {
  if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) return;
  const idx = (SIZE * Math.floor(y) + Math.floor(x)) << 2;
  const [r, g, b, a] = rgba;
  const alpha = a / 255;
  const inv = 1 - alpha;
  png.data[idx] = Math.round(png.data[idx] * inv + r * alpha);
  png.data[idx + 1] = Math.round(png.data[idx + 1] * inv + g * alpha);
  png.data[idx + 2] = Math.round(png.data[idx + 2] * inv + b * alpha);
  png.data[idx + 3] = Math.min(255, png.data[idx + 3] + a);
}

function fillRoundedSquare(cx, cy, halfSize, radius, rgba) {
  for (let y = cy - halfSize; y < cy + halfSize; y++) {
    for (let x = cx - halfSize; x < cx + halfSize; x++) {
      const dx = Math.max(0, Math.abs(x - cx) - (halfSize - radius));
      const dy = Math.max(0, Math.abs(y - cy) - (halfSize - radius));
      if (dx * dx + dy * dy <= radius * radius) {
        setPixel(x, y, rgba);
      }
    }
  }
}

function fillEllipseRotated(cx, cy, rx, ry, angleDeg, rgba, edgeRgba = null) {
  const cos = Math.cos((angleDeg * Math.PI) / 180);
  const sin = Math.sin((angleDeg * Math.PI) / 180);
  const bounds = Math.max(rx, ry) + 2;
  for (let y = cy - bounds; y < cy + bounds; y++) {
    for (let x = cx - bounds; x < cx + bounds; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const rxAxis = dx * cos + dy * sin;
      const ryAxis = -dx * sin + dy * cos;
      const v = (rxAxis * rxAxis) / (rx * rx) + (ryAxis * ryAxis) / (ry * ry);
      if (v <= 1.0) {
        if (edgeRgba && v >= 0.85) {
          setPixel(x, y, edgeRgba);
        } else {
          setPixel(x, y, rgba);
        }
      }
    }
  }
}

function fillCircle(cx, cy, r, rgba) {
  for (let y = cy - r; y < cy + r; y++) {
    for (let x = cx - r; x < cx + r; x++) {
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy <= r * r) {
        setPixel(x, y, rgba);
      }
    }
  }
}

// Clear
for (let i = 0; i < SIZE * SIZE; i++) {
  const idx = i << 2;
  png.data[idx] = 0;
  png.data[idx + 1] = 0;
  png.data[idx + 2] = 0;
  png.data[idx + 3] = 0;
}

// Rounded yellow background
fillRoundedSquare(SIZE / 2, SIZE / 2, SIZE / 2 - 40, 180, BG);

// Dragonfly
const cx = SIZE / 2;
const cy = SIZE / 2;

// Wings — 4枚、上2枚と下2枚を少しずらす
const wingRx = 280;
const wingRy = 80;
const upperOffsetY = -80;
const lowerOffsetY = 80;
const wingOffsetX = 240;

// Upper wings (左右)
fillEllipseRotated(cx - wingOffsetX, cy + upperOffsetY, wingRx, wingRy, -14, WING, WING_EDGE);
fillEllipseRotated(cx + wingOffsetX, cy + upperOffsetY, wingRx, wingRy, 14, WING, WING_EDGE);

// Lower wings (左右)
fillEllipseRotated(cx - wingOffsetX, cy + lowerOffsetY, wingRx - 30, wingRy - 10, 14, WING, WING_EDGE);
fillEllipseRotated(cx + wingOffsetX, cy + lowerOffsetY, wingRx - 30, wingRy - 10, -14, WING, WING_EDGE);

// Body (縦長)
fillEllipseRotated(cx, cy, 38, 340, 0, BODY);

// Head
fillCircle(cx, cy - 320, 62, BODY);

// Eyes (白い小さな円 x2)
fillCircle(cx - 22, cy - 330, 13, [255, 255, 255, 255]);
fillCircle(cx + 22, cy - 330, 13, [255, 255, 255, 255]);

// Tail segments (細いライン)
for (let i = 0; i < 4; i++) {
  const segY = cy + 240 + i * 28;
  fillEllipseRotated(cx, segY, 20, 5, 0, [255, 213, 84, 255]);
}

// Write
const outPath = process.argv[2] || "src-tauri/icons/base.png";
mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, PNG.sync.write(png));
console.log(`wrote ${outPath}`);
