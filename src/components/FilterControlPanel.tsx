import React, { useState } from 'react';
import { RotateCcw, Calendar, HardDrive, Download, Volume2, Check } from 'lucide-react';
import {
  ColorModeId,
  ManualAdjustments,
  SavePreferences,
  VintageFilterId,
} from '../types/camera';
import { COLOR_MODES, DEFAULT_ADJUSTMENTS, VINTAGE_FILTERS } from '../lib/filters';
import { formatFileSize } from '../lib/galleryDb';

type ControlTab = 'color' | 'vintage' | 'tune' | 'storage';

interface FilterControlPanelProps {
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

interface SliderRowProps {
  label: string;
  value: number;
  min: number;
  max: number;
  unit?: string;
  signed?: boolean;
  onChange: (value: number) => void;
}

function SliderRow({
  label,
  value,
  min,
  max,
  unit = '%',
  signed = false,
  onChange,
}: SliderRowProps) {
  const displayValue = signed && value > 0 ? `+${value}${unit}` : `${value}${unit}`;
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs">
        <span className="text-zinc-300 font-medium">{label}</span>
        <span className="font-mono tabular-nums text-zinc-400">{displayValue}</span>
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

export const FilterControlPanel: React.FC<FilterControlPanelProps> = ({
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
  const [activeTab, setActiveTab] = useState<ControlTab>('color');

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

  const tabs: { id: ControlTab; label: string }[] = [
    { id: 'color', label: 'Màu sắc' },
    { id: 'vintage', label: 'Vintage' },
    { id: 'tune', label: 'Tinh chỉnh' },
    { id: 'storage', label: 'Lưu trữ' },
  ];

  return (
    <aside className="flex flex-col bg-[#111114] border-t lg:border-t-0 lg:border-l border-white/10 lg:w-[376px] xl:w-[400px] shrink-0 lg:h-full overflow-hidden">
      {/* Studio Tab Bar */}
      <div className="px-4 pt-3 pb-0 border-b border-white/10 shrink-0">
        <div className="grid grid-cols-4 gap-1" role="tablist" aria-label="Bảng điều khiển màu sắc và bộ lọc">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[42px] px-2 pb-2.5 text-[13px] font-medium whitespace-nowrap transition-colors relative cursor-pointer ${
                  active ? 'text-amber-400' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {tab.label}
                {active && (
                  <span className="absolute left-2 right-2 bottom-0 h-[2px] bg-amber-400 rounded-full" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab Content Area */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
        {activeTab === 'color' && (
          <div className="space-y-5">
            <div className="flex items-baseline justify-between">
              <div>
                <h2 className="text-sm font-semibold text-zinc-100">Chế độ màu sắc</h2>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Tăng cường độ rực rỡ và chiều sâu ánh sáng theo thời gian thực
                </p>
              </div>
            </div>

            <div className="space-y-2">
              {COLOR_MODES.map((mode) => {
                const selected = colorModeId === mode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => onSelectColorMode(mode.id)}
                    className={`w-full min-h-[56px] px-3.5 py-3 rounded-xl text-left transition-all flex items-center justify-between gap-3 cursor-pointer border ${
                      selected
                        ? 'bg-amber-400/10 border-amber-400/60 text-zinc-100'
                        : 'bg-[#17171B] border-white/6 text-zinc-300 hover:border-white/20 hover:bg-[#1C1C22]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex flex-col w-2.5 h-9 rounded-sm overflow-hidden shrink-0">
                        <span className="flex-1" style={{ backgroundColor: mode.swatch[0] }} />
                        <span className="flex-1" style={{ backgroundColor: mode.swatch[1] }} />
                        <span className="flex-1" style={{ backgroundColor: mode.swatch[2] }} />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold leading-tight truncate">
                          {mode.name}
                        </div>
                        <div className="text-xs text-zinc-400 mt-1 truncate">{mode.subtitle}</div>
                      </div>
                    </div>
                    {selected && <Check className="w-4 h-4 text-amber-400 shrink-0" />}
                  </button>
                );
              })}
            </div>

            <div className="pt-4 border-t border-white/10 space-y-4">
              <div className="text-xs font-semibold text-zinc-300">Điều chỉnh nhanh độ sống động</div>
              <SliderRow
                label="Độ rực rỡ màu"
                value={adjustments.saturation}
                min={0}
                max={200}
                onChange={(v) => updateAdj('saturation', v)}
              />
              <SliderRow
                label="Độ tương phản"
                value={adjustments.contrast}
                min={50}
                max={160}
                onChange={(v) => updateAdj('contrast', v)}
              />
              <SliderRow
                label="Nhiệt độ màu"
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
          <div className="space-y-5">
            <div>
              <h2 className="text-sm font-semibold text-zinc-100">Bộ lọc phim Vintage</h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                Mô phỏng màu phim cổ điển, hạt bạc, viền tối và rò sáng
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {VINTAGE_FILTERS.map((filter) => {
                const selected = vintageFilterId === filter.id;
                return (
                  <button
                    key={filter.id}
                    type="button"
                    onClick={() => onSelectVintageFilter(filter.id)}
                    className={`p-3 rounded-xl text-left transition-all cursor-pointer border flex flex-col justify-between min-h-[92px] ${
                      selected
                        ? 'bg-amber-400/10 border-amber-400/65 text-zinc-100'
                        : 'bg-[#17171B] border-white/6 text-zinc-300 hover:border-white/20 hover:bg-[#1C1C22]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 w-full">
                      <div className="flex items-center gap-0.5 h-2.5 w-10 rounded-xs overflow-hidden shrink-0">
                        <span className="flex-1 h-full" style={{ backgroundColor: filter.swatch[0] }} />
                        <span className="flex-1 h-full" style={{ backgroundColor: filter.swatch[1] }} />
                        <span className="flex-1 h-full" style={{ backgroundColor: filter.swatch[2] }} />
                      </div>
                      <span className="text-[11px] font-mono text-zinc-400 whitespace-nowrap">
                        {filter.filmCode}
                      </span>
                    </div>

                    <div className="mt-3">
                      <div className="text-[13px] font-semibold leading-snug truncate">
                        {filter.name}
                      </div>
                      <div className="text-[11px] text-zinc-400 leading-snug mt-0.5 line-clamp-2">
                        {filter.description}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="pt-4 border-t border-white/10 space-y-4">
              <SliderRow
                label="Cường độ bộ lọc Vintage"
                value={adjustments.filterIntensity}
                min={0}
                max={100}
                onChange={(v) => updateAdj('filterIntensity', v)}
              />

              <button
                type="button"
                onClick={() => updateAdj('dateStamp', !adjustments.dateStamp)}
                className={`w-full min-h-[48px] px-3.5 py-2.5 rounded-xl border flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                  adjustments.dateStamp
                    ? 'bg-amber-400/10 border-amber-400/50 text-amber-200'
                    : 'bg-[#17171B] border-white/8 text-zinc-300 hover:border-white/20'
                }`}
              >
                <span className="flex items-center gap-2.5 text-xs font-medium">
                  <Calendar className="w-4 h-4 shrink-0" />
                  <span>In dấu ngày máy phim (&apos;26 12 12)</span>
                </span>
                <span className="text-xs font-mono tabular-nums">
                  {adjustments.dateStamp ? 'Bật' : 'Tắt'}
                </span>
              </button>
            </div>
          </div>
        )}

        {activeTab === 'tune' && (
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-zinc-100">Tinh chỉnh thủ công</h2>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Tùy biến sắc độ và chất liệu phim cho cả ảnh & video
                </p>
              </div>
              <button
                type="button"
                onClick={() => onChangeAdjustments(DEFAULT_ADJUSTMENTS)}
                disabled={!isAdjusted}
                className="min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 bg-white/6 hover:bg-white/12 text-zinc-200 disabled:opacity-35 disabled:pointer-events-none transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Đặt lại</span>
              </button>
            </div>

            <div className="space-y-4">
              <SliderRow
                label="Độ rực rỡ (Saturation)"
                value={adjustments.saturation}
                min={0}
                max={200}
                onChange={(v) => updateAdj('saturation', v)}
              />
              <SliderRow
                label="Độ tương phản (Contrast)"
                value={adjustments.contrast}
                min={50}
                max={160}
                onChange={(v) => updateAdj('contrast', v)}
              />
              <SliderRow
                label="Độ sáng (Exposure)"
                value={adjustments.brightness}
                min={60}
                max={150}
                onChange={(v) => updateAdj('brightness', v)}
              />
              <SliderRow
                label="Độ ấm (Warmth)"
                value={adjustments.warmth}
                min={-50}
                max={50}
                unit=""
                signed
                onChange={(v) => updateAdj('warmth', v)}
              />
            </div>

            <div className="pt-4 border-t border-white/10 space-y-4">
              <div className="text-xs font-semibold text-zinc-300">Hiệu ứng phim analog</div>
              <SliderRow
                label="Nhiễu hạt phim (Grain)"
                value={adjustments.grain}
                min={0}
                max={100}
                onChange={(v) => updateAdj('grain', v)}
              />
              <SliderRow
                label="Viền tối ống kính (Vignette)"
                value={adjustments.vignette}
                min={0}
                max={100}
                onChange={(v) => updateAdj('vignette', v)}
              />
              <SliderRow
                label="Ánh sáng rò (Light Leak)"
                value={adjustments.lightLeak}
                min={0}
                max={100}
                onChange={(v) => updateAdj('lightLeak', v)}
              />
            </div>
          </div>
        )}

        {activeTab === 'storage' && (
          <div className="space-y-5">
            <div>
              <h2 className="text-sm font-semibold text-zinc-100">Tự động lưu & cài đặt</h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                Quản lý cách lưu ảnh chụp và video quay vào thư viện
              </p>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() =>
                  onChangeSavePrefs({
                    ...savePrefs,
                    autoSaveToGallery: !savePrefs.autoSaveToGallery,
                  })
                }
                className="w-full min-h-[60px] p-3.5 rounded-xl bg-[#17171B] border border-white/8 hover:border-white/20 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
              >
                <div className="flex items-start gap-3">
                  <HardDrive className="w-4 h-4 text-amber-400 mt-0.5 shrink-0" />
                  <div>
                    <div className="text-sm font-medium text-zinc-100">
                      Tự động lưu vào thư viện
                    </div>
                    <div className="text-xs text-zinc-400 mt-0.5">
                      Lưu ngay ảnh và video vào thư viện ứng dụng sau mỗi lần chụp/quay
                    </div>
                  </div>
                </div>
                <span
                  className={`text-xs font-semibold whitespace-nowrap shrink-0 ${
                    savePrefs.autoSaveToGallery ? 'text-amber-400' : 'text-zinc-500'
                  }`}
                >
                  {savePrefs.autoSaveToGallery ? 'Đang bật' : 'Đã tắt'}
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
                className="w-full min-h-[60px] p-3.5 rounded-xl bg-[#17171B] border border-white/8 hover:border-white/20 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
              >
                <div className="flex items-start gap-3">
                  <Download className="w-4 h-4 text-zinc-300 mt-0.5 shrink-0" />
                  <div>
                    <div className="text-sm font-medium text-zinc-100">
                      Tự động tải về thiết bị
                    </div>
                    <div className="text-xs text-zinc-400 mt-0.5">
                      Tải trực tiếp tệp ảnh/video xuống thư mục tải về của máy
                    </div>
                  </div>
                </div>
                <span
                  className={`text-xs font-semibold whitespace-nowrap shrink-0 ${
                    savePrefs.autoDownloadToDevice ? 'text-amber-400' : 'text-zinc-500'
                  }`}
                >
                  {savePrefs.autoDownloadToDevice ? 'Đang bật' : 'Đã tắt'}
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
                className="w-full min-h-[56px] p-3.5 rounded-xl bg-[#17171B] border border-white/8 hover:border-white/20 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
              >
                <div className="flex items-start gap-3">
                  <Volume2 className="w-4 h-4 text-zinc-300 mt-0.5 shrink-0" />
                  <div>
                    <div className="text-sm font-medium text-zinc-100">Âm thanh màn trập</div>
                    <div className="text-xs text-zinc-400 mt-0.5">
                      Phát tiếng tách màn trập và tín hiệu bắt đầu/kết thúc quay
                    </div>
                  </div>
                </div>
                <span
                  className={`text-xs font-semibold whitespace-nowrap shrink-0 ${
                    savePrefs.shutterSound ? 'text-amber-400' : 'text-zinc-500'
                  }`}
                >
                  {savePrefs.shutterSound ? 'Đang bật' : 'Đã tắt'}
                </span>
              </button>
            </div>

            <div className="pt-4 border-t border-white/10">
              <div className="text-xs text-zinc-400 flex items-center justify-between">
                <span>Dung lượng thư viện đã lưu</span>
                <span className="font-mono tabular-nums text-zinc-200">
                  {galleryCount} tệp · {formatFileSize(galleryTotalBytes)}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
