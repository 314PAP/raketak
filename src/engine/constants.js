export const DT = 1 / 60;
export const VIRTUAL_H = 720;
export const MIN_VIRTUAL_W = 330;
export const MAX_VIRTUAL_W = 980;
export const MAX_WEAPON_LEVEL = 5;
export const COMBO_DURATION = 4.2;
export const MAX_COMBO = 8;
export const STORAGE_KEY = 'raketak_arcade_v3';

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const distSq = (ax, ay, bx, by) => {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
};

export const WEAPON_ORDER = ['plasma', 'laser', 'flak', 'ion'];
export const WEAPON_TYPES = {
  plasma: { id: 'plasma', name: 'Plazma', short: 'PLZ', key: '1', color: '#48c6ff', rateMul: 1.0 },
  laser: { id: 'laser', name: 'Laser', short: 'LSR', key: '2', color: '#4ef09c', rateMul: 0.92 },
  flak: { id: 'flak', name: 'Broky', short: 'BRK', key: '3', color: '#ffb340', rateMul: 0.78 },
  ion: { id: 'ion', name: 'Iont', short: 'ION', key: '4', color: '#c48eff', rateMul: 0.72 },
};

export const UPGRADE_POOL = [
  { id: 'dmg', title: 'Silnější střely', desc: '+22 % poškození všech zbraní', color: '#ffb340' },
  { id: 'rate', title: 'Rychlá kadence', desc: '+18 % rychlost střelby', color: '#48c6ff' },
  { id: 'wlevel', title: 'Úroveň kanónu', desc: 'Okamžitě +1 úroveň zbraně', color: '#ffe57a' },
  { id: 'shield', title: 'Zesílený štít', desc: '+1 max štít a plné nabití', color: '#58d5ff' },
  { id: 'repair', title: 'Pancíř trupu', desc: '+1 max trup a oprava', color: '#4ef09c' },
  { id: 'missiles', title: 'Raketový sklad', desc: '+4 rakety a silnější exploze', color: '#ff7e47' },
  { id: 'emp', title: 'EMP jádro', desc: '+1 EMP a rychlejší nabíjení', color: '#c48eff' },
  { id: 'magnet', title: 'Silný magnet', desc: '+45 % dosah sběru krystalů', color: '#62f5e6' },
  { id: 'pods', title: 'Doprovodné drony', desc: 'Přidá nebo posílí boční drony', color: '#88f5ff' },
  { id: 'crit', title: 'Přesné jádro', desc: '+12 % šance na kritický zásah (×2)', color: '#ff6e9c' },
  { id: 'overdrive', title: 'Hyper jádro', desc: '+35 % rychlejší nabíjení Overdrive a +2 s trvání', color: '#fff27a' },
  { id: 'dashnova', title: 'Fázový výboj', desc: 'Úhyb vyvolá rázovou vlnu, která ničí střely', color: '#62f5e6' },
  { id: 'regen', title: 'Nano-reaktor', desc: '+45 % rychlejší obnova štítu a plné dobití', color: '#7ce0ff' },
  { id: 'vampir', title: 'Sběrač energie', desc: '+25 % XP ze všech cílů a obnova štítu za sérii', color: '#a8ff78' },
  { id: 'salvo', title: 'Křídelní salva', desc: '+1 raketa v salvě a rychlejší přebíjení', color: '#ff9654' },
];

export const CHALLENGE_DEFS = [
  { id: 'kills', label: 'Znič cíle', goal: 12, reward: 420 },
  { id: 'nearMiss', label: 'Těsný průlet', goal: 3, reward: 550 },
  { id: 'combo', label: 'Dosáhni komba', goal: 5, reward: 500 },
  { id: 'gems', label: 'Posbírej krystaly', goal: 10, reward: 440 },
  { id: 'crits', label: 'Kritické zásahy', goal: 6, reward: 480 },
];

export const SHIPS = {
  valkyra: {
    id: 'valkyra', name: 'Valkýra', role: 'Vyvážená',
    speed: 440, maxHp: 4, maxShield: 1, fireRateMul: 1.0, magnetR: 125,
    startMissiles: 4, startEmp: 2,
    hullTop: '#e8f3ff', hullBottom: '#4e84c4', accent: '#48c6ff', flame: '#5ad8ff', wingSpan: 24,
  },
  titan: {
    id: 'titan', name: 'Titan', role: 'Těžký pancíř',
    speed: 375, maxHp: 6, maxShield: 2, fireRateMul: 0.92, magnetR: 110,
    startMissiles: 6, startEmp: 2,
    hullTop: '#fff0d8', hullBottom: '#9e7040', accent: '#ffb340', flame: '#ff9630', wingSpan: 27,
  },
  fantom: {
    id: 'fantom', name: 'Fantom', role: 'Rychlý lovec',
    speed: 545, maxHp: 3, maxShield: 1, fireRateMul: 1.24, magnetR: 175,
    startMissiles: 4, startEmp: 3, startWeapon: 'plasma',
    hullTop: '#dffef6', hullBottom: '#2d8c80', accent: '#34e8be', flame: '#42f5cc', wingSpan: 22,
  },
  spektra: {
    id: 'spektra', name: 'Spektra', role: 'Iontový korzár',
    speed: 490, maxHp: 4, maxShield: 2, fireRateMul: 1.12, magnetR: 155,
    startMissiles: 5, startEmp: 2, startWeapon: 'ion',
    hullTop: '#f3e8ff', hullBottom: '#6f32b8', accent: '#c48eff', flame: '#d8a8ff', wingSpan: 23,
  },
};

export const SHIP_ORDER = ['valkyra', 'titan', 'fantom', 'spektra'];

export const DIFFICULTIES = {
  cadet: { id: 'cadet', name: 'Kadet', enemyMul: 0.82, scoreMul: 0.9, extraShield: 1 },
  arcade: { id: 'arcade', name: 'Arkáda', enemyMul: 1.0, scoreMul: 1.0, extraShield: 0 },
  veteran: { id: 'veteran', name: 'Veterán', enemyMul: 1.28, scoreMul: 1.35, extraShield: 0 },
};

export const SECTORS = [
  {
    name: 'Hluboká orbita',
    bgTop: '#040814', bgBottom: '#0d1934',
    nebulaA: 'rgba(48, 96, 198, 0.22)', nebulaB: 'rgba(26, 160, 196, 0.14)',
    planetA: '#28456e', planetB: '#0c162b', planetRim: '#78b8ff',
    ringColor: 'rgba(130, 180, 235, 0.30)',
    rockBase: '#636877', rockShade: '#2e3340', rockRim: '#a9b3c6', oreGlow: '#ffc44d',
  },
  {
    name: 'Jantarová mlhovina',
    bgTop: '#120b0e', bgBottom: '#2a1816',
    nebulaA: 'rgba(218, 128, 42, 0.21)', nebulaB: 'rgba(168, 62, 72, 0.15)',
    planetA: '#8b5232', planetB: '#26130e', planetRim: '#ffb870',
    ringColor: 'rgba(240, 180, 120, 0.28)',
    rockBase: '#7c6556', rockShade: '#3d2c24', rockRim: '#d0b095', oreGlow: '#5ce1ff',
  },
  {
    name: 'Rudá fronta',
    bgTop: '#11060b', bgBottom: '#2b0d17',
    nebulaA: 'rgba(198, 46, 78, 0.22)', nebulaB: 'rgba(110, 42, 130, 0.16)',
    planetA: '#6c243a', planetB: '#1d0a12', planetRim: '#ff7b8a',
    ringColor: 'rgba(255, 130, 150, 0.25)',
    rockBase: '#6b5359', rockShade: '#302026', rockRim: '#bc9ca4', oreGlow: '#7cffb2',
  },
  {
    name: 'Iontový pás',
    bgTop: '#041012', bgBottom: '#0b252c',
    nebulaA: 'rgba(32, 188, 178, 0.21)', nebulaB: 'rgba(72, 118, 224, 0.15)',
    planetA: '#1d666e', planetB: '#071d22', planetRim: '#62f5e6',
    ringColor: 'rgba(110, 240, 225, 0.27)',
    rockBase: '#536c70', rockShade: '#233236', rockRim: '#9ac6cc', oreGlow: '#ffd452',
  },
  {
    name: 'Solární koróna',
    bgTop: '#160d03', bgBottom: '#331d07',
    nebulaA: 'rgba(255, 174, 42, 0.23)', nebulaB: 'rgba(218, 88, 32, 0.16)',
    planetA: '#b87424', planetB: '#381e06', planetRim: '#ffe07a',
    ringColor: 'rgba(255, 210, 110, 0.30)',
    rockBase: '#7d6952', rockShade: '#3d2f20', rockRim: '#e6c89c', oreGlow: '#fff27a',
  },
  {
    name: 'Mrazivý sektor',
    bgTop: '#040c18', bgBottom: '#0e2845',
    nebulaA: 'rgba(105, 198, 255, 0.22)', nebulaB: 'rgba(140, 130, 255, 0.14)',
    planetA: '#4e84b8', planetB: '#122944', planetRim: '#d0f0ff',
    ringColor: 'rgba(180, 232, 255, 0.32)',
    rockBase: '#6f859c', rockShade: '#2d3f54', rockRim: '#d0ecff', oreGlow: '#82f2ff',
  },
  {
    name: 'Fialový zlom',
    bgTop: '#0d0618', bgBottom: '#22103b',
    nebulaA: 'rgba(164, 78, 255, 0.22)', nebulaB: 'rgba(255, 68, 164, 0.15)',
    planetA: '#5f3296', planetB: '#1d0d33', planetRim: '#c89eff',
    ringColor: 'rgba(205, 150, 255, 0.28)',
    rockBase: '#6a587a', rockShade: '#2d2038', rockRim: '#c4aee0', oreGlow: '#ff7be2',
  },
  {
    name: 'Omega jádro',
    bgTop: '#07070c', bgBottom: '#1c1222',
    nebulaA: 'rgba(255, 92, 112, 0.20)', nebulaB: 'rgba(88, 224, 240, 0.18)',
    planetA: '#4d3a58', planetB: '#120d17', planetRim: '#ffce7a',
    ringColor: 'rgba(255, 200, 120, 0.30)',
    rockBase: '#5d5c66', rockShade: '#232229', rockRim: '#cfd0dc', oreGlow: '#ff5c8a',
  },
  {
    name: 'Smaragdová propast',
    bgTop: '#03120b', bgBottom: '#0a2b1d',
    nebulaA: 'rgba(54, 232, 148, 0.22)', nebulaB: 'rgba(24, 168, 122, 0.15)',
    planetA: '#1d6b4c', planetB: '#071d14', planetRim: '#78ffb8',
    ringColor: 'rgba(110, 255, 180, 0.28)',
    rockBase: '#4c6b5d', rockShade: '#1d3028', rockRim: '#9be0be', oreGlow: '#64ff9e',
  },
  {
    name: 'Plazmová bouře',
    bgTop: '#140418', bgBottom: '#320a3a',
    nebulaA: 'rgba(255, 72, 210, 0.24)', nebulaB: 'rgba(66, 228, 255, 0.18)',
    planetA: '#7a266e', planetB: '#220822', planetRim: '#ff88ea',
    ringColor: 'rgba(255, 130, 235, 0.32)',
    rockBase: '#6f5475', rockShade: '#2d1c33', rockRim: '#dca8e8', oreGlow: '#42f5ff',
  },
  {
    name: 'Kosmický hřbitov',
    bgTop: '#0a0c12', bgBottom: '#1c2130',
    nebulaA: 'rgba(138, 164, 204, 0.18)', nebulaB: 'rgba(255, 164, 72, 0.14)',
    planetA: '#4a5366', planetB: '#161922', planetRim: '#c8d6eb',
    ringColor: 'rgba(180, 198, 225, 0.24)',
    rockBase: '#646975', rockShade: '#282b33', rockRim: '#b8c0cf', oreGlow: '#ffae42',
  },
  {
    name: 'Nekonečná singularita',
    bgTop: '#04020a', bgBottom: '#19082b',
    nebulaA: 'rgba(255, 204, 72, 0.20)', nebulaB: 'rgba(164, 92, 255, 0.20)',
    planetA: '#3d245c', planetB: '#080312', planetRim: '#ffe078',
    ringColor: 'rgba(255, 212, 98, 0.36)',
    rockBase: '#5d5070', rockShade: '#20182b', rockRim: '#d9c4f2', oreGlow: '#ffd866',
  },
  {
    name: 'Křišťálový pás',
    bgTop: '#04121b', bgBottom: '#0d2c42',
    nebulaA: 'rgba(116, 232, 255, 0.22)', nebulaB: 'rgba(184, 218, 255, 0.16)',
    planetA: '#387ea8', planetB: '#0b2236', planetRim: '#c6f6ff',
    ringColor: 'rgba(188, 244, 255, 0.34)',
    rockBase: '#638096', rockShade: '#263847', rockRim: '#ccf2ff', oreGlow: '#8af7ff',
  },
  {
    name: 'Magmatický prstenec',
    bgTop: '#160504', bgBottom: '#38100a',
    nebulaA: 'rgba(255, 92, 38, 0.24)', nebulaB: 'rgba(255, 178, 56, 0.16)',
    planetA: '#a8341c', planetB: '#260804', planetRim: '#ff9248',
    ringColor: 'rgba(255, 140, 68, 0.32)',
    rockBase: '#704940', rockShade: '#2b1612', rockRim: '#e0a288', oreGlow: '#ff7a38',
  },
  {
    name: 'Kvantový oceán',
    bgTop: '#03081a', bgBottom: '#0a1f47',
    nebulaA: 'rgba(56, 148, 255, 0.22)', nebulaB: 'rgba(46, 240, 198, 0.18)',
    planetA: '#24589e', planetB: '#071530', planetRim: '#68e2ff',
    ringColor: 'rgba(92, 224, 255, 0.32)',
    rockBase: '#4f6b8f', rockShade: '#1c2b42', rockRim: '#a8d4ff', oreGlow: '#52ffd8',
  },
  {
    name: 'Astrální trůn',
    bgTop: '#110d05', bgBottom: '#2b200c',
    nebulaA: 'rgba(255, 224, 128, 0.22)', nebulaB: 'rgba(255, 250, 210, 0.15)',
    planetA: '#a88a46', planetB: '#261d0a', planetRim: '#fff4b8',
    ringColor: 'rgba(255, 236, 156, 0.36)',
    rockBase: '#7a7058', rockShade: '#30291c', rockRim: '#f0e2b6', oreGlow: '#ffe878',
  },
];

export const PICKUP_TYPES = {
  weapon: { code: 'W', label: 'Zbraň +', color: '#ffc44d', bg: '#4a3208' },
  missile: { code: 'R', label: '+3 Rakety', color: '#ff7e47', bg: '#4d1f0d' },
  shield: { code: 'Š', label: 'Štít', color: '#58d5ff', bg: '#0c3547' },
  repair: { code: '+', label: 'Oprava', color: '#4ef09c', bg: '#0d4226' },
  emp: { code: 'E', label: '+1 EMP', color: '#c48eff', bg: '#2f194d' },
  overcharge: { code: 'O', label: 'Přetížení', color: '#fff27a', bg: '#474009' },
};

export const WAVE_EVENTS = {
  standard: { id: 'standard', label: '', color: '#78c8ff' },
  convoy: { id: 'convoy', label: 'Zlatý konvoj', color: '#ffd452', banner: 'SPECIÁLNÍ VLNA · ZLATÝ KONVOJ' },
  meteorstorm: { id: 'meteorstorm', label: 'Bouře meteorů', color: '#ff7e47', banner: 'SPECIÁLNÍ VLNA · BOUŘE METEORŮ' },
  ionstorm: { id: 'ionstorm', label: 'Iontová bouře', color: '#c48eff', banner: 'SPECIÁLNÍ VLNA · IONTOVÁ BOUŘE' },
  elitesquad: { id: 'elitesquad', label: 'Elitní letka', color: '#ff5c8a', banner: 'SPECIÁLNÍ VLNA · ELITNÍ LETKA' },
  dodge: { id: 'dodge', label: 'Úhybový koridor', color: '#42f5cc', banner: 'NESTŘÍLECÍ LEVEL · JEN ÚHYB!' },
};

export const BOSS_ARCHETYPES = [
  { id: 'crusher', name: 'Železný Drtič', color: '#ff9640', accent: '#ffd36b', baseHp: 980 },
  { id: 'valkyra', name: 'Rudá Valkýra', color: '#ff4e6a', accent: '#ffb2c0', baseHp: 1280 },
  { id: 'void', name: 'Královna Prázdnoty', color: '#a878ff', accent: '#62f5e6', baseHp: 1620 },
  { id: 'solar', name: 'Solární Titán', color: '#ffb830', accent: '#fff299', baseHp: 1980 },
  { id: 'cryo', name: 'Mrazivý Leviatan', color: '#58c8ff', accent: '#e0f8ff', baseHp: 2420 },
  { id: 'omega', name: 'Omega Jádro', color: '#ff4e88', accent: '#ffe07a', baseHp: 2940 },
  { id: 'hydra', name: 'Kvantová Hydra', color: '#4ef09c', accent: '#a8ffda', baseHp: 3480 },
  { id: 'singularity', name: 'Pán Singularity', color: '#ffce48', accent: '#c478ff', baseHp: 4200 },
];
