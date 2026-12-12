import assert from "node:assert/strict";
import test from "node:test";
import {
  growthPotential,
  listTurfgrasses,
  migrateGrassConfig,
  migrateGrassType,
  resolveTurfgrass,
  searchTurfgrasses,
  turfProfile,
  turfSusceptible,
  activeStand,
} from "./turfgrass.ts";

test("catalog covers the requested US golf turfgrasses", () => {
  const labels = listTurfgrasses().map(turf => `${turf.label} ${turf.scientificName} ${turf.cultivar ?? ""}`).join(" | ").toLowerCase();
  for (const name of [
    "creeping bentgrass", "colonial bentgrass", "velvet bentgrass", "poa annua",
    "kentucky bluegrass", "poa trivialis", "perennial ryegrass", "lolium multiflorum",
    "intermediate ryegrass", "tall fescue", "creeping red", "chewings", "hard fescue", "sheep fescue",
    "common bermudagrass", "tifway 419", "tifeagle", "champion", "miniverde", "tiftuf",
    "tahoma 31", "latitude 36", "celebration", "northbridge",
    "meyer", "zenith", "zeon", "diamond", "innovation",
    "platinum", "seadwarf", "seaisle",
    "buffalograss", "centipedegrass", "st. augustinegrass", "bahiagrass", "kikuyugrass",
    "overseeded with ryegrass", "poa annua mix", "other",
  ]) {
    assert.ok(labels.includes(name), `missing ${name}`);
  }
  assert.ok(listTurfgrasses().some(turf => turf.group === "cool"));
  assert.ok(listTurfgrasses().some(turf => turf.group === "warm"));
  assert.ok(listTurfgrasses().some(turf => turf.group === "mixed"));
});

test("search matches common, cultivar, and scientific names", () => {
  assert.ok(searchTurfgrasses("agrostis stolonifera").some(turf => turf.id === "creeping-bent-penncross"));
  assert.deepEqual(searchTurfgrasses("tifeagle").map(turf => turf.id), ["bermuda-tifeagle"]);
  assert.ok(searchTurfgrasses("poa annua").some(turf => turf.id === "poa-annua"));
  assert.ok(searchTurfgrasses("zoysia matrella").some(turf => turf.id === "zoysia-zeon"));
  assert.ok(searchTurfgrasses("cynodon").some(turf => turf.id === "bermuda-tifway-419"));
  assert.equal(searchTurfgrasses("not-a-grass-xyz").length, 0);
});

test("legacy selections migrate without dropping unknown text", () => {
  assert.equal(migrateGrassType("Pencross Bent Grass"), "creeping-bent-penncross");
  assert.equal(migrateGrassType("Tifway 419 Bermuda"), "bermuda-tifway-419");
  assert.equal(migrateGrassType("Zoysia — Zenith"), "zoysia-zenith");
  assert.equal(migrateGrassType("Tall Fescue — Rebel IV"), "tall-fescue-rebel-iv");
  assert.equal(migrateGrassType("Paspalum SeaDwarf"), "paspalum-seadwarf");
  assert.equal(migrateGrassType("Bermuda / Overseeded Rye"), "bermuda-overseed-rye");
  assert.equal(migrateGrassType("Fine Fescue"), "fine-fescue-mix");
  assert.equal(migrateGrassType("creeping-bent-007"), "creeping-bent-007");
  assert.equal(migrateGrassType("My custom blend"), "My custom blend");
  const migrated = migrateGrassConfig([{ area: "Greens", grassType: "A-1 Bent Grass", notes: "keep" }]);
  assert.equal(migrated[0].grassType, "creeping-bent-penn-a1");
  assert.equal(migrated[0].notes, "keep");
});

test("unrecognized turf does not inherit bentgrass diseases or heat thresholds", () => {
  const turf = turfProfile("My custom blend");
  assert.equal(turf.resolved, false);
  assert.equal(turf.heatStressSoilF, null);
  assert.equal(turf.nitrogen, null);
  assert.equal(turfSusceptible(turf, "brown-patch", "cool"), false);
  assert.equal(turfSusceptible(turf, "dollar-spot", "warm"), false);
  assert.equal(resolveTurfgrass("bermuda-tifeagle")?.ultradwarf, true);
  assert.equal(resolveTurfgrass("bermuda-tifway-419")?.ultradwarf, false);
  assert.notEqual(resolveTurfgrass("paspalum-seadwarf")?.id, "creeping-bentgrass");
});

test("overseeded bermuda is ryegrass while bermuda is dormant and bermuda in summer", () => {
  const turf = turfProfile("bermuda-overseed-rye");
  assert.equal(activeStand(turf, 48, 0), "cool");
  assert.equal(activeStand(turf, 88, 6), "warm");
  assert.equal(turfSusceptible(turf, "pythium-blight", "cool"), true);
  assert.equal(turfSusceptible(turf, "pythium-blight", "warm"), false);
  assert.equal(turfSusceptible(turf, "spring-dead-spot", "warm"), true);
  assert.equal(turfSusceptible(turfProfile("zoysia-zenith"), "brown-patch", "warm"), false);
});

test("growth potential peaks at the published optima", () => {
  assert.equal(growthPotential(68, "cool"), 1);
  assert.ok(Math.abs(growthPotential(88, "warm") - 1) < 0.001);
  assert.ok(growthPotential(68, "warm") < 0.4);
  assert.ok(growthPotential(88, "cool") < 0.2);
  assert.ok(Number.isNaN(growthPotential(Number.NaN, "cool")));
});
