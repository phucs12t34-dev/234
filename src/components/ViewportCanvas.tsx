import React, { useEffect, useRef, useState } from 'react';
import {
  CameraPresetId,
  DEVICE_COMPONENTS,
  InteractionMode,
} from '../sim/simulationModel';
import {
  EmberRootScene,
  HoverPayload,
  SceneControlState,
} from '../sim/EmberRootScene';

export interface ViewportHandle {
  focusCameraPreset: (presetId: CameraPresetId) => void;
  focusComponent: (componentId: string) => void;
  resetCamera: () => void;
  requestWebXRSession: () => Promise<boolean>;
}

interface ViewportCanvasProps {
  sceneState: SceneControlState;
  onSelectComponent: (componentId: string | null) => void;
  onWebXRSupportChange: (supported: boolean) => void;
  viewportHandleRef: React.MutableRefObject<ViewportHandle | null>;
}

export const ViewportCanvas: React.FC<ViewportCanvasProps> = React.memo(
  ({ sceneState, onSelectComponent, onWebXRSupportChange, viewportHandleRef }) => {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const sceneRef = useRef<EmberRootScene | null>(null);
    const selectCbRef = useRef(onSelectComponent);
    const xrCbRef = useRef(onWebXRSupportChange);
    selectCbRef.current = onSelectComponent;
    xrCbRef.current = onWebXRSupportChange;

    const [hoverInfo, setHoverInfo] = useState<HoverPayload | null>(null);
    const [webglError, setWebglError] = useState<string | null>(null);

    // Mount Three.js scene exactly once on an isolated container div
    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      const controller = new EmberRootScene(container, sceneState, {
        onSelectComponent: (id) => selectCbRef.current(id),
        onHoverComponent: (info) => setHoverInfo(info),
        onWebGLError: (msg) => setWebglError(msg),
        onWebXRSupportChange: (supported) => xrCbRef.current(supported),
      });

      sceneRef.current = controller;
      viewportHandleRef.current = {
        focusCameraPreset: (presetId) => controller.focusCameraPreset(presetId),
        focusComponent: (componentId) => controller.focusComponent(componentId),
        resetCamera: () => controller.resetCamera(),
        requestWebXRSession: () => controller.requestWebXRSession(),
      };

      return () => {
        viewportHandleRef.current = null;
        sceneRef.current = null;
        controller.dispose();
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Push reactive control changes cleanly into the persistent Three.js controller
    useEffect(() => {
      sceneRef.current?.setState(sceneState);
    }, [sceneState]);

    const hoveredSpec = hoverInfo
      ? DEVICE_COMPONENTS.find((c) => c.id === hoverInfo.componentId)
      : null;

    const mode: InteractionMode = sceneState.interactionMode;

    return (
      <div className="relative h-full w-full overflow-hidden bg-[#0c141d]">
        <div
          ref={mountRef}
          className="h-full w-full"
          aria-label="Khung cảnh 3D mô phỏng thiết bị EmberRoot trong rừng tràm U Minh"
        />

        {/* Subtle Hover Component Callout (no backdrop-filter over WebGL) */}
        {hoverInfo && hoveredSpec && mode !== 'fpv' && (
          <div
            className="pointer-events-none absolute z-20 max-w-[230px] rounded border border-amber-400/50 bg-[#0d1620]/95 px-2.5 py-1.5 shadow-lg"
            style={{
              left: Math.min(window.innerWidth - 250, Math.max(12, hoverInfo.screenX + 16)),
              top: Math.max(64, hoverInfo.screenY - 12),
            }}
          >
            <div className="font-mono-tabular text-[10px] font-semibold tracking-wider text-amber-400">
              {hoveredSpec.bomCode}
            </div>
            <div className="text-xs font-semibold text-slate-100">{hoveredSpec.shortName}</div>
            <div className="text-[11px] text-slate-400">Nhấp để xem cơ chế hoạt động</div>
          </div>
        )}

        {/* FPV Walkthrough Center Reticle & Controls Cue */}
        {mode === 'fpv' && (
          <>
            <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
              <div className="relative h-6 w-6">
                <span className="absolute left-1/2 top-0 h-2 w-[1.5px] -translate-x-1/2 bg-amber-400/90" />
                <span className="absolute bottom-0 left-1/2 h-2 w-[1.5px] -translate-x-1/2 bg-amber-400/90" />
                <span className="absolute left-0 top-1/2 h-[1.5px] w-2 -translate-y-1/2 bg-amber-400/90" />
                <span className="absolute right-0 top-1/2 h-[1.5px] w-2 -translate-y-1/2 bg-amber-400/90" />
                <span className="absolute left-1/2 top-1/2 h-1 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-300" />
              </div>
            </div>
            <div className="pointer-events-none absolute left-1/2 top-16 z-20 -translate-x-1/2 rounded border border-slate-700/80 bg-[#0c141d]/92 px-3 py-1 text-[11px] text-slate-200">
              Chế độ Đi bộ thực tế ảo: Phím <span className="font-mono-tabular text-amber-400">W A S D</span> di chuyển · Kéo chuột xoay góc nhìn · Nhấp để chọn linh kiện
            </div>
          </>
        )}

        {/* Side-by-Side Stereoscopic VR Eye Divider */}
        {mode === 'vr_stereo' && (
          <div className="pointer-events-none absolute inset-0 z-10">
            <div className="absolute bottom-0 left-1/2 top-0 w-[2px] -translate-x-1/2 bg-slate-950/90 shadow-[0_0_0_1px_rgba(245,158,11,0.35)]" />
            <div className="absolute left-1/4 top-16 -translate-x-1/2 rounded bg-[#0c141d]/88 px-2 py-0.5 font-mono-tabular text-[10px] tracking-wider text-amber-300">
              MẮT TRÁI · VR STEREO (IPD 64 mm)
            </div>
            <div className="absolute left-3/4 top-16 -translate-x-1/2 rounded bg-[#0c141d]/88 px-2 py-0.5 font-mono-tabular text-[10px] tracking-wider text-amber-300">
              MẮT PHẢI · VR STEREO (IPD 64 mm)
            </div>
          </div>
        )}

        {/* Graceful WebGL Fallback */}
        {webglError && (
          <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#0c141d] p-6 text-center">
            <div className="max-w-md rounded-lg border border-slate-700 bg-[#121c27] p-6">
              <h2 className="text-base font-semibold text-amber-400">Không thể hiển thị WebGL 3D</h2>
              <p className="mt-2 text-sm text-slate-300">{webglError}</p>
            </div>
          </div>
        )}
      </div>
    );
  }
);

ViewportCanvas.displayName = 'ViewportCanvas';
