import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, CheckCircle2, WifiOff } from 'lucide-react';
import {
  GalleryItemRecord,
  GalleryItemView,
  ManualAdjustments,
  SavePreferences,
} from './types/camera';
import { DEFAULT_ADJUSTMENTS } from './lib/filters';
import {
  canNativeShareFile,
  deleteMediaItem,
  deleteMediaItems,
  getAllMediaItems,
  saveMediaItem,
  shareOrSaveToAlbum,
  triggerBlobDownload,
} from './lib/galleryDb';
import { CameraStudio } from './components/CameraStudio';
import { GalleryView } from './components/GalleryView';
import { LightboxModal } from './components/LightboxModal';
import { useOnlineStatus } from './hooks/useOnlineStatus';

const PREFS_STORAGE_KEY = 'lumina_cam_save_prefs_v2';

function loadInitialSavePrefs(): SavePreferences {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SavePreferences>;
      return {
        autoSaveToGallery: parsed.autoSaveToGallery ?? true,
        autoDownloadToDevice: parsed.autoDownloadToDevice ?? true,
        shutterSound: parsed.shutterSound ?? true,
      };
    }
  } catch {
    // Ignore storage errors
  }
  return {
    autoSaveToGallery: true,
    autoDownloadToDevice: true,
    shutterSound: true,
  };
}

function hydrateRecord(record: GalleryItemRecord): GalleryItemView {
  const url = URL.createObjectURL(record.blob);
  const thumbnailUrl = record.thumbnailBlob
    ? URL.createObjectURL(record.thumbnailBlob)
    : record.type === 'photo'
      ? url
      : '';
  return { ...record, url, thumbnailUrl };
}

function revokeItemUrls(item: GalleryItemView): void {
  URL.revokeObjectURL(item.url);
  if (item.thumbnailUrl && item.thumbnailUrl !== item.url) {
    URL.revokeObjectURL(item.thumbnailUrl);
  }
}

export default function App() {
  const [galleryOpen, setGalleryOpen] = useState<boolean>(false);
  const [lutId, setLutId] = useState<string>('cinematic-v2-log');
  const [lutEnabled, setLutEnabled] = useState<boolean>(true);
  const [adjustments, setAdjustments] = useState<ManualAdjustments>(DEFAULT_ADJUSTMENTS);
  const [savePrefs, setSavePrefs] = useState<SavePreferences>(loadInitialSavePrefs);

  const [galleryItems, setGalleryItems] = useState<GalleryItemView[]>([]);
  const [galleryLoading, setGalleryLoading] = useState<boolean>(true);
  const [lightboxId, setLightboxId] = useState<string | null>(null);
  const [toast, setToast] = useState<{
    message: string;
    itemId?: string;
    record?: GalleryItemRecord;
  } | null>(null);
  const isOnline = useOnlineStatus();

  const itemsRef = useRef<GalleryItemView[]>([]);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    itemsRef.current = galleryItems;
  }, [galleryItems]);

  useEffect(() => {
    try {
      localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(savePrefs));
    } catch {
      // Ignore storage errors
    }
  }, [savePrefs]);

  useEffect(() => {
    let active = true;
    getAllMediaItems()
      .then((records) => {
        if (!active) return;
        setGalleryItems(records.map(hydrateRecord));
      })
      .catch(() => {
        if (active) setGalleryItems([]);
      })
      .finally(() => {
        if (active) setGalleryLoading(false);
      });

    return () => {
      active = false;
      itemsRef.current.forEach(revokeItemUrls);
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showToast = useCallback(
    (message: string, itemId?: string, record?: GalleryItemRecord) => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      setToast({ message, itemId, record });
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
      }, 3600);
    },
    []
  );

  const handleMediaCaptured = useCallback(
    async (record: GalleryItemRecord) => {
      const label = record.type === 'video' ? 'video' : 'ảnh';

      if (savePrefs.autoSaveToGallery) {
        try {
          await saveMediaItem(record);
          const view = hydrateRecord(record);
          setGalleryItems((prev) => [view, ...prev]);

          if (savePrefs.autoDownloadToDevice) {
            triggerBlobDownload(record.blob, record.filename);
            showToast(`Đã lưu ${label} vào Album máy`, record.id, record);
          } else {
            showToast(`Đã lưu ${label} vào thư viện`, record.id, record);
          }
        } catch {
          if (savePrefs.autoDownloadToDevice) {
            triggerBlobDownload(record.blob, record.filename);
            showToast(`Đã lưu ${label} vào Album máy`, undefined, record);
          } else {
            showToast(`Không thể lưu ${label}`);
          }
        }
      } else {
        triggerBlobDownload(record.blob, record.filename);
        showToast(`Đã lưu ${label} vào Album máy`, undefined, record);
      }
    },
    [savePrefs.autoDownloadToDevice, savePrefs.autoSaveToGallery, showToast]
  );

  const handleDownloadItem = useCallback((item: GalleryItemView) => {
    void shareOrSaveToAlbum(item.blob, item.filename, item.mimeType);
  }, []);

  const handleDeleteItem = useCallback(async (id: string) => {
    await deleteMediaItem(id);
    setGalleryItems((prev) => {
      const target = prev.find((i) => i.id === id);
      if (target) revokeItemUrls(target);
      return prev.filter((i) => i.id !== id);
    });
  }, []);

  const handleDeleteMultiple = useCallback(async (ids: string[]) => {
    await deleteMediaItems(ids);
    const idSet = new Set(ids);
    setGalleryItems((prev) => {
      prev.forEach((item) => {
        if (idSet.has(item.id)) revokeItemUrls(item);
      });
      return prev.filter((i) => !idSet.has(i.id));
    });
  }, []);

  const galleryTotalBytes = useMemo(
    () => galleryItems.reduce((sum, item) => sum + item.size, 0),
    [galleryItems]
  );

  return (
    <div className="h-dvh w-full bg-black text-[#F4F4F5] overflow-hidden relative">
      {/* Main Blackmagic-Style Full-Screen Camera */}
      <CameraStudio
        lutId={lutId}
        lutEnabled={lutEnabled}
        onSelectLut={setLutId}
        onToggleLutEnabled={setLutEnabled}
        adjustments={adjustments}
        onChangeAdjustments={setAdjustments}
        savePrefs={savePrefs}
        onChangeSavePrefs={setSavePrefs}
        latestItem={galleryItems[0] ?? null}
        galleryCount={galleryItems.length}
        galleryTotalBytes={galleryTotalBytes}
        onMediaCaptured={handleMediaCaptured}
        onOpenGallery={() => setGalleryOpen(true)}
      />

      {/* Full-Screen Media / Clips Library Overlay */}
      {galleryOpen && (
        <div className="fixed inset-0 z-40 flex flex-col bg-[#070708]">
          <div className="h-14 px-4 sm:px-6 border-b border-white/10 bg-[#0B0B0D] flex items-center justify-between gap-4 shrink-0">
            <button
              type="button"
              onClick={() => setGalleryOpen(false)}
              className="min-h-[40px] px-2 -ml-2 rounded-lg text-sm font-semibold text-zinc-100 hover:text-blue-400 flex items-center gap-2 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Quay lại Camera</span>
            </button>
            <span className="text-sm font-semibold text-zinc-300">Thư viện</span>
            <span className="text-xs font-mono tabular-nums text-zinc-400">
              {galleryItems.length} tệp
            </span>
          </div>

          <GalleryView
            items={galleryItems}
            isLoading={galleryLoading}
            onOpenCamera={() => setGalleryOpen(false)}
            onSelectItem={(item) => setLightboxId(item.id)}
            onDownloadItem={handleDownloadItem}
            onDeleteItem={handleDeleteItem}
            onDeleteMultiple={handleDeleteMultiple}
          />
        </div>
      )}

      {/* Fullscreen Lightbox Viewer */}
      <LightboxModal
        items={galleryItems}
        activeId={lightboxId}
        onClose={() => setLightboxId(null)}
        onNavigate={(id) => setLightboxId(id)}
        onDownload={handleDownloadItem}
        onDelete={handleDeleteItem}
      />

      {/* Non-intrusive Offline Mode Indicator */}
      {!isOnline && (
        <div className="fixed top-16 right-4 z-30 px-3 py-1.5 rounded-xl bg-amber-500/95 text-zinc-950 text-xs font-semibold flex items-center gap-1.5 shadow-lg">
          <WifiOff className="w-3.5 h-3.5 shrink-0" />
          <span>Chế độ ngoại tuyến</span>
        </div>
      )}

      {/* Brief Non-blocking Auto-Save Confirmation */}
      {toast && !galleryOpen && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-30 px-3.5 py-2 rounded-xl bg-black/88 backdrop-blur-md border border-white/15 shadow-2xl flex items-center gap-2.5 max-w-[92vw]">
          <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0" />
          <span className="text-xs text-zinc-100 whitespace-nowrap truncate">{toast.message}</span>
          {toast.record &&
            canNativeShareFile(toast.record.mimeType, toast.record.filename) && (
              <button
                type="button"
                onClick={() => {
                  if (toast.record) {
                    void shareOrSaveToAlbum(
                      toast.record.blob,
                      toast.record.filename,
                      toast.record.mimeType
                    );
                  }
                }}
                className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Chia sẻ
              </button>
            )}
          {toast.itemId && (
            <button
              type="button"
              onClick={() => {
                setLightboxId(toast.itemId ?? null);
                setToast(null);
              }}
              className="text-xs font-semibold text-blue-400 hover:text-blue-300 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Xem
            </button>
          )}
        </div>
      )}
    </div>
  );
}
