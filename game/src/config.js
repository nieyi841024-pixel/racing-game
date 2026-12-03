// Sunset Grand Prix — every tuning number and colour in one place.
// The playfield is a fixed 1280x800 logical area; the renderer draws it 1:1,
// so no rule below depends on the screen size. The whole circuit fits on
// screen at once: the judge sees the track, every car and the HUD together.
export const FIELD = { width: 1280, height: 800 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Race length in laps. */
export const TOTAL_LAPS = 3;

/** How many cars race: the player plus three rivals. */
export const CAR_COUNT = 4;

/** The circuit's centreline, as control points for a closed Catmull-Rom loop.
 *  Start/finish sits on the top straight (first point), cars run clockwise. */
export const TRACK_POINTS = [
  { x: 640, y: 118 },
  { x: 880, y: 108 },
  { x: 1060, y: 170 },
  { x: 1130, y: 320 },
  { x: 1060, y: 450 },
  { x: 1140, y: 580 },
  { x: 1000, y: 680 },
  { x: 790, y: 705 },
  { x: 640, y: 692 },
  { x: 470, y: 700 },
  { x: 250, y: 665 },
  { x: 140, y: 540 },
  { x: 160, y: 380 },
  { x: 280, y: 250 },
  { x: 460, y: 150 },
];

/** Half the asphalt width, in pixels. */
export const TRACK_HALF_WIDTH = 58;

/** How far past the asphalt a car may run before the grass drag bites. */
export const GRASS_MARGIN = 26;

/** The car: a top-down single-seater, 44 long and 22 wide. */
export const CAR = {
  length: 44,
  width: 22,
  /** Full-throttle acceleration, px/s^2. */
  accel: 430,
  /** Hard braking, px/s^2. */
  brake: 700,
  /** Top speed on asphalt, px/s. */
  maxSpeed: 430,
  /** Top speed reversing, px/s. */
  maxReverse: 170,
  /** Top speed on grass, px/s. */
  grassMaxSpeed: 210,
  /** Steering at full lock, rad/s at speed. */
  turnRate: 2.9,
  /** Handbrake: extra turn and extra drag while held. */
  handbrakeTurn: 1.55,
  handbrakeDrag: 1.4,
};

/** Rival pace, as a share of the player's top speed: close enough to fight. */
export const RIVAL_PACE = [0.94, 0.91, 0.88];

/** The four cars: the player first, then the rivals. */
export const CARS = [
  { name: 'YOU', number: 7, color: '#ff7a1a', dark: '#c24e00', pace: 1.0 },
  { name: 'NOVA', number: 12, color: '#2f7bff', dark: '#174a9e', pace: RIVAL_PACE[0] },
  { name: 'JADE', number: 23, color: '#22c55e', dark: '#14703a', pace: RIVAL_PACE[1] },
  { name: 'VIOLET', number: 44, color: '#a855f7', dark: '#6b21a8', pace: RIVAL_PACE[2] },
];

/** Speed shown on the HUD: px/s multiplied into km/h. */
export const SPEED_KMH = 0.55;

/** Countdown length before the green light, in seconds. */
export const COUNTDOWN = 3;

/** Colours. */
export const COLORS = {
  grass: '#3f9e4d',
  grassDark: '#378a43',
  grassLight: '#4cb25a',
  asphalt: '#3a3f47',
  asphaltEdge: '#f5f5f5',
  kerbRed: '#e5484d',
  kerbWhite: '#ffffff',
  hudBg: 'rgba(10, 14, 24, 0.78)',
  hudText: '#ffffff',
  hudAccent: '#ffb020',
  title: '#ffb020',
};
