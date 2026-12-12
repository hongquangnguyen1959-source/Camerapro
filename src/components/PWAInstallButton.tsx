import React, { useState } from 'react';
import { Download, Share, PlusSquare, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'hud' | 'settings';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'hud' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  // Suppress install UI once running as an installed standalone phone app
  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  // In the compact top HUD, show when Chromium install prompt is ready OR on iOS Safari
  if (variant === 'hud' && !isInstallable && !isIOS) {
    return null;
  }

  return (
    <>
      {variant === 'hud' ? (
        <button
          type="button"
          onClick={handleClick}
          className="min-h-[40px] px-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-zinc-950 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer shadow-lg"
          title="Cài đặt Lumina Cam về màn hình chính điện thoại"
        >
          <Download className="w-3.5 h-3.5 shrink-0" />
          <span>Tải app</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/50 text-amber-200 flex items-center justify-between gap-3 transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2.5 text-xs font-semibold">
            <Smartphone className="w-4 h-4 text-amber-400 shrink-0" />
            <span>Cài đặt app về màn hình chính điện thoại</span>
          </span>
          <span className="text-xs font-semibold text-amber-400 whitespace-nowrap shrink-0">
            {isInstallable ? 'Cài ngay' : 'Hướng dẫn'}
          </span>
        </button>
      )}

      {showGuide && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Hướng dẫn tải ứng dụng về điện thoại"
        >
          <div className="w-full max-w-sm rounded-2xl bg-[#121216] border border-white/12 p-5 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-zinc-100">
                  Cài đặt Lumina Cam về điện thoại
                </h3>
                <p className="text-xs text-zinc-400 mt-1">
                  Mở toàn màn hình không thanh trình duyệt, dùng ngay như app camera gốc
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="min-h-[36px] min-w-[36px] rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 flex items-center justify-center cursor-pointer"
                aria-label="Đóng hướng dẫn"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-3 text-xs text-zinc-200">
                <li className="flex items-start gap-2.5">
                  <span className="font-mono text-amber-400 font-semibold">01.</span>
                  <span className="leading-relaxed">
                    Mở trang này bằng trình duyệt <strong>Safari</strong>, sau đó bấm biểu tượng{' '}
                    <strong className="inline-flex items-center gap-1 text-amber-300">
                      <Share className="w-3.5 h-3.5" /> Chia sẻ
                    </strong>{' '}
                    ở cạnh dưới màn hình.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono text-amber-400 font-semibold">02.</span>
                  <span className="leading-relaxed">
                    Cuộn xuống và chọn{' '}
                    <strong className="inline-flex items-center gap-1 text-amber-300">
                      <PlusSquare className="w-3.5 h-3.5" /> Thêm vào MH chính
                    </strong>{' '}
                    (Add to Home Screen).
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono text-amber-400 font-semibold">03.</span>
                  <span className="leading-relaxed">
                    Bấm <strong>Thêm</strong> ở góc phải trên để tạo biểu tượng Lumina Cam trên điện
                    thoại.
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="space-y-3 text-xs text-zinc-200">
                <li className="flex items-start gap-2.5">
                  <span className="font-mono text-amber-400 font-semibold">01.</span>
                  <span className="leading-relaxed">
                    Mở liên kết bằng trình duyệt <strong>Chrome</strong> trên điện thoại Android.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono text-amber-400 font-semibold">02.</span>
                  <span className="leading-relaxed">
                    Bấm menu <strong>⋮</strong> (góc phải trên) và chọn{' '}
                    <strong className="text-amber-300">Cài đặt ứng dụng</strong> hoặc{' '}
                    <strong className="text-amber-300">Thêm vào màn hình chính</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono text-amber-400 font-semibold">03.</span>
                  <span className="leading-relaxed">
                    Xác nhận <strong>Cài đặt</strong> để dùng Lumina Cam như ứng dụng camera độc lập.
                  </span>
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full min-h-[42px] rounded-xl bg-amber-400 hover:bg-amber-300 text-zinc-950 text-xs font-semibold transition-colors cursor-pointer"
            >
              Đã hiểu
            </button>
          </div>
        </div>
      )}
    </>
  );
};
