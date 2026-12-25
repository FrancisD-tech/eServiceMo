// One-time: cuts one province's barangay boundaries out of the PSA/NAMRIA
// boundary shapefiles (OCHA HDX, CC BY-IGO) and saves a small file for the app.
//
// Run from the project folder:
//   node scripts/extract-barangays.mjs "C:\path\to\the\unzipped\folder"
//   node scripts/extract-barangays.mjs "C:\path\to\folder" "Zamboanga Sibugay"
//
// Writes lib/data/barangays.json. Needs: npm install -D shapefile

import fs from "node:fs";
import path from "node:path";
import * as shapefile from "shapefile";

const folder = process.argv[2];
const province = (process.argv[3] ?? "Zamboanga Sibugay").trim();
const OUT = path.join(process.cwd(), "lib", "data", "barangays.json");

function stop(msg) {
  console.error("\nSTOPPED: " + msg + "\n");
  process.exit(1);
}

if (!folder) stop('Give the unzipped folder, e.g. node scripts/extract-barangays.mjs "C:\\Users\\Admin\\Downloads\\phl_adm_psa_namria_20231106_SHP"');
if (!fs.existsSync(folder)) stop(`Folder not found: ${folder}`);

// ---------- find the barangay (adm4) file, even inside sub-folders ----------
function findShp(dir) {
  const found = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) found.push(...findShp(full));
    else if (/\.shp$/i.test(entry.name)) found.push(full);
  }
  return found;
}
const all = findShp(folder);
const adm4 = all.filter((f) => /adm(in)?_?4/i.test(path.basename(f)));
if (adm4.length === 0) {
  stop(`No barangay (adm4) .shp file in that folder. The .shp files found:\n  ${all.map((f) => path.basename(f)).join("\n  ") || "(none)"}\nSend this list to your developer.`);
}
if (adm4.length > 1) stop(`More than one adm4 file, not sure which to use:\n  ${adm4.join("\n  ")}`);
const shpPath = adm4[0];
const base = shpPath.slice(0, -4);
console.log("Barangay file:", path.basename(shpPath));

// ---------- it must be plain latitude/longitude (WGS 84) ----------
const prjPath = base + ".prj";
if (fs.existsSync(prjPath)) {
  const prj = fs.readFileSync(prjPath, "utf8");
  if (!/^GEOGCS/i.test(prj.trim()) || !/WGS[_ ]?(19)?84/i.test(prj)) {
    stop(`The map uses a projection this script can't read:\n  ${prj.slice(0, 200)}\nSend this to your developer.`);
  }
} else {
  console.warn("No .prj file. Assuming latitude/longitude (WGS 84); the check below will catch a wrong guess.");
}

// text encoding of the names (ñ in Doña Josefa)
const cpgPath = base + ".cpg";
const encoding = fs.existsSync(cpgPath) ? fs.readFileSync(cpgPath, "utf8").trim() || "utf-8" : "utf-8";

// ---------- column names ----------
const pick = (props, names) => names.find((n) => n in props);
let cols = null;

// Douglas-Peucker: drop points that change the shape by less than ~5 m
const TOL = 0.00005;
function simplify(ring) {
  if (ring.length <= 4) return ring;
  const keep = new Array(ring.length).fill(false);
  keep[0] = keep[ring.length - 1] = true;
  const stack = [[0, ring.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const [x1, y1] = ring[a];
    const [x2, y2] = ring[b];
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1e-12;
    let far = -1;
    let farD = 0;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs(dy * ring[i][0] - dx * ring[i][1] + x2 * y1 - y2 * x1) / len;
      if (d > farD) {
        farD = d;
        far = i;
      }
    }
    if (far !== -1 && farD > TOL) {
      keep[far] = true;
      stack.push([a, far], [far, b]);
    }
  }
  const out = ring.filter((_, i) => keep[i]);
  return out.length >= 4 ? out : ring;
}
const round = (ring) => ring.map(([x, y]) => [Math.round(x * 1e5) / 1e5, Math.round(y * 1e5) / 1e5]);
// "Ipil (Capital)" -> "Ipil"
const cleanName = (s) => String(s ?? "").replace(/\s*\([^)]*\)\s*/g, " ").replace(/\s+/g, " ").trim();

const areas = [];
let total = 0;
let badCoords = 0;
const source = await shapefile.open(shpPath, base + ".dbf", { encoding });
for (;;) {
  const { done, value } = await source.read();
  if (done) break;
  total++;
  const props = value.properties ?? {};
  if (!cols) {
    cols = {
      brgy: pick(props, ["ADM4_EN", "adm4_en", "adm4_name", "NAME_4", "Bgy_Name"]),
      town: pick(props, ["ADM3_EN", "adm3_en", "adm3_name", "NAME_3", "Mun_Name"]),
      prov: pick(props, ["ADM2_EN", "adm2_en", "adm2_name", "NAME_2", "Pro_Name"]),
      code: pick(props, ["ADM4_PCODE", "adm4_pcode", "PSGC"]),
    };
    if (!cols.brgy || !cols.town || !cols.prov) {
      stop(`Can't find the barangay/town/province columns. Columns in the file:\n  ${Object.keys(props).join(", ")}\nSend this list to your developer.`);
    }
    console.log("Columns:", cols);
  }
  if (cleanName(props[cols.prov]).toLowerCase() !== province.toLowerCase()) continue;
  const g = value.geometry;
  if (!g || (g.type !== "Polygon" && g.type !== "MultiPolygon")) continue;
  const polys = (g.type === "Polygon" ? [g.coordinates] : g.coordinates).map((poly) => poly.map((ring) => round(simplify(ring))));

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const poly of polys) for (const [x, y] of poly[0]) {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  // the Philippines is between longitude 116-127 and latitude 4-22
  if (minX < 116 || maxX > 127 || minY < 4 || maxY > 22) badCoords++;

  areas.push({
    b: cleanName(props[cols.brgy]),
    t: cleanName(props[cols.town]),
    p: cleanName(props[cols.prov]),
    c: cols.code ? String(props[cols.code] ?? "") : "",
    box: [minX, minY, maxX, maxY],
    polys,
  });
}

if (total === 0) stop("The barangay file is empty.");
if (areas.length === 0) {
  stop(`No barangays found for province "${province}". Check the spelling, e.g. "Zamboanga Sibugay".`);
}
if (badCoords > 0) stop(`${badCoords} barangays are not in the Philippines' latitude/longitude range. The file may use a different projection.`);

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(areas));

const towns = new Map();
for (const a of areas) towns.set(a.t, (towns.get(a.t) ?? 0) + 1);
console.log(`\nSaved ${areas.length} barangays of ${province} (out of ${total} in the country) to lib/data/barangays.json`);
console.log(`File size: ${(fs.statSync(OUT).size / 1024).toFixed(0)} KB`);
console.log("Barangays per town:");
for (const [t, n] of [...towns].sort()) console.log(`  ${t}: ${n}`);
const ipil = areas.filter((a) => a.t.toLowerCase() === "ipil").map((a) => a.b).sort();
console.log(`\nIpil (${ipil.length}): ${ipil.join(", ")}`);