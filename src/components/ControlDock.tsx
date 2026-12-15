import React from 'react';
import {
  Box,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Droplets,
  Eye,
  Flame,
  Footprints,
  Glasses,
  Layers,
  LockOpen,
  Orbit,
  Sun,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import {
  ASSEMBLY_STEPS,
  CAMERA_PRESETS,
  CameraPresetId,
  InteractionMode,
  SCENARIO_META,
  ScenarioId,
} from '../sim/simulationModel';

interface ControlDockProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  scenarioId: ScenarioId;
  onSelectScenario: (id: ScenarioId) => void;
  explodeAmount: number;
  onExplodeChange: (val: number) => void;
  onToggleFullExplode: () => void;
  assemblyStepCount: number;
  onStepChange: (nextStep: number) => void;
  enclosureOpen: boolean;
  onToggleEnclosure: () => void;
  soilOpacity: number;
  onSoilOpacityChange: (val: number) => void;
  onCameraPreset: (presetId: CameraPresetId) => void;
  interactionMode: InteractionMode;
  onInteractionModeChange: (mode: InteractionMode) => void;
  webXrSupported: boolean;
  onEnterWebXR: () => void;
  audioEnabled: boolean;
  onToggleAudio: () => void;
}

const SCENARIO_LIST: {
  id: ScenarioId;
  icon: React.FC<{ className?: string }>;
  activeClass: string;
}[] = [
  {
    id: 'normal',
    icon: Sun,
    activeClass: 'border-sky-400 bg-sky-500/20 text-sky-200',
  },
  {
    id: 'peat_fire',
    icon: Wind,
    activeClass: 'border-amber-400 bg-amber-500/25 text-amber-200',
  },
  {
    id: 'major_fire',
    icon: Flame,
    activeClass: 'border-red-400 bg-red-500/25 text-red-200',
  },
  {
    id: 'flood',
    icon: Droplets,
    activeClass: 'border-cyan-400 bg-cyan-500/20 text-cyan-200',
  },
];

const CAMERA_BUTTONS: CameraPresetId[] = ['overview', 'control_board', 'sensors_gas', 'joints', 'underground'];

export const ControlDock: React.FC<ControlDockProps> = ({
  collapsed,
  onToggleCollapse,
  scenarioId,
  onSelectScenario,
  explodeAmount,
  onExplodeChange,
  onToggleFullExplode,
  assemblyStepCount,
  onStepChange,
  enclosureOpen,
  onToggleEnclosure,
  soilOpacity,
  onSoilOpacityChange,
  onCameraPreset,
  interactionMode,
  onInteractionModeChange,
  webXrSupported,
  onEnterWebXR,
  audioEnabled,
  onToggleAudio,
}) => {
  const currentStepInfo = ASSEMBLY_STEPS[Math.max(0, Math.min(ASSEMBLY_STEPS.length - 1, assemblyStepCount - 1))];
  const isExploded = explodeAmount > 0.5;

  if (collapsed) {
    return (
      <div className="pointer-events-none fixed bottom-3 left-1/2 z-30 -translate-x-1/2">
        <button
          type="button"
          onClick={onToggleCollapse}
          className="pointer-events-auto flex items-center gap-2 rounded-md border border-slate-700/90 bg-[#0d151e]/95 px-3.5 py-1.5 text-xs font-medium text-slate-200 shadow-xl transition hover:border-amber-400/70 hover:text-amber-300"
        >
          <ChevronUp className="h-3.5 w-3.5 text-amber-400" />
          <span>Hiện bảng điều khiển</span>
          <span className="font-mono-tabular text-[10px] text-slate-400">[H]</span>
        </button>
      </div>
    );
  }

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-3 z-30 flex justify-center px-3">
      <div className="pointer-events-auto w-full max-w-[1180px] rounded-lg border border-slate-700/85 bg-[#0c141d]/95 px-3 py-2 shadow-2xl">
        {/* Row 1: Scenarios + VR Modes + Collapse */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/90 pb-2">
          {/* Scenario selector */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Kịch bản
            </span>
            {SCENARIO_LIST.map(({ id, icon: Icon, activeClass }) => {
              const active = scenarioId === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSelectScenario(id)}
                  className={`flex items-center gap-1.5 rounded border px-2.5 py-1 text-xs font-medium transition ${
                    active
                      ? activeClass
                      : 'border-slate-700/80 bg-[#121d29] text-slate-300 hover:border-slate-500 hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{SCENARIO_META[id].shortLabel}</span>
                </button>
              );
            })}
          </div>

          {/* VR & Interaction Mode + Audio + Collapse */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-0.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Tương tác
            </span>
            <button
              type="button"
              onClick={() => onInteractionModeChange('orbit')}
              className={`flex items-center gap-1 rounded border px-2 py-1 text-xs transition ${
                interactionMode === 'orbit'
                  ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                  : 'border-slate-700/80 bg-[#121d29] text-slate-300 hover:border-slate-500'
              }`}
              title="Xoay 360° quanh thiết bị"
            >
              <Orbit className="h-3.5 w-3.5" />
              <span>360°</span>
            </button>
            <button
              type="button"
              onClick={() => onInteractionModeChange('fpv')}
              className={`flex items-center gap-1 rounded border px-2 py-1 text-xs transition ${
                interactionMode === 'fpv'
                  ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                  : 'border-slate-700/80 bg-[#121d29] text-slate-300 hover:border-slate-500'
              }`}
              title="Đi bộ thực tế ảo trong rừng tràm (WASD + chuột)"
            >
              <Footprints className="h-3.5 w-3.5" />
              <span>Đi bộ VR</span>
            </button>
            <button
              type="button"
              onClick={() => onInteractionModeChange('vr_stereo')}
              className={`flex items-center gap-1 rounded border px-2 py-1 text-xs transition ${
                interactionMode === 'vr_stereo'
                  ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                  : 'border-slate-700/80 bg-[#121d29] text-slate-300 hover:border-slate-500'
              }`}
              title="Chế độ 2 mắt nổi Stereoscopic 3D cho kính VR"
            >
              <Glasses className="h-3.5 w-3.5" />
              <span>Kính VR 3D</span>
            </button>

            {webXrSupported && (
              <button
                type="button"
                onClick={onEnterWebXR}
                className="rounded border border-emerald-500/70 bg-emerald-500/20 px-2 py-1 text-xs font-medium text-emerald-200 transition hover:bg-emerald-500/30"
              >
                WebXR
              </button>
            )}

            <button
              type="button"
              onClick={onToggleAudio}
              className={`ml-1 rounded border p-1.5 transition ${
                audioEnabled
                  ? 'border-amber-400/70 bg-amber-500/15 text-amber-300'
                  : 'border-slate-700/80 bg-[#121d29] text-slate-400 hover:text-slate-200'
              }`}
              title={audioEnabled ? 'Tắt âm thanh mô phỏng' : 'Bật âm thanh phản hồi'}
              aria-label={audioEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
            >
              {audioEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            </button>

            <button
              type="button"
              onClick={onToggleCollapse}
              className="rounded border border-slate-700/80 bg-[#121d29] p-1.5 text-slate-400 transition hover:border-slate-500 hover:text-slate-100"
              title="Thu gọn bảng điều khiển (Phím H)"
              aria-label="Thu gọn bảng điều khiển"
            >
              <ChevronDown className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Row 2: Assembly/Disassembly + Lid Open + Soil Opacity + Camera Presets */}
        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          {/* Exploded View & Mechanical Assembly Controls */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onToggleFullExplode}
              className={`flex items-center gap-1.5 rounded border px-2.5 py-1 text-xs font-medium transition ${
                isExploded
                  ? 'border-amber-400 bg-amber-500/25 text-amber-200'
                  : 'border-slate-700/80 bg-[#121d29] text-slate-200 hover:border-amber-400/60'
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              <span>{isExploded ? 'Lắp gọn' : 'Tháo rời'}</span>
            </button>

            <label className="flex items-center gap-2 text-xs text-slate-300">
              <span className="whitespace-nowrap text-[11px] text-slate-400">Độ tách</span>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(explodeAmount * 100)}
                onChange={(e) => onExplodeChange(Number(e.target.value) / 100)}
                className="sim-slider w-20"
                aria-label="Mức độ tháo rời thiết bị"
              />
              <span className="font-mono-tabular w-8 text-right text-[11px] text-amber-300">
                {Math.round(explodeAmount * 100)}%
              </span>
            </label>

            {/* 6-step sequential assembly stepper */}
            <div
              className="flex items-center gap-1 rounded border border-slate-700/80 bg-[#121d29] px-1.5 py-0.5"
              title={`Bước ${assemblyStepCount}/6: ${currentStepInfo.title}`}
            >
              <button
                type="button"
                onClick={() => onStepChange(Math.max(1, assemblyStepCount - 1))}
                disabled={assemblyStepCount <= 1}
                className="rounded p-0.5 text-slate-300 transition hover:bg-slate-700/60 disabled:opacity-35"
                aria-label="Tháo bớt một tầng"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <span className="font-mono-tabular px-1 text-[11px] text-slate-200">
                Lắp {assemblyStepCount}/6
              </span>
              <button
                type="button"
                onClick={() => onStepChange(Math.min(6, assemblyStepCount + 1))}
                disabled={assemblyStepCount >= 6}
                className="rounded p-0.5 text-slate-300 transition hover:bg-slate-700/60 disabled:opacity-35"
                aria-label="Lắp thêm một tầng"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={onToggleEnclosure}
              className={`flex items-center gap-1.5 rounded border px-2.5 py-1 text-xs font-medium transition ${
                enclosureOpen
                  ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                  : 'border-slate-700/80 bg-[#121d29] text-slate-200 hover:border-slate-500'
              }`}
              title="Mở nắp hộp ABS để quan sát bo mạch ESP32, LoRa SX1278 và pin 18650"
            >
              <LockOpen className="h-3.5 w-3.5" />
              <span>{enclosureOpen ? 'Đóng nắp mạch' : 'Mở nắp mạch'}</span>
            </button>
          </div>

          {/* Soil Cutaway Opacity & Camera Views */}
          <div className="flex flex-wrap items-center gap-2.5">
            <label className="flex items-center gap-1.5 text-xs text-slate-300">
              <Eye className="h-3.5 w-3.5 text-slate-400" />
              <span className="text-[11px] text-slate-400">Lớp đất</span>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(soilOpacity * 100)}
                onChange={(e) => onSoilOpacityChange(Number(e.target.value) / 100)}
                className="sim-slider w-16"
                aria-label="Độ mờ tầng đất than bùn"
              />
            </label>

            <div className="flex items-center gap-1">
              <Box className="mr-0.5 h-3.5 w-3.5 text-slate-400" />
              {CAMERA_BUTTONS.map((presetId) => (
                <button
                  key={presetId}
                  type="button"
                  onClick={() => onCameraPreset(presetId)}
                  className="rounded border border-slate-700/80 bg-[#121d29] px-2 py-1 text-[11px] text-slate-300 transition hover:border-amber-400/70 hover:text-amber-200"
                >
                  {CAMERA_PRESETS[presetId].label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
