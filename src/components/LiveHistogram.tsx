import { forwardRef, useImperativeHandle, useRef } from 'react';
import { HistogramData } from '../types/camera';

export interface LiveHistogramHandle {
  draw: (data: HistogramData) => void;
}

/**
 * Compact Blackmagic-style live RGB histogram rendered imperatively on canvas
 * (zero React re-renders so the camera stays 100% smooth and freeze-free on mobile).
 */
export const LiveHistogram = forwardRef<LiveHistogramHandle>(function LiveHistogram(_props, ref) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useImperativeHandle(
    ref,
    () => ({
      draw(data: HistogramData) {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const w = canvas.width;
        const h = canvas.height;
        ctx.clearRect(0, 0, w, h);

        // Subtle cinema reference grid lines
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
        ctx.lineWidth = 1;
        for (let i = 1; i < 4; i++) {
          const x = (w / 4) * i;
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, h);
          ctx.stroke();
        }

        const drawChannel = (bins: Uint16Array, fill: string, stroke: string) => {
          const len = bins.length;
          const step = w / (len - 1);
          ctx.beginPath();
          ctx.moveTo(0, h);
          for (let i = 0; i < len; i++) {
            const norm = Math.min(1, bins[i] / Math.max(1, data.maxVal));
            const y = h - norm * (h - 4);
            ctx.lineTo(i * step, y);
          }
          ctx.lineTo(w, h);
          ctx.closePath();
          ctx.fillStyle = fill;
          ctx.fill();
          ctx.strokeStyle = stroke;
          ctx.lineWidth = 1;
          ctx.stroke();
        };

        ctx.globalCompositeOperation = 'screen';
        drawChannel(data.r, 'rgba(239, 68, 68, 0.42)', 'rgba(248, 113, 113, 0.8)');
        drawChannel(data.g, 'rgba(34, 197, 94, 0.42)', 'rgba(74, 222, 128, 0.8)');
        drawChannel(data.b, 'rgba(59, 130, 246, 0.45)', 'rgba(96, 165, 250, 0.85)');
        ctx.globalCompositeOperation = 'source-over';
      },
    }),
    []
  );

  return (
    <div
      className="rounded-lg bg-black/40 backdrop-blur-sm border border-white/12 p-1.5 w-[104px] sm:w-[120px]"
      aria-label="Biểu đồ ánh sáng RGB trực tiếp"
    >
      <canvas ref={canvasRef} width={112} height={40} className="w-full h-[34px] sm:h-[38px] block" />
    </div>
  );
});
