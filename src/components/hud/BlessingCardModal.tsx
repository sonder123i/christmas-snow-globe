import { useEffect, useRef } from 'react';
import { Gift, Heart, X } from 'lucide-react';
import type { ThemePalette } from '../../config/themes';
import type { GiftConfig, LocalPhoto } from '../../types/gift';

interface BlessingCardModalProps {
  isOpen: boolean;
  config: GiftConfig;
  theme: ThemePalette;
  localPhotos: LocalPhoto[];
  selectedPhoto: LocalPhoto | null;
  onSelectPhoto: (photo: LocalPhoto | null) => void;
  onClose: () => void;
}

export function BlessingCardModal({
  isOpen,
  config,
  theme,
  localPhotos,
  selectedPhoto,
  onSelectPhoto,
  onClose,
}: BlessingCardModalProps) {
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen && !selectedPhoto) return;
    closeBtnRef.current?.focus();

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (selectedPhoto) onSelectPhoto(null);
        else onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, selectedPhoto, onClose, onSelectPhoto]);

  if (selectedPhoto) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="照片放大预览"
        className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
        onClick={() => onSelectPhoto(null)}
      >
        <div
          className="glass-panel max-w-lg w-full rounded-2xl p-4 flex flex-col gap-3"
          style={{ backgroundColor: theme.panelBg, borderColor: theme.borderSubtle }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium" style={{ color: theme.accentPrimary }}>
              回忆留念 · {selectedPhoto.name}
            </span>
            <button
              ref={closeBtnRef}
              type="button"
              onClick={() => onSelectPhoto(null)}
              aria-label="关闭照片"
              className="p-1.5 rounded-full hover:bg-white/10 cursor-pointer"
              style={{ color: theme.textPrimary }}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <img
            src={selectedPhoto.url}
            alt={selectedPhoto.name}
            className="w-full max-h-[65vh] object-contain rounded-xl bg-black/40"
          />
        </div>
      </div>
    );
  }

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="节日祝福贺卡"
      className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="glass-panel relative max-w-md w-full rounded-2xl p-6 sm:p-7 shadow-2xl"
        style={{
          backgroundColor: theme.panelBg,
          borderColor: theme.accentPrimary,
          color: theme.textPrimary,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          ref={closeBtnRef}
          type="button"
          onClick={onClose}
          aria-label="关闭祝福卡片"
          className="absolute top-4 right-4 p-2 rounded-full hover:bg-white/10 cursor-pointer transition-colors"
          style={{ color: theme.textMuted }}
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-2 mb-4">
          <div
            className="w-8 h-8 rounded-full flex items-center justify-center"
            style={{ backgroundColor: 'rgba(245, 201, 123, 0.16)', color: theme.accentPrimary }}
          >
            <Gift className="w-4 h-4" />
          </div>
          <span className="font-display text-sm tracking-widest uppercase" style={{ color: theme.accentPrimary }}>
            Winter Greeting Card
          </span>
        </div>

        <h2 className="font-serif-zh text-xl font-semibold mb-3" style={{ color: theme.accentPrimary }}>
          To {config.to}：
        </h2>

        <p
          className="font-serif-zh text-sm sm:text-base leading-relaxed whitespace-pre-wrap mb-5"
          style={{ color: theme.textPrimary }}
        >
          {config.msg}
        </p>

        {localPhotos.length > 0 && (
          <div className="mb-5">
            <p className="text-xs mb-2" style={{ color: theme.textMuted }}>
              本机相册记忆（点击查看大图）：
            </p>
            <div className="flex gap-2 overflow-x-auto pb-1 custom-scrollbar">
              {localPhotos.map((photo) => (
                <button
                  key={photo.id}
                  type="button"
                  onClick={() => onSelectPhoto(photo)}
                  className="shrink-0 w-16 h-16 rounded-lg overflow-hidden border cursor-pointer hover:scale-105 transition-transform"
                  style={{ borderColor: theme.borderSubtle }}
                >
                  <img src={photo.url} alt={photo.name} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          </div>
        )}

        <div
          className="pt-4 border-t flex items-center justify-between text-xs"
          style={{ borderColor: theme.borderSubtle, color: theme.textMuted }}
        >
          <span className="inline-flex items-center gap-1.5 font-serif-zh">
            <Heart className="w-3.5 h-3.5" style={{ color: theme.accentSecondary }} />
            来自 {config.from}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-full font-medium cursor-pointer transition-opacity hover:opacity-90"
            style={{
              backgroundColor: theme.accentPrimary,
              color: '#18121e',
            }}
          >
            收好祝福
          </button>
        </div>
      </div>
    </div>
  );
}
