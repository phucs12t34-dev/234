import React, { useEffect } from 'react';
import { AlertTriangle, BellRing, CheckCircle2, Compass, Flame, Radio, ShieldAlert, X } from 'lucide-react';
import { ScenarioId, TelemetrySnapshot, U_MINH_SITE_PROFILE } from '../sim/simulationModel';

interface RangerAlertModalProps {
  scenarioId: ScenarioId;
  telemetry: TelemetrySnapshot;
  onDismiss: () => void;
  audioEnabled: boolean;
}

export const RangerAlertModal: React.FC<RangerAlertModalProps> = ({
  scenarioId,
  telemetry,
  onDismiss,
  audioEnabled,
}) => {
  const isMajor = scenarioId === 'major_fire';
  const isFire = scenarioId === 'peat_fire' || isMajor;

  // Play siren / alarm sound cue if audio is enabled
  useEffect(() => {
    if (!audioEnabled || !isFire) return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = isMajor ? 'square' : 'sawtooth';
      osc.frequency.setValueAtTime(isMajor ? 880 : 660, now);
      osc.frequency.linearRampToValueAtTime(isMajor ? 1200 : 820, now + 0.3);
      osc.frequency.linearRampToValueAtTime(isMajor ? 880 : 660, now + 0.6);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.65);
    } catch {}
  }, [scenarioId, audioEnabled, isMajor, isFire]);

  if (!isFire) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm animate-fadeIn">
      <div className={`w-full max-w-[640px] rounded-xl border ${
        isMajor ? 'border-red-500/90 bg-[#140a08]/96 shadow-red-950/80' : 'border-orange-500/85 bg-[#140e0a]/96 shadow-orange-950/80'
      } p-5 shadow-2xl`}>
        {/* Modal Header */}
        <div className="flex items-start justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-3">
            <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border ${
              isMajor ? 'border-red-500 bg-red-500/25 text-red-300 animate-pulse' : 'border-orange-500 bg-orange-500/25 text-orange-300 animate-pulse'
            }`}>
              {isMajor ? <Flame className="h-6 w-6" /> : <ShieldAlert className="h-6 w-6" />}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className={`inline-block h-2 w-2 rounded-full ${isMajor ? 'bg-red-500 animate-ping' : 'bg-orange-500 animate-ping'}`} />
                <span className="font-mono-tabular text-[10px] font-semibold uppercase tracking-wider text-amber-400">
                  HỆ THỐNG KIỂM LÂM TỰ ĐỘNG · TRẠM ĐIỀU HÀNH U MINH HẠ
                </span>
              </div>
              <h2 className="text-lg font-bold tracking-tight text-white">
                {isMajor ? 'BÁO ĐỘNG KHẨN CẤP: CHÁY RỪNG TRÀM BÙNG PHÁT' : 'CẢNH BÁO SỚM: THAN BÙN CHÁY NGẦM DƯỚI TÁN'}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            className="rounded border border-white/15 bg-white/5 p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white"
            aria-label="Đóng thông báo"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="mt-4 space-y-3.5">
          {/* Node Location & Status Banner */}
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="rounded border border-white/10 bg-black/30 p-2.5">
              <div className="flex items-center gap-1.5 text-slate-400">
                <Compass className="h-3.5 w-3.5 text-sky-400" />
                <span>Tọa độ GPS thực địa</span>
              </div>
              <div className="font-mono-tabular mt-1 font-semibold text-white">
                9°14'18"N 104°54'32"E
              </div>
              <div className="text-[10px] text-slate-400">Tiểu khu 42, {U_MINH_SITE_PROFILE.locationName}</div>
            </div>

            <div className="rounded border border-white/10 bg-black/30 p-2.5">
              <div className="flex items-center gap-1.5 text-slate-400">
                <Radio className="h-3.5 w-3.5 text-amber-400" />
                <span>Gói tin LoRa Mesh / Vệ tinh</span>
              </div>
              <div className="font-mono-tabular mt-1 font-semibold text-amber-300">
                {telemetry.loraIntervalLabel}
              </div>
              <div className="text-[10px] text-slate-400">Mã Node: EMB-2026-UMH · CRC OK</div>
            </div>
          </div>

          {/* Live Sensor Breakdown Card */}
          <div className="rounded border border-white/10 bg-black/40 p-3">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
              Chỉ số Cảm biến & Cơ chế Fourier
            </div>
            <div className="mt-2.5 grid grid-cols-4 gap-2 text-center text-xs">
              <div className="rounded border border-white/10 bg-white/5 p-2">
                <div className="text-[10px] text-slate-400">Nhiệt T2 (-40cm)</div>
                <div className="font-mono-tabular mt-1 text-sm font-bold text-orange-400">
                  {telemetry.t2MidPeatC.toFixed(1)}°C
                </div>
              </div>
              <div className="rounded border border-white/10 bg-white/5 p-2">
                <div className="text-[10px] text-slate-400">Dòng Fourier</div>
                <div className="font-mono-tabular mt-1 text-sm font-bold text-amber-300">
                  +{telemetry.fourierFluxWm2} W/m²
                </div>
              </div>
              <div className="rounded border border-white/10 bg-white/5 p-2">
                <div className="text-[10px] text-slate-400">Tỷ số CO/CO₂</div>
                <div className="font-mono-tabular mt-1 text-sm font-bold text-red-400">
                  {telemetry.coCo2Ratio.toFixed(3)}
                </div>
              </div>
              <div className="rounded border border-white/10 bg-white/5 p-2">
                <div className="text-[10px] text-slate-400">Độ ẩm GMC</div>
                <div className="font-mono-tabular mt-1 text-sm font-bold text-cyan-300">
                  {telemetry.soilMoisturePct}%
                </div>
              </div>
            </div>
            <p className="mt-2.5 text-[11px] leading-relaxed text-slate-300">
              {telemetry.mechanismNote}
            </p>
          </div>

          {/* Emergency Action Checklist for Forest Rangers */}
          <div className="rounded border border-white/10 bg-black/30 p-3">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
              <span>Quy trình Ứng cứu Khẩn cấp (SOP) dành cho lực lượng Kiểm Lâm:</span>
            </div>
            <ul className="mt-2 space-y-1.5 text-xs text-slate-300">
              <li className="flex items-start gap-2">
                <span className="font-mono-tabular text-amber-400">01.</span>
                <span>Tự động định vị điểm nóng trên bản đồ GIS trực ban Chi cục Kiểm Lâm Cà Mau.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-mono-tabular text-amber-400">02.</span>
                <span>Điều động đội PCCC rừng tràm cơ động số 2 tiếp cận khoảnh 3 bằng xuồng cao su máy.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-mono-tabular text-amber-400">03.</span>
                <span>Triển khai bơm cao áp phun dung dịch Bio-Foam dập tắt ổ than bùn âm ỉ và mở van kênh mương giữ ẩm.</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="mt-5 flex items-center justify-between border-t border-white/10 pt-3">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <BellRing className="h-4 w-4 text-amber-400 animate-bounce" />
            <span>Còi hú & LoRa Mesh đang hoạt động liên tục</span>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onDismiss}
              className={`flex items-center gap-1.5 rounded px-4 py-2 text-xs font-semibold text-white shadow-lg transition ${
                isMajor ? 'bg-red-600 hover:bg-red-500' : 'bg-orange-600 hover:bg-orange-500'
              }`}
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>Xác nhận & Đóng thông báo</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
