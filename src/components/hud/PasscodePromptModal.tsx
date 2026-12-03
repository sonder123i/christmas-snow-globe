import { useEffect, useId, useRef, useState } from 'react';
import { KeyRound, Lock, ShieldCheck, X } from 'lucide-react';
import type { ThemePalette } from '../../config/themes';

interface PasscodePromptModalProps {
  isOpen: boolean;
  senderName: string;
  theme: ThemePalette;
  isUnlocking: boolean;
  errorMessage: string | null;
  onSubmitPasscode: (passcode: string) => void | Promise<void>;
  onClose: () => void;
}

export function PasscodePromptModal({
  isOpen,
  senderName,
  theme,
  isUnlocking,
  errorMessage,
  onSubmitPasscode,
  onClose,
}: PasscodePromptModalProps) {
  const [passcode, setPasscode] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const titleId = useId();

  useEffect(() => {
    if (!isOpen) return;
    const timer = window.setTimeout(() => inputRef.current?.focus(), 40);
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isUnlocking) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', handleKey);
    };
  }, [isOpen, isUnlocking, onClose]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!passcode.trim() || isUnlocking) return;
    void onSubmitPasscode(passcode);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-md flex items-center justify-center p-4"
      onClick={() => {
        if (!isUnlocking) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="glass-panel relative max-w-sm w-full rounded-2xl p-6 shadow-2xl space-y-4"
        style={{
          backgroundColor: theme.panelBg,
          borderColor: theme.accentPrimary,
          color: theme.textPrimary,
        }}
      >
        <button
          type="button"
          disabled={isUnlocking}
          onClick={onClose}
          aria-label="暂不解锁照片"
          className="absolute top-4 right-4 p-1.5 rounded-full hover:bg-white/10 cursor-pointer disabled:opacity-40"
          style={{ color: theme.textMuted }}
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-2.5 pr-6">
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: 'rgba(255,255,255,0.08)', color: theme.accentPrimary }}
          >
            <Lock className="w-4 h-4" />
          </div>
          <div>
            <h2 id={titleId} className="text-sm font-semibold">
              解锁专属回忆照片
            </h2>
            <p className="text-[11px]" style={{ color: theme.textMuted }}>
              {senderName} 为这份圣诞照片墙设置了暗号保护
            </p>
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="gift-unlock-passcode" className="sr-only">
            解锁暗号
          </label>
          <div className="relative">
            <KeyRound
              className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: theme.textMuted }}
            />
            <input
              ref={inputRef}
              id="gift-unlock-passcode"
              type="password"
              autoComplete="off"
              maxLength={48}
              value={passcode}
              disabled={isUnlocking}
              onChange={(e) => setPasscode(e.target.value)}
              placeholder="输入对方告诉你的解锁暗号"
              className="w-full pl-9 pr-3 py-2.5 rounded-xl text-sm bg-black/35 border outline-none focus:ring-1"
              style={{ borderColor: theme.borderSubtle, color: theme.textPrimary }}
            />
          </div>

          {errorMessage && (
            <p role="alert" className="text-xs text-rose-300 leading-snug">
              {errorMessage}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={!passcode.trim() || isUnlocking}
          className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition-opacity disabled:opacity-50"
          style={{ backgroundColor: theme.accentPrimary, color: '#14111c' }}
        >
          <ShieldCheck className="w-4 h-4" />
          <span>{isUnlocking ? '正在本地解密照片…' : '本地解密并打开 3D 照片墙'}</span>
        </button>

        <p className="text-[11px] leading-relaxed text-center" style={{ color: theme.textMuted }}>
          加密照片仅在你的设备本地解密，服务器无法读取暗号或照片内容。
        </p>
      </form>
    </div>
  );
}
