export type ScenarioId = 'normal' | 'peat_fire' | 'major_fire' | 'flood';

export type ComponentCategory = 'control' | 'sensors' | 'mechanics';

export type ModuleId =
  | 'lid_solar'
  | 'head_pcb'
  | 'riser_coupler'
  | 'stabilizer_disc'
  | 'upper_probe'
  | 'lower_probe';

export type CameraPresetId =
  | 'overview'
  | 'control_board'
  | 'sensors_gas'
  | 'joints'
  | 'underground'
  | 'forest_wide';

export type InteractionMode = 'orbit' | 'fpv' | 'vr_stereo';

export type AlertLevel = 'safe' | 'watch' | 'smouldering' | 'breakout' | 'flood_protected';

export interface TelemetrySnapshot {
  scenarioId: ScenarioId;
  t1SurfaceC: number; // -10 cm
  t2MidPeatC: number; // -40 cm
  t3DeepPeatC: number; // -80 cm
  typeKCoreC: number | null; // Backup Type K thermocouple (up to 800C)
  fourierFluxWm2: number; // q = -k * (T1 - T2) / dz; positive = upward (fire), negative = downward (sun)
  heatDirection: 'downward' | 'upward' | 'neutral';
  coPpm: number;
  co2Ppm: number;
  coCo2Ratio: number;
  soilMoisturePct: number; // Gravimetric Moisture Content (GMC %)
  waterTableCm: number; // Negative = below surface, Positive = flood depth above surface
  batteryPct: number;
  solarChargeMw: number;
  loraIntervalLabel: string;
  alertLevel: AlertLevel;
  alertTitle: string;
  alertSummary: string;
  mechanismNote: string;
}

export interface ComponentSpec {
  id: string;
  bomCode: string;
  name: string;
  shortName: string;
  category: ComponentCategory;
  moduleId: ModuleId;
  requiresOpenLid?: boolean;
  cameraPosition: [number, number, number];
  cameraTarget: [number, number, number];
  summary: string;
  primaryFunction: string;
  operatingMechanism: string;
  keySpecs: { label: string; value: string }[];
  fieldAdvantage: string;
}

export interface AssemblyStepInfo {
  step: number;
  moduleId: ModuleId;
  title: string;
  instruction: string;
  torqueOrSeal: string;
}

export const PEAT_THERMAL_CONDUCTIVITY = 0.14; // W/(m*K) for dry/semi-dry U Minh peat (range 0.06–0.20)
export const DELTA_Z_METERS = 0.30; // distance between T1 (-10 cm) and T2 (-40 cm)
export const GAS_RATIO_ALERT_THRESHOLD = 0.30;
export const PEAT_CRITICAL_GMC_PCT = 110;

/** Real-world ecological & geological parameters of VQG U Minh Ha, Ca Mau from technical report */
export const U_MINH_SITE_PROFILE = {
  locationName: 'VQG U Minh Hạ · Cà Mau',
  ecosystemType: 'Rừng tràm đất ngập nước than bùn (Melaleuca cajuputi)',
  duffLayerCm: '0 – 10 cm (Lá tràm khô, rễ nổi, cỏ năn)',
  peatThicknessCm: '10 – 120 cm (Phổ biến 0.4 – 1.2 m, C hữu cơ 40–60%)',
  basalClayDepthCm: '> 120 – 150 cm (Sét ngập mặn cổ xám xanh, không cháy)',
  soilPhRange: 'pH 3.5 – 4.5 (Đất phèn chua giàu lưu huỳnh)',
  thermalConductivityRange: '0.06 – 0.20 W/m·K (Cách nhiệt cao)',
  criticalWtdCm: -40,
  criticalGmcPct: 110,
  subsidenceRateCmPerYear: '3 – 5 cm/năm',
  gasDetectionRadiusM: '15 – 25 m (Đường kính D = 30 – 50 m)',
  poleHeightRangeM: '1.4 – 2.0 m (Cắm ngập 1.0 m xuyên tầng than bùn)',
  floodSeasonDepthCm: '+25 đến +60 cm (Nước phèn giàu tannin/acid humic)',
} as const;

export const SCENARIO_META: Record<
  ScenarioId,
  {
    id: ScenarioId;
    label: string;
    shortLabel: string;
    subtitle: string;
    skyTopHex: number;
    skyHorizonHex: number;
    fogHex: number;
    fogDensity: number;
    sunColorHex: number;
    sunIntensity: number;
  }
> = {
  normal: {
    id: 'normal',
    label: 'Nắng bình thường',
    shortLabel: 'Nắng thường',
    subtitle: 'Trưa nắng gắt U Minh · Lọc báo giả mặt trời (q < 0)',
    skyTopHex: 0x5d95bf,
    skyHorizonHex: 0xd4e4dc,
    fogHex: 0xc5d8d0,
    fogDensity: 0.022,
    sunColorHex: 0xfff2d6,
    sunIntensity: 2.3,
  },
  peat_fire: {
    id: 'peat_fire',
    label: 'Than bùn cháy ngầm',
    shortLabel: 'Than bùn cháy',
    subtitle: 'Cháy âm ỉ -40 đến -65 cm (350–550°C) · Không lửa ngọn',
    skyTopHex: 0x5c6f7c,
    skyHorizonHex: 0xc4aa8d,
    fogHex: 0xb0987e,
    fogDensity: 0.032,
    sunColorHex: 0xffd2a6,
    sunIntensity: 1.75,
  },
  major_fire: {
    id: 'major_fire',
    label: 'Cháy to bùng phát',
    shortLabel: 'Cháy to',
    subtitle: 'Lửa trồi lên thảm lá tràm khô (>850°C) · Báo động khẩn cấp',
    skyTopHex: 0x2a1814,
    skyHorizonHex: 0x7a3a1e,
    fogHex: 0x542b1a,
    fogDensity: 0.044,
    sunColorHex: 0xff8c42,
    sunIntensity: 1.35,
  },
  flood: {
    id: 'flood',
    label: 'Ngập lũ mùa mưa',
    shortLabel: 'Ngập lũ',
    subtitle: 'Nước đầm lầy dâng +28 cm · Buồng Chuông lặn tự bảo vệ',
    skyTopHex: 0x4b6478,
    skyHorizonHex: 0x99aeb8,
    fogHex: 0x8ea3ae,
    fogDensity: 0.03,
    sunColorHex: 0xdce7f2,
    sunIntensity: 1.45,
  },
};

/**
 * Computes vertical Fourier Heat Flux q = -k * (T_shallow - T_deep) / dz.
 * Positive q indicates heat flowing UPWARD from an underground source (peat fire).
 * Negative q indicates heat flowing DOWNWARD from solar radiation on the soil surface.
 */
export function calculateFourierHeatFlux(
  tShallowC: number,
  tDeepC: number,
  k = PEAT_THERMAL_CONDUCTIVITY,
  dzMeters = DELTA_Z_METERS
): number {
  const flux = -k * ((tShallowC - tDeepC) / dzMeters);
  return Math.round(flux * 10) / 10;
}

export function classifyAlertLevel(params: {
  scenarioId: ScenarioId;
  t1SurfaceC: number;
  t2MidPeatC: number;
  fourierFluxWm2: number;
  coCo2Ratio: number;
  waterTableCm: number;
}): AlertLevel {
  if (params.scenarioId === 'flood' || params.waterTableCm > 5) {
    return 'flood_protected';
  }
  if (params.t1SurfaceC >= 95 || (params.t2MidPeatC >= 100 && params.coCo2Ratio >= 0.6)) {
    return 'breakout';
  }
  if (
    (params.t2MidPeatC >= 50 && params.fourierFluxWm2 > 5 && params.coCo2Ratio >= GAS_RATIO_ALERT_THRESHOLD) ||
    params.t2MidPeatC >= 75
  ) {
    return 'smouldering';
  }
  if (params.t2MidPeatC >= 38 && params.fourierFluxWm2 > 0) {
    return 'watch';
  }
  return 'safe';
}

export function computeTelemetry(scenarioId: ScenarioId, elapsedSec = 0): TelemetrySnapshot {
  const waveA = Math.sin(elapsedSec * 0.9) * 0.35;
  const waveB = Math.cos(elapsedSec * 1.4) * 0.25;

  if (scenarioId === 'normal') {
    const t1 = +(41.2 + waveA).toFixed(1);
    const t2 = +(29.4 + waveB * 0.4).toFixed(1);
    const t3 = +(27.6 + waveA * 0.2).toFixed(1);
    const q = calculateFourierHeatFlux(t1, t2);
    const co = Math.max(2, Math.round(5 + waveB * 2));
    const co2 = Math.round(535 + waveA * 18);
    const ratio = +(co / co2).toFixed(3);
    return {
      scenarioId,
      t1SurfaceC: t1,
      t2MidPeatC: t2,
      t3DeepPeatC: t3,
      typeKCoreC: null,
      fourierFluxWm2: q,
      heatDirection: 'downward',
      coPpm: co,
      co2Ppm: co2,
      coCo2Ratio: ratio,
      soilMoisturePct: 142,
      waterTableCm: -32,
      batteryPct: 96,
      solarChargeMw: 1480,
      loraIntervalLabel: '30 phút / gói (Deep Sleep)',
      alertLevel: classifyAlertLevel({
        scenarioId,
        t1SurfaceC: t1,
        t2MidPeatC: t2,
        fourierFluxWm2: q,
        coCo2Ratio: ratio,
        waterTableCm: -32,
      }),
      alertTitle: 'An toàn — Loại báo giả nắng',
      alertSummary: 'Dòng nhiệt Fourier hướng xuống (q < 0) và tỷ số khí CO/CO₂ rất thấp.',
      mechanismNote:
        'Nắng trưa U Minh làm mặt đất (-10 cm) nóng 41°C nhưng tầng than bùn (-40 cm) vẫn mát 29°C. Thuật toán Fourier nhận diện dòng nhiệt đi từ trên xuống (q < 0), tự động loại bỏ 99% báo động giả.',
    };
  }

  if (scenarioId === 'peat_fire') {
    const t1 = +(36.8 + waveB * 0.6).toFixed(1);
    const t2 = +(78.4 + waveA * 1.4).toFixed(1);
    const t3 = +(63.2 + waveB * 0.9).toFixed(1);
    const q = calculateFourierHeatFlux(t1, t2);
    const co = Math.round(345 + waveA * 14);
    const co2 = Math.round(820 + waveB * 22);
    const ratio = +(co / co2).toFixed(3);
    return {
      scenarioId,
      t1SurfaceC: t1,
      t2MidPeatC: t2,
      t3DeepPeatC: t3,
      typeKCoreC: Math.round(442 + waveA * 12),
      fourierFluxWm2: q,
      heatDirection: 'upward',
      coPpm: co,
      co2Ppm: co2,
      coCo2Ratio: ratio,
      soilMoisturePct: 84,
      waterTableCm: -68,
      batteryPct: 89,
      solarChargeMw: 920,
      loraIntervalLabel: '2 phút / gói (Cảnh báo LoRa 15 km)',
      alertLevel: classifyAlertLevel({
        scenarioId,
        t1SurfaceC: t1,
        t2MidPeatC: t2,
        fourierFluxWm2: q,
        coCo2Ratio: ratio,
        waterTableCm: -68,
      }),
      alertTitle: 'Cảnh báo cháy ngầm than bùn',
      alertSummary: 'Đảo chiều dòng nhiệt hướng lên (q > 0) và khí CO/CO₂ vượt ngưỡng 0.30.',
      mechanismNote:
        'Ổ than bùn cháy âm ỉ ở -45 đến -65 cm (440°C) hầu như không có lửa ngọn. Nhiệt truyền lên đầu dò T2 (-40 cm) đạt ~78°C làm dòng nhiệt Fourier đảo chiều hướng lên (q > 0), đồng thời khí CO khuếch tán qua mao dẫn đẩy CO/CO₂ lên 0.42 → phát xung LoRa cảnh báo trước nhiều ngày.',
    };
  }

  if (scenarioId === 'major_fire') {
    const t1 = +(118.6 + waveA * 2.1).toFixed(1);
    const t2 = +(114.2 + waveB * 1.8).toFixed(1);
    const t3 = +(82.5 + waveA * 1.2).toFixed(1);
    const q = calculateFourierHeatFlux(t1, t2);
    const co = Math.round(920 + waveA * 38);
    const co2 = Math.round(1210 + waveB * 40);
    const ratio = +(co / co2).toFixed(3);
    return {
      scenarioId,
      t1SurfaceC: t1,
      t2MidPeatC: t2,
      t3DeepPeatC: t3,
      typeKCoreC: Math.round(865 + waveA * 24),
      fourierFluxWm2: +(Math.abs(q) + 32.5).toFixed(1),
      heatDirection: 'upward',
      coPpm: co,
      co2Ppm: co2,
      coCo2Ratio: ratio,
      soilMoisturePct: 38,
      waterTableCm: -94,
      batteryPct: 84,
      solarChargeMw: 180,
      loraIntervalLabel: 'Liên tục 15 giây + Vệ tinh Swarm LEO',
      alertLevel: classifyAlertLevel({
        scenarioId,
        t1SurfaceC: t1,
        t2MidPeatC: t2,
        fourierFluxWm2: 34,
        coCo2Ratio: ratio,
        waterTableCm: -94,
      }),
      alertTitle: 'Báo động khẩn cấp cháy lớn',
      alertSummary: 'Lửa bùng phát trên mặt thảm tràm (>850°C), kích hoạt đầu dò Type K & vệ tinh LEO.',
      mechanismNote:
        'Cháy ngầm đã trồi lên mặt đất gặp oxy và lá tràm khô bùng thành lửa lớn. Mạch cách ly diode bảo vệ bus 1-Wire trong khi cặp nhiệt điện bọc giáp Inox Type K (chịu 800–1000°C) tiếp quản đo nhiệt và truyền tọa độ khẩn cấp qua LoRa Mesh + Vệ tinh LEO.',
    };
  }

  // flood
  const t1 = +(27.1 + waveA * 0.2).toFixed(1);
  const t2 = +(26.8 + waveB * 0.2).toFixed(1);
  const t3 = +(26.5 + waveA * 0.15).toFixed(1);
  const q = calculateFourierHeatFlux(t1, t2);
  const co = 2;
  const co2 = Math.round(430 + waveB * 8);
  const ratio = +(co / co2).toFixed(3);
  return {
    scenarioId,
    t1SurfaceC: t1,
    t2MidPeatC: t2,
    t3DeepPeatC: t3,
    typeKCoreC: null,
    fourierFluxWm2: q,
    heatDirection: 'neutral',
    coPpm: co,
    co2Ppm: co2,
    coCo2Ratio: ratio,
    soilMoisturePct: 245,
    waterTableCm: 28,
    batteryPct: 91,
    solarChargeMw: 420,
    loraIntervalLabel: '60 phút / gói (Chế độ mùa lũ)',
    alertLevel: classifyAlertLevel({
      scenarioId,
      t1SurfaceC: t1,
      t2MidPeatC: t2,
      fourierFluxWm2: q,
      coCo2Ratio: ratio,
      waterTableCm: 28,
    }),
    alertTitle: 'Bảo vệ mùa lũ — Chuông lặn khô ráo',
    alertSummary: 'Mực nước đầm lầy +28 cm; đệm khí nén tự nhiên ngăn nước chạm cảm biến khí.',
    mechanismNote:
      'Thay vì dùng phao cơ học dễ kẹt keo hữu cơ (tannin/acid humic) như V1, phiên bản V2.1 dùng buồng Chuông lặn (Diving Bell) kết hợp màng thở ePTFE giữ khô buồng đo bằng áp suất thủy tĩnh tự nhiên và các khớp ren O-Ring kép IP68.',
  };
}

export const MODULE_ORDER: ModuleId[] = [
  'lower_probe',
  'upper_probe',
  'stabilizer_disc',
  'riser_coupler',
  'head_pcb',
  'lid_solar',
];

export const ASSEMBLY_STEPS: AssemblyStepInfo[] = [
  {
    step: 1,
    moduleId: 'lower_probe',
    title: 'Đoạn cọc ngầm đáy & Mũi xuyên bùn',
    instruction: 'Cắm đoạn cọc đáy (-50 đến -100 cm) mang cảm biến T3 (-80 cm) xuống sát lớp sét khoáng đáy.',
    torqueOrSeal: 'Mũi côn uPVC gia cường xuyên rễ tràm',
  },
  {
    step: 2,
    moduleId: 'upper_probe',
    title: 'Đoạn cọc ngầm tầng nông T1/T2 & Khớp M8',
    instruction: 'Cắm giắc hàng không M8 4-pin bên trong và vặn chặt khớp ren O-Ring kép kết nối đoạn -10 đến -50 cm.',
    torqueOrSeal: 'Gioăng NBR kép + Giắc M8 IP68',
  },
  {
    step: 3,
    moduleId: 'stabilizer_disc',
    title: 'Đĩa chống lún & chống lật Ø20cm',
    instruction: 'Trượt đĩa 4 gân gia cường áp sát mặt thảm thực bì và siết đai khóa để triệt tiêu lực gió quật đổ.',
    torqueOrSeal: 'Nhựa PP dày 5 mm · Khóa siết mặt đất',
  },
  {
    step: 4,
    moduleId: 'riser_coupler',
    title: 'Ống nâng nổi & Khớp nối ren IP68',
    instruction: 'Nối đoạn ống uPVC D34mm nâng đầu thiết bị vượt thảm cỏ dương xỉ để tối ưu đón nắng và phát sóng LoRa.',
    torqueOrSeal: 'Cáp xoắn ruột gà + 2× O-Ring mỡ silicon',
  },
  {
    step: 5,
    moduleId: 'head_pcb',
    title: 'Hộp đầu não ABS IP67, Bảng mạch ESP32 & Chuông lặn',
    instruction: 'Lắp cụm bo mạch ESP32-WROOM-32U, LoRa SX1278, khối pin 18650 đôi và buồng thu khí ePTFE Chuông lặn.',
    torqueOrSeal: 'Vỏ ABS IP67 · Tự hiệu chuẩn 7 ngày',
  },
  {
    step: 6,
    moduleId: 'lid_solar',
    title: 'Nắp bảo vệ, Tấm pin Solar 15° & Ăng-ten LoRa 5 dBi',
    instruction: 'Đóng nắp gioăng silicon siết 4 bu-lông inox, hướng tấm Solar 6V nghiêng 15° về phía Nam và vặn ăng-ten SMA.',
    torqueOrSeal: 'Gioăng viền IP67 · Cổng SMA Bulkhead',
  },
];

export function getModuleExplosionFactor(
  moduleId: ModuleId,
  globalExplode: number,
  detachedModules: Partial<Record<ModuleId, boolean>>,
  assemblyStepCount: number
): number {
  const stepIndex = MODULE_ORDER.indexOf(moduleId) + 1;
  const detachedByStep = stepIndex > assemblyStepCount ? 1 : 0;
  const detachedIndividually = detachedModules[moduleId] ? 1 : 0;
  return Math.max(globalExplode, detachedByStep, detachedIndividually);
}

export const COMPONENT_CATEGORIES: { id: ComponentCategory; label: string; description: string }[] = [
  {
    id: 'control',
    label: 'Bảng điều khiển',
    description: 'Vi điều khiển ESP32, mạch nguồn Deep Sleep, sạc Solar và truyền tin LoRa/Vệ tinh',
  },
  {
    id: 'sensors',
    label: 'Hệ thống cảm biến',
    description: 'Nhiệt đa độ sâu Fourier, cặp cảm biến khí CO/CO₂, độ ẩm điện dung và mực nước',
  },
  {
    id: 'mechanics',
    label: 'Khớp nối cơ khí',
    description: 'Cọc module tháo lắp 40–50 cm, khớp ren O-Ring kép IP68, giắc M8 và đĩa chống lún',
  },
];

export const DEVICE_COMPONENTS: ComponentSpec[] = [
  // --- 1. BẢNG ĐIỀU KHIỂN ---
  {
    id: 'pcb_esp32',
    bomCode: 'A1 · E5 · E6',
    name: 'Bo mạch chính ESP32-WROOM-32U & Bộ nguồn Deep Sleep',
    shortName: 'Bo mạch ESP32 & MOSFET',
    category: 'control',
    moduleId: 'head_pcb',
    requiresOpenLid: true,
    cameraPosition: [0.18, 1.64, 0.28],
    cameraTarget: [0, 1.05, 0],
    summary: 'Bộ não xử lý biên chạy thuật toán Fourier Heat Flux, lọc sinh hóa CO/CO₂ và quản lý chu kỳ ngủ sâu tiết kiệm pin.',
    primaryFunction:
      'Thu thập đồng bộ 5 kênh tín hiệu (3 nhiệt độ sâu, CO, CO₂, độ ẩm, mực nước), xử lý phân tầng cảnh báo ngay tại node (Edge Processing) và điều khiển công tắc MOSFET ngắt điện toàn bộ cảm biến khi nghỉ.',
    operatingMechanism:
      'Ở trạng thái bình thường, ESP32 ngủ sâu (Deep Sleep < 15 µA) qua LDO HT7333 (dòng nghỉ 4 µA), thức dậy mỗi 30 phút đóng MOSFET P-Channel AO3401 cấp nguồn cảm biến đo 15 giây rồi ngủ tiếp. Khi phát hiện dT/dt tăng hoặc tỷ số CO/CO₂ > 0.15, chu kỳ rút ngắn xuống 2–5 phút; sau 7 ngày đầu tự học đường nền (Auto-Calibration) để loại nhiễu cục bộ.',
    keySpecs: [
      { label: 'Vi điều khiển', value: 'ESP32-WROOM-32U (U.FL)' },
      { label: 'Dòng Deep Sleep', value: '< 15 µA (LDO HT7333)' },
      { label: 'Công tắc nguồn', value: '2× MOSFET AO3401 + IRF520N' },
      { label: 'Tự hiệu chuẩn', value: '7 ngày học đường nền' },
    ],
    fieldAdvantage: 'Xử lý trực tiếp tại biên, không phụ thuộc kết nối Internet hay SIM 4G giữa rừng sâu.',
  },
  {
    id: 'lora_module',
    bomCode: 'A2 · A3 · A4',
    name: 'Module LoRa SX1278 & Ăng-ten 5 dBi SMA Bulkhead',
    shortName: 'Truyền tin LoRa & Vệ tinh',
    category: 'control',
    moduleId: 'lid_solar',
    cameraPosition: [-0.58, 1.48, 0.68],
    cameraTarget: [-0.11, 1.34, 0],
    summary: 'Truyền tin vô tuyến tầm xa xuyên tán rừng tràm 10–15 km đa băng tần ISM, chuyển tiếp về Gateway kết nối vệ tinh Swarm LEO.',
    primaryFunction:
      'Gửi gói tin telemetry siêu nhẹ (18–48 bytes) gồm nhiệt độ 3 tầng, vector dòng nhiệt, tỷ số khí CO/CO₂ và cờ báo động từ vùng lõi rừng không có sóng di động về trạm Kiểm lâm.',
    operatingMechanism:
      'Sử dụng điều chế trải phổ Chirp Spread Spectrum (SX1276/SX1278 công suất 20 dBm, 433 MHz tại Việt Nam hoặc 868/915 MHz quốc tế). Ăng-ten 5 dBi nâng cao > 1.2 m tránh suy hao đất ướt, bắt xuyên vỏ qua đầu nối SMA Bulkhead chống nước; mạng LoRa Mesh tự chuyển tiếp đa chặng tới Gateway tích hợp vệ tinh LEO.',
    keySpecs: [
      { label: 'Chip RF', value: 'Semtech SX1276 / SX1278' },
      { label: 'Băng tần ISM', value: '433 / 868 / 915 MHz (20 dBm)' },
      { label: 'Cự ly phủ sóng', value: '10 – 15 km xuyên tán rừng' },
      { label: 'Backhaul quốc tế', value: 'Gateway Swarm LEO (không SIM)' },
    ],
    fieldAdvantage: 'Hoạt động ổn định ở vùng lõi U Minh không sóng 4G và mang đi thi đấu quốc tế không vướng roaming.',
  },
  {
    id: 'solar_power',
    bomCode: 'E1 · E2 · E3',
    name: 'Tấm pin Solar 6V 2W, Mạch sạc TP4056 & Pin 18650 đôi',
    shortName: 'Pin Solar & Khối pin 6800 mAh',
    category: 'control',
    moduleId: 'lid_solar',
    requiresOpenLid: false,
    cameraPosition: [0.56, 1.54, 0.56],
    cameraTarget: [0, 1.18, 0],
    summary: 'Hệ thống thu năng lượng mặt trời kết hợp lưu trữ 6800 mAh giúp thiết bị vận hành liên tục hơn 120 ngày không cần bảo trì.',
    primaryFunction:
      'Thu quang năng qua các khe tán rừng tràm, ổn áp sạc an toàn cho khối pin Lithium và duy trì nguồn nuôi liên tục suốt mùa mưa ít nắng.',
    operatingMechanism:
      'Tấm đơn tinh thể 6V 2W gắn trên nắp nghiêng 15° hướng Nam giúp trôi nước mưa và bụi lá; mạch TP4056 tích hợp IC bảo vệ DW01 chống quá nạp/quá xả nuôi 2 cell Samsung 18650 (3400 mAh) mắc song song (6800 mAh). Phiên bản rừng rậm che phủ >90% hỗ trợ thay bằng pin công nghiệp ER34615 Li-SOCl₂ chạy 3–5 năm.',
    keySpecs: [
      { label: 'Tấm Solar', value: '6V 2W nghiêng 15° chống đọng lá' },
      { label: 'Dung lượng lưu trữ', value: '6800 mAh (2× 18650 song song)' },
      { label: 'Thời gian tự hành', value: '120+ ngày (3–5 năm bản Li-SOCl₂)' },
      { label: 'Bảo vệ mạch', value: 'TP4056 + IC DW01' },
    ],
    fieldAdvantage: 'Kết hợp cọc nâng cao vượt thảm dương xỉ giúp hiệu suất sạc tăng gấp 3–4 lần dưới tán rừng.',
  },

  // --- 2. HỆ THỐNG CẢM BIẾN ---
  {
    id: 'gas_chamber',
    bomCode: 'C1 · C2 · C3 · C4',
    name: 'Buồng thu khí Chuông lặn: CO (ME3-CO) + CO₂ (SCD41) & Màng ePTFE',
    shortName: 'Chuông khí CO/CO₂ & ePTFE',
    category: 'sensors',
    moduleId: 'head_pcb',
    cameraPosition: [0.46, 1.04, 0.28],
    cameraTarget: [0.205, 1.005, 0],
    summary: 'Lọc sinh hóa tỷ số CO/CO₂ phát hiện cháy âm ỉ bán kính 15–25 m, bọc màng thở ePTFE kèm vòng sấy vi mô chống đọng sương và thiết kế Chuông lặn chống ngập.',
    primaryFunction:
      'Nhận diện chữ ký hóa học đặc trưng của cháy than bùn thiếu oxy (tỷ số CO/CO₂ > 0.30) sớm trước khi nhiệt truyền đến cọc, đồng thời loại bỏ nhiễu CO₂ do rễ cây và vi sinh vật hô hấp (< 0.05).',
    operatingMechanism:
      'Khí CO và CO₂ sinh ra dưới lòng đất khuếch tán qua khe nứt mao dẫn bốc lên tầng sát mặt đất, đi xuyên qua lưới bảo vệ Inox và màng thở kỵ nước ePTFE (Gore-Tex) vào buồng đo. Trước khi lấy mẫu 15 giây, vòng điện trở sấy vi mô quanh vành ePTFE đuổi hơi sương đọng (100% RH ban đêm). Cảm biến Sensirion SCD41 (Photoacoustic NDIR) đo CO₂ siêu tiết kiệm điện (17 µA), kết hợp cell điện hóa Winsen ME3-CO (lưới khuếch tán Inox thiêu kết + mạch AFE) đo nồng độ CO chính xác cao.',
    keySpecs: [
      { label: 'Cảm biến CO₂', value: 'Sensirion SCD41 (NDIR, 17 µA)' },
      { label: 'Cảm biến CO', value: 'Winsen ME3-CO (0–1000 ppm)' },
      { label: 'Ngưỡng chữ ký cháy', value: 'Tỷ số CO / CO₂ > 0.30' },
      { label: 'Bán kính phát hiện', value: 'R = 15 – 25 m (D = 30 – 50 m)' },
    ],
    fieldAdvantage: 'Bù đắp tốc độ dẫn nhiệt chậm của than bùn (1–5 cm/giờ), mở rộng vùng bảo vệ lên tới 2.000 m²/node.',
  },
  {
    id: 'temp_array',
    bomCode: 'B1 · B2',
    name: 'Chuỗi 3 đầu dò nhiệt đa tầng DS18B20 & Cặp nhiệt điện Type K',
    shortName: 'Nhiệt đa tầng DS18B20 & Type K',
    category: 'sensors',
    moduleId: 'upper_probe',
    cameraPosition: [0.46, -0.34, 0.56],
    cameraTarget: [0.02, -0.40, 0],
    summary: 'Đo gradient nhiệt độ dọc tại -10 cm, -40 cm và -80 cm để tính vector dòng nhiệt Fourier loại bỏ 99% báo động giả do nắng.',
    primaryFunction:
      'Xác định chính xác hướng truyền nhiệt trong lòng đất than bùn bằng định luật Fourier q = -k · (T_nông - T_sâu) / Δz và chịu được nhiệt độ cao khi cháy bùng phát.',
    operatingMechanism:
      'Ba đầu dò DS18B20 bọc vỏ Inox 304 có gân tản nhiệt và đai ốc xuyên thành M10 gắn tại -10 cm (T1 nông), -40 cm (T2 tâm than bùn) và -80 cm (T3 đáy) giao tiếp 1-Wire có diode cách ly từng nhánh tránh sập bus khi cháy. Khi nắng chiếu (T1 > T2), dòng nhiệt q < 0 (hướng xuống) → bỏ qua. Khi than bùn cháy âm ỉ (T2 > T1), dòng nhiệt đảo chiều q > 0 (hướng lên) → xác thực cháy ngầm. Tầng -40 cm tích hợp cặp nhiệt điện Type K (giắc vàng ANSI + giáp lưới Inox + đầu hàn khoáng MgO chịu 800–1200°C).',
    keySpecs: [
      { label: '3 mốc độ sâu', value: '-10 cm · -40 cm · -80 cm' },
      { label: 'Đầu dò chính', value: '3× DS18B20 Inox 304 IP68 (±0.5°C)' },
      { label: 'Dự phòng nhiệt cao', value: 'Type K giáp Inox (0–1200°C)' },
      { label: 'Lọc báo giả', value: 'Fourier Heat Flux (loại 99%)' },
    ],
    fieldAdvantage: 'Giải quyết triệt để tử huyệt báo giả ban trưa mà các thiết bị đo nhiệt đơn điểm trước đây gặp phải.',
  },
  {
    id: 'hydro_sensors',
    bomCode: 'D1 · D2',
    name: 'Cảm biến độ ẩm điện dung Capacitive v1.2 & Siêu âm mực nước JSN-SR04T',
    shortName: 'Độ ẩm điện dung & Siêu âm WTD',
    category: 'sensors',
    moduleId: 'upper_probe',
    cameraPosition: [0.44, -0.18, 0.44],
    cameraTarget: [0.06, -0.22, 0.01],
    summary: 'Cung cấp dữ liệu thủy văn cho lớp phòng ngừa (Prevent Layer), cảnh báo nguy cơ khô kiệt than bùn trước hàng tuần.',
    primaryFunction:
      'Đo độ ẩm trọng lượng (GMC) của khối than bùn và theo dõi mực nước ngầm (WTD) trong tầng than bùn để đánh giá rủi ro cháy theo ngày.',
    operatingMechanism:
      'Lưỡi đo điện dung phủ sơn epoxy đen chống ăn mòn giấu các bản cực lược đồng mạ vàng bên trong nên không bị rỉ sét trong đất phèn U Minh Hạ (pH 3.5–4.5), đi kèm đầu mạch dao động TLC555 đổ keo kín nước. Phía trên là đầu phát siêu âm chống nước IP67 JSN-SR04T gắn trên tay đỡ Inox phát xung sóng 40 kHz xuống mặt nước ngầm đo trực tiếp cao độ WTD; khi GMC < 110% và WTD rút sâu quá -40 cm, hệ thống kích hoạt cảnh báo phòng cháy.',
    keySpecs: [
      { label: 'Độ ẩm than bùn', value: 'Capacitive v1.2 (kháng axit pH 3.5)' },
      { label: 'Ngưỡng khô nguy hiểm', value: 'GMC < 110% · WTD < -40 cm' },
      { label: 'Đo mực nước WTD', value: 'Siêu âm IP67 JSN-SR04T (40 kHz)' },
      { label: 'Kháng phèn pH', value: 'pH 3.5 – 4.5 (VQG U Minh Hạ)' },
    ],
    fieldAdvantage: 'Cảnh báo rủi ro khô hạn từ sớm để kiểm lâm chủ động bơm giữ ẩm kênh mương trước khi có nguồn lửa.',
  },

  // --- 3. KHỚP NỐI CƠ KHÍ ---
  {
    id: 'enclosure_shell',
    bomCode: 'F7 · F8',
    name: 'Vỏ hộp đầu não ABS IP67 & Buồng Chuông lặn Solid-State',
    shortName: 'Vỏ IP67 & Buồng Chuông lặn',
    category: 'mechanics',
    moduleId: 'head_pcb',
    cameraPosition: [-0.62, 1.24, 0.72],
    cameraTarget: [0, 1.02, 0],
    summary: 'Bảo vệ toàn bộ điện tử trước mưa bão nhiệt đới và cơ chế Chuông lặn không bộ phận chuyển động chống ngập đầm lầy.',
    primaryFunction:
      'Đóng kín mạch điều khiển đạt chuẩn kháng nước/bụi IP67 và tạo khoang bẫy khí tự nhiên cho cảm biến khí khi nước lũ dâng.',
    operatingMechanism:
      'Thân vỏ ABS đúc gân chịu va đập, nắp trên ép gioăng silicon liên tục bằng 4 bu-lông inox, các lỗ cáp xuyên vỏ đổ keo Epoxy 2 thành phần. Buồng khí gắn hông thiết kế dạng hình chuông úp ngược (Diving Bell): khi nước ngập dâng lên, bọt khí bị nén giữ mực nước bên dưới cảm biến mà không dùng van phao cơ học dễ kẹt keo tannin.',
    keySpecs: [
      { label: 'Cấp bảo vệ', value: 'IP67 (ABS 100×68×50 mm)' },
      { label: 'Chống ngập', value: 'Chuông lặn Solid-State (0 chi tiết động)' },
      { label: 'Trám cáp', value: 'Keo Epoxy AB 2 thành phần' },
      { label: 'Độ tin cậy V2', value: '98.5% sau 200+ chu kỳ ngập' },
    ],
    fieldAdvantage: 'Khắc phục hoàn toàn lỗi kẹt bùn và đóng bánh hữu cơ của phiên bản phao cơ học V1.',
  },
  {
    id: 'threaded_coupler',
    bomCode: 'F1 · F2 · F3',
    name: 'Khớp nối ren uPVC D34mm & Gioăng O-Ring kép NBR (IP68)',
    shortName: 'Khớp ren uPVC & O-Ring kép',
    category: 'mechanics',
    moduleId: 'riser_coupler',
    cameraPosition: [0.64, 0.62, 0.72],
    cameraTarget: [0, 0.52, 0],
    summary: 'Hệ khớp nối ren tháo lắp nhanh từng khúc 40–50 cm, chống thấm tuyệt đối IP68 bằng 2 vòng O-Ring cao su NBR.',
    primaryFunction:
      'Liên kết chắc chắn các phân đoạn ống cọc (ống nâng nổi, cọc ngầm nông, cọc ngầm đáy) cho phép tùy chỉnh chiều cao theo vùng ngập và tháo gọn bỏ vali.',
    operatingMechanism:
      'Đầu ren ngoài (Male) và ren trong (Female) gia công trên ống uPVC D34mm thành dày 2.5 mm kháng axit phèn. Mỗi cụm ren bố trí 2 rãnh chứa gioăng O-Ring cao su NBR bôi mỡ silicon: khi kiểm lâm vặn chặt tay, hai vòng cao su bị nén đồng thời tạo hai lớp niêm phong chống rò rỉ nước lũ áp suất cao.',
    keySpecs: [
      { label: 'Đường kính ống', value: 'uPVC D34 mm (thành dày 2.5 mm)' },
      { label: 'Độ dài mỗi khúc', value: '40 – 50 cm (vừa vali 55×40×20)' },
      { label: 'Kín nước khớp', value: '2× O-Ring NBR + mỡ silicon (IP68)' },
      { label: 'Thời gian lắp', value: '< 30 giây không cần dụng cụ' },
    ],
    fieldAdvantage: 'Kiểm lâm dễ dàng mang 5–6 bộ trong balo chèo xuồng xuyên rừng và đạt chuẩn hành lý xách tay máy bay.',
  },
  {
    id: 'm8_connector',
    bomCode: 'F5 · G1',
    name: 'Giắc tròn hàng không chống nước M8 4-pin & Cáp xoắn',
    shortName: 'Giắc M8 4-pin Plug & Play',
    category: 'mechanics',
    moduleId: 'riser_coupler',
    cameraPosition: [-0.54, 0.42, 0.64],
    cameraTarget: [0, 0.34, 0],
    summary: 'Đầu nối điện công nghiệp mạ vàng 4 chân có vòng khóa ren kim loại giúp cắm rút dây cảm biến tức thì khi tháo ráp ống.',
    primaryFunction:
      'Truyền nguồn 3.3V, mass GND, bus 1-Wire (DS18B20) và tín hiệu độ ẩm xuyên qua các khớp nối tháo rời mà không cần hàn dây tại hiện trường.',
    operatingMechanism:
      'Đầu đực/cái M8 4-pin chuẩn IP68 có khấc định hướng chống cắm ngược cực và đai ốc khóa ren chống tuột. Phía trong ống nối tích hợp đoạn cáp mềm 4 lõi 22 AWG dạng lò xo xoắn giúp tự co giãn khi thay đổi số khúc ống nâng chiều cao.',
    keySpecs: [
      { label: 'Chuẩn giắc', value: 'Aviation M8 4-pin (IP68)' },
      { label: 'Tiếp điểm', value: 'Đồng mạ vàng chống oxy hóa' },
      { label: 'Dây dẫn trong', value: 'Cáp 4 lõi 22 AWG xoắn ruột gà' },
      { label: 'Khóa cơ khí', value: 'Vòng ren kim loại chống rung' },
    ],
    fieldAdvantage: 'Thay thế từng phân đoạn cảm biến hỏng trong vài giây ngay giữa hiện trường đầm lầy.',
  },
  {
    id: 'stabilizer_disc',
    bomCode: 'F6',
    name: 'Đĩa chống lún & chống lật Ø20cm (4 gân gia cường)',
    shortName: 'Đĩa chống lún Ø20cm',
    category: 'mechanics',
    moduleId: 'stabilizer_disc',
    cameraPosition: [0.76, 0.28, 0.78],
    cameraTarget: [0, 0.04, 0],
    summary: 'Bản đế mặt đất đường kính 20 cm có 4 gân chịu lực triệt tiêu mô-men uốn của gió khi nâng cọc cao 1.5–2.0 m trên nền than bùn xốp.',
    primaryFunction:
      'Phân tán tải trọng lên bề mặt thảm cỏ và rễ tràm, giữ cọc thẳng đứng tuyệt đối chống nghiêng đổ và chống sụt lún theo mùa.',
    operatingMechanism:
      'Tấm đĩa nhựa PP dày 5 mm gia cường 4 gân chữ thập, trượt dọc theo thân ống D34mm đến đúng cao độ mặt đất tự nhiên rồi khóa cứng bằng cổ siết bu-lông cánh. Khi gió rừng thổi vào tấm pin Solar phía trên, phản lực của đĩa tì xuống mặt đất ngăn cọc bị bẻ nghiêng khỏi nền bùn mềm.',
    keySpecs: [
      { label: 'Đường kính đĩa', value: 'Ø200 mm (nhựa PP dày 5 mm)' },
      { label: 'Kết cấu chịu lực', value: '4 gân chữ thập + cổ siết khóa' },
      { label: 'Tác dụng', value: 'Chống lún & triệt tiêu mô-men gió' },
      { label: 'Độ sụt đất U Minh', value: 'Thích ứng lún 3 – 5 cm/năm' },
    ],
    fieldAdvantage: 'Giữ góc nghiêng tấm Solar và hướng phát sóng ăng-ten LoRa ổn định suốt mùa mưa bão.',
  },
  {
    id: 'ground_tip',
    bomCode: 'F1 · F4',
    name: 'Cọc cắm ngầm đáy (-50 đến -100 cm) & Mũi côn xuyên bùn',
    shortName: 'Cọc ngầm đáy & Mũi xuyên bùn',
    category: 'mechanics',
    moduleId: 'lower_probe',
    cameraPosition: [0.76, -0.78, 0.85],
    cameraTarget: [0, -0.82, 0],
    summary: 'Phân đoạn cắm sâu xuyên qua tầng than bùn 0.4–1.2 m tới ranh giới sét đáy, đầu côn gia cố dễ ấn qua lớp rễ tràm.',
    primaryFunction:
      'Đưa đầu dò T3 (-80 cm) và khe cảm biến mực nước ngầm xuống tận đáy tầng than bùn hữu cơ trong khi bảo vệ dây tín hiệu khỏi rễ cây và đất sụt lún.',
    operatingMechanism:
      'Ống uPVC thành dày tích hợp mũi nón nhọn có gân định tâm giúp kiểm lâm ấn thẳng bằng tay vào đất than bùn xốp mà không cần khoan máy. Khe lọc vi lỗ quanh mức -80 cm cho nước ngầm cân bằng thủy tĩnh vào lòng ống quan trắc mà vẫn chặn bùn rác.',
    keySpecs: [
      { label: 'Chiều sâu cắm đất', value: '1.0 m (tổng cọc 1.4 – 2.0 m)' },
      { label: 'Vị trí đầu dò đáy', value: 'T3 tại -80 cm (đáy than bùn)' },
      { label: 'Vật liệu', value: 'uPVC kháng axit pH 3.5 + mũi POM' },
      { label: 'Lắp đặt thực địa', value: 'Ấn tay trực tiếp không cần máy khoan' },
    ],
    fieldAdvantage: 'Bao trọn toàn bộ chiều dày tầng than bùn cháy nguy hiểm nhất tại VQG U Minh Hạ.',
  },
];

export const CAMERA_PRESETS: Record<
  CameraPresetId,
  {
    id: CameraPresetId;
    label: string;
    position: [number, number, number];
    target: [number, number, number];
  }
> = {
  overview: {
    id: 'overview',
    label: 'Toàn cảnh',
    position: [2.52, 0.78, 3.06],
    target: [0, 0.14, 0],
  },
  control_board: {
    id: 'control_board',
    label: 'Bảng mạch',
    position: [0.18, 1.64, 0.28],
    target: [0, 1.05, 0],
  },
  sensors_gas: {
    id: 'sensors_gas',
    label: 'Chuông khí',
    position: [0.46, 1.04, 0.28],
    target: [0.205, 1.005, 0],
  },
  joints: {
    id: 'joints',
    label: 'Khớp nối',
    position: [0.76, 0.56, 0.86],
    target: [0, 0.38, 0],
  },
  underground: {
    id: 'underground',
    label: 'Đầu dò đất',
    position: [0.76, -0.24, 0.94],
    target: [0.02, -0.44, 0],
  },
  forest_wide: {
    id: 'forest_wide',
    label: 'Rừng tràm',
    position: [4.2, 1.85, 4.7],
    target: [0, 0.55, 0],
  },
};
