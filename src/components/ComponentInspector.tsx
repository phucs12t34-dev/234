import React from 'react';
import {
  Activity,
  ArrowDown,
  ArrowUp,
  BatteryCharging,
  Cpu,
  Crosshair,
  Droplets,
  Flame,
  Minus,
  Radio,
  ShieldCheck,
  Thermometer,
  Unlink,
  Wrench,
  X,
} from 'lucide-react';
import {
  ASSEMBLY_STEPS,
  COMPONENT_CATEGORIES,
  ComponentCategory,
  DEVICE_COMPONENTS,
  GAS_RATIO_ALERT_THRESHOLD,
  ModuleId,
  SCENARIO_META,
  TelemetrySnapshot,
  U_MINH_SITE_PROFILE,
} from '../sim/simulationModel';

export type InspectorTab = ComponentCategory | 'telemetry';

interface ComponentInspectorProps {
  open: boolean;
  onClose: () => void;
  activeTab: InspectorTab;
  onTabChange: (tab: InspectorTab) => void;
  selectedComponentId: string | null;
  onSelectComponent: (componentId: string) => void;
  onFocusComponent: (componentId: string) => void;
  detachedModules: Partial<Record<ModuleId, boolean>>;
  onToggleModuleDetach: (moduleId: ModuleId) => void;
  assemblyStepCount: number;
  onSelectAssemblyStep: (step: number) => void;
  telemetry: TelemetrySnapshot;
}

const TAB_ITEMS: { id: InspectorTab; label: string; icon: React.FC<{ className?: string }> }[] = [
  { id: 'control', label: 'Điều khiển', icon: Cpu },
  { id: 'sensors', label: 'Cảm biến', icon: Thermometer },
  { id: 'mechanics', label: 'Khớp nối', icon: Wrench },
  { id: 'telemetry', label: 'Thông số', icon: Activity },
];

export const ComponentInspector: React.FC<ComponentInspectorProps> = ({
  open,
  onClose,
  activeTab,
  onTabChange,
  selectedComponentId,
  onSelectComponent,
  onFocusComponent,
  detachedModules,
  onToggleModuleDetach,
  assemblyStepCount,
  onSelectAssemblyStep,
  telemetry,
}) => {
  if (!open) return null;

  const isComponentTab = activeTab !== 'telemetry';
  const categoryComponents = isComponentTab
    ? DEVICE_COMPONENTS.filter((c) => c.category === activeTab)
    : [];

  const activeSpec =
    DEVICE_COMPONENTS.find((c) => c.id === selectedComponentId && c.category === activeTab) ||
    categoryComponents[0] ||
    null;

  const categoryMeta = isComponentTab
    ? COMPONENT_CATEGORIES.find((cat) => cat.id === activeTab)
    : null;

  const alertColors: Record<TelemetrySnapshot['alertLevel'], string> = {
    safe: 'border-emerald-500/60 bg-emerald-950/50 text-emerald-200',
    watch: 'border-amber-500/60 bg-amber-950/50 text-amber-200',
    smouldering: 'border-orange-500/70 bg-orange-950/60 text-orange-200',
    breakout: 'border-red-500/80 bg-red-950/65 text-red-200',
    flood_protected: 'border-cyan-500/65 bg-cyan-950/55 text-cyan-200',
  };

  const ratioPct = Math.min(100, (telemetry.coCo2Ratio / 0.85) * 100);
  const thresholdPct = (GAS_RATIO_ALERT_THRESHOLD / 0.85) * 100;

  return (
    <aside
      className="fixed bottom-[108px] right-3 top-[58px] z-30 flex w-[388px] max-w-[calc(100vw-24px)] flex-col overflow-hidden rounded-lg border border-slate-700/85 bg-[#0c141d]/96 shadow-2xl"
      aria-label="Bảng chi tiết linh kiện và thông số EmberRoot"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-800 px-3.5 py-2.5">
        <div>
          <h2 className="text-sm font-semibold text-slate-100">Cấu trúc & Cơ chế EmberRoot V2.1</h2>
          <p className="text-[11px] text-slate-400">
            {isComponentTab ? categoryMeta?.description : SCENARIO_META[telemetry.scenarioId].subtitle}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded border border-slate-700/80 bg-[#121d29] p-1 text-slate-400 transition hover:border-slate-500 hover:text-white"
          aria-label="Đóng bảng chi tiết"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Category Tabs */}
      <div className="grid grid-cols-4 border-b border-slate-800 bg-[#091018]">
        {TAB_ITEMS.map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onTabChange(id)}
              className={`flex flex-col items-center gap-1 border-b-2 px-1 py-2 text-[11px] font-medium transition ${
                active
                  ? 'border-amber-400 bg-[#111c28] text-amber-300'
                  : 'border-transparent text-slate-400 hover:bg-[#0f1822] hover:text-slate-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {/* Scrollable Body */}
      <div className="sim-scroll flex-1 overflow-y-auto p-3.5">
        {isComponentTab && activeSpec ? (
          <div className="space-y-3.5">
            {/* Selector list within current subsystem */}
            <div className="space-y-1.5">
              {categoryComponents.map((comp) => {
                const isSelected = comp.id === activeSpec.id;
                const isDetached = !!detachedModules[comp.moduleId];
                return (
                  <button
                    key={comp.id}
                    type="button"
                    onClick={() => onSelectComponent(comp.id)}
                    className={`flex w-full items-center justify-between rounded-md border px-2.5 py-2 text-left transition ${
                      isSelected
                        ? 'border-amber-400/80 bg-amber-500/15 text-amber-100'
                        : 'border-slate-800 bg-[#111b26] text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <div className="min-w-0 pr-2">
                      <div className="font-mono-tabular text-[10px] text-amber-400/90">
                        {comp.bomCode}
                      </div>
                      <div className="truncate text-xs font-semibold">{comp.shortName}</div>
                    </div>
                    {isDetached && (
                      <span className="shrink-0 rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] text-amber-300">
                        Đang tháo
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Active Component Full Technical Detail */}
            <div className="rounded-md border border-slate-800 bg-[#101a24] p-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-mono-tabular text-[11px] font-semibold text-amber-400">
                    Mã linh kiện: {activeSpec.bomCode}
                  </span>
                  <h3 className="mt-0.5 text-sm font-semibold leading-snug text-white">
                    {activeSpec.name}
                  </h3>
                </div>
              </div>

              <p className="mt-2 text-xs leading-relaxed text-slate-300">{activeSpec.summary}</p>

              {/* Action Buttons */}
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => onFocusComponent(activeSpec.id)}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded border border-amber-400/70 bg-amber-500/15 px-2.5 py-1.5 text-xs font-medium text-amber-200 transition hover:bg-amber-500/25"
                >
                  <Crosshair className="h-3.5 w-3.5" />
                  <span>Phóng to chi tiết</span>
                </button>
                <button
                  type="button"
                  onClick={() => onToggleModuleDetach(activeSpec.moduleId)}
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded border px-2.5 py-1.5 text-xs font-medium transition ${
                    detachedModules[activeSpec.moduleId]
                      ? 'border-emerald-400/70 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                      : 'border-slate-700 bg-[#162331] text-slate-200 hover:border-slate-500'
                  }`}
                >
                  <Unlink className="h-3.5 w-3.5" />
                  <span>{detachedModules[activeSpec.moduleId] ? 'Gắn lại cụm' : 'Tháo cụm này'}</span>
                </button>
              </div>

              {/* Function */}
              <div className="mt-3.5 border-t border-slate-800 pt-3">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-400">
                  Chức năng chính
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-300">
                  {activeSpec.primaryFunction}
                </p>
              </div>

              {/* Operating Mechanism */}
              <div className="mt-3 border-t border-slate-800 pt-3">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-sky-400">
                  Cơ chế hoạt động dự định
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-300">
                  {activeSpec.operatingMechanism}
                </p>
              </div>

              {/* Key Technical Specs Table */}
              <div className="mt-3 border-t border-slate-800 pt-3">
                <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Thông số kỹ thuật
                </div>
                <div className="divide-y divide-slate-800/90 rounded border border-slate-800 bg-[#0b121a]">
                  {activeSpec.keySpecs.map((spec) => (
                    <div
                      key={spec.label}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs"
                    >
                      <span className="text-slate-400">{spec.label}</span>
                      <span className="font-mono-tabular text-right font-medium text-slate-100">
                        {spec.value}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Field Advantage */}
              <div className="mt-3 rounded border border-slate-800 bg-[#0d1721] px-2.5 py-2 text-xs text-emerald-200/90">
                <span className="font-semibold text-emerald-400">Thực địa U Minh: </span>
                {activeSpec.fieldAdvantage}
              </div>
            </div>
          </div>
        ) : (
          /* TELEMETRY & SCENARIO ANALYSIS TAB */
          <div className="space-y-3.5">
            {/* Alert Status Box */}
            <div className={`rounded-md border p-3 ${alertColors[telemetry.alertLevel]}`}>
              <div className="flex items-center gap-2 text-xs font-semibold">
                {telemetry.alertLevel === 'breakout' || telemetry.alertLevel === 'smouldering' ? (
                  <Flame className="h-4 w-4 shrink-0" />
                ) : telemetry.alertLevel === 'flood_protected' ? (
                  <Droplets className="h-4 w-4 shrink-0" />
                ) : (
                  <ShieldCheck className="h-4 w-4 shrink-0" />
                )}
                <span>{telemetry.alertTitle}</span>
              </div>
              <p className="mt-1 text-xs opacity-90">{telemetry.alertSummary}</p>
              <p className="mt-2 border-t border-white/10 pt-2 text-[11px] leading-relaxed opacity-85">
                {telemetry.mechanismNote}
              </p>
            </div>

            {/* Thermal Profile & Fourier Heat Flux */}
            <div className="rounded-md border border-slate-800 bg-[#101a24] p-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Cảm biến nhiệt & Dòng nhiệt Fourier
                </span>
                <span
                  className={`flex items-center gap-1 font-mono-tabular text-xs font-semibold ${
                    telemetry.heatDirection === 'upward'
                      ? 'text-orange-400'
                      : telemetry.heatDirection === 'downward'
                      ? 'text-sky-400'
                      : 'text-slate-400'
                  }`}
                >
                  {telemetry.heatDirection === 'upward' ? (
                    <ArrowUp className="h-3.5 w-3.5" />
                  ) : telemetry.heatDirection === 'downward' ? (
                    <ArrowDown className="h-3.5 w-3.5" />
                  ) : (
                    <Minus className="h-3.5 w-3.5" />
                  )}
                  q = {telemetry.fourierFluxWm2 > 0 ? `+${telemetry.fourierFluxWm2}` : telemetry.fourierFluxWm2} W/m²
                </span>
              </div>

              <div className="mt-2.5 grid grid-cols-3 gap-2">
                <div className="rounded border border-slate-800 bg-[#0b121a] p-2">
                  <div className="text-[10px] text-slate-400">T1 (-10 cm)</div>
                  <div className="font-mono-tabular mt-0.5 text-sm font-semibold text-sky-300">
                    {telemetry.t1SurfaceC.toFixed(1)}°C
                  </div>
                </div>
                <div className="rounded border border-slate-800 bg-[#0b121a] p-2">
                  <div className="text-[10px] text-slate-400">T2 (-40 cm)</div>
                  <div
                    className={`font-mono-tabular mt-0.5 text-sm font-semibold ${
                      telemetry.t2MidPeatC >= 50 ? 'text-orange-400' : 'text-amber-300'
                    }`}
                  >
                    {telemetry.t2MidPeatC.toFixed(1)}°C
                  </div>
                </div>
                <div className="rounded border border-slate-800 bg-[#0b121a] p-2">
                  <div className="text-[10px] text-slate-400">T3 (-80 cm)</div>
                  <div className="font-mono-tabular mt-0.5 text-sm font-semibold text-slate-200">
                    {telemetry.t3DeepPeatC.toFixed(1)}°C
                  </div>
                </div>
              </div>

              {telemetry.typeKCoreC !== null && (
                <div className="mt-2 flex items-center justify-between rounded border border-orange-500/40 bg-orange-950/35 px-2.5 py-1.5 text-xs">
                  <span className="text-orange-200">Cặp nhiệt điện dự phòng Type K</span>
                  <span className="font-mono-tabular font-semibold text-orange-300">
                    {telemetry.typeKCoreC}°C
                  </span>
                </div>
              )}

              <div className="mt-2 font-mono-tabular text-[11px] text-slate-400">
                q = -k · (T1 - T2) / Δz (k = 0.14 W/m·K, Δz = 0.30 m)
              </div>
            </div>

            {/* Biochemical Gas Ratio CO/CO2 */}
            <div className="rounded-md border border-slate-800 bg-[#101a24] p-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Khí sinh hóa CO / CO₂ (Chuông lặn)
                </span>
                <span
                  className={`font-mono-tabular text-xs font-semibold ${
                    telemetry.coCo2Ratio >= GAS_RATIO_ALERT_THRESHOLD
                      ? 'text-orange-400'
                      : 'text-emerald-400'
                  }`}
                >
                  Tỷ số: {telemetry.coCo2Ratio.toFixed(3)}
                </span>
              </div>

              <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                <div className="flex items-center justify-between rounded border border-slate-800 bg-[#0b121a] px-2.5 py-1.5">
                  <span className="text-slate-400">Khí CO</span>
                  <span className="font-mono-tabular font-semibold text-slate-100">
                    {telemetry.coPpm} ppm
                  </span>
                </div>
                <div className="flex items-center justify-between rounded border border-slate-800 bg-[#0b121a] px-2.5 py-1.5">
                  <span className="text-slate-400">Khí CO₂</span>
                  <span className="font-mono-tabular font-semibold text-slate-100">
                    {telemetry.co2Ppm} ppm
                  </span>
                </div>
              </div>

              <div className="relative mt-2.5 h-2.5 overflow-hidden rounded bg-slate-800">
                <div
                  className={`h-full transition-all duration-300 ${
                    telemetry.coCo2Ratio >= GAS_RATIO_ALERT_THRESHOLD
                      ? 'bg-orange-500'
                      : 'bg-emerald-500'
                  }`}
                  style={{ width: `${ratioPct}%` }}
                />
                <div
                  className="absolute bottom-0 top-0 w-[2px] bg-white/90"
                  style={{ left: `${thresholdPct}%` }}
                  title="Ngưỡng báo cháy ngầm CO/CO₂ = 0.30"
                />
              </div>
              <div className="mt-1 flex justify-between text-[10px] text-slate-400">
                <span>0.00 (Rễ cây hô hấp)</span>
                <span className="text-amber-300">Ngưỡng cháy 0.30</span>
                <span>0.85+</span>
              </div>
            </div>

            {/* Hydrology, Power & LoRa */}
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-md border border-slate-800 bg-[#101a24] p-2.5">
                <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                  <Droplets className="h-3.5 w-3.5 text-cyan-400" />
                  <span>Độ ẩm & Mực nước</span>
                </div>
                <div className="font-mono-tabular mt-1 text-xs font-semibold text-slate-100">
                  GMC {telemetry.soilMoisturePct}% ·{' '}
                  {telemetry.waterTableCm >= 0 ? `+${telemetry.waterTableCm}` : telemetry.waterTableCm} cm
                </div>
              </div>
              <div className="rounded-md border border-slate-800 bg-[#101a24] p-2.5">
                <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                  <BatteryCharging className="h-3.5 w-3.5 text-emerald-400" />
                  <span>Pin & Solar</span>
                </div>
                <div className="font-mono-tabular mt-1 text-xs font-semibold text-slate-100">
                  {telemetry.batteryPct}% · {telemetry.solarChargeMw} mW
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-md border border-slate-800 bg-[#101a24] px-3 py-2 text-xs">
              <div className="flex items-center gap-1.5 text-slate-400">
                <Radio className="h-3.5 w-3.5 text-amber-400" />
                <span>Truyền tin LoRa</span>
              </div>
              <span className="font-mono-tabular font-medium text-amber-200">
                {telemetry.loraIntervalLabel}
              </span>
            </div>

            {/* Real-World U Minh Ha, Ca Mau Ecological & Geological Site Profile */}
            <div className="rounded-md border border-slate-800 bg-[#101a24] p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                  Thông số thực địa · {U_MINH_SITE_PROFILE.locationName}
                </span>
              </div>
              <div className="divide-y divide-slate-800/80 rounded border border-slate-800 bg-[#0b121a] text-[11px]">
                <div className="flex justify-between gap-2 px-2.5 py-1.5">
                  <span className="text-slate-400">Tầng mặt mục</span>
                  <span className="text-right text-slate-200">{U_MINH_SITE_PROFILE.duffLayerCm}</span>
                </div>
                <div className="flex justify-between gap-2 px-2.5 py-1.5">
                  <span className="text-slate-400">Tầng than bùn</span>
                  <span className="text-right text-amber-200">{U_MINH_SITE_PROFILE.peatThicknessCm}</span>
                </div>
                <div className="flex justify-between gap-2 px-2.5 py-1.5">
                  <span className="text-slate-400">Tầng sét đáy</span>
                  <span className="text-right text-slate-200">{U_MINH_SITE_PROFILE.basalClayDepthCm}</span>
                </div>
                <div className="flex justify-between gap-2 px-2.5 py-1.5">
                  <span className="text-slate-400">Độ pH đất phèn</span>
                  <span className="font-mono-tabular text-right text-slate-100">{U_MINH_SITE_PROFILE.soilPhRange}</span>
                </div>
                <div className="flex justify-between gap-2 px-2.5 py-1.5">
                  <span className="text-slate-400">Bán kính thu khí</span>
                  <span className="font-mono-tabular text-right text-sky-300">{U_MINH_SITE_PROFILE.gasDetectionRadiusM}</span>
                </div>
                <div className="flex justify-between gap-2 px-2.5 py-1.5">
                  <span className="text-slate-400">Độ sụt lún đất</span>
                  <span className="font-mono-tabular text-right text-slate-100">{U_MINH_SITE_PROFILE.subsidenceRateCmPerYear}</span>
                </div>
              </div>
            </div>

            {/* Interactive 6-Step Mechanical Assembly Sequence */}
            <div className="rounded-md border border-slate-800 bg-[#101a24] p-3">
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Quy trình lắp ráp thực địa (6 bước)
              </div>
              <div className="space-y-1.5">
                {ASSEMBLY_STEPS.map((st) => {
                  const assembled = st.step <= assemblyStepCount;
                  return (
                    <button
                      key={st.step}
                      type="button"
                      onClick={() => onSelectAssemblyStep(st.step)}
                      className={`w-full rounded border px-2.5 py-1.5 text-left transition ${
                        assembled
                          ? 'border-slate-700 bg-[#13202d] text-slate-200 hover:border-amber-400/60'
                          : 'border-slate-800/80 bg-[#0b121a] text-slate-500 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs font-medium">
                        <span>
                          <span className="font-mono-tabular mr-1.5 text-amber-400">
                            0{st.step}
                          </span>
                          {st.title}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-400">{st.torqueOrSeal}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
