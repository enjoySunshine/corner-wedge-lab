#!/usr/bin/env node
/**
 * build-corner-wedge.mjs — 生成「圆角四分之一楔」标注图。
 *
 * 用户给定的量测约定与本仓库 src/arc.js（d3-shape）完全一致：
 *   innerRadius = 0，outerRadius = 40，startAngle = 0，endAngle = pi/2，
 *   cornerRadius = 8。规格角 0 在正上方，角度沿屏幕顺时针增大，
 *   半径 R 处的点为 (R sin θ, -R cos θ)。
 *
 * 关键几何（四位小数与题面一致）：
 *   外弧切点 S = (10.0000, -38.7298)，E = (38.7298, -10.0000)
 *   上圆角圆心 C1 = (8.0000, -30.9839)，切点 A = (0.0000, -30.9839)
 *   右圆角圆心 C2 = (30.9839, -8.0000)，切点 B = (30.9839, 0.0000)
 *   原直角尖 T1 = (0, -40)，T2 = (40, 0)，保留为空心小圈但不画直角外弧。
 *
 * SVG 内部直接使用量测坐标，只通过一个 transform 映射到 1100×760 画布。
 * 主轮廓路径直接调用仓库的 arc()，避免手写弧段与 d3-shape 产生偏差。
 *
 * 运行：node scripts/build-corner-wedge.mjs
 */

import assert from "node:assert/strict";
import {writeFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {dirname, join} from "node:path";
import d3arc from "../src/arc.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

// ---------------------------------------------------------------- 规格常量
const R_OUT = 40;
const R_IN = 0;
const A0 = 0;
const A1 = Math.PI / 2; // 记录值 1.5708 是 pi/2 的四位小数
const CORNER_R = 8;

// 画布尺寸同时作为紧裁切视口尺寸；viewBox 只裁掉多余留白，坐标映射不变。
const W = 675;
const H = 700;
const VB_X = 215;
const VB_Y = -15;
const CX = 260;
const CY = 600;
const SCALE = 14;

const INK = "#111827";
const LABEL_INK = "#1f2937";
const FONT = "Arial, 'Helvetica Neue', Helvetica, 'DejaVu Sans', sans-serif";

const OUTLINE_STROKE_PX = 2.8;
const MARKER_STROKE_PX = 2.4;
const CROSS_STROKE_PX = 2.6;
const CROSS_HALF_PX = 17;
const TIP_RADIUS_PX = 13;
const LABEL_FONT_PX = 29;
const LABEL_HALO_PX = 3.2;

const f4 = (n) => String(Number(n.toFixed(4)));
const toDataX = (px) => (px - CX) / SCALE;
const toDataY = (py) => (py - CY) / SCALE;

// ---------------------------------------------------------------- 几何核验
// 圆角圆心到原点距离为 R_OUT - CORNER_R = 32。
const CENTER_D = R_OUT - CORNER_R;
const STRAIGHT_LEN = Math.sqrt(CENTER_D * CENTER_D - CORNER_R * CORNER_R); // sqrt(960)
const CUT_ANGLE = Math.asin(CORNER_R / CENTER_D); // asin(8/32) = 0.252680...

const C1 = [CORNER_R, -STRAIGHT_LEN];
const C2 = [STRAIGHT_LEN, -CORNER_R];
const A = [0, -STRAIGHT_LEN];
const B = [STRAIGHT_LEN, 0];
const S = [
  R_OUT * Math.sin(CUT_ANGLE),
  -R_OUT * Math.cos(CUT_ANGLE),
];
const E = [
  R_OUT * Math.sin(A1 - CUT_ANGLE),
  -R_OUT * Math.cos(A1 - CUT_ANGLE),
];
const T1 = [0, -R_OUT];
const T2 = [R_OUT, 0];

const OUTER_SWEEP = A1 - 2 * CUT_ANGLE;
const OUTER_LEN = R_OUT * OUTER_SWEEP;
const FILLET_SWEEP = Math.PI / 2 + CUT_ANGLE;
const FILLET_LEN = CORNER_R * FILLET_SWEEP;
const TIP_GAP = Math.hypot(T1[0] - S[0], T1[1] - S[1]);
const CHORD_SE = Math.hypot(S[0] - E[0], S[1] - E[1]);

assert.equal(f4(STRAIGHT_LEN), "30.9839");
assert.deepEqual(S.map(f4), ["10", "-38.7298"]);
assert.deepEqual(E.map(f4), ["38.7298", "-10"]);
assert.deepEqual(C1.map(f4), ["8", "-30.9839"]);
assert.deepEqual(C2.map(f4), ["30.9839", "-8"]);
assert.equal(f4(OUTER_SWEEP), "1.0654");
assert.equal(f4(OUTER_LEN), "42.6174");
assert.equal(f4(FILLET_LEN), "14.5878");
assert.equal(f4(TIP_GAP), "10.0803");
assert.equal(f4(CHORD_SE), "40.6301");
// 题面的 71.7930 是用已四舍五入的分段长度相加：42.6174 + 2 × 14.5878。
assert.equal((42.6174 + 2 * 14.5878).toFixed(4), "71.7930");

// ---------------------------------------------------------------- d3-shape 路径
const wedgeArc = d3arc()
  .innerRadius(R_IN)
  .outerRadius(R_OUT)
  .startAngle(A0)
  .endAngle(A1)
  .cornerRadius(CORNER_R);
wedgeArc.digits(4);
const outlineD = wedgeArc({});

const expectedD =
  "M0,-30.9839A8,8,0,0,1,10,-38.7298A40,40,0,0,1,38.7298,-10" +
  "A8,8,0,0,1,30.9839,0L0,0Z";
assert.equal(outlineD, expectedD, "d3 arc path must match the specified wedge");

// ---------------------------------------------------------------- 标签位置
// 两个圆角标签分别定位。右侧文字保持水平，因此不直接做几何反射，
// 而是把它放在圆角内侧并留出文字宽度，避免末位数字压到弧线上。
const filletTopScreen = [350, 122];
const filletRightScreen = [680, 548];
const labelSpecs = [
  {
    id: "length-outer",
    text: "42.6174",
    screen: [704, 158],
  },
  {
    id: "length-fillet-top",
    text: "14.5878",
    screen: filletTopScreen,
  },
  {
    id: "length-fillet-right",
    text: "14.5878",
    screen: filletRightScreen,
  },
];

const labels = labelSpecs
  .map((label) => {
    const [px, py] = label.screen;
    const x = f4(toDataX(px));
    const y = f4(toDataY(py));
    return `      <text id="${label.id}" x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central" ` +
      `font-family="${FONT}" font-size="${f4(LABEL_FONT_PX / SCALE)}" font-weight="600" ` +
      `fill="${LABEL_INK}" stroke="#ffffff" stroke-width="${f4(LABEL_HALO_PX / SCALE)}" ` +
      `paint-order="stroke" stroke-linejoin="round">${label.text}</text>`;
  })
  .join("\n");

const crossHalf = f4(CROSS_HALF_PX / SCALE);
const outlineStroke = f4(OUTLINE_STROKE_PX / SCALE);
const markerStroke = f4(MARKER_STROKE_PX / SCALE);
const crossStroke = f4(CROSS_STROKE_PX / SCALE);
const tipRadius = f4(TIP_RADIUS_PX / SCALE);

const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="${VB_X} ${VB_Y} ${W} ${H}" role="img" aria-labelledby="title desc">
  <title id="title">圆角四分之一楔的分段弧长</title>
  <desc id="desc">圆心在 (0,0)，内半径 0、外半径 40，角度 0 到 1.5708，两端圆角半径 8。外弧从 (10.0000,-38.7298) 到 (38.7298,-10.0000)，弧长 42.6174；上方和右方圆角各长 14.5878；两条直边各长 30.9839。原直角尖 (0,-40) 与 (40,0) 用空心小圈标出，直角外弧不画；圆心有小十字。</desc>

  <rect x="${VB_X}" y="${VB_Y}" width="${W}" height="${H}" fill="#ffffff"/>

  <!-- 所有几何坐标均为题面量测坐标；组变换把数据单位映射为屏幕像素。 -->
  <g transform="translate(${CX} ${CY}) scale(${SCALE})">
    <!-- 完整实线边界：左直边 O->(0,-30.9839)、上圆角、外弧、右圆角、下直边 ->O。 -->
    <path id="rounded-quarter-wedge-outline" d="${outlineD}" fill="none" stroke="${INK}" stroke-width="${outlineStroke}" stroke-linecap="round" stroke-linejoin="miter"/>

    <!-- 圆心 (0,0) 的小十字。 -->
    <g id="center-cross" stroke="${INK}" stroke-width="${crossStroke}" stroke-linecap="round">
      <line x1="-${crossHalf}" y1="0" x2="${crossHalf}" y2="0"/>
      <line x1="0" y1="-${crossHalf}" x2="0" y2="${crossHalf}"/>
    </g>

    <!-- 留在实线外面的两个原直角尖；空心圈不与任何实线相接。 -->
    <g id="original-right-angle-tips" fill="none" stroke="${INK}" stroke-width="${markerStroke}">
      <circle id="tip-top-0-minus-40" cx="0" cy="-40" r="${tipRadius}"/>
      <circle id="tip-right-40-0" cx="40" cy="0" r="${tipRadius}"/>
    </g>

    <!-- 分段长度标注：外弧一个，两个圆角各一个。 -->
    <g id="segment-length-labels">
${labels}
    </g>
  </g>
</svg>
`;

const svgInline = svg.replace(/^<\?xml version="1\.0" encoding="UTF-8"\?>\n/, "");

const html = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1"/>
  <title>圆角四分之一楔 · 42.6174 / 14.5878 ×2</title>
  <style>
    html, body { margin: 0; padding: 0; background: #ffffff; }
    body { display: flex; align-items: center; justify-content: center; min-height: 100vh; }
    svg { display: block; width: min(100vw, ${W}px); height: auto; }
  </style>
</head>
<body>
${svgInline}
</body>
</html>
`;

writeFileSync(join(ROOT, "corner-wedge.svg"), svg, "utf8");
writeFileSync(join(ROOT, "corner-wedge.html"), html, "utf8");

console.log(`wrote corner-wedge.svg (${svg.length} bytes)`);
console.log(`wrote corner-wedge.html (${html.length} bytes)`);
console.log(`path: ${outlineD}`);
console.log(
  `checks: straight=${f4(STRAIGHT_LEN)} outer=${f4(OUTER_LEN)} ` +
  `fillet=${f4(FILLET_LEN)} tipGap=${f4(TIP_GAP)} chord=${f4(CHORD_SE)}`,
);
