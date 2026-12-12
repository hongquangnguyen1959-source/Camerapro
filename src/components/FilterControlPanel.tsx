import React, { useState } from 'react';
import { RotateCcw, Calendar, X, Download, Volume2, HardDrive } from 'lucide-react';
import {
  ColorModeId,
  ManualAdjustments,
  SavePreferences,
  VintageFilterId,
} from '../types/camera';
import { COLOR_MODES, DEFAULT_ADJUSTMENTS, VINTAGE_FILTERS } from '../lib/filters';
import { formatFileSize } from '../lib/galleryDb';
import { PWAInstallButton } from './PWAInstallButton';

export type FilterTrayTab = 'color' | 'vintage' | 'tune' | 'settings';

interface FilterTrayProps {
  activeTab: FilterTrayTab;
  onChangeTab: (tab: FilterTrayTab) => void;
  onClose: () => void;
  colorModeId: ColorModeId;
  onSelectColorMode: (id: ColorModeId) => void;
  vintageFilterId: VintageFilterId;
  onSelectVintageFilter: (id: VintageFilterId) => void;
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
  unit?: string;
  signed?: boolean;
  onChange: (v: number) => void;
}

function CompactSlider({
  label,
  value,
  min,
  max,
  unit = '%',
  signed = false,
  onChange,
}: CompactSliderProps) {
  const formatted = signed && value > 0 ? `+${value}${unit}` : `${value}${unit}`;
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="text-zinc-200 font-medium">{label}</span>
        <span className="font-mono tabular-nums text-zinc-400">{formatted}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="studio-slider"
        aria-label={label}
      />
    </div>
  );
}

export const FilterControlPanel: React.FC<FilterTrayProps> = ({
  activeTab,
  onChangeTab,
  onClose,
  colorModeId,
  onSelectColorMode,
  vintageFilterId,
  onSelectVintageFilter,
  adjustments,
  onChangeAdjustments,
  savePrefs,
  onChangeSavePrefs,
  galleryCount,
  galleryTotalBytes,
}) => {
  const [expandedTune, setExpandedTune] = useState<'basic' | 'analog'>('basic');

  const updateAdj = <K extends keyof ManualAdjustments>(key: K, val: ManualAdjustments[K]) => {
    onChangeAdjustments({ ...adjustments, [key]: val });
  };

  const isAdjusted =
    adjustments.saturation !== DEFAULT_ADJUSTMENTS.saturation ||
    adjustments.contrast !== DEFAULT_ADJUSTMENTS.contrast ||
    adjustments.brightness !== DEFAULT_ADJUSTMENTS.brightness ||
    adjustments.warmth !== DEFAULT_ADJUSTMENTS.warmth ||
    adjustments.grain !== DEFAULT_ADJUSTMENTS.grain ||
    adjustments.vignette !== DEFAULT_ADJUSTMENTS.vignette ||
    adjustments.lightLeak !== DEFAULT_ADJUSTMENTS.lightLeak ||
    adjustments.filterIntensity !== DEFAULT_ADJUSTMENTS.filterIntensity ||
    adjustments.dateStamp !== DEFAULT_ADJUSTMENTS.dateStamp;

  const tabs: { id: FilterTrayTab; label: string }[] = [
    { id: 'color', label: 'Màu sắc' },
    { id: 'vintage', label: 'Vintage' },
    { id: 'tune', label: 'Tinh chỉnh' },
    { id: 'settings', label: 'Cài đặt' },
  ];

  return (
    <div className="w-full max-w-2xl mx-auto rounded-2xl bg-[#0D0D10]/92 backdrop-blur-xl border border-white/12 shadow-2xl overflow-hidden">
      {/* Compact Header Tabs */}
      <div className="px-3 pt-2 pb-0 border-b border-white/10 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1" role="tablist" aria-label="Bảng chỉnh màu camera">
          {tabs.map((t) => {
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onChangeTab(t.id)}
                className={`min-h-[40px] px-3 pb-2 text-xs font-semibold whitespace-nowrap relative transition-colors cursor-pointer ${
                  active ? 'text-amber-400' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {t.label}
                {active && (
                  <span className="absolute left-2 right-2 bottom-0 h-[2px] bg-amber-400 rounded-full" />
                )}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="min-h-[36px] min-w-[36px] mb-1 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 flex items-center justify-center transition-colors cursor-pointer"
          aria-label="Thu gọn bảng chỉnh màu"
          title="Thu gọn"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Tray Body */}
      <div className="p-3.5 sm:p-4">
        {activeTab === 'color' && (
          <div className="space-y-3.5">
            <div className="flex items-stretch gap-2 overflow-x-auto no-scrollbar pb-1">
              {COLOR_MODES.map((mode) => {
                const selected = colorModeId === mode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => onSelectColorMode(mode.id)}
                    className={`shrink-0 min-w-[116px] px-3 py-2.5 rounded-xl text-left border transition-colors cursor-pointer ${
                      selected
                        ? 'bg-amber-400/15 border-amber-400 text-zinc-100'
                        : 'bg-white/5 border-white/8 text-zinc-300 hover:bg-white/10'
                    }`}
                  >
                    <div className="flex items-center gap-0.5 h-2 w-10 rounded-xs overflow-hidden mb-2">
                      <span className="flex-1 h-full" style={{ backgroundColor: mode.swatch[0] }} />
                      <span className="flex-1 h-full" style={{ backgroundColor: mode.swatch[1] }} />
                      <span className="flex-1 h-full" style={{ backgroundColor: mode.swatch[2] }} />
                    </div>
                    <div className="text-xs font-semibold whitespace-nowrap">{mode.name}</div>
                    <div className="text-[11px] text-zinc-400 mt-0.5 truncate max-w-[118px]">
                      {mode.subtitle}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-white/10">
              <CompactSlider
                label="Độ rực rỡ"
                value={adjustments.saturation}
                min={0}
                max={200}
                onChange={(v) => updateAdj('saturation', v)}
              />
              <CompactSlider
                label="Độ ấm màu"
                value={adjustments.warmth}
                min={-50}
                max={50}
                unit=""
                signed
                onChange={(v) => updateAdj('warmth', v)}
              />
            </div>
          </div>
        )}

        {activeTab === 'vintage' && (
          <div className="space-y-3.5">
            <div className="flex items-stretch gap-2 overflow-x-auto no-scrollbar pb-1">
              {VINTAGE_FILTERS.map((filter) => {
                const selected = vintageFilterId === filter.id;
                return (
                  <button
                    key={filter.id}
                    type="button"
                    onClick={() => onSelectVintageFilter(filter.id)}
                    className={`shrink-0 min-w-[118px] px-3 py-2.5 rounded-xl text-left border transition-colors cursor-pointer ${
                      selected
                        ? 'bg-amber-400/15 border-amber-400 text-zinc-100'
                        : 'bg-white/5 border-white/8 text-zinc-300 hover:bg-white/10'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-0.5 h-2 w-8 rounded-xs overflow-hidden shrink-0">
                        <span
                          className="flex-1 h-full"
                          style={{ backgroundColor: filter.swatch[0] }}
                        />
                        <span
                          className="flex-1 h-full"
                          style={{ backgroundColor: filter.swatch[1] }}
                        />
                        <span
                          className="flex-1 h-full"
                          style={{ backgroundColor: filter.swatch[2] }}
                        />
                      </div>
                      <span className="text-[10px] font-mono text-zinc-400">{filter.filmCode}</span>
                    </div>
                    <div className="text-xs font-semibold whitespace-nowrap">{filter.name}</div>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-2 border-t border-white/10">
              <div className="flex-1">
                <CompactSlider
                  label="Cường độ phim Vintage"
                  value={adjustments.filterIntensity}
                  min={0}
                  max={100}
                  onChange={(v) => updateAdj('filterIntensity', v)}
                />
              </div>
              <button
                type="button"
                onClick={() => updateAdj('dateStamp', !adjustments.dateStamp)}
                className={`min-h-[40px] px-3 rounded-xl border text-xs font-medium flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  adjustments.dateStamp
                    ? 'bg-amber-400/15 border-amber-400 text-amber-300'
                    : 'bg-white/5 border-white/10 text-zinc-300 hover:bg-white/10'
                }`}
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>Dấu ngày: {adjustments.dateStamp ? 'Bật' : 'Tắt'}</span>
              </button>
            </div>
          </div>
        )}

        {activeTab === 'tune' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1 p-1 rounded-lg bg-white/6">
                <button
                  type="button"
                  onClick={() => setExpandedTune('basic')}
                  className={`min-h-[32px] px-3 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    expandedTune === 'basic'
                      ? 'bg-zinc-100 text-zinc-950'
                      : 'text-zinc-400 hover:text-zinc-100'
                  }`}
                >
                  Ánh sáng & Màu
                </button>
                <button
                  type="button"
                  onClick={() => setExpandedTune('analog')}
                  className={`min-h-[32px] px-3 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    expandedTune === 'analog'
                      ? 'bg-zinc-100 text-zinc-950'
                      : 'text-zinc-400 hover:text-zinc-100'
                  }`}
                >
                  Hiệu ứng phim
                </button>
              </div>

              <button
                type="button"
                disabled={!isAdjusted}
                onClick={() => onChangeAdjustments(DEFAULT_ADJUSTMENTS)}
                className="min-h-[34px] px-2.5 rounded-lg bg-white/8 hover:bg-white/14 text-xs text-zinc-200 flex items-center gap-1.5 disabled:opacity-35 whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Đặt lại</span>
              </button>
            </div>

            {expandedTune === 'basic' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <CompactSlider
                  label="Độ rực rỡ"
                  value={adjustments.saturation}
                  min={0}
                  max={200}
                  onChange={(v) => updateAdj('saturation', v)}
                />
                <CompactSlider
                  label="Độ tương phản"
                  value={adjustments.contrast}
                  min={50}
                  max={160}
                  onChange={(v) => updateAdj('contrast', v)}
                />
                <CompactSlider
                  label="Độ sáng"
                  value={adjustments.brightness}
                  min={60}
                  max={150}
                  onChange={(v) => updateAdj('brightness', v)}
                />
                <CompactSlider
                  label="Độ ấm"
                  value={adjustments.warmth}
                  min={-50}
                  max={50}
                  unit=""
                  signed
                  onChange={(v) => updateAdj('warmth', v)}
                />
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <CompactSlider
                  label="Nhiễu hạt phim"
                  value={adjustments.grain}
                  min={0}
                  max={100}
                  onChange={(v) => updateAdj('grain', v)}
                />
                <CompactSlider
                  label="Viền tối"
                  value={adjustments.vignette}
                  min={0}
                  max={100}
                  onChange={(v) => updateAdj('vignette', v)}
                />
                <CompactSlider
                  label="Ánh sáng rò"
                  value={adjustments.lightLeak}
                  min={0}
                  max={100}
                  onChange={(v) => updateAdj('lightLeak', v)}
                />
              </div>
            )}
          </div>
        )}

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
                className={`min-h-[48px] px-3 py-2.5 rounded-xl border text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                  savePrefs.autoSaveToGallery
                    ? 'bg-amber-400/12 border-amber-400/60 text-zinc-100'
                    : 'bg-white/5 border-white/8 text-zinc-300'
                }`}
              >
                <span className="flex items-center gap-2 text-xs font-medium min-w-0">
                  <HardDrive className="w-4 h-4 text-amber-400 shrink-0" />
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
                className={`min-h-[48px] px-3 py-2.5 rounded-xl border text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                  savePrefs.autoDownloadToDevice
                    ? 'bg-amber-400/12 border-amber-400/60 text-zinc-100'
                    : 'bg-white/5 border-white/8 text-zinc-300'
                }`}
              >
                <span className="flex items-center gap-2 text-xs font-medium min-w-0">
                  <Download className="w-4 h-4 text-zinc-200 shrink-0" />
                  <span className="truncate">Tự tải về máy</span>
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
                className={`min-h-[48px] px-3 py-2.5 rounded-xl border text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                  savePrefs.shutterSound
                    ? 'bg-amber-400/12 border-amber-400/60 text-zinc-100'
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
