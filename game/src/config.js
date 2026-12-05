// 星尘拾遗 RELIC DRIFT — tuning constants and the star system layout.
// Every name, place and relic here is invented for this game.
export const WORLD = { width: 2800, height: 1900 };

export const STAR = { x: 1400, y: 950, radius: 110, name: '晨曦星', color: '#ffd9a0' };

export const SHIP = {
  radius: 14,
  turnSpeed: 3.4, // radians per second
  thrustAccel: 300, // px per second squared
  maxSpeed: 330,
  drag: 0.1, // velocity kept per second while coasting
  brakePower: 2.6, // velocity damping while braking
  thrustFuelPerSec: 3.2,
  brakeFuelPerSec: 0.6,
  scanFuelCost: 2,
  scanSeconds: 1.2,
};

export const FUEL_MAX = 100;
export const RELICS_TO_WIN = 5;
export const POD_FUEL = 40;

// The home station: finish here with enough relics to complete the mission.
export const HOME = {
  x: 1400, y: 1480, radius: 34,
  name: '归航站', en: 'HOMECOMING',
  blurb: '出发的地方，也是回家的灯塔。',
};

// Six worlds worth visiting. Each hides one relic; the gas giant also refuels the ship.
export const PLANETS = [
  {
    id: 'cangyan', name: '苍岩', en: 'CANGYAN', kind: 'rock',
    x: 800, y: 600, radius: 46,
    colors: { base: '#8a7a66', dark: '#4a3f33', light: '#c9b797', atmo: 'rgba(201,183,151,0.35)' },
    relic: { name: '古代星图碎片', blurb: '刻在玄武岩上的星路，比任何星图都古老。' },
  },
  {
    id: 'ludao', name: '绿洲', en: 'LUDAO', kind: 'ocean',
    x: 2010, y: 540, radius: 54,
    colors: { base: '#2e7f8f', dark: '#123f4d', light: '#7fd4c0', atmo: 'rgba(127,212,192,0.4)' },
    relic: { name: '生态样本舱', blurb: '一颗还在呼吸的种子，来自失落的园丁文明。' },
  },
  {
    id: 'yunhai', name: '云海', en: 'YUNHAI', kind: 'gas',
    x: 1400, y: 360, radius: 80,
    colors: { base: '#c98a4b', dark: '#7a4a22', light: '#f2c184', atmo: 'rgba(242,193,132,0.4)' },
    relic: { name: '风暴之眼数据核', blurb: '大红斑深处打捞出的数据核，仍在低声播报天气。' },
    fuelBonus: 45,
  },
  {
    id: 'chilian', name: '赤炼', en: 'CHILIAN', kind: 'lava',
    x: 2180, y: 1360, radius: 48,
    colors: { base: '#7d2a1e', dark: '#3d130c', light: '#ff7a3c', atmo: 'rgba(255,122,60,0.4)' },
    relic: { name: '熔核晶体', blurb: '在岩浆里冷却了三千年的晶体，内里有光在流动。' },
  },
  {
    id: 'shuangyuan', name: '霜原', en: 'SHUANGYUAN', kind: 'ice',
    x: 660, y: 1340, radius: 50,
    colors: { base: '#bcd6e8', dark: '#5d7d99', light: '#ffffff', atmo: 'rgba(220,240,255,0.45)' },
    relic: { name: '冰封信标', blurb: '冻在冰层下的求救信标，信号来自上一个纪元。' },
  },
  {
    id: 'canhai', name: '残骸', en: 'CANHAI', kind: 'wreck',
    x: 2480, y: 940, radius: 40,
    colors: { base: '#6f6f78', dark: '#33333c', light: '#b9b9c4', atmo: 'rgba(185,185,196,0.3)' },
    relic: { name: '失落方舟黑匣', blurb: '方舟最后的黑匣，记录着它为何永远没有抵达。' },
  },
];

// Drifting fuel canisters. Touch one to take its fuel.
export const PODS = [
  { x: 1060, y: 900 },
  { x: 1760, y: 1160 },
  { x: 1120, y: 480 },
  { x: 2320, y: 700 },
  { x: 900, y: 1560 },
];

export const ASTEROID_COUNT = 16;
export const ASTEROID_BELT = { cx: 1400, cy: 950, inner: 640, outer: 920 };

export const SCORE = {
  relic: 400,
  pod: 50,
  fuelAtWin: 5, // per unit of fuel left when the mission completes
  timeBonusStart: 1500,
  timeBonusPerSec: 4,
};

export const RANKS = [
  { min: 3200, letter: 'S', label: '传奇领航员' },
  { min: 2600, letter: 'A', label: '王牌探索者' },
  { min: 2000, letter: 'B', label: '资深航行家' },
  { min: 1200, letter: 'C', label: '见习拾遗者' },
  { min: 0, letter: 'D', label: '仍在学习星图' },
];
