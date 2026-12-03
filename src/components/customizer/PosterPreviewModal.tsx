import { useEffect, useRef } from 'react';
import { Download, X } from 'lucide-react';
import type { ThemePalette } from '../../config/themes';

interface PosterPreviewModalProps {
  posterDataUrl: string | null;
  theme: ThemePalette;
  onClose: () => void;
}

export function PosterPreviewModal({ posterDataUrl, theme, onClose }: PosterPreviewModalProps) {
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!posterDataUrl) return;
    closeBtnRef.current?.focus();
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [posterDataUrl, onClose]);

  if (!posterDataUrl) return null;

  const handleDownload = () => {
    const link = document.createElement('a');
    link.href = posterDataUrl;
    link.download = `christmas-tree-poster-${Date.now()}.png`;
    link.click();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="纪念海报预览"
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="glass-panel max-w-md w-full rounded-2xl p-4 sm:p-5 flex flex-col gap-4"
        style={{ backgroundColor: theme.panelBg, borderColor: theme.borderSubtle }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold" style={{ color: theme.accentPrimary }}>
            圣诞纪念海报（含专属分享二维码）
          </h3>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="关闭海报预览"
            className="p-1.5 rounded-full hover:bg-white/10 cursor-pointer"
            style={{ color: theme.textPrimary }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="rounded-xl overflow-hidden bg-black/40 border" style={{ borderColor: theme.borderSubtle }}>
          <img
            src={posterDataUrl}
            alt="璀璨圣诞树纪念海报"
            className="w-full max-h-[62vh] object-contain mx-auto"
          />
        </div>

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs border cursor-pointer hover:bg-white/5"
            style={{ borderColor: theme.borderSubtle, color: theme.textPrimary }}
          >
            关闭
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            style={{ backgroundColor: theme.accentPrimary, color: '#18121e' }}
          >
            <Download className="w-3.5 h-3.5" />
            <span>保存海报图片</span>
          </button>
        </div>
      </div>
    </div>
  );
}
