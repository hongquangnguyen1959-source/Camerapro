import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import {
  ColorModeId,
  GalleryItemRecord,
  GalleryItemView,
  ManualAdjustments,
  SavePreferences,
  VintageFilterId,
} from './types/camera';
import { DEFAULT_ADJUSTMENTS } from './lib/filters';
import {
  deleteMediaItem,
  deleteMediaItems,
  getAllMediaItems,
  saveMediaItem,
  triggerBlobDownload,
} from './lib/galleryDb';
import { CameraStudio } from './components/CameraStudio';
import { FilterControlPanel } from './components/FilterControlPanel';
import { GalleryView } from './components/GalleryView';
import { LightboxModal } from './components/LightboxModal';

type AppTab = 'camera' | 'gallery';

const PREFS_STORAGE_KEY = 'lumina_cam_save_prefs_v1';

function loadInitialSavePrefs(): SavePreferences {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SavePreferences>;
      return {
        autoSaveToGallery: parsed.autoSaveToGallery ?? true,
        autoDownloadToDevice: parsed.autoDownloadToDevice ?? false,
        shutterSound: parsed.shutterSound ?? true,
      };
    }
  } catch {
    // Ignore storage read errors
  }
  return {
    autoSaveToGallery: true,
    autoDownloadToDevice: false,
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
  const [activeTab, setActiveTab] = useState<AppTab>('camera');
  const [colorModeId, setColorModeId] = useState<ColorModeId>('vivid');
  const [vintageFilterId, setVintageFilterId] = useState<VintageFilterId>('none');
  const [adjustments, setAdjustments] = useState<ManualAdjustments>(DEFAULT_ADJUSTMENTS);
  const [savePrefs, setSavePrefs] = useState<SavePreferences>(loadInitialSavePrefs);

  const [galleryItems, setGalleryItems] = useState<GalleryItemView[]>([]);
  const [galleryLoading, setGalleryLoading] = useState<boolean>(true);
  const [lightboxId, setLightboxId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; itemId?: string } | null>(null);

  const itemsRef = useRef<GalleryItemView[]>([]);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    itemsRef.current = galleryItems;
  }, [galleryItems]);

  // Persist save preferences to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(savePrefs));
    } catch {
      // Ignore storage write errors
    }
  }, [savePrefs]);

  // Load saved gallery from IndexedDB on startup
  useEffect(() => {
    let active = true;
    getAllMediaItems()
      .then((records) => {
        if (!active) return;
        const views = records.map(hydrateRecord);
        setGalleryItems(views);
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

  const showToast = useCallback((message: string, itemId?: string) => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ message, itemId });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 3600);
  }, []);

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
            showToast(`Đã tự động lưu ${label} vào thư viện và tải về máy`, record.id);
          } else {
            showToast(`Đã tự động lưu ${label} vào thư viện`, record.id);
          }
        } catch {
          showToast(`Không thể lưu ${label} vào bộ nhớ trình duyệt`);
        }
      } else {
        triggerBlobDownload(record.blob, record.filename);
        showToast(`Đã tải ${label} về thiết bị`);
      }
    },
    [savePrefs.autoDownloadToDevice, savePrefs.autoSaveToGallery, showToast]
  );

  const handleDownloadItem = useCallback((item: GalleryItemView) => {
    triggerBlobDownload(item.blob, item.filename);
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
    <div className="h-dvh flex flex-col bg-[#070708] text-[#F4F4F5] overflow-hidden">
      {/* 3-Zone Top Bar Contract */}
      <header className="h-14 px-4 sm:px-6 border-b border-white/10 bg-[#0B0B0D] flex items-center justify-between gap-8 shrink-0">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => setActiveTab('camera')}
          className="text-base sm:text-lg font-bold tracking-tight text-zinc-100 whitespace-nowrap shrink-0 cursor-pointer"
        >
          Lumina Cam
        </button>

        {/* Zone 2: Clean Single-Line Navigation Links */}
        <nav className="flex items-center gap-6 text-sm font-medium" aria-label="Điều hướng chính">
          <button
            type="button"
            onClick={() => setActiveTab('camera')}
            className={`min-h-[40px] whitespace-nowrap shrink-0 transition-colors cursor-pointer relative flex items-center ${
              activeTab === 'camera'
                ? 'text-zinc-100'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <span>Máy ảnh</span>
            {activeTab === 'camera' && (
              <span className="absolute left-0 right-0 bottom-0 h-[2px] bg-amber-400 rounded-full" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('gallery')}
            className={`min-h-[40px] whitespace-nowrap shrink-0 transition-colors cursor-pointer relative flex items-center gap-1.5 ${
              activeTab === 'gallery'
                ? 'text-zinc-100'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <span>Thư viện</span>
            {galleryItems.length > 0 && (
              <span className="font-mono tabular-nums text-xs text-zinc-400">
                ({galleryItems.length})
              </span>
            )}
            {activeTab === 'gallery' && (
              <span className="absolute left-0 right-0 bottom-0 h-[2px] bg-amber-400 rounded-full" />
            )}
          </button>
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center shrink-0">
          {activeTab === 'camera' ? (
            <button
              type="button"
              onClick={() =>
                setSavePrefs((p) => ({ ...p, autoSaveToGallery: !p.autoSaveToGallery }))
              }
              className={`min-h-[38px] px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                savePrefs.autoSaveToGallery
                  ? 'bg-amber-400 text-zinc-950 hover:bg-amber-300'
                  : 'bg-white/10 text-zinc-200 hover:bg-white/16'
              }`}
            >
              {savePrefs.autoSaveToGallery ? 'Tự động lưu: Bật' : 'Tự động lưu: Tắt'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setActiveTab('camera')}
              className="min-h-[38px] px-4 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-zinc-950 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              Quay lại máy ảnh
            </button>
          )}
        </div>
      </header>

      {/* Active Workspace */}
      {activeTab === 'camera' ? (
        <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-y-auto lg:overflow-hidden">
          <CameraStudio
            colorModeId={colorModeId}
            vintageFilterId={vintageFilterId}
            adjustments={adjustments}
            savePrefs={savePrefs}
            latestItem={galleryItems[0] ?? null}
            onMediaCaptured={handleMediaCaptured}
            onOpenGallery={() => setActiveTab('gallery')}
            onOpenLatestLightbox={() => {
              if (galleryItems[0]) {
                setLightboxId(galleryItems[0].id);
              }
            }}
          />

          <FilterControlPanel
            colorModeId={colorModeId}
            onSelectColorMode={setColorModeId}
            vintageFilterId={vintageFilterId}
            onSelectVintageFilter={setVintageFilterId}
            adjustments={adjustments}
            onChangeAdjustments={setAdjustments}
            savePrefs={savePrefs}
            onChangeSavePrefs={setSavePrefs}
            galleryCount={galleryItems.length}
            galleryTotalBytes={galleryTotalBytes}
          />
        </div>
      ) : (
        <GalleryView
          items={galleryItems}
          isLoading={galleryLoading}
          onOpenCamera={() => setActiveTab('camera')}
          onSelectItem={(item) => setLightboxId(item.id)}
          onDownloadItem={handleDownloadItem}
          onDeleteItem={handleDeleteItem}
          onDeleteMultiple={handleDeleteMultiple}
        />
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

      {/* Non-blocking Auto-Save Confirmation Toast */}
      {toast && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 px-4 py-2.5 rounded-xl bg-[#18181D] border border-white/15 shadow-2xl flex items-center gap-3 max-w-[92vw]">
          <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0" />
          <span className="text-xs sm:text-sm text-zinc-100 truncate">{toast.message}</span>
          {toast.itemId && (
            <button
              type="button"
              onClick={() => {
                setLightboxId(toast.itemId ?? null);
                setToast(null);
              }}
              className="text-xs font-semibold text-amber-400 hover:text-amber-300 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Xem ngay
            </button>
          )}
        </div>
      )}
    </div>
  );
}
