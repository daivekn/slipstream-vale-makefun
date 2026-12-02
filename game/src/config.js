// Slipstream Vale — every tuning number, car, track and colour in one place.
// The view is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size. Distances are world
// pixels, speeds are pixels per second, and the speedometer shows km/h at
// 0.42 km/h per pixel per second, so a flat-out car reads about 230 km/h.

export const VIEW = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const RACE = {
  laps: 3,
  fieldSize: 6,
  countdownSeconds: 3.2,
  kmhPerPixel: 0.42,
  bestKey: 'slipstream-vale.best-lap',
};

/**
 * The three cars the player can pick. They play differently on purpose:
 * the Comet is balanced, the Brute is fastest in a straight line but slides,
 * and the Wasp turns on a coin yet runs out of top speed on long straights.
 * grip is how fast sideways velocity dies away; higher grips, lower drifts.
 */
export const CARS = [
  {
    id: 'comet',
    name: 'Comet GT',
    blurb: 'Balanced all-rounder',
    topSpeed: 545,
    accel: 305,
    brake: 520,
    grip: 7.2,
    steer: 2.55,
    length: 46,
    width: 22,
    color: '#e8b53a',
    trim: '#7a5510',
    shape: 'sleek',
  },
  {
    id: 'brute',
    name: 'Brute V8',
    blurb: 'Fastest, slides wide',
    topSpeed: 592,
    accel: 338,
    brake: 470,
    grip: 5.1,
    steer: 2.2,
    length: 50,
    width: 24,
    color: '#c93b30',
    trim: '#5e1712',
    shape: 'muscle',
  },
  {
    id: 'wasp',
    name: 'Wasp S',
    blurb: 'Nimble, loves corners',
    topSpeed: 505,
    accel: 285,
    brake: 560,
    grip: 9.4,
    steer: 2.95,
    length: 42,
    width: 20,
    color: '#2f9e8f',
    trim: '#0f4a42',
    shape: 'dart',
  },
];

/** The five rivals. Skill scales their corner speed; line is their preferred offset from the centre. */
export const RIVALS = [
  { name: 'Mara Voss', color: '#7d5fd6', trim: '#38256e', number: 7, skill: 1.0, line: -14 },
  { name: 'Theo Lind', color: '#3f7fd0', trim: '#173d6e', number: 12, skill: 0.985, line: 10 },
  { name: 'June Park', color: '#e06ba8', trim: '#701f4a', number: 23, skill: 0.97, line: -6 },
  { name: 'Otto Reyes', color: '#e8e4da', trim: '#6e685a', number: 31, skill: 0.955, line: 16 },
  { name: 'Ivy Chen', color: '#5da244', trim: '#274d1a', number: 44, skill: 0.94, line: -18 },
];

/**
 * The three tracks. Each is a closed loop of control points that track.js
 * smooths into a centreline. Vale Park flows through parkland with a hairpin
 * and a chicane that punish a late brake; Harbor Nights is a tight street
 * circuit of square corners under neon; Dune Crest sweeps over open sand
 * with two fast kinks and one slow S-bend.
 */
export const TRACKS = [
  {
    id: 'vale',
    name: 'Vale Park',
    blurb: 'Parkland loop · hairpin + chicane',
    width: 124,
    points: [
      [320, 1020], [950, 1020], [1550, 980], [2050, 1040], [2320, 820],
      [2240, 520], [1980, 420], [1620, 520], [1330, 380], [1010, 330],
      [760, 430], [560, 620], [430, 800],
    ],
    palette: {
      ground: '#4d7a3d', groundDark: '#426b34', road: '#3d4148', kerb: '#d8d3c3',
      line: '#e8e4d4', decor: '#2f5525', decorAlt: '#6b9a4e', sky: '#101820',
    },
  },
  {
    id: 'harbor',
    name: 'Harbor Nights',
    blurb: 'Neon streets · square corners',
    width: 108,
    points: [
      [300, 1220], [1150, 1220], [2050, 1220], [2280, 980], [1980, 820],
      [1500, 820], [1480, 480], [1850, 300], [1150, 260], [420, 300],
      [300, 620], [520, 900],
    ],
    palette: {
      ground: '#1c2433', groundDark: '#151c28', road: '#2c3342', kerb: '#ff5fa2',
      line: '#ffd7ea', decor: '#0e1420', decorAlt: '#2dd4ff', sky: '#070b12',
    },
  },
  {
    id: 'dune',
    name: 'Dune Crest',
    blurb: 'Desert sweepers · slow S-bend',
    width: 136,
    points: [
      [340, 1120], [1050, 1280], [1850, 1140], [2320, 760], [2140, 380],
      [1560, 260], [980, 330], [640, 520], [760, 760], [520, 940],
    ],
    palette: {
      ground: '#c9a15e', groundDark: '#b8904c', road: '#5c5348', kerb: '#f0e3c8',
      line: '#f7efdb', decor: '#8a6a35', decorAlt: '#e3c07a', sky: '#1a1208',
    },
  },
];

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

export const UI = {
  panel: 'rgba(12, 18, 26, 0.82)',
  panelEdge: 'rgba(255, 255, 255, 0.16)',
  text: '#f2f5f8',
  muted: '#a8b4c2',
  accent: '#ffd23e',
  good: '#57d977',
  bad: '#ff6b5e',
};
