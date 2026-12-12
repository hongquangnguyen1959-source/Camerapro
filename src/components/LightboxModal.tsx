import React, { useEffect } from 'react';
import { X, Download, Trash2, ChevronLeft, ChevronRight } from 'lucide-react';
import { GalleryItemView } from '../types/camera';
import { formatDuration, formatFileSize, formatTimestamp } from '../lib/galleryDb';

interface LightboxModalProps {
  items: GalleryItemView[];
  activeId: string | null;
  onClose: () => void;
  onNavigate: (nextId: string) => void;
  onDownload: (item: GalleryItemView) => void;
  onDelete: (id: string) => Promise<void>;
}

export const LightboxModal: React.FC<LightboxModalProps> = ({
  items,
  activeId,
  onClose,
  onNavigate,
  onDownload,
  onDelete,
}) => {
  const currentIndex = activeId ? items.findIndex((i) => i.id === activeId) : -1;
  const item = currentIndex >= 0 ? items[currentIndex] : null;

  useEffect(() => {
    if (!item) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft' && currentIndex > 0) {
        onNavigate(items[currentIndex - 1].id);
      } else if (e.key === 'ArrowRight' && currentIndex < items.length - 1) {
        onNavigate(items[currentIndex + 1].id);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [currentIndex, item, items, onClose, onNavigate]);

  if (!item) return null;

  const hasPrev = currentIndex > 0;
  const hasNext = currentIndex < items.length - 1;

  const handleDeleteCurrent = async () => {
    const nextItem = items[currentIndex + 1] ?? items[currentIndex - 1] ?? null;
    await onDelete(item.id);
    if (nextItem) {
      onNavigate(nextItem.id);
    } else {
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/95 backdrop-blur-md flex flex-col"
      role="dialog"
      aria-modal="true"
      aria-label="Xem chi tiết ảnh hoặc video"
    >
      {/* Top Lightbox Header */}
      <div className="px-4 sm:px-6 py-4 border-b border-white/10 flex items-center justify-between gap-4 shrink-0">
        <div className="min-w-0">
          <div className="text-sm font-semibold text-zinc-100 truncate">{item.filename}</div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400 mt-0.5 font-mono tabular-nums">
            <span>{item.colorModeName}</span>
            {item.vintageFilterName !== 'Không bộ lọc' && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-amber-300">{item.vintageFilterName}</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span>
              {item.width}×{item.height}
            </span>
            <span aria-hidden="true">·</span>
            <span>{formatFileSize(item.size)}</span>
            {item.type === 'video' && item.durationSec !== undefined && (
              <>
                <span aria-hidden="true">·</span>
                <span>{formatDuration(item.durationSec)}</span>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onDownload(item)}
            className="min-h-[40px] px-4 rounded-lg bg-amber-400 hover:bg-amber-300 text-zinc-950 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Tải về máy</span>
          </button>
          <button
            type="button"
            onClick={handleDeleteCurrent}
            className="min-h-[40px] min-w-[40px] px-3 rounded-lg bg-white/8 hover:bg-rose-600/80 text-zinc-200 hover:text-white text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
            title="Xóa"
            aria-label="Xóa tệp này"
          >
            <Trash2 className="w-4 h-4" />
            <span className="hidden sm:inline">Xóa</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] rounded-lg bg-white/8 hover:bg-white/16 text-zinc-100 flex items-center justify-center transition-colors cursor-pointer"
            aria-label="Đóng trình xem"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Main Media Stage */}
      <div className="flex-1 relative flex items-center justify-center p-4 sm:p-8 overflow-hidden">
        {hasPrev && (
          <button
            type="button"
            onClick={() => onNavigate(items[currentIndex - 1].id)}
            className="absolute left-3 sm:left-6 z-10 w-11 h-11 rounded-full bg-black/70 hover:bg-black/90 border border-white/15 text-white flex items-center justify-center transition-colors cursor-pointer"
            aria-label="Mục trước"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}

        {item.type === 'photo' ? (
          <img
            src={item.url}
            alt={item.filename}
            referrerPolicy="no-referrer"
            className="max-w-full max-h-full object-contain rounded-xl shadow-2xl"
          />
        ) : (
          <video
            key={item.id}
            src={item.url}
            controls
            autoPlay
            playsInline
            className="max-w-full max-h-full rounded-xl shadow-2xl bg-black"
          />
        )}

        {hasNext && (
          <button
            type="button"
            onClick={() => onNavigate(items[currentIndex + 1].id)}
            className="absolute right-3 sm:right-6 z-10 w-11 h-11 rounded-full bg-black/70 hover:bg-black/90 border border-white/15 text-white flex items-center justify-center transition-colors cursor-pointer"
            aria-label="Mục tiếp theo"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Bottom Timestamp & Index Strip */}
      <div className="px-4 sm:px-6 py-3 border-t border-white/10 flex items-center justify-between text-xs text-zinc-400 font-mono tabular-nums shrink-0">
        <span>{formatTimestamp(item.createdAt)}</span>
        <span>
          {currentIndex + 1} / {items.length}
        </span>
      </div>
    </div>
  );
};
