import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Activity, Cpu, RotateCcw, ShieldAlert } from 'lucide-react';
import {
  CameraPresetId,
  DEVICE_COMPONENTS,
  InteractionMode,
  ModuleId,
  SCENARIO_META,
  ScenarioId,
  computeTelemetry,
} from './sim/simulationModel';
import { SceneControlState } from './sim/EmberRootScene';
import { SoundEngine } from './sim/proceduralAssets';
import { ViewportCanvas, ViewportHandle } from './components/ViewportCanvas';
import { ControlDock } from './components/ControlDock';
import { ComponentInspector, InspectorTab } from './components/ComponentInspector';
import { RangerAlertModal } from './components/RangerAlertModal';

export default function App() {
  const [scenarioId, setScenarioId] = useState<ScenarioId>('normal');
  const [explodeAmount, setExplodeAmount] = useState<number>(0);
  const [assemblyStepCount, setAssemblyStepCount] = useState<number>(6);
  const [detachedModules, setDetachedModules] = useState<Partial<Record<ModuleId, boolean>>>({});
  const [enclosureOpen, setEnclosureOpen] = useState<boolean>(false);
  const [soilOpacity, setSoilOpacity] = useState<number>(0.35);
  const [selectedComponentId, setSelectedComponentId] = useState<string | null>(null);
  const [interactionMode, setInteractionMode] = useState<InteractionMode>('orbit');
  const [webXrSupported, setWebXrSupported] = useState<boolean>(false);

  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);
  const [inspectorOpen, setInspectorOpen] = useState<boolean>(false);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('control');
  const [audioEnabled, setAudioEnabled] = useState<boolean>(false);
  const [simClockSec, setSimClockSec] = useState<number>(0);
  const [showRangerModal, setShowRangerModal] = useState<boolean>(false);

  const viewportHandleRef = useRef<ViewportHandle | null>(null);
  const soundRef = useRef<SoundEngine | null>(null);

  useEffect(() => {
    const engine = new SoundEngine();
    soundRef.current = engine;
    return () => {
      engine.dispose();
      soundRef.current = null;
    };
  }, []);

  // Throttled live telemetry heartbeat (3 Hz)
  useEffect(() => {
    const id = window.setInterval(() => {
      setSimClockSec((prev) => prev + 0.35);
    }, 350);
    return () => window.clearInterval(id);
  }, []);

  const telemetry = useMemo(
    () => computeTelemetry(scenarioId, simClockSec),
    [scenarioId, simClockSec]
  );

  const sceneState: SceneControlState = useMemo(
    () => ({
      scenarioId,
      explodeAmount,
      assemblyStepCount,
      detachedModules,
      enclosureOpen,
      soilOpacity,
      selectedComponentId,
      interactionMode,
    }),
    [
      scenarioId,
      explodeAmount,
      assemblyStepCount,
      detachedModules,
      enclosureOpen,
      soilOpacity,
      selectedComponentId,
      interactionMode,
    ]
  );

  const handleSelectScenario = useCallback((id: ScenarioId) => {
    setScenarioId(id);
    if (id === 'peat_fire' || id === 'major_fire') {
      setShowRangerModal(true);
    }
    soundRef.current?.playScenarioCue(id);
  }, []);

  const handleExplodeChange = useCallback((val: number) => {
    setExplodeAmount(val);
    if (val === 0) {
      setAssemblyStepCount(6);
      setDetachedModules({});
    }
  }, []);

  const handleToggleFullExplode = useCallback(() => {
    setExplodeAmount((prev) => {
      const next = prev > 0.5 ? 0 : 1;
      if (next === 0) {
        setAssemblyStepCount(6);
        setDetachedModules({});
      }
      soundRef.current?.playMechanicalClick(next === 0);
      return next;
    });
  }, []);

  const handleStepChange = useCallback((nextStep: number) => {
    setAssemblyStepCount(nextStep);
    setExplodeAmount(0);
    soundRef.current?.playMechanicalClick(true);
  }, []);

  const handleToggleEnclosure = useCallback(() => {
    setEnclosureOpen((prev) => {
      const next = !prev;
      soundRef.current?.playMechanicalClick(!next);
      if (next) {
        viewportHandleRef.current?.focusCameraPreset('control_board');
      }
      return next;
    });
  }, []);

  const handleToggleModuleDetach = useCallback((moduleId: ModuleId) => {
    setDetachedModules((prev) => {
      const nextVal = !prev[moduleId];
      soundRef.current?.playMechanicalClick(!nextVal);
      return { ...prev, [moduleId]: nextVal };
    });
  }, []);

  const handleSelectComponent = useCallback((componentId: string | null) => {
    setSelectedComponentId(componentId);
    if (!componentId) return;

    const spec = DEVICE_COMPONENTS.find((c) => c.id === componentId);
    if (spec) {
      setInspectorTab(spec.category);
      setInspectorOpen(true);
      if (spec.requiresOpenLid) {
        setEnclosureOpen(true);
      }
      viewportHandleRef.current?.focusComponent(spec.id);
      soundRef.current?.playMechanicalClick(true);
    }
  }, []);

  const handleFocusComponent = useCallback((componentId: string) => {
    const spec = DEVICE_COMPONENTS.find((c) => c.id === componentId);
    if (spec?.requiresOpenLid) {
      setEnclosureOpen(true);
    }
    viewportHandleRef.current?.focusComponent(componentId);
  }, []);

  const handleCameraPreset = useCallback((presetId: CameraPresetId) => {
    if (presetId === 'control_board') {
      setEnclosureOpen(true);
    }
    viewportHandleRef.current?.focusCameraPreset(presetId);
  }, []);

  const handleToggleAudio = useCallback(() => {
    setAudioEnabled((prev) => {
      const next = !prev;
      if (soundRef.current) {
        soundRef.current.enabled = next;
        if (next) soundRef.current.playMechanicalClick(true);
      }
      return next;
    });
  }, []);

  const handleEnterWebXR = useCallback(() => {
    viewportHandleRef.current?.requestWebXRSession();
  }, []);

  const handleResetView = useCallback(() => {
    setSelectedComponentId(null);
    viewportHandleRef.current?.resetCamera();
  }, []);

  // Keyboard shortcuts (H hide dock, R reset camera, L toggle lid, 1-4 scenarios, Esc close drawer)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((p) => !p);
      } else if (e.key === 'r' || e.key === 'R') {
        handleResetView();
      } else if (e.key === 'l' || e.key === 'L') {
        handleToggleEnclosure();
      } else if (e.key === '1') {
        handleSelectScenario('normal');
      } else if (e.key === '2') {
        handleSelectScenario('peat_fire');
      } else if (e.key === '3') {
        handleSelectScenario('major_fire');
      } else if (e.key === '4') {
        handleSelectScenario('flood');
      } else if (e.key === 'Escape') {
        setInspectorOpen(false);
        setSelectedComponentId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleResetView, handleSelectScenario, handleToggleEnclosure]);

  const statusTone =
    telemetry.alertLevel === 'breakout'
      ? 'border-red-500/75 bg-red-950/80 text-red-200'
      : telemetry.alertLevel === 'smouldering'
      ? 'border-orange-500/75 bg-orange-950/80 text-orange-200'
      : telemetry.alertLevel === 'flood_protected'
      ? 'border-cyan-500/70 bg-cyan-950/80 text-cyan-200'
      : 'border-emerald-500/60 bg-emerald-950/75 text-emerald-200';

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#0c141d] text-slate-100 select-none">
      {/* Full-Bleed 3D & VR Canvas */}
      <ViewportCanvas
        sceneState={sceneState}
        onSelectComponent={handleSelectComponent}
        onWebXRSupportChange={setWebXrSupported}
        viewportHandleRef={viewportHandleRef}
      />

      {/* Minimal Top Bar (48px height, zero backdrop-filter over WebGL) */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-30 flex h-12 items-center justify-between px-3">
        <div className="pointer-events-auto flex items-center gap-2.5 rounded-md border border-slate-700/85 bg-[#0c141d]/94 px-3 py-1.5 shadow-lg">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-sm bg-amber-500" />
            <h1 className="text-sm font-bold tracking-tight text-white">EmberRoot V2.1</h1>
          </div>
          <span className="hidden text-xs text-slate-400 sm:inline">
            VQG U Minh Hạ · Cà Mau
          </span>
          <div
            className={`ml-1 rounded border px-2 py-0.5 font-mono-tabular text-[11px] font-medium ${statusTone}`}
          >
            {SCENARIO_META[scenarioId].shortLabel} · T2 {telemetry.t2MidPeatC.toFixed(1)}°C · q{' '}
            {telemetry.fourierFluxWm2 > 0 ? `+${telemetry.fourierFluxWm2}` : telemetry.fourierFluxWm2} W/m²
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5 rounded-md border border-slate-700/85 bg-[#0c141d]/94 p-1 shadow-lg">
          <button
            type="button"
            onClick={() => {
              if (inspectorOpen && inspectorTab !== 'telemetry') {
                setInspectorOpen(false);
              } else {
                setInspectorTab(inspectorTab === 'telemetry' ? 'control' : inspectorTab);
                setInspectorOpen(true);
              }
            }}
            className={`flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition ${
              inspectorOpen && inspectorTab !== 'telemetry'
                ? 'bg-amber-500/25 text-amber-200'
                : 'text-slate-200 hover:bg-slate-800'
            }`}
          >
            <Cpu className="h-3.5 w-3.5 text-amber-400" />
            <span>Linh kiện</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (inspectorOpen && inspectorTab === 'telemetry') {
                setInspectorOpen(false);
              } else {
                setInspectorTab('telemetry');
                setInspectorOpen(true);
              }
            }}
            className={`flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition ${
              inspectorOpen && inspectorTab === 'telemetry'
                ? 'bg-amber-500/25 text-amber-200'
                : 'text-slate-200 hover:bg-slate-800'
            }`}
          >
            <Activity className="h-3.5 w-3.5 text-sky-400" />
            <span>Thông số</span>
          </button>

          <button
            type="button"
            onClick={handleResetView}
            className="rounded p-1.5 text-slate-300 transition hover:bg-slate-800 hover:text-white"
            title="Đặt lại góc nhìn (Phím R)"
            aria-label="Đặt lại góc nhìn"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>

          {(scenarioId === 'peat_fire' || scenarioId === 'major_fire') && (
            <button
              type="button"
              onClick={() => setShowRangerModal(true)}
              className="flex items-center gap-1.5 rounded border border-orange-500/80 bg-orange-500/25 px-2.5 py-1 text-xs font-medium text-orange-200 transition hover:bg-orange-500/35 animate-pulse"
              title="Mở thông báo cảnh báo kiểm lâm"
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Cảnh báo kiểm lâm</span>
            </button>
          )}
        </div>
      </header>

      {/* Collapsible Right Technical Inspector Drawer */}
      <ComponentInspector
        open={inspectorOpen}
        onClose={() => setInspectorOpen(false)}
        activeTab={inspectorTab}
        onTabChange={setInspectorTab}
        selectedComponentId={selectedComponentId}
        onSelectComponent={handleSelectComponent}
        onFocusComponent={handleFocusComponent}
        detachedModules={detachedModules}
        onToggleModuleDetach={handleToggleModuleDetach}
        assemblyStepCount={assemblyStepCount}
        onSelectAssemblyStep={handleStepChange}
        telemetry={telemetry}
      />

      {/* Unified Collapsible Bottom Control Dock */}
      <ControlDock
        collapsed={dockCollapsed}
        onToggleCollapse={() => setDockCollapsed((p) => !p)}
        scenarioId={scenarioId}
        onSelectScenario={handleSelectScenario}
        explodeAmount={explodeAmount}
        onExplodeChange={handleExplodeChange}
        onToggleFullExplode={handleToggleFullExplode}
        assemblyStepCount={assemblyStepCount}
        onStepChange={handleStepChange}
        enclosureOpen={enclosureOpen}
        onToggleEnclosure={handleToggleEnclosure}
        soilOpacity={soilOpacity}
        onSoilOpacityChange={setSoilOpacity}
        onCameraPreset={handleCameraPreset}
        interactionMode={interactionMode}
        onInteractionModeChange={setInteractionMode}
        webXrSupported={webXrSupported}
        onEnterWebXR={handleEnterWebXR}
        audioEnabled={audioEnabled}
        onToggleAudio={handleToggleAudio}
      />

      {/* Ranger Station Emergency Notification Modal */}
      {showRangerModal && (
        <RangerAlertModal
          scenarioId={scenarioId}
          telemetry={telemetry}
          onDismiss={() => setShowRangerModal(false)}
          audioEnabled={audioEnabled}
        />
      )}
    </main>
  );
}
