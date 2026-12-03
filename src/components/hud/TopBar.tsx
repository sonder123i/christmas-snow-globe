import { useEffect, useState } from 'react';
import {
  Camera,
  Eye,
  EyeOff,
  Gift,
  Hand,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { ThemePalette } from '../../config/themes';
import type { GestureKind, HandTrackerState, TreeDisplayMode } from '../../types/gift';
import { getChristmasCountdown } from '../../utils/countdown';

interface TopBarProps {
  theme: ThemePalette;
  recipientName: string;
  mode: TreeDisplayMode;
  isBursting: boolean;
  isPlaying: boolean;
  isMuted: boolean;
  isUiHidden: boolean;
  handState: HandTrackerState;
  onToggleMode: () => void;
  onOpenBlessing: () => void;
  onTogglePlay: () => void;
  onToggleMute: () => void;
  onToggleHand: () => void;
  onToggleHideUi: () => void;
}

function getActiveStatusLabel(isBursting: boolean, gesture: GestureKind): string | null {
  if (gesture === 'heart') return '比心流星';
  if (isBursting || gesture === 'open') return '星光绽放';
  if (gesture === 'pinch') return '拾取回忆';
  return null;
}

export function TopBar({
  theme,
  recipientName,
  mode,
  isBursting,
  isPlaying,
  isMuted,
  isUiHidden,
  handState,
  onToggleMode,
  onOpenBlessing,
  onTogglePlay,
  onToggleMute,
  onToggleHand,
  onToggleHideUi,
}: TopBarProps) {
  const [countdown, setCountdown] = useState(() => getChristmasCountdown());

  useEffect(() => {
    const id = window.setInterval(() => {
      setCountdown(getChristmasCountdown());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  if (isUiHidden) {
    return (
      <div className="fixed top-4 right-4 z-30">
        <button
          type="button"
          onClick={onToggleHideUi}
          aria-label="显示控制界面"
          className="glass-panel px-3 py-2 rounded-full flex items-center gap-2 text-xs cursor-pointer opacity-75 hover:opacity-100 transition-opacity"
          style={{ color: theme.textPrimary, borderColor: theme.borderSubtle }}
        >
          <Eye className="w-4 h-4" />
          <span>显示界面</span>
        </button>
      </div>
    );
  }

  const activeEffect = getActiveStatusLabel(isBursting, handState.gesture);

  return (
    <header className="fixed top-0 inset-x-0 z-20 pointer-events-none p-4 sm:p-6 flex flex-wrap items-start justify-between gap-3">
      {/* Left title, recipient & countdown */}
      <div className="pointer-events-auto flex flex-col gap-1.5">
        <div className="flex items-center gap-2.5">
          <Sparkles className="w-4 h-4 shrink-0" style={{ color: theme.accentPrimary }} />
          <h1
            className={`font-display text-xl sm:text-3xl font-bold tracking-tight text-transparent bg-clip-text bg-gradient-to-r ${theme.titleGradient}`}
          >
            Merry Christmas
          </h1>
          <button
            type="button"
            onClick={onOpenBlessing}
            className="text-xs px-2.5 py-0.5 rounded-full border cursor-pointer hover:bg-white/10 transition-colors"
            style={{
              borderColor: theme.borderSubtle,
              color: theme.accentPrimary,
              backgroundColor: 'rgba(0, 0, 0, 0.28)',
            }}
          >
            To {recipientName}
          </button>
        </div>

        <p className="text-xs tracking-[0.26em] hidden sm:block" style={{ color: theme.textMuted }}>
          璀璨圣诞树 · 点亮冬日心愿
        </p>

        <div className="flex items-center gap-2 flex-wrap mt-0.5">
          <div
            className="glass-panel rounded-full px-3 py-1 inline-flex items-center gap-2 text-[11px] sm:text-xs"
            style={{
              backgroundColor: theme.panelBg,
              borderColor: theme.borderSubtle,
              color: theme.textMuted,
            }}
          >
            {countdown.isChristmasDay ? (
              <span style={{ color: theme.accentPrimary }}>🎄 今日圣诞 · 愿你岁岁常欢愉</span>
            ) : (
              <>
                <span>距圣诞节</span>
                <span className="font-mono font-semibold" style={{ color: theme.accentPrimary }}>
                  {countdown.days}天 {String(countdown.hours).padStart(2, '0')}时{' '}
                  {String(countdown.minutes).padStart(2, '0')}分{' '}
                  {String(countdown.seconds).padStart(2, '0')}秒
                </span>
              </>
            )}
          </div>

          {activeEffect && (
            <div
              className="glass-panel rounded-full px-3 py-1 inline-flex items-center gap-1.5 text-[11px] font-medium"
              style={{
                backgroundColor: 'rgba(255, 89, 100, 0.18)',
                borderColor: theme.accentSecondary,
                color: theme.accentSecondary,
              }}
            >
              <Hand className="w-3 h-3" />
              <span>{activeEffect}</span>
            </div>
          )}
        </div>
      </div>

      {/* Right quick controls */}
      <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2 flex-wrap justify-end">
        <button
          type="button"
          onClick={onToggleMode}
          aria-label="切换展示模式"
          className="glass-panel px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-full text-xs flex items-center gap-1.5 cursor-pointer transition-transform active:scale-95"
          style={{
            backgroundColor: theme.panelBg,
            borderColor: theme.borderSubtle,
            color: theme.textPrimary,
          }}
        >
          <span
            className="w-2 h-2 rounded-full animate-pulse"
            style={{ backgroundColor: mode === 'tree' ? '#34d399' : theme.accentPrimary }}
          />
          <span>{mode === 'tree' ? '圣诞树模式' : '星光漂浮模式'}</span>
        </button>

        <button
          type="button"
          onClick={onOpenBlessing}
          aria-label="打开节日祝福信"
          className="glass-panel px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-full text-xs flex items-center gap-1.5 cursor-pointer transition-transform active:scale-95"
          style={{
            backgroundColor: theme.panelBg,
            borderColor: theme.borderSubtle,
            color: theme.textPrimary,
          }}
        >
          <Gift className="w-3.5 h-3.5" style={{ color: theme.accentSecondary }} />
          <span className="hidden sm:inline">祝福信</span>
        </button>

        <button
          type="button"
          onClick={onTogglePlay}
          aria-label={isPlaying ? '暂停音乐' : '播放音乐'}
          className="glass-panel px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-full text-xs flex items-center gap-1.5 cursor-pointer transition-transform active:scale-95"
          style={{
            backgroundColor: theme.panelBg,
            borderColor: theme.borderSubtle,
            color: theme.textPrimary,
          }}
        >
          <span
            className={`w-2 h-2 rounded-full ${isPlaying ? 'animate-pulse' : ''}`}
            style={{ backgroundColor: isPlaying ? theme.accentPrimary : theme.textMuted }}
          />
          <span>{isPlaying ? '音乐中' : '已暂停'}</span>
        </button>

        <button
          type="button"
          onClick={onToggleMute}
          aria-label={isMuted ? '取消静音' : '静音'}
          title={isMuted ? '取消静音' : '静音'}
          className="glass-panel p-1.5 sm:p-2 rounded-full cursor-pointer transition-transform active:scale-95"
          style={{
            backgroundColor: theme.panelBg,
            borderColor: theme.borderSubtle,
            color: theme.textPrimary,
          }}
        >
          {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>

        <button
          type="button"
          onClick={onToggleHand}
          aria-label="切换可选摄像头手势魔法"
          title="可选：开启摄像头手势控制（张手绽放 / 捏合抓照片 / 比心流星）"
          className="glass-panel px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-full text-xs flex items-center gap-1.5 cursor-pointer transition-transform active:scale-95"
          style={{
            backgroundColor: handState.enabled ? 'rgba(255, 217, 138, 0.2)' : theme.panelBg,
            borderColor: handState.enabled ? theme.accentPrimary : theme.borderSubtle,
            color: handState.enabled ? theme.accentPrimary : theme.textPrimary,
          }}
        >
          <Camera className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">
            {handState.status === 'loading'
              ? '引擎加载中'
              : handState.status === 'ready'
                ? '手势识别中'
                : handState.status === 'error'
                  ? '摄像头不可用'
                  : '手势控制'}
          </span>
        </button>

        <button
          type="button"
          onClick={onToggleHideUi}
          aria-label="纯净观赏模式"
          title="隐藏界面"
          className="glass-panel p-1.5 sm:p-2 rounded-full cursor-pointer transition-transform active:scale-95"
          style={{
            backgroundColor: theme.panelBg,
            borderColor: theme.borderSubtle,
            color: theme.textPrimary,
          }}
        >
          <EyeOff className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
}
