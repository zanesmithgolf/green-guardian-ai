/**
 * Turfgrasses used on U.S. golf courses, with the attributes the
 * recommendation engine reads. Cultivars are separate entries when
 * superintendents manage them differently (ultradwarf greens vs.
 * fairway hybrids, matrella vs. japonica, greens paspalums).
 *
 * Heights are inches. Nitrogen rates are pounds of N per 1,000 sq ft
 * per application on a putting green during active growth.
 */

export type TurfGroup = "cool" | "warm" | "mixed";

export type TurfPhysiology = "cool" | "warm" | "overseed-bermuda" | "bent-poa" | "unspecified";

export type DiseaseKey =
  | "dollar-spot"
  | "brown-patch"
  | "pythium-blight"
  | "anthracnose"
  | "large-patch"
  | "spring-dead-spot"
  | "gray-leaf-spot"
  | "summer-patch"
  | "rust"
  | "take-all";

export interface HeightRange {
  min: number;
  max: number;
}

export interface NitrogenProgram {
  /** lb N / 1,000 sq ft, spoon-fed while the grass is growing. */
  min: number;
  max: number;
  intervalDays: number;
}

export interface Turfgrass {
  id: string;
  label: string;
  commonName: string;
  scientificName: string;
  cultivar?: string;
  group: TurfGroup;
  physiology: TurfPhysiology;
  searchText: string;
  /** Inches, by course area. */
  mowing: {
    greens: HeightRange;
    tees: HeightRange;
    fairways: HeightRange;
    rough: HeightRange;
  };
  nitrogen: NitrogenProgram | null;
  /** Soil temperature (°F) where cool-season heat stress starts, then becomes extreme. */
  heatStressSoilF: number | null;
  extremeHeatSoilF: number | null;
  /** Diseases of the actively growing stand. Overseeded bermuda also has coolDiseases. */
  diseases: DiseaseKey[];
  coolDiseases: DiseaseKey[];
  warmDiseases: DiseaseKey[];
  /** Core aerification belongs in the warm growing season, including summer. */
  summerCore: boolean;
  verticutDepthIn: number;
  verticutIntervalDays: number;
  /** Minimum growth potential (0–1) before verticutting is reasonable. */
  verticutMinGp: number;
  aerifyIntervalDays: number;
  aerifyMinGp: number;
  ultradwarf: boolean;
  sdsHost: boolean;
  overseedHost: boolean;
  resolved: boolean;
}

export const TURF_GROUPS: { id: TurfGroup; label: string }[] = [
  { id: "cool", label: "Cool-season" },
  { id: "warm", label: "Warm-season" },
  { id: "mixed", label: "Mixed, overseeded, and other" },
];

interface Spec {
  id: string;
  label: string;
  commonName: string;
  scientificName: string;
  cultivar?: string;
  group: TurfGroup;
  physiology: TurfPhysiology;
  aliases?: string[];
  extraSearch?: string[];
  mowing: Turfgrass["mowing"];
  nitrogen: NitrogenProgram | null;
  heatStressSoilF: number | null;
  extremeHeatSoilF: number | null;
  diseases: DiseaseKey[];
  coolDiseases?: DiseaseKey[];
  warmDiseases?: DiseaseKey[];
  summerCore: boolean;
  verticutDepthIn: number;
  verticutIntervalDays: number;
  verticutMinGp: number;
  aerifyIntervalDays: number;
  aerifyMinGp: number;
  ultradwarf?: boolean;
  sdsHost?: boolean;
  overseedHost?: boolean;
}

function range(min: number, max: number): HeightRange {
  return { min, max };
}

function norm(value: string): string {
  return value
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

const TURFGRASSES: Turfgrass[] = [];
const BY_ID = new Map<string, Turfgrass>();
const ALIAS_TO_ID = new Map<string, string>();

function register(spec: Spec): Turfgrass {
  const coolDiseases = spec.coolDiseases ?? (spec.physiology === "warm" ? [] : spec.diseases);
  const warmDiseases = spec.warmDiseases ?? (spec.physiology === "cool" || spec.physiology === "bent-poa" ? [] : spec.diseases);
  const searchBits = [
    spec.id,
    spec.label,
    spec.commonName,
    spec.scientificName,
    spec.cultivar ?? "",
    spec.group === "cool" ? "cool-season cool season" : "",
    spec.group === "warm" ? "warm-season warm season" : "",
    ...(spec.aliases ?? []),
    ...(spec.extraSearch ?? []),
  ];
  const turf: Turfgrass = {
    id: spec.id,
    label: spec.label,
    commonName: spec.commonName,
    scientificName: spec.scientificName,
    cultivar: spec.cultivar,
    group: spec.group,
    physiology: spec.physiology,
    searchText: norm(searchBits.filter(Boolean).join(" ")),
    mowing: spec.mowing,
    nitrogen: spec.nitrogen,
    heatStressSoilF: spec.heatStressSoilF,
    extremeHeatSoilF: spec.extremeHeatSoilF,
    diseases: spec.diseases,
    coolDiseases,
    warmDiseases,
    summerCore: spec.summerCore,
    verticutDepthIn: spec.verticutDepthIn,
    verticutIntervalDays: spec.verticutIntervalDays,
    verticutMinGp: spec.verticutMinGp,
    aerifyIntervalDays: spec.aerifyIntervalDays,
    aerifyMinGp: spec.aerifyMinGp,
    ultradwarf: spec.ultradwarf ?? false,
    sdsHost: spec.sdsHost ?? false,
    overseedHost: spec.overseedHost ?? false,
    resolved: spec.physiology !== "unspecified" || spec.id === "other",
  };
  if (BY_ID.has(spec.id)) throw new Error(`Duplicate turf id ${spec.id}`);
  BY_ID.set(spec.id, turf);
  TURFGRASSES.push(turf);
  for (const key of [spec.id, spec.label, ...(spec.aliases ?? [])]) {
    const n = norm(key);
    const existing = ALIAS_TO_ID.get(n);
    if (existing && existing !== spec.id) throw new Error(`Turf alias "${key}" is used by ${existing} and ${spec.id}`);
    ALIAS_TO_ID.set(n, spec.id);
  }
  return turf;
}

const bentMow = {
  greens: range(0.09, 0.15),
  tees: range(0.3, 0.5),
  fairways: range(0.35, 0.5),
  rough: range(1.25, 2.5),
};

const coolCultural = {
  summerCore: false,
  verticutDepthIn: 0.125,
  verticutIntervalDays: 18,
  verticutMinGp: 0.55,
  aerifyIntervalDays: 50,
  aerifyMinGp: 0.5,
};

register({
  id: "creeping-bentgrass",
  label: "Creeping bentgrass",
  commonName: "Creeping bentgrass",
  scientificName: "Agrostis stolonifera",
  group: "cool",
  physiology: "cool",
  aliases: ["Creeping bent grass", "Agrostis stolonifera", "Agrostis palustris", "Bentgrass", "Bent grass"],
  extraSearch: ["penn", "pencross"],
  mowing: bentMow,
  nitrogen: { min: 0.1, max: 0.25, intervalDays: 14 },
  heatStressSoilF: 78,
  extremeHeatSoilF: 85,
  diseases: ["dollar-spot", "brown-patch", "pythium-blight", "anthracnose"],
  ...coolCultural,
});

const creepingCultivar = {
  commonName: "Creeping bentgrass",
  scientificName: "Agrostis stolonifera",
  group: "cool" as const,
  physiology: "cool" as const,
  mowing: bentMow,
  nitrogen: { min: 0.1, max: 0.25, intervalDays: 14 },
  heatStressSoilF: 78,
  extremeHeatSoilF: 85,
  diseases: ["dollar-spot", "brown-patch", "pythium-blight", "anthracnose"] as DiseaseKey[],
  ...coolCultural,
};

register({
  ...creepingCultivar,
  id: "creeping-bent-penncross",
  label: "Creeping bentgrass — Penncross",
  cultivar: "Penncross",
  aliases: ["Pencross Bent Grass", "Penncross Bent Grass", "Penncross", "Pencross", "Penncross creeping bentgrass"],
});
register({
  ...creepingCultivar,
  id: "creeping-bent-penn-a1",
  label: "Creeping bentgrass — Penn A-1",
  cultivar: "Penn A-1",
  aliases: ["A-1 Bent Grass", "A-1", "Penn A-1", "Penn A1"],
});
register({
  ...creepingCultivar,
  id: "creeping-bent-penn-a4",
  label: "Creeping bentgrass — Penn A-4",
  cultivar: "Penn A-4",
  aliases: ["Penn A-4 Bent Grass", "Penn A-4", "Penn A4", "A-4"],
});
register({
  ...creepingCultivar,
  id: "creeping-bent-007",
  label: "Creeping bentgrass — 007",
  cultivar: "007",
  aliases: ["007 Bent Grass", "007", "Double O Seven bentgrass"],
});
register({
  ...creepingCultivar,
  id: "creeping-bent-l93",
  label: "Creeping bentgrass — L-93",
  cultivar: "L-93",
  aliases: ["L-93", "L93", "L-93 bentgrass"],
});
register({
  ...creepingCultivar,
  id: "creeping-bent-declaration",
  label: "Creeping bentgrass — Declaration",
  cultivar: "Declaration",
  aliases: ["Declaration bentgrass", "Declaration"],
});
register({
  ...creepingCultivar,
  id: "creeping-bent-pure-distinction",
  label: "Creeping bentgrass — Pure Distinction",
  cultivar: "Pure Distinction",
  aliases: ["Pure Distinction", "Pure Distinction bentgrass"],
});
register({
  ...creepingCultivar,
  id: "creeping-bent-777",
  label: "Creeping bentgrass — 777",
  cultivar: "777",
  aliases: ["777", "777 bentgrass", "Triple Seven bentgrass"],
});
register({
  ...creepingCultivar,
  id: "creeping-bent-tyee",
  label: "Creeping bentgrass — Tyee",
  cultivar: "Tyee",
  aliases: ["Tyee", "Tyee bentgrass"],
});
register({
  ...creepingCultivar,
  id: "creeping-bent-mackenzie",
  label: "Creeping bentgrass — MacKenzie",
  cultivar: "MacKenzie",
  aliases: ["MacKenzie", "Mackenzie", "MacKenzie bentgrass"],
});

register({
  id: "colonial-bentgrass",
  label: "Colonial bentgrass",
  commonName: "Colonial bentgrass",
  scientificName: "Agrostis capillaris",
  group: "cool",
  physiology: "cool",
  aliases: ["Colonial bent", "Agrostis capillaris", "Agrostis tenuis", "Browntop bentgrass"],
  extraSearch: ["highland", "bentgrass"],
  mowing: {
    greens: range(0.15, 0.3),
    tees: range(0.35, 0.6),
    fairways: range(0.4, 0.75),
    rough: range(1.25, 2.5),
  },
  nitrogen: { min: 0.15, max: 0.3, intervalDays: 21 },
  heatStressSoilF: 80,
  extremeHeatSoilF: 88,
  diseases: ["dollar-spot", "brown-patch", "pythium-blight"],
  ...coolCultural,
  verticutIntervalDays: 21,
});

register({
  id: "velvet-bentgrass",
  label: "Velvet bentgrass",
  commonName: "Velvet bentgrass",
  scientificName: "Agrostis canina",
  group: "cool",
  physiology: "cool",
  aliases: ["Velvet bent", "Agrostis canina"],
  extraSearch: ["sr7200", "villa", "greenwich"],
  mowing: {
    greens: range(0.08, 0.14),
    tees: range(0.25, 0.45),
    fairways: range(0.3, 0.5),
    rough: range(1, 2),
  },
  nitrogen: { min: 0.05, max: 0.15, intervalDays: 21 },
  heatStressSoilF: 72,
  extremeHeatSoilF: 80,
  diseases: ["dollar-spot", "brown-patch", "pythium-blight", "anthracnose"],
  ...coolCultural,
  verticutDepthIn: 0.1,
});

register({
  id: "poa-annua",
  label: "Annual bluegrass (Poa annua)",
  commonName: "Annual bluegrass",
  scientificName: "Poa annua",
  group: "cool",
  physiology: "cool",
  aliases: ["Poa annua", "Poa", "Annual bluegrass", "Annual meadowgrass"],
  extraSearch: ["bluegrass", "poa annua"],
  mowing: {
    greens: range(0.1, 0.15),
    tees: range(0.3, 0.5),
    fairways: range(0.4, 0.75),
    rough: range(1.25, 2.5),
  },
  nitrogen: { min: 0.1, max: 0.2, intervalDays: 14 },
  heatStressSoilF: 72,
  extremeHeatSoilF: 80,
  diseases: ["dollar-spot", "anthracnose", "brown-patch", "pythium-blight", "summer-patch"],
  ...coolCultural,
  verticutIntervalDays: 21,
});

register({
  id: "kentucky-bluegrass",
  label: "Kentucky bluegrass",
  commonName: "Kentucky bluegrass",
  scientificName: "Poa pratensis",
  group: "cool",
  physiology: "cool",
  aliases: ["Kentucky Bluegrass", "Poa pratensis", "KBG"],
  mowing: {
    greens: range(0.4, 0.75),
    tees: range(0.5, 1),
    fairways: range(0.5, 1.25),
    rough: range(1.5, 3),
  },
  nitrogen: { min: 0.25, max: 0.5, intervalDays: 28 },
  heatStressSoilF: 78,
  extremeHeatSoilF: 86,
  diseases: ["dollar-spot", "brown-patch", "summer-patch", "rust"],
  ...coolCultural,
  verticutIntervalDays: 28,
  aerifyIntervalDays: 60,
});

register({
  id: "poa-trivialis",
  label: "Rough bluegrass (Poa trivialis)",
  commonName: "Rough bluegrass",
  scientificName: "Poa trivialis",
  group: "cool",
  physiology: "cool",
  aliases: ["Poa trivialis", "Rough bluegrass", "Roughstalk bluegrass"],
  extraSearch: ["overseed", "sabre", "darkhorse"],
  mowing: {
    greens: range(0.12, 0.2),
    tees: range(0.35, 0.6),
    fairways: range(0.4, 0.75),
    rough: range(1.25, 2.5),
  },
  nitrogen: { min: 0.1, max: 0.25, intervalDays: 14 },
  heatStressSoilF: 70,
  extremeHeatSoilF: 78,
  diseases: ["pythium-blight", "brown-patch", "dollar-spot"],
  ...coolCultural,
});

const ryeDiseases: DiseaseKey[] = ["brown-patch", "pythium-blight", "dollar-spot", "gray-leaf-spot", "rust"];
const ryeMow = {
  greens: range(0.15, 0.28),
  tees: range(0.35, 0.6),
  fairways: range(0.4, 0.75),
  rough: range(1.5, 3),
};

register({
  id: "perennial-ryegrass",
  label: "Perennial ryegrass",
  commonName: "Perennial ryegrass",
  scientificName: "Lolium perenne",
  group: "cool",
  physiology: "cool",
  aliases: ["Perennial Ryegrass", "Lolium perenne", "Perennial rye"],
  mowing: ryeMow,
  nitrogen: { min: 0.2, max: 0.4, intervalDays: 14 },
  heatStressSoilF: 78,
  extremeHeatSoilF: 85,
  diseases: ryeDiseases,
  ...coolCultural,
  verticutIntervalDays: 21,
});

register({
  id: "annual-ryegrass",
  label: "Annual ryegrass (overseed)",
  commonName: "Annual ryegrass",
  scientificName: "Lolium multiflorum",
  group: "cool",
  physiology: "cool",
  aliases: ["Overseeded Rye", "Annual ryegrass", "Lolium multiflorum", "Italian ryegrass", "Annual rye"],
  extraSearch: ["overseed"],
  mowing: ryeMow,
  nitrogen: { min: 0.15, max: 0.35, intervalDays: 14 },
  heatStressSoilF: 75,
  extremeHeatSoilF: 82,
  diseases: ryeDiseases,
  ...coolCultural,
});

register({
  id: "intermediate-ryegrass",
  label: "Intermediate ryegrass (overseed)",
  commonName: "Intermediate ryegrass",
  scientificName: "Lolium hybridum",
  group: "cool",
  physiology: "cool",
  aliases: ["Intermediate ryegrass", "Lolium hybridum", "Transitional ryegrass"],
  extraSearch: ["overseed", "lolium multiflorum x lolium perenne"],
  mowing: ryeMow,
  nitrogen: { min: 0.15, max: 0.35, intervalDays: 14 },
  heatStressSoilF: 76,
  extremeHeatSoilF: 84,
  diseases: ryeDiseases,
  ...coolCultural,
});

const tallFescue = {
  commonName: "Tall fescue",
  scientificName: "Schedonorus arundinaceus",
  group: "cool" as const,
  physiology: "cool" as const,
  mowing: {
    greens: range(0.5, 1),
    tees: range(0.75, 1.5),
    fairways: range(0.75, 2),
    rough: range(2, 3.5),
  },
  nitrogen: { min: 0.5, max: 1, intervalDays: 45 },
  heatStressSoilF: 82,
  extremeHeatSoilF: 90,
  diseases: ["brown-patch", "dollar-spot"] as DiseaseKey[],
  ...coolCultural,
  verticutIntervalDays: 35,
  verticutMinGp: 0.6,
  aerifyIntervalDays: 70,
};

register({
  ...tallFescue,
  id: "tall-fescue",
  label: "Tall fescue",
  aliases: ["Tall Fescue", "Festuca arundinacea", "Schedonorus arundinaceus", "Lolium arundinaceum"],
  extraSearch: ["fescue"],
});
register({
  ...tallFescue,
  id: "tall-fescue-rebel-iv",
  label: "Tall fescue — Rebel IV",
  cultivar: "Rebel IV",
  aliases: ["Tall Fescue — Rebel IV", "Rebel IV", "Rebel 4"],
});

const fineFescueBase = {
  group: "cool" as const,
  physiology: "cool" as const,
  mowing: {
    greens: range(0.25, 0.5),
    tees: range(0.4, 0.75),
    fairways: range(0.5, 1),
    rough: range(1.5, 3),
  },
  nitrogen: { min: 0.1, max: 0.25, intervalDays: 45 },
  heatStressSoilF: 75,
  extremeHeatSoilF: 82,
  diseases: ["dollar-spot"] as DiseaseKey[],
  ...coolCultural,
  verticutIntervalDays: 40,
  verticutMinGp: 0.6,
  aerifyIntervalDays: 80,
};

register({
  ...fineFescueBase,
  id: "fine-fescue-mix",
  label: "Fine fescue mix",
  commonName: "Fine fescue",
  scientificName: "Festuca spp.",
  aliases: ["Fine Fescue", "Fine fescues", "Fine fescue"],
  extraSearch: ["festuca rubra", "festuca ovina"],
});
register({
  ...fineFescueBase,
  id: "fine-fescue-creeping-red",
  label: "Creeping red fescue",
  commonName: "Creeping red fescue",
  scientificName: "Festuca rubra",
  cultivar: "Creeping red",
  aliases: ["Creeping red fescue", "Festuca rubra", "Red fescue"],
});
register({
  ...fineFescueBase,
  id: "fine-fescue-chewings",
  label: "Chewings fescue",
  commonName: "Chewings fescue",
  scientificName: "Festuca rubra ssp. commutata",
  cultivar: "Chewings",
  aliases: ["Chewings fescue", "Festuca rubra commutata"],
});
register({
  ...fineFescueBase,
  id: "fine-fescue-hard",
  label: "Hard fescue",
  commonName: "Hard fescue",
  scientificName: "Festuca brevipila",
  cultivar: "Hard",
  aliases: ["Hard fescue", "Festuca brevipila", "Festuca trachyphylla", "Festuca longifolia"],
});
register({
  ...fineFescueBase,
  id: "fine-fescue-sheep",
  label: "Sheep fescue",
  commonName: "Sheep fescue",
  scientificName: "Festuca ovina",
  cultivar: "Sheep",
  aliases: ["Sheep fescue", "Festuca ovina"],
});

const fairwayBermuda = {
  commonName: "Hybrid bermudagrass",
  scientificName: "Cynodon dactylon × C. transvaalensis",
  group: "warm" as const,
  physiology: "warm" as const,
  mowing: {
    greens: range(0.15, 0.3),
    tees: range(0.35, 0.6),
    fairways: range(0.375, 0.75),
    rough: range(1, 2),
  },
  nitrogen: { min: 0.2, max: 0.4, intervalDays: 14 },
  heatStressSoilF: null,
  extremeHeatSoilF: null,
  diseases: ["dollar-spot", "spring-dead-spot", "large-patch"] as DiseaseKey[],
  summerCore: true,
  verticutDepthIn: 0.15,
  verticutIntervalDays: 18,
  verticutMinGp: 0.6,
  aerifyIntervalDays: 35,
  aerifyMinGp: 0.55,
  sdsHost: true,
  overseedHost: true,
};

register({
  id: "bermuda-common",
  label: "Common bermudagrass",
  commonName: "Common bermudagrass",
  scientificName: "Cynodon dactylon",
  group: "warm",
  physiology: "warm",
  aliases: ["Common bermudagrass", "Common bermuda", "Cynodon dactylon"],
  extraSearch: ["bermuda", "bermudagrass"],
  mowing: {
    greens: range(0.15, 0.3),
    tees: range(0.4, 0.75),
    fairways: range(0.5, 1),
    rough: range(1, 2.5),
  },
  nitrogen: { min: 0.15, max: 0.35, intervalDays: 21 },
  heatStressSoilF: null,
  extremeHeatSoilF: null,
  diseases: ["dollar-spot", "spring-dead-spot", "large-patch"],
  summerCore: true,
  verticutDepthIn: 0.15,
  verticutIntervalDays: 21,
  verticutMinGp: 0.6,
  aerifyIntervalDays: 40,
  aerifyMinGp: 0.55,
  sdsHost: true,
  overseedHost: true,
});

register({
  ...fairwayBermuda,
  id: "bermudagrass-hybrid",
  label: "Hybrid bermudagrass",
  aliases: ["Bermudagrass", "Bermuda", "Hybrid bermudagrass", "Cynodon dactylon x C. transvaalensis"],
  extraSearch: ["cynodon transvaalensis"],
});

register({
  ...fairwayBermuda,
  id: "bermuda-tifway-419",
  label: "Bermudagrass — Tifway 419",
  cultivar: "Tifway 419",
  aliases: ["Tifway 419 Bermuda", "Tifway 419", "Tifway", "419", "Tifton 419"],
});
register({
  ...fairwayBermuda,
  id: "bermuda-tiftuf",
  label: "Bermudagrass — TifTuf",
  cultivar: "TifTuf",
  aliases: ["TifTuf", "TifTuf bermudagrass"],
});
register({
  ...fairwayBermuda,
  id: "bermuda-tahoma-31",
  label: "Bermudagrass — Tahoma 31",
  cultivar: "Tahoma 31",
  aliases: ["Tahoma 31", "Tahoma31"],
});
register({
  ...fairwayBermuda,
  id: "bermuda-latitude-36",
  label: "Bermudagrass — Latitude 36",
  cultivar: "Latitude 36",
  aliases: ["Latitude 36 Bermuda", "Latitude 36"],
});
register({
  ...fairwayBermuda,
  id: "bermuda-celebration",
  label: "Bermudagrass — Celebration",
  cultivar: "Celebration",
  aliases: ["Celebration Bermuda", "Celebration"],
});
register({
  ...fairwayBermuda,
  id: "bermuda-northbridge",
  label: "Bermudagrass — NorthBridge",
  cultivar: "NorthBridge",
  aliases: ["Northbridge", "NorthBridge"],
});

const ultradwarf = {
  ...fairwayBermuda,
  mowing: {
    greens: range(0.09, 0.14),
    tees: range(0.25, 0.5),
    fairways: range(0.3, 0.5),
    rough: range(0.75, 1.5),
  },
  nitrogen: { min: 0.25, max: 0.5, intervalDays: 10 },
  verticutDepthIn: 0.12,
  verticutIntervalDays: 12,
  verticutMinGp: 0.55,
  aerifyIntervalDays: 28,
  ultradwarf: true,
  extraSearch: ["ultradwarf", "cynodon dactylon x c transvaalensis"],
};

register({
  ...ultradwarf,
  id: "bermuda-tifeagle",
  label: "Bermudagrass — TifEagle",
  cultivar: "TifEagle",
  aliases: ["TifEagle Bermuda", "TifEagle", "Tifeagle"],
});
register({
  ...ultradwarf,
  id: "bermuda-champion",
  label: "Bermudagrass — Champion",
  cultivar: "Champion",
  aliases: ["Champion bermudagrass", "Champion ultradwarf"],
});
register({
  ...ultradwarf,
  id: "bermuda-miniverde",
  label: "Bermudagrass — MiniVerde",
  cultivar: "MiniVerde",
  aliases: ["MiniVerde", "Mini Verde"],
});

const japonica = {
  commonName: "Zoysiagrass",
  scientificName: "Zoysia japonica",
  group: "warm" as const,
  physiology: "warm" as const,
  mowing: {
    greens: range(0.25, 0.5),
    tees: range(0.4, 0.75),
    fairways: range(0.5, 1),
    rough: range(1, 2.5),
  },
  nitrogen: { min: 0.1, max: 0.25, intervalDays: 28 },
  heatStressSoilF: null,
  extremeHeatSoilF: null,
  diseases: ["large-patch", "dollar-spot"] as DiseaseKey[],
  summerCore: true,
  verticutDepthIn: 0.15,
  verticutIntervalDays: 35,
  verticutMinGp: 0.7,
  aerifyIntervalDays: 60,
  aerifyMinGp: 0.6,
};

register({
  ...japonica,
  id: "zoysiagrass",
  label: "Zoysiagrass",
  aliases: ["Zoysiagrass", "Zoysia"],
  extraSearch: ["zoysia japonica"],
});
register({
  ...japonica,
  id: "zoysia-meyer",
  label: "Zoysiagrass — Meyer",
  cultivar: "Meyer",
  aliases: ["Meyer", "Meyer zoysia", "Z-52"],
  extraSearch: ["zoysia japonica"],
});
register({
  ...japonica,
  id: "zoysia-zenith",
  label: "Zoysiagrass — Zenith",
  cultivar: "Zenith",
  aliases: ["Zoysia — Zenith", "Zenith", "Zenith zoysia"],
  extraSearch: ["zoysia japonica"],
});
register({
  ...japonica,
  id: "zoysia-empire",
  label: "Zoysiagrass — Empire",
  cultivar: "Empire",
  aliases: ["Empire Zoysia", "Empire"],
  extraSearch: ["zoysia japonica"],
});

const matrellaFairway = {
  ...japonica,
  scientificName: "Zoysia matrella",
  mowing: {
    greens: range(0.15, 0.35),
    tees: range(0.35, 0.6),
    fairways: range(0.4, 0.7),
    rough: range(1, 2),
  },
  nitrogen: { min: 0.15, max: 0.3, intervalDays: 21 },
  verticutIntervalDays: 28,
  verticutMinGp: 0.65,
  aerifyIntervalDays: 50,
};

register({
  ...matrellaFairway,
  id: "zoysia-zeon",
  label: "Zoysiagrass — Zeon",
  cultivar: "Zeon",
  aliases: ["Zoysia — Zeon", "Zeon", "Zeon zoysia"],
  extraSearch: ["zoysia matrella"],
});
register({
  ...matrellaFairway,
  id: "zoysia-diamond",
  label: "Zoysiagrass — Diamond",
  cultivar: "Diamond",
  scientificName: "Zoysia matrella",
  aliases: ["Diamond zoysia", "Diamond"],
  extraSearch: ["zoysia matrella", "ultradwarf zoysia"],
  mowing: {
    greens: range(0.1, 0.15),
    tees: range(0.3, 0.5),
    fairways: range(0.35, 0.6),
    rough: range(0.75, 1.5),
  },
  nitrogen: { min: 0.1, max: 0.25, intervalDays: 14 },
  verticutDepthIn: 0.1,
  verticutIntervalDays: 18,
  verticutMinGp: 0.6,
});

register({
  id: "zoysia-innovation",
  label: "Zoysiagrass — Innovation",
  commonName: "Zoysiagrass",
  scientificName: "Zoysia japonica × Z. matrella",
  cultivar: "Innovation",
  group: "warm",
  physiology: "warm",
  aliases: ["Innovation", "Innovation zoysia"],
  extraSearch: ["zoysia japonica", "zoysia matrella"],
  mowing: japonica.mowing,
  nitrogen: { min: 0.15, max: 0.3, intervalDays: 21 },
  heatStressSoilF: null,
  extremeHeatSoilF: null,
  diseases: ["large-patch", "dollar-spot"],
  summerCore: true,
  verticutDepthIn: 0.15,
  verticutIntervalDays: 28,
  verticutMinGp: 0.65,
  aerifyIntervalDays: 50,
  aerifyMinGp: 0.6,
});

const paspalumGreens = {
  commonName: "Seashore paspalum",
  scientificName: "Paspalum vaginatum",
  group: "warm" as const,
  physiology: "warm" as const,
  mowing: {
    greens: range(0.09, 0.14),
    tees: range(0.3, 0.5),
    fairways: range(0.35, 0.6),
    rough: range(1, 2),
  },
  nitrogen: { min: 0.1, max: 0.25, intervalDays: 21 },
  heatStressSoilF: null,
  extremeHeatSoilF: null,
  diseases: ["dollar-spot", "large-patch"] as DiseaseKey[],
  summerCore: true,
  verticutDepthIn: 0.1,
  verticutIntervalDays: 14,
  verticutMinGp: 0.55,
  aerifyIntervalDays: 35,
  aerifyMinGp: 0.55,
};

register({
  ...paspalumGreens,
  id: "paspalum-platinum",
  label: "Seashore paspalum — Platinum",
  cultivar: "Platinum",
  aliases: ["Platinum", "Platinum paspalum", "Platinum TE"],
});
register({
  ...paspalumGreens,
  id: "paspalum-seadwarf",
  label: "Seashore paspalum — SeaDwarf",
  cultivar: "SeaDwarf",
  aliases: ["Paspalum SeaDwarf", "SeaDwarf", "Sea Dwarf"],
});
register({
  id: "paspalum-seaisle",
  label: "Seashore paspalum — SeaIsle",
  commonName: "Seashore paspalum",
  scientificName: "Paspalum vaginatum",
  cultivar: "SeaIsle",
  group: "warm",
  physiology: "warm",
  aliases: ["SeaIsle", "SeaIsle 1", "SeaIsle 2000", "SeaIsle Supreme", "Sea Isle"],
  extraSearch: ["paspalum vaginatum"],
  mowing: {
    greens: range(0.15, 0.35),
    tees: range(0.35, 0.6),
    fairways: range(0.4, 0.75),
    rough: range(1, 2),
  },
  nitrogen: { min: 0.1, max: 0.2, intervalDays: 21 },
  heatStressSoilF: null,
  extremeHeatSoilF: null,
  diseases: ["dollar-spot", "large-patch"],
  summerCore: true,
  verticutDepthIn: 0.12,
  verticutIntervalDays: 21,
  verticutMinGp: 0.6,
  aerifyIntervalDays: 40,
  aerifyMinGp: 0.55,
});

register({
  id: "buffalograss",
  label: "Buffalograss",
  commonName: "Buffalograss",
  scientificName: "Bouteloua dactyloides",
  group: "warm",
  physiology: "warm",
  aliases: ["Buffalo grass", "Buchloe dactyloides", "Bouteloua dactyloides"],
  mowing: {
    greens: range(0.5, 1),
    tees: range(0.75, 1.5),
    fairways: range(0.75, 2),
    rough: range(2, 4),
  },
  nitrogen: { min: 0.1, max: 0.25, intervalDays: 60 },
  heatStressSoilF: null,
  extremeHeatSoilF: null,
  diseases: [],
  summerCore: true,
  verticutDepthIn: 0.15,
  verticutIntervalDays: 60,
  verticutMinGp: 0.7,
  aerifyIntervalDays: 90,
  aerifyMinGp: 0.6,
});

register({
  id: "centipedegrass",
  label: "Centipedegrass",
  commonName: "Centipedegrass",
  scientificName: "Eremochloa ophiuroides",
  group: "warm",
  physiology: "warm",
  aliases: ["Centipede grass", "Eremochloa ophiuroides"],
  mowing: {
    greens: range(0.75, 1.5),
    tees: range(1, 1.5),
    fairways: range(1, 2),
    rough: range(1.5, 2.5),
  },
  nitrogen: { min: 0.1, max: 0.25, intervalDays: 60 },
  heatStressSoilF: null,
  extremeHeatSoilF: null,
  diseases: ["large-patch"],
  summerCore: true,
  verticutDepthIn: 0.15,
  verticutIntervalDays: 60,
  verticutMinGp: 0.7,
  aerifyIntervalDays: 90,
  aerifyMinGp: 0.6,
});

register({
  id: "st-augustinegrass",
  label: "St. Augustinegrass",
  commonName: "St. Augustinegrass",
  scientificName: "Stenotaphrum secundatum",
  group: "warm",
  physiology: "warm",
  aliases: ["St. Augustine", "St Augustinegrass", "Stenotaphrum secundatum"],
  mowing: {
    greens: range(1, 2),
    tees: range(1.5, 2.5),
    fairways: range(1.5, 2.5),
    rough: range(2, 4),
  },
  nitrogen: { min: 0.25, max: 0.5, intervalDays: 30 },
  heatStressSoilF: null,
  extremeHeatSoilF: null,
  diseases: ["large-patch", "gray-leaf-spot", "take-all"],
  summerCore: true,
  verticutDepthIn: 0.15,
  verticutIntervalDays: 45,
  verticutMinGp: 0.65,
  aerifyIntervalDays: 70,
  aerifyMinGp: 0.55,
});

register({
  id: "bahiagrass",
  label: "Bahiagrass",
  commonName: "Bahiagrass",
  scientificName: "Paspalum notatum",
  group: "warm",
  physiology: "warm",
  aliases: ["Bahia grass", "Paspalum notatum"],
  mowing: {
    greens: range(1, 2),
    tees: range(1.5, 2.5),
    fairways: range(1.5, 2.5),
    rough: range(2, 4),
  },
  nitrogen: { min: 0.2, max: 0.4, intervalDays: 45 },
  heatStressSoilF: null,
  extremeHeatSoilF: null,
  diseases: ["dollar-spot"],
  summerCore: true,
  verticutDepthIn: 0.15,
  verticutIntervalDays: 45,
  verticutMinGp: 0.65,
  aerifyIntervalDays: 80,
  aerifyMinGp: 0.55,
});

register({
  id: "kikuyugrass",
  label: "Kikuyugrass",
  commonName: "Kikuyugrass",
  scientificName: "Cenchrus clandestinus",
  group: "warm",
  physiology: "warm",
  aliases: ["Kikuyu", "Kikuyu grass", "Pennisetum clandestinum", "Cenchrus clandestinus"],
  mowing: {
    greens: range(0.3, 0.6),
    tees: range(0.4, 0.75),
    fairways: range(0.5, 0.75),
    rough: range(1, 2.5),
  },
  nitrogen: { min: 0.05, max: 0.15, intervalDays: 45 },
  heatStressSoilF: null,
  extremeHeatSoilF: null,
  diseases: ["dollar-spot"],
  summerCore: true,
  verticutDepthIn: 0.15,
  verticutIntervalDays: 21,
  verticutMinGp: 0.6,
  aerifyIntervalDays: 45,
  aerifyMinGp: 0.55,
});

const overseedCool: DiseaseKey[] = ryeDiseases;
const overseedWarm: DiseaseKey[] = ["dollar-spot", "spring-dead-spot", "large-patch"];

register({
  id: "bermuda-overseed-rye",
  label: "Bermuda overseeded with ryegrass",
  commonName: "Bermudagrass overseeded with ryegrass",
  scientificName: "Cynodon spp. + Lolium spp.",
  group: "mixed",
  physiology: "overseed-bermuda",
  aliases: ["Bermuda / Overseeded Rye", "Bermuda overseeded with rye", "Overseeded bermuda", "Bermuda overseeded with perennial ryegrass"],
  extraSearch: ["lolium perenne", "cynodon", "overseed"],
  mowing: {
    greens: range(0.14, 0.25),
    tees: range(0.4, 0.7),
    fairways: range(0.45, 0.75),
    rough: range(1, 2),
  },
  nitrogen: { min: 0.15, max: 0.35, intervalDays: 14 },
  heatStressSoilF: 78,
  extremeHeatSoilF: 85,
  diseases: overseedWarm,
  coolDiseases: overseedCool,
  warmDiseases: overseedWarm,
  summerCore: true,
  verticutDepthIn: 0.15,
  verticutIntervalDays: 18,
  verticutMinGp: 0.55,
  aerifyIntervalDays: 35,
  aerifyMinGp: 0.5,
  sdsHost: true,
  overseedHost: false,
});

register({
  id: "bent-poa-mix",
  label: "Bentgrass / Poa annua mix",
  commonName: "Creeping bentgrass and annual bluegrass",
  scientificName: "Agrostis stolonifera + Poa annua",
  group: "mixed",
  physiology: "bent-poa",
  aliases: ["Bent/Poa", "Bent Poa mix", "Bentgrass Poa mix", "Poa bent mix"],
  extraSearch: ["agrostis stolonifera", "poa annua"],
  mowing: bentMow,
  nitrogen: { min: 0.1, max: 0.2, intervalDays: 14 },
  heatStressSoilF: 72,
  extremeHeatSoilF: 80,
  diseases: ["dollar-spot", "brown-patch", "pythium-blight", "anthracnose", "summer-patch"],
  ...coolCultural,
});

register({
  id: "other",
  label: "Other",
  commonName: "Other",
  scientificName: "Unlisted turfgrass",
  group: "mixed",
  physiology: "unspecified",
  aliases: ["Other turf", "Unknown grass"],
  mowing: {
    greens: range(0.125, 0.25),
    tees: range(0.35, 0.75),
    fairways: range(0.4, 1),
    rough: range(1.5, 3.5),
  },
  nitrogen: null,
  heatStressSoilF: null,
  extremeHeatSoilF: null,
  diseases: [],
  summerCore: false,
  verticutDepthIn: 0.125,
  verticutIntervalDays: 28,
  verticutMinGp: 0.6,
  aerifyIntervalDays: 60,
  aerifyMinGp: 0.55,
});

export function listTurfgrasses(): Turfgrass[] {
  return TURFGRASSES;
}

export function getTurfgrass(id: string): Turfgrass | undefined {
  return BY_ID.get(id);
}

/** Match a stored id, current label, or a legacy onboarding string. */
export function resolveTurfgrass(value: string | null | undefined): Turfgrass | null {
  if (!value?.trim()) return null;
  const direct = BY_ID.get(value.trim());
  if (direct) return direct;
  const id = ALIAS_TO_ID.get(norm(value));
  return id ? BY_ID.get(id) ?? null : null;
}

export function turfLabel(value: string | null | undefined): string {
  if (!value?.trim()) return "Not set";
  return resolveTurfgrass(value)?.label ?? value;
}

/**
 * Map a saved selection onto a catalog id. Unrecognized text is returned
 * unchanged so a custom note is not thrown away.
 */
export function migrateGrassType(value: string): string {
  const resolved = resolveTurfgrass(value);
  return resolved ? resolved.id : value;
}

export function migrateGrassConfig<T extends { grassType: string }>(configs: T[]): T[] {
  return configs.map(config => {
    const grassType = migrateGrassType(config.grassType);
    return grassType === config.grassType ? config : { ...config, grassType };
  });
}

export function searchTurfgrasses(query: string): Turfgrass[] {
  const q = norm(query);
  if (!q) return TURFGRASSES;
  const tokens = q.split(" ");
  return TURFGRASSES.filter(turf => tokens.every(token => turf.searchText.includes(token)));
}

const UNRECOGNIZED: Turfgrass = {
  id: "unrecognized",
  label: "Unrecognized turf",
  commonName: "Unrecognized turf",
  scientificName: "",
  group: "mixed",
  physiology: "unspecified",
  searchText: "",
  mowing: {
    greens: range(0.125, 0.25),
    tees: range(0.35, 0.75),
    fairways: range(0.4, 1),
    rough: range(1.5, 3.5),
  },
  nitrogen: null,
  heatStressSoilF: null,
  extremeHeatSoilF: null,
  diseases: [],
  coolDiseases: [],
  warmDiseases: [],
  summerCore: false,
  verticutDepthIn: 0.125,
  verticutIntervalDays: 28,
  verticutMinGp: 0.65,
  aerifyIntervalDays: 60,
  aerifyMinGp: 0.6,
  ultradwarf: false,
  sdsHost: false,
  overseedHost: false,
  resolved: false,
};

/** Catalog match, or a profile that does not borrow another species' defaults. */
export function turfProfile(value: string | null | undefined): Turfgrass {
  return resolveTurfgrass(value) ?? UNRECOGNIZED;
}

export type ActiveStand = "cool" | "warm" | "unknown";

/**
 * Which stand is actually growing. Overseeded bermuda is the ryegrass
 * while bermudagrass growth potential is low, and bermuda once it is
 * actively growing.
 */
export function activeStand(turf: Turfgrass, meanTempF: number | null, month: number): ActiveStand {
  if (!turf.resolved || turf.physiology === "unspecified") return "unknown";
  if (turf.physiology === "cool" || turf.physiology === "bent-poa") return "cool";
  if (turf.physiology === "warm") return "warm";
  const warmGp = meanTempF == null ? null : growthPotential(meanTempF, "warm");
  if (warmGp != null && warmGp < 0.35) return "cool";
  if (meanTempF != null && meanTempF < 60) return "cool";
  if (meanTempF == null && (month >= 10 || month <= 2)) return "cool";
  return "warm";
}

export function turfSusceptible(turf: Turfgrass, disease: DiseaseKey, stand: ActiveStand): boolean {
  if (!turf.resolved || stand === "unknown") return false;
  const list = stand === "cool" ? turf.coolDiseases : turf.warmDiseases;
  const diseases = list.length > 0 ? list : turf.diseases;
  return diseases.includes(disease);
}

/**
 * Gelernter & Stowell growth potential. Optima are 20°C (68°F) for
 * cool-season and 31°C (88°F) for warm-season turf. Shape parameters
 * are the PACE Turf values: 5.5°C cool, 7°C warm.
 */
export function growthPotential(meanTempF: number, stand: "cool" | "warm"): number {
  if (!Number.isFinite(meanTempF)) return Number.NaN;
  const tempC = (meanTempF - 32) * 5 / 9;
  const optimum = stand === "cool" ? 20 : 31;
  const shape = stand === "cool" ? 5.5 : 7;
  return Math.exp(-0.5 * ((tempC - optimum) / shape) ** 2);
}

export function standGrowthPotential(turf: Turfgrass, meanTempF: number | null, month: number): number | null {
  if (meanTempF == null || !Number.isFinite(meanTempF)) return null;
  const stand = activeStand(turf, meanTempF, month);
  if (stand === "unknown") return null;
  const gp = growthPotential(meanTempF, stand);
  return Number.isFinite(gp) ? gp : null;
}
