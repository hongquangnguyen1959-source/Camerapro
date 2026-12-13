import React, { useMemo, useState } from 'react';
import { RotateCcw, Calendar, X, Download, Volume2, HardDrive, Check } from 'lucide-react';
import { LutCategory, ManualAdjustments, SavePreferences } from '../types/camera';
import { DEFAULT_ADJUSTMENTS, LUT_CATEGORIES, LUT_PRESETS } from '../lib/filters';
import { formatFileSize } from '../lib/galleryDb';
import { PWAInstallButton } from './PWAInstallButton';

export type FilterTrayTab = 'lut' | 'iso' | 'wb' | 'tune' | 'settings';

interface FilterTrayProps {
  activeTab: FilterTrayTab;
  onChangeTab: (tab: FilterTrayTab) => void;
  onClose: () => void;
  lutId: string;
  lutEnabled: boolean;
  onSelectLut: (id: string) => void;
  onToggleLutEnabled: (enabled: boolean) => void;
  adjustments: ManualAdjustments;
  onChangeAdjustments: (next: ManualAdjustments) => void;
  savePrefs: SavePreferences;
  onChangeSavePrefs: (next: SavePreferences) => void;
  galleryCount: number;
  galleryTotalBytes: number;
}

interface CompactSliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  displayText?: string;
  unit?: string;
  signed?: boolean;
  onChange: (v: number) => void;
}

function CompactSlider({
  label,
  value,
  min,
  max,
  step = 1,
  displayText,
  unit = '%',
  signed = false,
  onChange,
}: CompactSliderProps) {
  const formatted =
    displayText ?? (signed && value > 0 ? `+${value}${unit}` : `${value}${unit}`);
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="text-zinc-200 font-medium">{label}</span>
        <span className="font-mono tabular-nums text-zinc-300">{formatted}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="studio-slider"
        aria-label={label}
      />
    </div>
  );
}

const ISO_PRESETS = [100, 200, 400, 800, 1250, 1600];
const WB_PRESETS = [
  { label: 'Đèn vàng', kelvin: 3200 },
  { label: 'Trong nhà', kelvin: 4400 },
  { label: 'Ban ngày', kelvin: 5600 },
  { label: 'Nhiều mây', kelvin: 6500 },
  { label: 'Hoàng hôn', kelvin: 7500 },
];

export const FilterControlPanel: React.FC<FilterTrayProps> = ({
  activeTab,
  onChangeTab,
  onClose,
  lutId,
  lutEnabled,
  onSelectLut,
  onToggleLutEnabled,
  adjustments,
  onChangeAdjustments,
  savePrefs,
  onChangeSavePrefs,
  galleryCount,
  galleryTotalBytes,
}) => {
  const [lutCategory, setLutCategory] = useState<LutCategory>('all');

  const filteredLuts = useMemo(() => {
    if (lutCategory === 'all') return LUT_PRESETS;
    return LUT_PRESETS.filter((l) => l.category === lutCategory);
  }, [lutCategory]);

  const updateAdj = <K extends keyof ManualAdjustments>(key: K, val: ManualAdjustments[K]) => {
    onChangeAdjustments({ ...adjustments, [key]: val });
  };

  const isAdjusted =
    adjustments.iso !== DEFAULT_ADJUSTMENTS.iso ||
    adjustments.wbKelvin !== DEFAULT_ADJUSTMENTS.wbKelvin ||
    adjustments.tint !== DEFAULT_ADJUSTMENTS.tint ||
    adjustments.saturation !== DEFAULT_ADJUSTMENTS.saturation ||
    adjustments.contrast !== DEFAULT_ADJUSTMENTS.contrast ||
    adjustments.grain !== DEFAULT_ADJUSTMENTS.grain ||
    adjustments.vignette !== DEFAULT_ADJUSTMENTS.vignette ||
    adjustments.lightLeak !== DEFAULT_ADJUSTMENTS.lightLeak ||
    adjustments.lutIntensity !== DEFAULT_ADJUSTMENTS.lutIntensity ||
    adjustments.dateStamp !== DEFAULT_ADJUSTMENTS.dateStamp;

  const tabs: { id: FilterTrayTab; label: string }[] = [
    { id: 'lut', label: `LUT Màu (${LUT_PRESETS.length})` },
    { id: 'iso', label: 'ISO' },
    { id: 'wb', label: 'WB' },
    { id: 'tune', label: 'Tinh chỉnh' },
    { id: 'settings', label: 'Cài đặt' },
  ];

  return (
    <div className="w-full max-w-2xl mx-auto rounded-2xl bg-[#0B0B0E]/92 backdrop-blur-xl border border-white/14 shadow-2xl overflow-hidden">
      {/* Blackmagic Top Control Tab Bar */}
      <div className="px-2.5 pt-1.5 pb-0 border-b border-white/10 flex items-center justify-between gap-2">
        <div
          className="flex items-center gap-0.5 overflow-x-auto no-scrollbar"
          role="tablist"
          aria-label="Bảng điều khiển Blackmagic"
        >
          {tabs.map((t) => {
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onChangeTab(t.id)}
                className={`min-h-[38px] px-2.5 pb-2 text-xs font-semibold whitespace-nowrap relative transition-colors cursor-pointer ${
                  active ? 'text-blue-400' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {t.label}
                {active && (
                  <span className="absolute left-2 right-2 bottom-0 h-[2px] bg-blue-500 rounded-full" />
                )}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="min-h-[34px] min-w-[34px] mb-1 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 flex items-center justify-center transition-colors cursor-pointer shrink-0"
          aria-label="Thu gọn"
          title="Thu gọn"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Body */}
      <div className="p-3 sm:p-3.5">
        {/* TAB 1: BLACKMAGIC 30-LUT LIST */}
        {activeTab === 'lut' && (
          <div className="space-y-2.5">
            {/* Category filter + LUT On/Off quick switch */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                {LUT_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setLutCategory(cat.id)}
                    className={`min-h-[32px] px-2.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                      lutCategory === cat.id
                        ? 'bg-zinc-100 text-zinc-950 font-semibold'
                        : 'bg-white/6 text-zinc-300 hover:bg-white/12'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => {
                  const isOrig = !lutEnabled || lutId === 'original';
                  if (isOrig) {
                    if (lutId === 'original') {
                      onSelectLut('cinematic-v2-log');
                    }
                    onToggleLutEnabled(true);
                  } else {
                    onToggleLutEnabled(false);
                  }
                }}
                className={`min-h-[32px] px-2.5 rounded-lg text-[11px] font-mono font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  lutEnabled && lutId !== 'original'
                    ? 'bg-blue-600 text-white'
                    : 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                }`}
              >
                {lutEnabled && lutId !== 'original' ? 'LUT: ON' : 'ẢNH GỐC'}
              </button>
            </div>

            {/* Blackmagic-style numbered scrollable LUT list */}
            <div className="max-h-[176px] sm:max-h-[210px] overflow-y-auto space-y-1 pr-0.5">
              {filteredLuts.map((lut) => {
                const isOriginalActive = !lutEnabled || lutId === 'original';
                const selected =
                  lut.id === 'original' ? isOriginalActive : lutEnabled && lutId === lut.id;
                return (
                  <button
                    key={lut.id}
                    type="button"
                    onClick={() => {
                      if (lut.id === 'original') {
                        onSelectLut('original');
                        onToggleLutEnabled(false);
                      } else {
                        onSelectLut(lut.id);
                        if (!lutEnabled) onToggleLutEnabled(true);
                      }
                    }}
                    className={`w-full min-h-[44px] px-3 py-2 rounded-xl text-left flex items-center justify-between gap-3 transition-colors cursor-pointer border ${
                      selected
                        ? lut.id === 'original'
                          ? 'bg-emerald-500/18 border-emerald-400/70 text-white'
                          : 'bg-blue-600/20 border-blue-500/75 text-white'
                        : 'bg-white/4 border-transparent hover:bg-white/8 text-zinc-200'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="font-mono tabular-nums text-[11px] text-zinc-400 shrink-0 w-5">
                        {lut.code}
                      </span>
                      <div className="flex flex-col w-2 h-7 rounded-xs overflow-hidden shrink-0">
                        <span className="flex-1" style={{ backgroundColor: lut.swatch[0] }} />
                        <span className="flex-1" style={{ backgroundColor: lut.swatch[1] }} />
                        <span className="flex-1" style={{ backgroundColor: lut.swatch[2] }} />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">{lut.name}</div>
                        <div className="text-[11px] text-zinc-400 truncate">{lut.subtitle}</div>
                      </div>
                    </div>
                    {selected && (
                      <Check
                        className={`w-4 h-4 shrink-0 ${
                          lut.id === 'original' ? 'text-emerald-400' : 'text-blue-400'
                        }`}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Live LUT Intensity Slider */}
            <div className="pt-2 border-t border-white/10">
              <CompactSlider
                label="Cường độ LUT màu"
                value={adjustments.lutIntensity}
                min={0}
                max={100}
                onChange={(v) => updateAdj('lutIntensity', v)}
              />
            </div>
          </div>
        )}

        {/* TAB 2: BLACKMAGIC ISO / EXPOSURE */}
        {activeTab === 'iso' && (
          <div className="space-y-3">
            <div className="grid grid-cols-6 gap-1.5">
              {ISO_PRESETS.map((isoVal) => (
                <button
                  key={isoVal}
                  type="button"
                  onClick={() => updateAdj('iso', isoVal)}
                  className={`min-h-[38px] rounded-lg text-xs font-mono tabular-nums font-semibold transition-colors cursor-pointer ${
                    adjustments.iso === isoVal
                      ? 'bg-blue-600 text-white'
                      : 'bg-white/6 text-zinc-300 hover:bg-white/12'
                  }`}
                >
                  {isoVal}
                </button>
              ))}
            </div>
            <CompactSlider
              label="ISO / Độ sáng cảm biến"
              value={adjustments.iso}
              min={50}
              max={1600}
              step={25}
              displayText={`ISO ${adjustments.iso}`}
              onChange={(v) => updateAdj('iso', v)}
            />
          </div>
        )}

        {/* TAB 3: BLACKMAGIC WHITE BALANCE KELVIN & TINT */}
        {activeTab === 'wb' && (
          <div className="space-y-3">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {WB_PRESETS.map((p) => (
                <button
                  key={p.kelvin}
                  type="button"
                  onClick={() => updateAdj('wbKelvin', p.kelvin)}
                  className={`min-h-[36px] px-2.5 rounded-lg text-xs whitespace-nowrap transition-colors cursor-pointer flex items-center gap-1.5 ${
                    Math.abs(adjustments.wbKelvin - p.kelvin) < 150
                      ? 'bg-blue-600 text-white font-semibold'
                      : 'bg-white/6 text-zinc-300 hover:bg-white/12'
                  }`}
                >
                  <span>{p.label}</span>
                  <span className="font-mono text-[10px] opacity-75">{p.kelvin}K</span>
                </button>
              ))}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <CompactSlider
                label="Cân bằng trắng (WB)"
                value={adjustments.wbKelvin}
                min={2800}
                max={8500}
                step={100}
                displayText={`${adjustments.wbKelvin}K`}
                onChange={(v) => updateAdj('wbKelvin', v)}
              />
              <CompactSlider
                label="Sắc thái (Tint)"
                value={adjustments.tint}
                min={-50}
                max={50}
                unit=""
                signed
                onChange={(v) => updateAdj('tint', v)}
              />
            </div>
          </div>
        )}

        {/* TAB 4: FINE-TUNE COLOR & FILM ANALOG */}
        {activeTab === 'tune' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => updateAdj('dateStamp', !adjustments.dateStamp)}
                className={`min-h-[36px] px-3 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
                  adjustments.dateStamp
                    ? 'bg-amber-400/15 border-amber-400 text-amber-300'
                    : 'bg-white/5 border-white/10 text-zinc-300 hover:bg-white/10'
                }`}
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>Dấu ngày phim: {adjustments.dateStamp ? 'Bật' : 'Tắt'}</span>
              </button>

              <button
                type="button"
                disabled={!isAdjusted}
                onClick={() => onChangeAdjustments(DEFAULT_ADJUSTMENTS)}
                className="min-h-[36px] px-3 rounded-lg bg-white/8 hover:bg-white/14 text-xs text-zinc-200 flex items-center gap-1.5 disabled:opacity-35 whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Đặt lại</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <CompactSlider
                label="Độ rực rỡ (Saturation)"
                value={adjustments.saturation}
                min={0}
                max={200}
                onChange={(v) => updateAdj('saturation', v)}
              />
              <CompactSlider
                label="Độ tương phản (Contrast)"
                value={adjustments.contrast}
                min={50}
                max={160}
                onChange={(v) => updateAdj('contrast', v)}
              />
              <CompactSlider
                label="Nhiễu hạt phim (Grain)"
                value={adjustments.grain}
                min={0}
                max={100}
                onChange={(v) => updateAdj('grain', v)}
              />
              <CompactSlider
                label="Viền tối (Vignette)"
                value={adjustments.vignette}
                min={0}
                max={100}
                onChange={(v) => updateAdj('vignette', v)}
              />
            </div>
            <CompactSlider
              label="Ánh sáng rò cổ điển (Light Leak)"
              value={adjustments.lightLeak}
              min={0}
              max={100}
              onChange={(v) => updateAdj('lightLeak', v)}
            />
          </div>
        )}

        {/* TAB 5: STORAGE & PHONE PWA INSTALL */}
        {activeTab === 'settings' && (
          <div className="space-y-2.5">
            <PWAInstallButton variant="settings" />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() =>
                  onChangeSavePrefs({
                    ...savePrefs,
                    autoSaveToGallery: !savePrefs.autoSaveToGallery,
                  })
                }
                className={`min-h-[46px] px-3 py-2 rounded-xl border text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                  savePrefs.autoSaveToGallery
                    ? 'bg-blue-600/20 border-blue-500/70 text-zinc-100'
                    : 'bg-white/5 border-white/8 text-zinc-300'
                }`}
              >
                <span className="flex items-center gap-2 text-xs font-medium min-w-0">
                  <HardDrive className="w-4 h-4 text-blue-400 shrink-0" />
                  <span className="truncate">Tự lưu thư viện</span>
                </span>
                <span className="text-xs font-semibold shrink-0">
                  {savePrefs.autoSaveToGallery ? 'Bật' : 'Tắt'}
                </span>
              </button>

              <button
                type="button"
                onClick={() =>
                  onChangeSavePrefs({
                    ...savePrefs,
                    autoDownloadToDevice: !savePrefs.autoDownloadToDevice,
                  })
                }
                className={`min-h-[46px] px-3 py-2 rounded-xl border text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                  savePrefs.autoDownloadToDevice
                    ? 'bg-blue-600/20 border-blue-500/70 text-zinc-100'
                    : 'bg-white/5 border-white/8 text-zinc-300'
                }`}
              >
                <span className="flex items-center gap-2 text-xs font-medium min-w-0">
                  <Download className="w-4 h-4 text-blue-400 shrink-0" />
                  <span className="truncate">Tự lưu Album máy</span>
                </span>
                <span className="text-xs font-semibold shrink-0">
                  {savePrefs.autoDownloadToDevice ? 'Bật' : 'Tắt'}
                </span>
              </button>

              <button
                type="button"
                onClick={() =>
                  onChangeSavePrefs({
                    ...savePrefs,
                    shutterSound: !savePrefs.shutterSound,
                  })
                }
                className={`min-h-[46px] px-3 py-2 rounded-xl border text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                  savePrefs.shutterSound
                    ? 'bg-blue-600/20 border-blue-500/70 text-zinc-100'
                    : 'bg-white/5 border-white/8 text-zinc-300'
                }`}
              >
                <span className="flex items-center gap-2 text-xs font-medium min-w-0">
                  <Volume2 className="w-4 h-4 text-zinc-200 shrink-0" />
                  <span className="truncate">Tiếng chụp</span>
                </span>
                <span className="text-xs font-semibold shrink-0">
                  {savePrefs.shutterSound ? 'Bật' : 'Tắt'}
                </span>
              </button>
            </div>

            <div className="text-xs text-zinc-400 flex items-center justify-between pt-1">
              <span>Thư viện trên thiết bị này</span>
              <span className="font-mono tabular-nums text-zinc-300">
                {galleryCount} tệp · {formatFileSize(galleryTotalBytes)}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
