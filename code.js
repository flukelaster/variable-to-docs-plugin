// Variable → Docs Generator
// Supports COLOR, FLOAT (number/spacing), and STRING (typeface) variables

figma.showUI(__html__, { width: 420, height: 560, title: "Variable → Docs" });

// ─── Constants ───────────────────────────────────────────────────────────────

const C = {
  FRAME_W:     1440,
  FRAME_PAD:   48,
  SECTION_GAP: 48,
  GROUP_GAP:   20,
  ROW_GAP:     32,
  SWATCH_GAP:  6,
  SWATCH_R:    8,
  // Color
  COL_W:       192,
  COL_RECT:    32,
  COL_RECT_R:  6,
  // Number (legacy swatch)
  NUM_W:       220,
  NUM_BAR_MAX: 96,
  // Number table (spec format)
  NUM_COL1_W:    140,
  NUM_COL2_W:    60,
  NUM_BAR_SCALE: 400,
  NUM_BAR_H:     10,
  NUM_BAR_R:     3,
  // Typeface (legacy swatch)
  TYPE_W:      280,
  TYPE_PAD:    12,
  // Typography table (spec format)
  TYPE_COL1_W: 180,
  TYPE_COL2_W: 260,
};

// ─── Colors ──────────────────────────────────────────────────────────────────

function hexToRgb(hex) {
  const h = hex.replace("#", "");
  return {
    r: parseInt(h.slice(0, 2), 16) / 255,
    g: parseInt(h.slice(2, 4), 16) / 255,
    b: parseInt(h.slice(4, 6), 16) / 255,
  };
}

function rgbToHex(r, g, b) {
  return "#" + [r, g, b].map(function(n) {
    return Math.round(n * 255).toString(16).padStart(2, "0").toUpperCase();
  }).join("");
}

function luminance(r, g, b) { return 0.299 * r + 0.587 * g + 0.114 * b; }

const BLUE         = hexToRgb("#2563EB");
const DARK         = { r: 0.098, g: 0.118, b: 0.157 };
const GRAY         = { r: 0.5,   g: 0.55,  b: 0.62  };
const WHITE        = { r: 1, g: 1, b: 1 };
const BORD         = { r: 0.882, g: 0.902, b: 0.925 };
const PURPLE       = hexToRgb("#9B8AFB");
const PURPLE_LABEL = hexToRgb("#6B4EFF");
const BAR_TRACK    = hexToRgb("#F0EDFF");
const BAR_FILL     = hexToRgb("#C4B8FF");
const BAR_STROKE   = hexToRgb("#9B8AFB");
const ACCENT_FILL  = hexToRgb("#EDE9FF");

// ─── Resolve value (follow aliases) ──────────────────────────────────────────

function resolveValue(variable, modeId, byId, depth) {
  if (depth === undefined) depth = 0;
  if (depth > 8) return null;

  let val;
  if (Object.prototype.hasOwnProperty.call(variable.valuesByMode, modeId)) {
    val = variable.valuesByMode[modeId];
  } else {
    const vals = Object.values(variable.valuesByMode);
    if (!vals.length) return null;
    val = vals[0];
  }

  if (val === null || val === undefined) return null;

  if (typeof val === "object" && val !== null && "type" in val && val.type === "VARIABLE_ALIAS") {
    const target = byId[val.id];
    return target ? resolveValue(target, modeId, byId, depth + 1) : null;
  }

  return val;
}

// ─── Group variables by path ─────────────────────────────────────────────────

function groupVars(variables, modeId, byId) {
  const groups = new Map();

  for (const v of variables) {
    const parts = v.name.split("/");
    const level = parts[parts.length - 1];
    const groupKey = parts.slice(0, -1).join("/") || "_root";
    const groupLabel = parts.slice(0, -1).join(" / ").toLowerCase() || v.name.toLowerCase();

    const val = resolveValue(v, modeId, byId);
    if (val === null) continue;

    if (!groups.has(groupKey)) groups.set(groupKey, { label: groupLabel, items: [] });
    groups.get(groupKey).items.push({ level, fullName: v.name, value: val, variable: v });
  }

  for (const g of groups.values()) {
    g.items.sort(function(a, b) {
      // FLOAT: sort by actual value descending
      if (typeof a.value === "number" && typeof b.value === "number") return b.value - a.value;
      // Other types: numeric prefix then alphabetical
      const na = parseInt(a.level), nb = parseInt(b.level);
      if (!isNaN(na) && !isNaN(nb)) return nb - na;
      return a.level.localeCompare(b.level);
    });
  }

  return groups;
}

// ─── Node helpers ─────────────────────────────────────────────────────────────

function makeRect(name, w, h, color, alpha, radius) {
  const r = figma.createRectangle();
  r.name = name;
  r.resize(w, h);
  if (radius) r.cornerRadius = radius;
  r.fills = [{ type: "SOLID", color: { r: color.r, g: color.g, b: color.b }, opacity: alpha || 1 }];
  return r;
}

function makeText(chars, size, weight, color, alpha) {
  const t = figma.createText();
  t.fontName = { family: "Inter", style: weight };
  t.characters = chars;
  t.fontSize = size;
  t.fills = [{ type: "SOLID", color, opacity: alpha || 1 }];
  return t;
}

function addBorder(node, color, weight) {
  node.strokes = [{ type: "SOLID", color }];
  node.strokeWeight = weight || 1;
  node.strokeAlign = "INSIDE";
}

// ─── Auto-layout frame factories ─────────────────────────────────────────────

function hBox(name, gap, pVert, pHoriz) {
  const f = figma.createFrame();
  f.name = name;
  f.layoutMode = "HORIZONTAL";
  f.primaryAxisSizingMode = "AUTO";
  f.counterAxisSizingMode = "AUTO";
  f.counterAxisAlignItems = "CENTER";
  f.itemSpacing = gap || 0;
  f.paddingTop = pVert || 0;
  f.paddingBottom = pVert || 0;
  f.paddingLeft = pHoriz || 0;
  f.paddingRight = pHoriz || 0;
  f.fills = [];
  f.clipsContent = false;
  return f;
}

function vBox(name, gap, pad) {
  const f = figma.createFrame();
  f.name = name;
  f.layoutMode = "VERTICAL";
  f.primaryAxisSizingMode = "AUTO";
  f.counterAxisSizingMode = "AUTO";
  f.counterAxisAlignItems = "MIN";
  f.itemSpacing = gap || 0;
  f.paddingTop = pad || 0;
  f.paddingBottom = pad || 0;
  f.paddingLeft = pad || 0;
  f.paddingRight = pad || 0;
  f.fills = [];
  f.clipsContent = false;
  return f;
}

// ─── Color-box main component (single component, instances override content) ─

function createColorBoxComponent() {
  const comp = figma.createComponent();
  comp.name = "color-box";
  comp.layoutMode = "HORIZONTAL";
  comp.primaryAxisSizingMode = "FIXED";
  comp.counterAxisSizingMode = "AUTO";
  comp.counterAxisAlignItems = "CENTER";
  comp.itemSpacing = 8;
  comp.paddingTop = 4;
  comp.paddingBottom = 4;
  comp.paddingLeft = 6;
  comp.paddingRight = 8;
  comp.resize(C.COL_W, 40);
  comp.fills = [{ type: "SOLID", color: WHITE }];
  comp.cornerRadius = C.SWATCH_R;
  addBorder(comp, BORD);

  // Placeholder color rect
  const rect = makeRect("color", C.COL_RECT, C.COL_RECT, DARK, 1, C.COL_RECT_R);
  rect.layoutAlign = "CENTER";
  comp.appendChild(rect);

  // Placeholder labels
  const textCol = vBox("labels", 2);
  textCol.layoutGrow = 1;
  textCol.appendChild(makeText("Label", 11, "Medium", DARK));
  textCol.appendChild(makeText("#000000", 10, "Regular", GRAY));
  comp.appendChild(textCol);

  return comp;
}

function createColorBoxInstance(mainComp, item) {
  if (typeof item.value !== "object" || !("r" in item.value)) return null;
  const color = item.value;
  const hex = rgbToHex(color.r, color.g, color.b);
  const alpha = color.a !== undefined ? color.a : 1;

  const inst = mainComp.createInstance();
  inst.name = item.level;

  // Override color rect fill
  const rect = inst.findOne(function(n) { return n.name === "color"; });
  if (rect) {
    const pureColor = { r: color.r, g: color.g, b: color.b };
    const fill = { type: "SOLID", color: pureColor, opacity: alpha };
    try {
      rect.fills = [figma.variables.setBoundVariableForPaint(fill, "color", item.variable)];
    } catch (_) {
      rect.fills = [fill];
    }
    if (luminance(color.r, color.g, color.b) > 0.88) {
      addBorder(rect, BORD);
    } else {
      rect.strokes = [];
    }
  }

  // Override label texts
  const labels = inst.findOne(function(n) { return n.name === "labels"; });
  if (labels && labels.children) {
    if (labels.children[0]) labels.children[0].characters = item.level;
    const hexLabel = alpha < 0.999 ? hex + " / " + Math.round(alpha * 100) + "%" : hex;
    if (labels.children[1]) labels.children[1].characters = hexLabel;
  }

  return inst;
}

// ─── Color swatch (legacy frame, used as fallback) ───────────────────────────

function buildColorSwatch(item) {
  if (typeof item.value !== "object" || !("r" in item.value)) return null;
  const color = item.value;
  const hex = rgbToHex(color.r, color.g, color.b);
  const alpha = color.a !== undefined ? color.a : 1;

  const frame = hBox(item.level, 8, 4, 0);
  frame.paddingLeft = 6;
  frame.paddingRight = 8;
  frame.primaryAxisSizingMode = "FIXED";
  frame.counterAxisSizingMode = "AUTO";
  frame.counterAxisAlignItems = "CENTER";
  frame.resize(C.COL_W, 40);
  frame.fills = [{ type: "SOLID", color: WHITE }];
  frame.cornerRadius = C.SWATCH_R;
  addBorder(frame, BORD);

  const pureColor = { r: color.r, g: color.g, b: color.b };
  const fill = { type: "SOLID", color: pureColor, opacity: alpha };
  const rect = makeRect("color", C.COL_RECT, C.COL_RECT, pureColor, alpha, C.COL_RECT_R);
  rect.layoutAlign = "CENTER";
  try {
    rect.fills = [figma.variables.setBoundVariableForPaint(fill, "color", item.variable)];
  } catch (_) {
    rect.fills = [fill];
  }
  if (luminance(color.r, color.g, color.b) > 0.88) addBorder(rect, BORD);
  frame.appendChild(rect);

  const textCol = vBox("labels", 2);
  textCol.layoutGrow = 1;
  textCol.appendChild(makeText(item.level, 11, "Medium", DARK));
  const hexLabel = alpha < 0.999 ? hex + " / " + Math.round(alpha * 100) + "%" : hex;
  textCol.appendChild(makeText(hexLabel, 10, "Regular", GRAY));
  frame.appendChild(textCol);

  return frame;
}

// ─── Number swatch ────────────────────────────────────────────────────────────

function buildNumberSwatch(item, maxVal) {
  const val = typeof item.value === "number" ? item.value : 0;

  const frame = hBox(item.level, 12, 10, 0);
  frame.paddingLeft = 12;
  frame.paddingRight = 12;
  frame.primaryAxisSizingMode = "FIXED";
  frame.counterAxisSizingMode = "AUTO";
  frame.counterAxisAlignItems = "CENTER";
  frame.resize(C.NUM_W, 40);
  frame.fills = [{ type: "SOLID", color: WHITE }];
  frame.cornerRadius = C.SWATCH_R;
  addBorder(frame, BORD);

  // Bar container (fixed width)
  const barArea = hBox("bar-area", 0, 0, 0);
  barArea.primaryAxisSizingMode = "FIXED";
  barArea.counterAxisSizingMode = "AUTO";
  barArea.counterAxisAlignItems = "CENTER";
  barArea.resize(C.NUM_BAR_MAX, 1);

  if (val === 0) {
    barArea.appendChild(makeRect("dot", 4, 4, BLUE, 1, 2));
  } else {
    const barW = Math.max(2, Math.round((val / maxVal) * C.NUM_BAR_MAX));
    barArea.appendChild(makeRect("bar", barW, C.NUM_BAR_H, BLUE, 1, C.NUM_BAR_R));
  }
  frame.appendChild(barArea);

  const textCol = vBox("labels", 2);
  textCol.layoutGrow = 1;
  textCol.appendChild(makeText(item.level, 11, "Medium", DARK));
  const suffix = String(val).indexOf(".") < 0 ? "px" : "";
  textCol.appendChild(makeText(String(val) + suffix, 10, "Regular", GRAY));
  frame.appendChild(textCol);

  return frame;
}

// ─── Typeface swatch ──────────────────────────────────────────────────────────

function buildTypefaceSwatch(item, loadedFonts) {
  const family = typeof item.value === "string" ? item.value : "Inter";

  const frame = vBox(item.level, 8, 0);
  frame.paddingTop = C.TYPE_PAD;
  frame.paddingBottom = C.TYPE_PAD;
  frame.paddingLeft = C.TYPE_PAD;
  frame.paddingRight = C.TYPE_PAD;
  frame.primaryAxisSizingMode = "AUTO";
  frame.counterAxisSizingMode = "FIXED";
  frame.resize(C.TYPE_W, 40);
  frame.fills = [{ type: "SOLID", color: WHITE }];
  frame.cornerRadius = C.SWATCH_R;
  addBorder(frame, BORD);

  // Font sample
  if (loadedFonts[family]) {
    try {
      const sample = figma.createText();
      sample.fontName = { family, style: "Regular" };
      sample.characters = "Aa Bb Cc 123";
      sample.fontSize = 20;
      sample.fills = [{ type: "SOLID", color: DARK }];
      try { sample.setBoundVariable("fontFamily", item.variable); } catch (_) {}
      frame.appendChild(sample);
    } catch (_) {
      frame.appendChild(makeText(family, 18, "Bold", DARK, 0.4));
    }
  } else {
    frame.appendChild(makeText(family, 18, "Bold", DARK, 0.4));
  }

  // Divider
  const divider = figma.createRectangle();
  divider.name = "divider";
  divider.resize(C.TYPE_W - C.TYPE_PAD * 2, 1);
  divider.fills = [{ type: "SOLID", color: BORD }];
  divider.layoutAlign = "STRETCH";
  frame.appendChild(divider);

  // Meta row: variable name · font family
  const metaRow = hBox("meta", 6, 0, 0);
  metaRow.counterAxisAlignItems = "CENTER";
  metaRow.appendChild(makeText(item.level, 11, "Medium", DARK));
  metaRow.appendChild(makeText("\u00b7", 10, "Regular", GRAY));
  metaRow.appendChild(makeText(family, 10, "Regular", GRAY));
  frame.appendChild(metaRow);

  return frame;
}

// ─── Shared group + grid builders ────────────────────────────────────────────

function buildGroup(label, swatchNodes) {
  const group = vBox(label, C.SWATCH_GAP);
  group.appendChild(makeText(label, 11, "Bold", BLUE));
  for (const sw of swatchNodes) {
    if (sw) group.appendChild(sw);
  }
  return group;
}

function buildSectionLabel(title, meta) {
  const col = vBox(title, 4);
  col.appendChild(makeText(title, 18, "Bold", BLUE));
  if (meta) col.appendChild(makeText(meta, 11, "Regular", GRAY));
  return col;
}

function buildGrid(groupArray, swatchFn, cols) {
  const grid = vBox("grid", C.ROW_GAP);
  for (let i = 0; i < groupArray.length; i += cols) {
    const row = hBox("row", C.GROUP_GAP, 0, 0);
    row.counterAxisAlignItems = "MIN";
    for (const g of groupArray.slice(i, i + cols)) {
      row.appendChild(buildGroup(g.label, g.items.map(swatchFn)));
    }
    grid.appendChild(row);
  }
  return grid;
}

// ─── Number table (primitive-number-spec format) ──────────────────────────────

function detectNumberGroupType(label) {
  const lower = (label || "").toLowerCase();
  const k = lower.split(" / ")[0].split("/")[0].trim();
  if (k === "radius")                                     return "radius";
  if (k === "spacing" || k === "space")                   return "spacing";
  if (lower.includes("icon"))                             return "icon";
  if (k === "size" || k === "comp" || k === "component")  return "pill";
  return "scale";
}

function buildScaleBar(val, maxVal) {
  const col3 = hBox("bar-wrap", 0);
  col3.layoutGrow = 1;
  col3.counterAxisAlignItems = "CENTER";

  const track = hBox("bar-track", 0);
  track.layoutGrow = 1;
  track.counterAxisSizingMode = "FIXED";
  track.resize(10, C.NUM_BAR_H);
  track.cornerRadius = 99;
  track.fills = [{ type: "SOLID", color: BAR_TRACK }];
  track.clipsContent = true;
  track.primaryAxisAlignItems = "MIN";

  if (val > 0) {
    const safeMax = maxVal > 0 ? maxVal : 1;
    const fillW = Math.max(2, Math.round((val / safeMax) * C.NUM_BAR_SCALE));
    const fill = makeRect("fill", fillW, C.NUM_BAR_H, BAR_FILL, 1, 99);
    track.appendChild(fill);
  }
  col3.appendChild(track);
  return col3;
}

function buildRadiusDemo(val, variable) {
  const col3 = hBox("radius-wrap", 0);
  col3.layoutGrow = 1;
  col3.counterAxisAlignItems = "CENTER";

  const BOX = 64;
  const box = makeRect("radius-box", BOX, BOX, ACCENT_FILL, 1, Math.min(val, 9999));
  addBorder(box, BAR_STROKE, 2);
  if (variable) { try { box.setBoundVariable("topLeftRadius", variable); box.setBoundVariable("topRightRadius", variable); box.setBoundVariable("bottomLeftRadius", variable); box.setBoundVariable("bottomRightRadius", variable); } catch (_) {} }
  col3.appendChild(box);
  return col3;
}

function buildSpacingDemo(val) {
  const BLOCK_W = 32, BLOCK_H = 32;
  const displayGap = val === 0 ? 0 : Math.max(4, Math.min(val, 80));

  const col3 = hBox("spacing-wrap", 0);
  col3.layoutGrow = 1;
  col3.counterAxisAlignItems = "CENTER";

  function makeBlock() {
    const b = makeRect("block", BLOCK_W, BLOCK_H, ACCENT_FILL, 1, 6);
    addBorder(b, BAR_STROKE);
    return b;
  }

  col3.appendChild(makeBlock());

  if (displayGap > 0) {
    const gapFrame = hBox("gap", 0);
    gapFrame.primaryAxisSizingMode = "FIXED";
    gapFrame.counterAxisSizingMode = "FIXED";
    gapFrame.resize(displayGap, BLOCK_H);
    gapFrame.fills = [{ type: "SOLID", color: BAR_FILL, opacity: 0.3 }];
    gapFrame.primaryAxisAlignItems = "SPACE_BETWEEN";
    gapFrame.counterAxisAlignItems = "CENTER";
    gapFrame.clipsContent = false;

    const TICK_H = Math.round(BLOCK_H * 0.55);
    gapFrame.appendChild(makeRect("tick-l", 1.5, TICK_H, PURPLE_LABEL, 0.5, 1));
    gapFrame.appendChild(makeText(String(val), 8, "Bold", PURPLE_LABEL));
    gapFrame.appendChild(makeRect("tick-r", 1.5, TICK_H, PURPLE_LABEL, 0.5, 1));

    col3.appendChild(gapFrame);
  }

  col3.appendChild(makeBlock());
  return col3;
}

function buildIconDemo(val, variable) {
  const col3 = hBox("icon-wrap", 0);
  col3.layoutGrow = 1;
  col3.counterAxisAlignItems = "CENTER";

  const size = Math.max(val, 4);
  const r = Math.min(8, Math.round(size * 0.15));

  const box = hBox("icon-box", 0);
  box.primaryAxisSizingMode = "FIXED";
  box.counterAxisSizingMode = "FIXED";
  box.resize(size, size);
  box.cornerRadius = r;
  box.fills = [{ type: "SOLID", color: ACCENT_FILL }];
  box.primaryAxisAlignItems = "CENTER";
  box.counterAxisAlignItems = "CENTER";
  addBorder(box, BAR_STROKE, 1.5);
  if (variable) { try { box.setBoundVariable("width", variable); box.setBoundVariable("height", variable); } catch (_) {} }

  const circleSize = Math.max(Math.round(size * 0.58), 4);
  const circle = makeRect("icon-circle", circleSize, circleSize, BAR_FILL, 1, 9999);
  box.appendChild(circle);

  col3.appendChild(box);
  return col3;
}

function buildPillDemo(val, variable) {
  const col3 = hBox("pill-wrap", 0);
  col3.layoutGrow = 1;
  col3.counterAxisAlignItems = "CENTER";

  const pill = hBox("pill", 0, 0, 16);
  pill.primaryAxisSizingMode = "FIXED";
  pill.counterAxisSizingMode = "FIXED";
  pill.resize(300, Math.max(val, 4));
  pill.cornerRadius = 99;
  pill.fills = [{ type: "SOLID", color: ACCENT_FILL }];
  pill.primaryAxisAlignItems = "CENTER";
  pill.counterAxisAlignItems = "CENTER";
  addBorder(pill, BAR_STROKE, 1.5);
  if (variable) { try { pill.setBoundVariable("height", variable); } catch (_) {} }

  const fontSize = Math.max(9, Math.min(14, Math.round(val * 0.25)));
  pill.appendChild(makeText("Label", fontSize, "Bold", PURPLE_LABEL));
  col3.appendChild(pill);
  return col3;
}

function buildNumberRow(item, maxVal, groupType) {
  const val = typeof item.value === "number" ? item.value : 0;

  const row = hBox(item.fullName, 20, 0, 0);
  row.layoutAlign = "STRETCH";
  row.primaryAxisSizingMode = "FIXED";
  row.counterAxisSizingMode = "AUTO";
  row.counterAxisAlignItems = "CENTER";
  const vPad = (groupType === "radius" || groupType === "pill") ? 16 : groupType === "icon" ? 8 : 12;
  row.paddingTop = vPad;
  row.paddingBottom = vPad;

  // Col 1: token name
  const col1 = vBox("token", 0);
  col1.counterAxisSizingMode = "FIXED";
  col1.resize(C.NUM_COL1_W, 10);
  const nameText = figma.createText();
  nameText.fontName = { family: "Inter", style: "Medium" };
  nameText.characters = item.level;
  nameText.fontSize = 12;
  nameText.fills = [{ type: "SOLID", color: PURPLE }];
  col1.appendChild(nameText);
  row.appendChild(col1);

  // Col 2: value
  const col2 = vBox("value", 0);
  col2.counterAxisSizingMode = "FIXED";
  col2.resize(C.NUM_COL2_W, 10);
  const suffix = String(val).indexOf(".") < 0 ? "px" : "";
  const valText = figma.createText();
  valText.fontName = { family: "Inter", style: "Regular" };
  valText.characters = String(val) + suffix;
  valText.fontSize = 12;
  valText.fills = [{ type: "SOLID", color: GRAY }];
  col2.appendChild(valText);
  row.appendChild(col2);

  // Col 3: context-aware visual
  const variable = item.variable || null;
  if (groupType === "radius") {
    row.appendChild(buildRadiusDemo(val, variable));
  } else if (groupType === "spacing" || groupType === "space") {
    row.appendChild(buildSpacingDemo(val));
  } else if (groupType === "pill") {
    row.appendChild(buildPillDemo(val, variable));
  } else if (groupType === "icon") {
    row.appendChild(buildIconDemo(val, variable));
  } else {
    row.appendChild(buildScaleBar(val, maxVal));
  }

  return row;
}

function buildNumberSection(numGroups, varCount, maxVal) {
  const section = vBox("Numbers", C.SECTION_GAP);
  section.layoutAlign = "STRETCH";

  section.appendChild(buildSectionLabel(
    "Numbers",
    numGroups.length + " groups \u00b7 " + varCount + " variables"
  ));

  let sectionNum = 0;
  for (const g of numGroups) {
    sectionNum++;
    const numStr = String(sectionNum).padStart(2, "0");

    const group = vBox(g.label, 0);
    group.layoutAlign = "STRETCH";

    const header = vBox("header", 4);
    header.appendChild(makeText(numStr, 11, "Bold", PURPLE_LABEL));
    header.appendChild(makeText(g.label, 22, "Bold", DARK));
    group.appendChild(header);

    group.appendChild(makeStretchDivider(2));

    const rowsWrap = vBox("rows", 0);
    rowsWrap.layoutAlign = "STRETCH";

    const groupType = detectNumberGroupType(g.label);
    for (let i = 0; i < g.items.length; i++) {
      rowsWrap.appendChild(buildNumberRow(g.items[i], maxVal, groupType));
      if (i < g.items.length - 1) {
        rowsWrap.appendChild(makeStretchDivider(1));
      }
    }

    group.appendChild(rowsWrap);
    section.appendChild(group);
  }

  return section;
}

// ─── Typography table (Text Styles spec format) ───────────────────────────────

function parseLineHeight(lh) {
  if (!lh) return "\u2014";
  if (lh.unit === "PERCENT") return lh.value.toFixed(2) + "%";
  if (lh.unit === "PIXELS")  return Math.round(lh.value) + "px";
  if (lh.unit === "AUTO")    return "Auto";
  return "\u2014";
}

function parseLetterSpacing(ls) {
  if (!ls) return "\u2014";
  if (ls.unit === "PERCENT") return ls.value.toFixed(2) + "%";
  if (ls.unit === "PIXELS")  return ls.value.toFixed(1) + "px";
  return "\u2014";
}

function groupTextStyles(styles) {
  const groups = new Map();
  for (const s of styles) {
    const groupKey = s.name.split("/")[0].trim();
    if (!groups.has(groupKey)) groups.set(groupKey, []);
    groups.get(groupKey).push(s);
  }
  return groups;
}

function makeStretchDivider(h) {
  const d = figma.createRectangle();
  d.name = "divider";
  d.resize(8, h || 1);
  d.fills = [{ type: "SOLID", color: BORD }];
  d.layoutAlign = "STRETCH";
  return d;
}

function buildTextStyleRow(style, loadedFonts, varByFamily) {
  const row = hBox(style.name, 24, 0, 0);
  row.layoutAlign = "STRETCH";
  row.primaryAxisSizingMode = "FIXED";
  row.counterAxisSizingMode = "AUTO";
  row.counterAxisAlignItems = "CENTER";
  row.paddingTop = 16;
  row.paddingBottom = 16;

  // Col 1: token name (purple, monospace-ish Inter Medium)
  const col1 = vBox("token", 0);
  col1.counterAxisSizingMode = "FIXED";
  col1.resize(C.TYPE_COL1_W, 10);
  const tokenDisplay = style.name.replace(/\//g, "_");
  const nameText = figma.createText();
  nameText.fontName = { family: "Inter", style: "Medium" };
  nameText.characters = tokenDisplay;
  nameText.fontSize = 12;
  nameText.fills = [{ type: "SOLID", color: PURPLE }];
  col1.appendChild(nameText);
  row.appendChild(col1);

  // Col 2: specs
  const col2 = vBox("specs", 3);
  col2.counterAxisSizingMode = "FIXED";
  col2.resize(C.TYPE_COL2_W, 10);
  const family  = style.fontName ? style.fontName.family : "Inter";
  const styleStr = style.fontName ? style.fontName.style  : "Regular";
  const sizeStr  = style.fontSize ? style.fontSize + "px"  : "\u2014";
  const lhStr    = parseLineHeight(style.lineHeight);
  const lsStr    = parseLetterSpacing(style.letterSpacing);
  col2.appendChild(makeText(family + " \u00b7 " + styleStr, 11, "Regular", GRAY));
  col2.appendChild(makeText(sizeStr + " / " + lhStr + " / " + lsStr, 10, "Regular", GRAY));
  row.appendChild(col2);

  // Col 3: live preview — apply the Text Style directly so it shows as linked style
  const col3 = vBox("preview", 0);
  col3.layoutGrow = 1;
  const fontKey = family + "|" + styleStr;
  const fontSize = style.fontSize || 16;
  try {
    if (loadedFonts[fontKey]) {
      const preview = figma.createText();
      preview.fontName = { family: family, style: styleStr };
      preview.characters = "Lorem ipsum";
      preview.fontSize = fontSize;
      // Apply the Text Style by ID so it links properly in Figma
      try { preview.textStyleId = style.id; } catch (_) {}
      preview.fills = [{ type: "SOLID", color: DARK }];
      col3.appendChild(preview);
    } else {
      col3.appendChild(makeText("Lorem ipsum", Math.min(fontSize, 32), "Regular", DARK, 0.4));
    }
  } catch (_) {
    col3.appendChild(makeText("Lorem ipsum", Math.min(fontSize, 32), "Regular", DARK, 0.4));
  }
  row.appendChild(col3);

  return row;
}

function buildTextStylesSection(textStyles, loadedFonts, varByFamily) {
  const section = vBox("Typography", C.SECTION_GAP);
  section.layoutAlign = "STRETCH";

  section.appendChild(buildSectionLabel(
    "Typeface",
    textStyles.length + " text styles"
  ));

  const groups = groupTextStyles(textStyles);
  let sectionNum = 0;

  for (const [groupKey, styles] of groups) {
    sectionNum++;
    const numStr = String(sectionNum).padStart(2, "0");

    const group = vBox(groupKey, 0);
    group.layoutAlign = "STRETCH";

    // Section label + title
    const header = vBox("header", 4);
    header.appendChild(makeText(numStr, 11, "Bold", PURPLE_LABEL));
    header.appendChild(makeText(groupKey, 22, "Bold", DARK));
    group.appendChild(header);

    // Title underline divider
    group.appendChild(makeStretchDivider(2));

    // Rows with dividers — in a padded container
    const rowsWrap = vBox("rows", 0);
    rowsWrap.layoutAlign = "STRETCH";
    rowsWrap.paddingTop = 0;

    for (let i = 0; i < styles.length; i++) {
      rowsWrap.appendChild(buildTextStyleRow(styles[i], loadedFonts, varByFamily));
      if (i < styles.length - 1) {
        rowsWrap.appendChild(makeStretchDivider(1));
      }
    }

    group.appendChild(rowsWrap);
    section.appendChild(group);
  }

  return section;
}

// ─── Build one mode frame ─────────────────────────────────────────────────────

function buildModeFrame(colorVars, floatVars, stringVars, textStyles, byId, modeId, modeName, collName, cols, loadedFonts) {
  const colorGroups = colorVars.length  ? Array.from(groupVars(colorVars,  modeId, byId).values()) : [];
  const numGroups   = floatVars.length  ? Array.from(groupVars(floatVars,  modeId, byId).values()) : [];
  const typeGroups  = (!textStyles.length && stringVars.length) ? Array.from(groupVars(stringVars, modeId, byId).values()) : [];

  // Map font family → Variable for variable binding in text previews
  const varByFamily = new Map();
  for (const sv of stringVars) {
    const val = resolveValue(sv, modeId, byId);
    if (typeof val === "string") varByFamily.set(val, sv);
  }

  if (!colorGroups.length && !numGroups.length && !typeGroups.length && !textStyles.length) return null;

  const colCols  = Math.min(cols, colorGroups.length || 1);
  const numCols  = Math.min(cols, numGroups.length   || 1);
  const typeCols = Math.min(cols, typeGroups.length  || 1);

  const colorGridW = colorGroups.length ? colCols  * C.COL_W  + (colCols  - 1) * C.GROUP_GAP : 0;
  const numGridW   = numGroups.length   ? numCols  * C.NUM_W  + (numCols  - 1) * C.GROUP_GAP : 0;
  const typeGridW  = typeGroups.length  ? typeCols * C.TYPE_W + (typeCols - 1) * C.GROUP_GAP : 0;
  const innerW = Math.max(colorGridW, numGridW, typeGridW);
  const frameW = Math.max(C.FRAME_W, innerW + C.FRAME_PAD * 2);

  // ── Main frame (VERTICAL, fixed width, auto height)
  const main = vBox(collName + " \u2014 " + modeName, 0);
  main.fills = [{ type: "SOLID", color: WHITE }];
  main.counterAxisSizingMode = "FIXED";
  main.resize(frameW, 100);

  // ── Header
  const header = vBox("header", 6, 0);
  header.paddingTop = 20;
  header.paddingBottom = 20;
  header.paddingLeft = C.FRAME_PAD;
  header.paddingRight = C.FRAME_PAD;
  header.fills = [{ type: "SOLID", color: BLUE }];
  header.layoutAlign = "STRETCH";
  header.counterAxisSizingMode = "AUTO";
  header.appendChild(makeText("Design Tokens", 22, "Bold", WHITE));
  const totalVars = colorVars.length + floatVars.length + stringVars.length;
  header.appendChild(makeText(
    collName + "  \u00b7  " + modeName + "  \u00b7  " + totalVars + " variables",
    12, "Regular", WHITE, 0.72
  ));
  main.appendChild(header);

  // ── Content area
  const content = vBox("content", C.SECTION_GAP, C.FRAME_PAD);
  content.layoutAlign = "STRETCH";
  content.counterAxisSizingMode = "AUTO";
  let totalGroups = 0;
  let colorBoxComponent = null;

  // Color section — single main component "color-box", instances in grid
  if (colorGroups.length) {
    totalGroups += colorGroups.length;
    content.appendChild(buildSectionLabel(
      "Colors",
      colorGroups.length + " groups \u00b7 " + colorVars.length + " variables"
    ));

    colorBoxComponent = createColorBoxComponent();
    figma.currentPage.appendChild(colorBoxComponent);

    content.appendChild(buildGrid(colorGroups, function(item) {
      return createColorBoxInstance(colorBoxComponent, item) || buildColorSwatch(item);
    }, colCols));
  }

  // Number section
  if (numGroups.length) {
    totalGroups += numGroups.length;
    let maxVal = 0;
    for (const g of numGroups) {
      for (const item of g.items) {
        if (typeof item.value === "number" && item.value > maxVal) maxVal = item.value;
      }
    }
    content.appendChild(buildNumberSection(numGroups, floatVars.length, maxVal));
  }

  // Typeface section — use text styles spec format if available, fallback to STRING vars
  if (textStyles.length) {
    totalGroups += groupTextStyles(textStyles).size;
    content.appendChild(buildTextStylesSection(textStyles, loadedFonts, varByFamily));
  } else if (typeGroups.length) {
    totalGroups += typeGroups.length;
    content.appendChild(buildSectionLabel(
      "Typeface",
      typeGroups.length + " groups \u00b7 " + stringVars.length + " variables"
    ));
    content.appendChild(buildGrid(typeGroups, function(item) {
      return buildTypefaceSwatch(item, loadedFonts);
    }, typeCols));
  }

  main.appendChild(content);

  return { frame: main, groupCount: totalGroups, colorBoxComponent };
}

// ─── Combined all-modes frame ─────────────────────────────────────────────────

function buildAllModesFrame(colorVars, floatVars, stringVars, textStyles, byId, modes, collName, cols, loadedFonts) {
  if (!modes.length) return null;
  const firstMode = modes[0];

  const numGroups  = floatVars.length  ? Array.from(groupVars(floatVars,  firstMode.id, byId).values()) : [];
  const typeGroups = (!textStyles.length && stringVars.length) ? Array.from(groupVars(stringVars, firstMode.id, byId).values()) : [];

  const varByFamily = new Map();
  for (const sv of stringVars) {
    const val = resolveValue(sv, firstMode.id, byId);
    if (typeof val === "string") varByFamily.set(val, sv);
  }

  if (!colorVars.length && !numGroups.length && !typeGroups.length && !textStyles.length) return null;

  const main = vBox(collName + " \u2014 All Modes", 0);
  main.fills = [{ type: "SOLID", color: WHITE }];
  main.counterAxisSizingMode = "FIXED";
  main.resize(C.FRAME_W, 100);

  const header = vBox("header", 6, 0);
  header.paddingTop = 20; header.paddingBottom = 20;
  header.paddingLeft = C.FRAME_PAD; header.paddingRight = C.FRAME_PAD;
  header.fills = [{ type: "SOLID", color: BLUE }];
  header.layoutAlign = "STRETCH";
  header.counterAxisSizingMode = "AUTO";
  header.appendChild(makeText("Design Tokens", 22, "Bold", WHITE));
  const totalVars = colorVars.length + floatVars.length + stringVars.length;
  header.appendChild(makeText(
    collName + "  \u00b7  " + modes.length + " mode(s)  \u00b7  " + totalVars + " variables",
    12, "Regular", WHITE, 0.72
  ));
  main.appendChild(header);

  const content = vBox("content", C.SECTION_GAP, C.FRAME_PAD);
  content.layoutAlign = "STRETCH";
  content.counterAxisSizingMode = "AUTO";
  let totalGroups = 0;
  let colorBoxComponent = null;

  // Numbers — first mode only
  if (numGroups.length) {
    totalGroups += numGroups.length;
    let maxVal = 0;
    for (const g of numGroups) for (const item of g.items) {
      if (typeof item.value === "number" && item.value > maxVal) maxVal = item.value;
    }
    content.appendChild(buildNumberSection(numGroups, floatVars.length, maxVal));
  }

  // Colors — per mode with sub-header, single main component + instances
  if (colorVars.length) {
    content.appendChild(buildSectionLabel(
      "Colors",
      colorVars.length + " variables \u00b7 " + modes.length + " mode(s)"
    ));

    colorBoxComponent = createColorBoxComponent();
    figma.currentPage.appendChild(colorBoxComponent);

    for (const m of modes) {
      const colorGroups = Array.from(groupVars(colorVars, m.id, byId).values());
      if (!colorGroups.length) continue;
      totalGroups += colorGroups.length;

      const modeHeader = vBox("mode-header", 6);
      modeHeader.layoutAlign = "STRETCH";
      modeHeader.appendChild(makeText(m.name, 14, "Bold", DARK));
      modeHeader.appendChild(makeStretchDivider(1));
      content.appendChild(modeHeader);

      const modeColCols = Math.min(cols, colorGroups.length || 1);
      content.appendChild(buildGrid(colorGroups, function(item) {
        return createColorBoxInstance(colorBoxComponent, item) || buildColorSwatch(item);
      }, modeColCols));
    }
  }

  // Typeface — first mode only
  if (textStyles.length) {
    totalGroups += groupTextStyles(textStyles).size;
    content.appendChild(buildTextStylesSection(textStyles, loadedFonts, varByFamily));
  } else if (typeGroups.length) {
    totalGroups += typeGroups.length;
    const typeCols = Math.min(cols, typeGroups.length || 1);
    content.appendChild(buildSectionLabel(
      "Typeface",
      typeGroups.length + " groups \u00b7 " + stringVars.length + " variables"
    ));
    content.appendChild(buildGrid(typeGroups, function(item) {
      return buildTypefaceSwatch(item, loadedFonts);
    }, typeCols));
  }

  main.appendChild(content);
  return { frame: main, groupCount: totalGroups, colorBoxComponent };
}

// ─── Main generator ───────────────────────────────────────────────────────────

async function generateDocs({ collectionId, collectionName, modes, columnsPerRow, includeColor, includeFloat, includeString }) {
  await figma.loadFontAsync({ family: "Inter", style: "Regular" });
  await figma.loadFontAsync({ family: "Inter", style: "Medium" });
  await figma.loadFontAsync({ family: "Inter", style: "Bold" });

  figma.ui.postMessage({ type: "progress", message: "Reading variables\u2026" });

  const allVars = figma.variables.getLocalVariables();
  const byId = Object.fromEntries(allVars.map((v) => [v.id, v]));
  const collVars = allVars.filter((v) => v.variableCollectionId === collectionId);

  const colorVars  = includeColor  !== false ? collVars.filter((v) => v.resolvedType === "COLOR")  : [];
  const floatVars  = includeFloat  !== false ? collVars.filter((v) => v.resolvedType === "FLOAT")  : [];
  const stringVars = includeString !== false ? collVars.filter((v) => v.resolvedType === "STRING") : [];

  // Load local text styles — only when this collection has STRING variables
  const textStyles = (includeString !== false && stringVars.length > 0) ? figma.getLocalTextStyles() : [];

  if (!collVars.length && !textStyles.length) {
    figma.ui.postMessage({ type: "error", message: "No variables or text styles found." });
    return;
  }

  // Pre-load fonts
  const loadedFonts = {};
  const fontsToLoad = new Set();

  // STRING variable font families
  for (const sv of stringVars) {
    for (const val of Object.values(sv.valuesByMode)) {
      if (typeof val === "string") fontsToLoad.add(val + "|Regular");
    }
  }
  // Text style fonts
  for (const ts of textStyles) {
    if (ts.fontName) fontsToLoad.add(ts.fontName.family + "|" + ts.fontName.style);
  }

  if (fontsToLoad.size) {
    figma.ui.postMessage({ type: "progress", message: "Loading fonts\u2026" });
    for (const key of fontsToLoad) {
      const [family, style] = key.split("|");
      try {
        await figma.loadFontAsync({ family: family, style: style });
        loadedFonts[key] = true;
        // Also mark bare family key for legacy buildTypefaceSwatch
        if (style === "Regular") loadedFonts[family] = true;
      } catch (_) {
        loadedFonts[key] = false;
        if (style === "Regular") loadedFonts[family] = false;
      }
    }
  }

  const FRAME_GAP = 80;
  let offsetX = 0;
  for (const node of figma.currentPage.children) {
    const right = node.x + node.width;
    if (right > offsetX) offsetX = right;
  }
  if (offsetX > 0) offsetX += FRAME_GAP;

  figma.ui.postMessage({ type: "progress", message: "Building\u2026" });

  const result = buildModeFrame(
    colorVars, floatVars, stringVars, textStyles,
    byId, modes[0].id, modes[0].name, collectionName,
    columnsPerRow, loadedFonts
  );

  if (!result) {
    figma.ui.postMessage({ type: "error", message: "No content to generate." });
    return;
  }

  result.frame.x = offsetX;
  result.frame.y = 0;
  figma.currentPage.appendChild(result.frame);

  // Position the color-box ComponentSet above the docs frame
  const viewNodes = [result.frame];
  if (result.colorBoxComponent) {
    result.colorBoxComponent.x = offsetX;
    result.colorBoxComponent.y = -(result.colorBoxComponent.height + FRAME_GAP);
    viewNodes.push(result.colorBoxComponent);
  }

  figma.viewport.scrollAndZoomIntoView(viewNodes);
  figma.ui.postMessage({ type: "done", groupCount: result.groupCount, varCount: collVars.length });
}

// ─── Init ─────────────────────────────────────────────────────────────────────

function sendInitData() {
  const allVars = figma.variables.getLocalVariables();
  const collections = figma.variables.getLocalVariableCollections().map((c) => {
    const vars = allVars.filter((v) => v.variableCollectionId === c.id);
    return {
      id: c.id,
      name: c.name,
      modes: c.modes.map((m) => ({ id: m.modeId, name: m.name })),
      varCount:    vars.length,
      colorCount:  vars.filter((v) => v.resolvedType === "COLOR").length,
      floatCount:  vars.filter((v) => v.resolvedType === "FLOAT").length,
      stringCount: vars.filter((v) => v.resolvedType === "STRING").length,
    };
  });
  figma.ui.postMessage({ type: "init", collections });
}

// ─── Message handler ──────────────────────────────────────────────────────────

figma.ui.onmessage = (msg) => {
  switch (msg.type) {
    case "ready":    sendInitData(); break;
    case "generate":
      generateDocs(msg).catch((err) => {
        figma.ui.postMessage({ type: "error", message: err.message });
      });
      break;
    case "close": figma.closePlugin(); break;
  }
};
