// Katalog tiplari. Bu fayl izomorf: brauzerda ham, serverda ham bir xil ishlaydi.

export type Locale = 'uz' | 'ru' | 'en';
export type L10n = Record<Locale, string>;

export type WeightClass = 'MEGA' | 'MINI' | 'MICRO' | 'NANO';

export interface ClassSpec {
  id: WeightClass;
  maxLengthMm: number;
  maxWidthMm: number;
  /** null — balandlik cheklanmagan */
  maxHeightMm: number | null;
  maxMassG: number;
  dohyoDiameterMm: number;
  dohyoHeightMm: number;
  borderWidthMm: number;
  /** Start chiziqlari (shikiri-sen) orasidagi masofa */
  startLineGapMm: number;
  magnetsAllowed: boolean;
  /** MVP konstruktorida mavjudmi */
  buildable: boolean;
}

export type PartCategory =
  | 'chassis'
  | 'motor'
  | 'wheel'
  | 'blade'
  | 'distance'
  | 'line'
  | 'controller'
  | 'driver'
  | 'battery'
  | 'magnet';

interface PartBase {
  sku: string;
  category: PartCategory;
  classes: WeightClass[];
  name: L10n;
  desc: L10n;
  massG: number;
  price: number;
  /** Boshlang'ich to'plam: bepul va hammada bor */
  starter?: boolean;
}

export interface ChassisPart extends PartBase {
  category: 'chassis';
  lengthMm: number;
  widthMm: number;
  heightMm: number;
  clearanceMm: number;
  material: 'plastic' | 'aluminium' | 'steel' | 'carbon';
}

export interface MotorPart extends PartBase {
  category: 'motor';
  /** Yuksiz aylanish tezligi (nominal kuchlanishda) */
  rpm: number;
  /** To'xtash (stall) momenti, mN·m */
  stallTorqueMNm: number;
  voltage: number;
  stallCurrentA: number;
}

export interface WheelPart extends PartBase {
  category: 'wheel';
  diameterMm: number;
  widthMm: number;
  /** Shinaning ishqalanish koeffitsiyenti */
  mu: number;
}

export interface BladePart extends PartBase {
  category: 'blade';
  /** Shassidan oldinga chiqib turadigan uzunlik */
  lengthMm: number;
  heightMm: number;
  /** Pichoqning yerga ishqalanishi */
  mu: number;
}

export type DistanceKind = 'IR' | 'TOF' | 'ULTRASONIC';

export interface DistanceSensorPart extends PartBase {
  category: 'distance';
  kind: DistanceKind;
  minMm: number;
  maxMm: number;
  fovDeg: number;
  /** O'lchash shovqini (standart og'ish), mm */
  noiseMm: number;
  /** Yangilanish chastotasi, Hz */
  rateHz: number;
}

export interface LineSensorPart extends PartBase {
  category: 'line';
}

export interface ControllerPart extends PartBase {
  category: 'controller';
  mcu: string;
  clockMHz: number;
  /** Bir tikda bajarish mumkin bo'lgan amallar byudjeti (shartli birlik) */
  opBudget: number;
  maxDistanceSensors: number;
  maxLineSensors: number;
}

export interface DriverPart extends PartBase {
  category: 'driver';
  /** Har bir kanal uchun maksimal tok */
  maxCurrentA: number;
  maxVoltage: number;
}

export interface BatteryPart extends PartBase {
  category: 'battery';
  cells: number;
  voltage: number;
  capacityMah: number;
  cRating: number;
}

export interface MagnetPart extends PartBase {
  category: 'magnet';
  /** Po'lat dohyoga tortish kuchi, N */
  forceN: number;
}

export type Part =
  | ChassisPart
  | MotorPart
  | WheelPart
  | BladePart
  | DistanceSensorPart
  | LineSensorPart
  | ControllerPart
  | DriverPart
  | BatteryPart
  | MagnetPart;

/** Masofa sensori joylashuvi: x — oldinga (mm), y — o'ngga (mm), burchak — soat strelkasi bo'yicha (0 = to'g'ri oldinga) */
export interface DistanceMount {
  sku: string;
  x: number;
  y: number;
  angleDeg: number;
}

export interface LineMount {
  x: number;
  y: number;
}

export interface RobotBuild {
  v: 1;
  weightClass: WeightClass;
  chassis: string;
  motor: string;
  motorCount: 2 | 4;
  wheel: string;
  /** O'q joylashuvi: -1 (eng orqada) … +1 (eng oldinda). 4 motorli robotda e'tiborga olinmaydi. */
  axleX: number;
  blade: string | null;
  battery: string;
  /** Batareya joylashuvi: -1 (orqa) … +1 (old) */
  batteryX: number;
  controller: string;
  driver: string;
  magnet: string | null;
  magnetCount: number;
  /** Qo'shimcha yuk (ballast), gramm */
  ballastG: number;
  ballastX: number;
  distanceSensors: DistanceMount[];
  lineSensors: LineMount[];
  color: string;
  accent: string;
  sticker: string | null;
}

export type IssueLevel = 'error' | 'warning';

export interface BuildIssue {
  level: IssueLevel;
  /** i18n kaliti: garage.issues.<code> */
  code: string;
  params?: Record<string, string | number>;
}

export interface RobotStats {
  massG: number;
  lengthMm: number;
  widthMm: number;
  heightMm: number;
  costCoins: number;
  /** Og'irlik markazi (mm): x — oldinga, h — yerdan balandlik */
  comXMm: number;
  comHMm: number;
  /** Yetaklovchi g'ildiraklarga tushadigan og'irlik ulushi, 0..1 */
  wheelLoadShare: number;
  maxSpeedMs: number;
  accelerationMs2: number;
  /** Motorlar bera oladigan kuch, N */
  motorForceN: number;
  /** Tortishish (ishqalanish) chegarasi, N */
  tractionN: number;
  /** Amaldagi itarish kuchi = min(motor, tortishish), N */
  pushForceN: number;
  /** Batareya/drayver toki yetishmasligi sababli moment ulushi, 0..1 */
  currentFactor: number;
  voltageFactor: number;
  /** Radar-diagramma uchun 0..100 */
  radar: {
    speed: number;
    acceleration: number;
    push: number;
    traction: number;
    stability: number;
    sensing: number;
  };
}
