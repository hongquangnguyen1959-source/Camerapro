import React, { useMemo, useState } from 'react';
import {
  Camera,
  Download,
  Trash2,
  Play,
  CheckSquare,
  Square,
  FolderOpen,
} from 'lucide-react';
import { GalleryItemView } from '../types/camera';
import { formatDuration, formatFileSize, formatTimestamp } from '../lib/galleryDb';

type MediaFilter = 'all' | 'photo' | 'video';

interface GalleryViewProps {
  items: GalleryItemView[];
  isLoading: boolean;
  onOpenCamera: () => void;
  onSelectItem: (item: GalleryItemView) => void;
  onDownloadItem: (item: GalleryItemView) => void;
  onDeleteItem: (id: string) => Promise<void>;
  onDeleteMultiple: (ids: string[]) => Promise<void>;
}

export const GalleryView: React.FC<GalleryViewProps> = ({
  items,
  isLoading,
  onOpenCamera,
  onSelectItem,
  onDownloadItem,
  onDeleteItem,
  onDeleteMultiple,
}) => {
  const [filter, setFilter] = useState<MediaFilter>('all');
  const [selectMode, setSelectMode] = useState<boolean>(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const photoCount = useMemo(() => items.filter((i) => i.type === 'photo').length, [items]);
  const videoCount = useMemo(() => items.filter((i) => i.type === 'video').length, [items]);
  const totalBytes = useMemo(() => items.reduce((acc, i) => acc + i.size, 0), [items]);

  const filteredItems = useMemo(() => {
    if (filter === 'all') return items;
    return items.filter((item) => item.type === filter);
  }, [filter, items]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleBatchDownload = () => {
    const chosen = items.filter((i) => selectedIds.has(i.id));
    chosen.forEach((item, idx) => {
      window.setTimeout(() => onDownloadItem(item), idx * 180);
    });
  };

  const handleBatchDelete = async () => {
    if (selectedIds.size === 0) return;
    await onDeleteMultiple(Array.from(selectedIds));
    setSelectedIds(new Set());
    setSelectMode(false);
  };

  return (
    <main className="flex-1 overflow-y-auto bg-[#070708]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* Header Row */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-white/10">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-100">
              Thư viện ảnh & video
            </h1>
            <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400 mt-1.5 font-mono tabular-nums">
              <span>{items.length} tệp đã lưu</span>
              <span aria-hidden="true">·</span>
              <span>{photoCount} ảnh</span>
              <span aria-hidden="true">·</span>
              <span>{videoCount} video</span>
              <span aria-hidden="true">·</span>
              <span>{formatFileSize(totalBytes)}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Segmented Media Filter */}
            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#141418]">
              {(
                [
                  { id: 'all', label: 'Tất cả' },
                  { id: 'photo', label: 'Ảnh chụp' },
                  { id: 'video', label: 'Video' },
                ] as { id: MediaFilter; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`min-h-[36px] px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    filter === tab.id
                      ? 'bg-zinc-100 text-zinc-950'
                      : 'text-zinc-400 hover:text-zinc-100'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {items.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSelectMode((s) => !s);
                  setSelectedIds(new Set());
                }}
                className={`min-h-[40px] px-3.5 rounded-lg text-xs font-medium border whitespace-nowrap transition-colors cursor-pointer ${
                  selectMode
                    ? 'bg-amber-400/15 border-amber-400/50 text-amber-300'
                    : 'bg-[#141418] border-white/10 text-zinc-300 hover:border-white/25'
                }`}
              >
                {selectMode ? 'Hủy chọn' : 'Chọn nhiều'}
              </button>
            )}
          </div>
        </div>

        {/* Batch Action Bar */}
        {selectMode && (
          <div className="px-4 py-3 rounded-xl bg-[#131317] border border-white/10 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 text-xs text-zinc-300">
              <span className="font-mono tabular-nums font-semibold text-amber-400">
                Đã chọn {selectedIds.size}
              </span>
              <button
                type="button"
                onClick={() => {
                  if (selectedIds.size === filteredItems.length) {
                    setSelectedIds(new Set());
                  } else {
                    setSelectedIds(new Set(filteredItems.map((i) => i.id)));
                  }
                }}
                className="text-zinc-400 hover:text-zinc-100 underline underline-offset-4 cursor-pointer"
              >
                {selectedIds.size === filteredItems.length ? 'Bỏ chọn tất cả' : 'Chọn tất cả'}
              </button>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={selectedIds.size === 0}
                onClick={handleBatchDownload}
                className="min-h-[38px] px-3.5 rounded-lg bg-zinc-100 text-zinc-950 text-xs font-semibold flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Tải xuống</span>
              </button>
              <button
                type="button"
                disabled={selectedIds.size === 0}
                onClick={handleBatchDelete}
                className="min-h-[38px] px-3.5 rounded-lg bg-rose-600/90 hover:bg-rose-600 text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Xóa mục đã chọn</span>
              </button>
            </div>
          </div>
        )}

        {/* Content Grid */}
        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[0, 1, 2].map((n) => (
              <div
                key={n}
                className="aspect-[4/3] rounded-2xl bg-[#131317] border border-white/6 animate-pulse"
              />
            ))}
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="py-20 px-6 text-center rounded-2xl border border-white/8 bg-[#0E0E11] flex flex-col items-center justify-center max-w-xl mx-auto">
            <div className="w-12 h-12 rounded-2xl bg-[#17171C] border border-white/10 flex items-center justify-center mb-4">
              <FolderOpen className="w-6 h-6 text-zinc-400" />
            </div>
            <h2 className="text-lg font-semibold text-zinc-100">
              {items.length === 0 ? 'Chưa có ảnh hoặc video nào' : 'Không có mục phù hợp'}
            </h2>
            <p className="text-sm text-zinc-400 mt-1.5 max-w-sm leading-relaxed">
              {items.length === 0
                ? 'Mọi bức ảnh chụp và đoạn video bạn quay sẽ được tự động lưu ngay vào thư viện này.'
                : 'Hãy chuyển bộ lọc hiển thị hoặc quay lại máy ảnh để tạo thêm khoảnh khắc mới.'}
            </p>
            <button
              type="button"
              onClick={onOpenCamera}
              className="mt-6 min-h-[44px] px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-zinc-950 text-sm font-semibold flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Camera className="w-4 h-4" />
              <span>Mở máy ảnh ngay</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredItems.map((item) => {
              const isSelected = selectedIds.has(item.id);
              return (
                <article
                  key={item.id}
                  className={`group rounded-2xl overflow-hidden bg-[#121216] border transition-colors ${
                    isSelected
                      ? 'border-amber-400'
                      : 'border-white/8 hover:border-white/20'
                  }`}
                >
                  {/* Visual Media Surface */}
                  <div
                    onClick={() => (selectMode ? toggleSelect(item.id) : onSelectItem(item))}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        if (selectMode) {
                          toggleSelect(item.id);
                        } else {
                          onSelectItem(item);
                        }
                      }
                    }}
                    className="relative aspect-[4/3] bg-black overflow-hidden cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400"
                  >
                    {item.type === 'photo' ? (
                      <img
                        src={item.url}
                        alt={item.filename}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <>
                        {item.thumbnailUrl ? (
                          <img
                            src={item.thumbnailUrl}
                            alt={item.filename}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                          />
                        ) : (
                          <video
                            src={item.url}
                            muted
                            playsInline
                            preload="metadata"
                            className="w-full h-full object-cover"
                          />
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent flex items-center justify-center">
                          <span className="w-11 h-11 rounded-full bg-black/65 border border-white/30 flex items-center justify-center">
                            <Play className="w-5 h-5 text-white fill-white ml-0.5" />
                          </span>
                        </div>
                        <div className="absolute bottom-2.5 right-3 text-xs font-mono tabular-nums text-white drop-shadow">
                          Video · {formatDuration(item.durationSec)}
                        </div>
                      </>
                    )}

                    {/* Multi-select checkbox overlay */}
                    {selectMode && (
                      <div className="absolute top-3 left-3 text-amber-400 drop-shadow">
                        {isSelected ? (
                          <CheckSquare className="w-5 h-5 fill-zinc-950" />
                        ) : (
                          <Square className="w-5 h-5 text-white/80" />
                        )}
                      </div>
                    )}
                  </div>

                  {/* Clean Unboxed Metadata & Action Row */}
                  <div className="p-4 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-zinc-100 truncate">
                        {item.vintageFilterName !== 'Không bộ lọc'
                          ? `${item.vintageFilterName} · ${item.colorModeName}`
                          : item.colorModeName}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-zinc-400 mt-1 font-mono tabular-nums">
                        <span>{item.type === 'video' ? 'Video' : 'Ảnh'}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {item.width}×{item.height}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{formatFileSize(item.size)}</span>
                      </div>
                      <div className="text-xs text-zinc-500 mt-1 font-mono tabular-nums">
                        {formatTimestamp(item.createdAt)}
                      </div>
                    </div>

                    {!selectMode && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => onDownloadItem(item)}
                          className="min-h-[40px] min-w-[40px] rounded-lg bg-white/5 hover:bg-white/12 text-zinc-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                          title="Tải về máy"
                          aria-label="Tải về máy"
                        >
                          <Download className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteItem(item.id)}
                          className="min-h-[40px] min-w-[40px] rounded-lg bg-white/5 hover:bg-rose-500/20 text-zinc-400 hover:text-rose-400 flex items-center justify-center transition-colors cursor-pointer"
                          title="Xóa khỏi thư viện"
                          aria-label="Xóa khỏi thư viện"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
};
