#!/usr/bin/env node
/**
 * render-corner-wedge-png.mjs — 将 corner-wedge.svg 栅格化为 corner-wedge.png。
 *
 * 使用 @resvg/resvg-js 进行标准 SVG 渲染；默认放大 2 倍。
 * 依赖仅用于本地出图，生成的 SVG/HTML 本身不依赖该包。
 *
 * 运行：node scripts/render-corner-wedge-png.mjs [scale]
 */

import {readFileSync, writeFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {dirname, join} from "node:path";
import {Resvg} from "@resvg/resvg-js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const scale = Number(process.argv[2] || 2);

const svgPath = join(root, "corner-wedge.svg");
const pngPath = join(root, "corner-wedge.png");
const svg = readFileSync(svgPath, "utf8");

const resvg = new Resvg(svg, {
  fitTo: {mode: "zoom", value: scale},
  font: {
    loadSystemFonts: true,
    defaultFontFamily: "DejaVu Sans",
  },
  background: "#ffffff",
});

const png = resvg.render().asPng();
writeFileSync(pngPath, png);
console.log(`wrote ${pngPath} (${png.length} bytes, zoom x${scale})`);
