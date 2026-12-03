import { useRef, useState } from 'react';
import {
  Check,
  Copy,
  ImagePlus,
  Music,
  Palette,
  RotateCcw,
  Share2,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { AUDIO_TRACKS } from '../../config/audioTracks';
import { getThemeDecorDefaults, THEME_LIST, type ThemePalette } from '../../config/themes';
import type { GiftConfig, LocalPhoto, ThemeId, TreeDisplayMode } from '../../types/gift';
import { buildShareUrl } from '../../utils/shareCodec';

interface CustomizerDrawerProps {
  isOpen: boolean;
  config: GiftConfig;
  theme: ThemePalette;
  mode: TreeDisplayMode;
  isLite: boolean;
  localPhotos: LocalPhoto[];
  audioStatus: {
    isPlaying: boolean;
    trackIndex: number;
    trackTitle: string;
    isCustomTrack: boolean;
    usingFallbackSynth: boolean;
  };
  isGeneratingPoster: boolean;
  onChangeMode: (mode: TreeDisplayMode) => void;
  onToggleLite: (lite: boolean) => void;
  onSelectTheme: (themeId: ThemeId) => void;
  onUpdateConfig: (patch: Partial<GiftConfig>) => void;
  onSelectTrack: (index: number) => void;
  onUploadAudio: (file: File) => void;
  onUploadPhotos: (files: FileList) => void;
  onDeletePhoto: (id: string) => void;
  onGeneratePoster: () => void;
  onClose: () => void;
}

type TabKey = 'decor' | 'blessing' | 'share';

export function CustomizerDrawer({
  isOpen,
  config,
  theme,
  mode,
  isLite,
  localPhotos,
  audioStatus,
  isGeneratingPoster,
  onChangeMode,
  onToggleLite,
  onSelectTheme,
  onUpdateConfig,
  onSelectTrack,
  onUploadAudio,
  onUploadPhotos,
  onDeletePhoto,
  onGeneratePoster,
  onClose,
}: CustomizerDrawerProps) {
  const [activeTab, setActiveTab] = useState<TabKey>('decor');
  const [copied, setCopied] = useState(false);
  const audioInputRef = useRef<HTMLInputElement>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const shareUrl =
    typeof window !== 'undefined' ? buildShareUrl(config, window.location.href) : '';

  const handleCopyShareUrl = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      window.prompt('请复制你的专属祝福链接：', shareUrl);
    }
  };

  return (
    <aside
      aria-label="圣诞布置与分享面板"
      className="fixed z-30 bottom-0 inset-x-0 md:top-[4.5rem] md:bottom-[5.25rem] md:left-auto md:right-4 md:w-96 max-h-[80vh] md:max-h-none glass-panel rounded-t-3xl md:rounded-2xl flex flex-col shadow-2xl overflow-hidden"
      style={{
        backgroundColor: theme.bgColor,
        backgroundImage: 'linear-gradient(180deg, rgba(255,255,255,0.06), rgba(0,0,0,0.28))',
        borderColor: theme.borderSubtle,
        color: theme.textPrimary,
      }}
    >
      {/* Header */}
      <div
        className="px-5 py-3.5 border-b flex items-center justify-between shrink-0"
        style={{ borderColor: theme.borderSubtle }}
      >
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4" style={{ color: theme.accentPrimary }} />
          <h2 className="text-sm font-semibold">圣诞布置与分享</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="关闭定制面板"
          className="p-1.5 rounded-full hover:bg-white/10 cursor-pointer"
          style={{ color: theme.textMuted }}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="配置分类"
        className="grid grid-cols-3 gap-1 p-2 border-b shrink-0"
        style={{ borderColor: theme.borderSubtle }}
      >
        {(
          [
            ['decor', '圣诞布置'],
            ['blessing', '祝福与音乐'],
            ['share', '相册与分享'],
          ] as const
        ).map(([key, label]) => {
          const active = activeTab === key;
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(key)}
              className="py-1.5 rounded-xl text-xs font-medium cursor-pointer transition-colors"
              style={
                active
                  ? { backgroundColor: theme.accentPrimary, color: '#14111c' }
                  : { color: theme.textMuted }
              }
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* Body */}
      <div className="p-5 overflow-y-auto custom-scrollbar space-y-5 flex-1">
        {activeTab === 'decor' && (
          <>
            {/* Theme Presets */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-medium" style={{ color: theme.accentPrimary }}>
                  <Palette className="w-3.5 h-3.5" />
                  <span>光影主题预设</span>
                </span>
                <button
                  type="button"
                  onClick={() => onUpdateConfig(getThemeDecorDefaults(config.theme))}
                  className="text-[11px] flex items-center gap-1 cursor-pointer hover:underline"
                  style={{ color: theme.textMuted }}
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>恢复主题默认配色</span>
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {THEME_LIST.map((item) => {
                  const selected = config.theme === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectTheme(item.id)}
                      className="p-2.5 rounded-xl border text-left cursor-pointer transition-all"
                      style={{
                        backgroundColor: selected ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.24)',
                        borderColor: selected ? item.accentPrimary : theme.borderSubtle,
                      }}
                    >
                      <div className="flex items-center gap-2 mb-1">
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-white/25"
                          style={{ background: item.accentPrimary }}
                        />
                        <span className="text-xs font-semibold">{item.name}</span>
                      </div>
                      <p className="text-[10px]" style={{ color: theme.textMuted }}>
                        {item.tagline}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Display Mode & Performance Quality */}
            <div className="space-y-2">
              <div className="text-xs font-medium" style={{ color: theme.textMuted }}>
                展示模式与渲染画质
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => onChangeMode('tree')}
                  className="flex-1 py-2 rounded-xl text-xs border cursor-pointer transition-all"
                  style={
                    mode === 'tree'
                      ? {
                          backgroundColor: 'rgba(255,255,255,0.1)',
                          borderColor: theme.accentPrimary,
                          color: theme.accentPrimary,
                        }
                      : { borderColor: theme.borderSubtle, color: theme.textMuted }
                  }
                >
                  圣诞树
                </button>
                <button
                  type="button"
                  onClick={() => onChangeMode('float')}
                  className="flex-1 py-2 rounded-xl text-xs border cursor-pointer transition-all"
                  style={
                    mode === 'float'
                      ? {
                          backgroundColor: 'rgba(255,255,255,0.1)',
                          borderColor: theme.accentPrimary,
                          color: theme.accentPrimary,
                        }
                      : { borderColor: theme.borderSubtle, color: theme.textMuted }
                  }
                >
                  星光漂浮
                </button>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => onToggleLite(true)}
                  className="flex-1 py-1.5 rounded-xl text-[11px] border cursor-pointer transition-all"
                  style={
                    isLite
                      ? {
                          backgroundColor: 'rgba(255,255,255,0.1)',
                          borderColor: theme.accentPrimary,
                          color: theme.accentPrimary,
                        }
                      : { borderColor: theme.borderSubtle, color: theme.textMuted }
                  }
                >
                  流畅轻量（省电）
                </button>
                <button
                  type="button"
                  onClick={() => onToggleLite(false)}
                  className="flex-1 py-1.5 rounded-xl text-[11px] border cursor-pointer transition-all"
                  style={
                    !isLite
                      ? {
                          backgroundColor: 'rgba(255,255,255,0.1)',
                          borderColor: theme.accentPrimary,
                          color: theme.accentPrimary,
                        }
                      : { borderColor: theme.borderSubtle, color: theme.textMuted }
                  }
                >
                  高画质辉光特效
                </button>
              </div>
            </div>

            {/* Starlight Particles */}
            <div className="space-y-3 pt-2 border-t" style={{ borderColor: theme.borderSubtle }}>
              <div className="flex items-center justify-between text-xs">
                <span style={{ color: theme.textMuted }}>星光粒子数量</span>
                <span className="font-mono" style={{ color: theme.accentPrimary }}>
                  {config.particleCount}
                </span>
              </div>
              <input
                type="range"
                aria-label="星光粒子数量"
                min={1000}
                max={10000}
                step={500}
                value={config.particleCount}
                onChange={(e) => onUpdateConfig({ particleCount: Number(e.target.value) })}
                style={{ accentColor: theme.accentPrimary }}
                className="w-full cursor-pointer"
              />

              <div className="grid grid-cols-2 gap-3 text-xs">
                <label className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-black/25 border" style={{ borderColor: theme.borderSubtle }}>
                  <span style={{ color: theme.textMuted }}>主色</span>
                  <input
                    type="color"
                    aria-label="粒子主色"
                    value={config.particleColor1}
                    onChange={(e) => onUpdateConfig({ particleColor1: e.target.value })}
                    className="w-6 h-6 bg-transparent border-0 cursor-pointer"
                  />
                </label>
                <label className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-black/25 border" style={{ borderColor: theme.borderSubtle }}>
                  <span style={{ color: theme.textMuted }}>点缀色</span>
                  <input
                    type="color"
                    aria-label="粒子点缀色"
                    value={config.particleColor2}
                    onChange={(e) => onUpdateConfig({ particleColor2: e.target.value })}
                    className="w-6 h-6 bg-transparent border-0 cursor-pointer"
                  />
                </label>
              </div>
            </div>

            {/* Gifts & Bells */}
            <div className="space-y-3 pt-2 border-t" style={{ borderColor: theme.borderSubtle }}>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span style={{ color: theme.textMuted }}>礼物盒数量</span>
                  <span className="font-mono" style={{ color: theme.accentPrimary }}>
                    {config.boxCount}
                  </span>
                </div>
                <input
                  type="range"
                  aria-label="礼物盒数量"
                  min={0}
                  max={600}
                  step={10}
                  value={config.boxCount}
                  onChange={(e) => onUpdateConfig({ boxCount: Number(e.target.value) })}
                  style={{ accentColor: theme.accentPrimary }}
                  className="w-full cursor-pointer"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span style={{ color: theme.textMuted }}>彩球数量</span>
                  <span className="font-mono" style={{ color: theme.accentPrimary }}>
                    {config.bellCount}
                  </span>
                </div>
                <input
                  type="range"
                  aria-label="彩球数量"
                  min={0}
                  max={600}
                  step={10}
                  value={config.bellCount}
                  onChange={(e) => onUpdateConfig({ bellCount: Number(e.target.value) })}
                  style={{ accentColor: theme.accentPrimary }}
                  className="w-full cursor-pointer"
                />
              </div>

              <div className="grid grid-cols-3 gap-2 text-[11px]">
                <label className="flex items-center justify-between px-2 py-1.5 rounded-lg bg-black/25 border" style={{ borderColor: theme.borderSubtle }}>
                  <span style={{ color: theme.textMuted }}>礼盒 A</span>
                  <input
                    type="color"
                    aria-label="礼盒A颜色"
                    value={config.boxColor1}
                    onChange={(e) => onUpdateConfig({ boxColor1: e.target.value })}
                    className="w-5 h-5 bg-transparent border-0 cursor-pointer"
                  />
                </label>
                <label className="flex items-center justify-between px-2 py-1.5 rounded-lg bg-black/25 border" style={{ borderColor: theme.borderSubtle }}>
                  <span style={{ color: theme.textMuted }}>礼盒 B</span>
                  <input
                    type="color"
                    aria-label="礼盒B颜色"
                    value={config.boxColor2}
                    onChange={(e) => onUpdateConfig({ boxColor2: e.target.value })}
                    className="w-5 h-5 bg-transparent border-0 cursor-pointer"
                  />
                </label>
                <label className="flex items-center justify-between px-2 py-1.5 rounded-lg bg-black/25 border" style={{ borderColor: theme.borderSubtle }}>
                  <span style={{ color: theme.textMuted }}>彩球</span>
                  <input
                    type="color"
                    aria-label="彩球颜色"
                    value={config.bellColor}
                    onChange={(e) => onUpdateConfig({ bellColor: e.target.value })}
                    className="w-5 h-5 bg-transparent border-0 cursor-pointer"
                  />
                </label>
              </div>
            </div>
          </>
        )}

        {activeTab === 'blessing' && (
          <>
            <div className="space-y-1.5">
              <label htmlFor="gift-to" className="block text-xs" style={{ color: theme.textMuted }}>
                收件人（显示在标题与祝福信中）
              </label>
              <input
                id="gift-to"
                type="text"
                maxLength={24}
                value={config.to}
                onChange={(e) => onUpdateConfig({ to: e.target.value })}
                placeholder="例如：小鹿 / 亲爱的你"
                className="w-full px-3 py-2 rounded-xl text-sm bg-black/30 border outline-none focus:ring-1"
                style={{ borderColor: theme.borderSubtle, color: theme.textPrimary }}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="gift-msg" className="block text-xs" style={{ color: theme.textMuted }}>
                节日祝福正文
              </label>
              <textarea
                id="gift-msg"
                rows={4}
                maxLength={280}
                value={config.msg}
                onChange={(e) => onUpdateConfig({ msg: e.target.value })}
                placeholder="写下想对 TA 说的话…"
                className="w-full px-3 py-2 rounded-xl text-sm bg-black/30 border outline-none focus:ring-1 resize-none leading-relaxed"
                style={{ borderColor: theme.borderSubtle, color: theme.textPrimary }}
              />
              <div className="text-right text-[11px]" style={{ color: theme.textMuted }}>
                {Array.from(config.msg).length}/280
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="gift-from" className="block text-xs" style={{ color: theme.textMuted }}>
                署名
              </label>
              <input
                id="gift-from"
                type="text"
                maxLength={24}
                value={config.from}
                onChange={(e) => onUpdateConfig({ from: e.target.value })}
                placeholder="例如：你的老朋友"
                className="w-full px-3 py-2 rounded-xl text-sm bg-black/30 border outline-none focus:ring-1"
                style={{ borderColor: theme.borderSubtle, color: theme.textPrimary }}
              />
            </div>

            <div className="space-y-2.5 pt-3 border-t" style={{ borderColor: theme.borderSubtle }}>
              <div className="flex items-center gap-1.5 text-xs font-medium" style={{ color: theme.accentPrimary }}>
                <Music className="w-3.5 h-3.5" />
                <span>圣诞音乐歌单</span>
              </div>

              <div className="space-y-1.5">
                {AUDIO_TRACKS.map((track, idx) => {
                  const active = !audioStatus.isCustomTrack && config.track === idx;
                  return (
                    <button
                      key={track.id}
                      type="button"
                      onClick={() => onSelectTrack(idx)}
                      className="w-full px-3 py-2 rounded-xl border text-left flex items-center justify-between cursor-pointer text-xs"
                      style={{
                        borderColor: active ? theme.accentPrimary : theme.borderSubtle,
                        backgroundColor: active ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.2)',
                      }}
                    >
                      <div>
                        <div className="font-medium">{track.title}</div>
                        <div className="text-[10px]" style={{ color: theme.textMuted }}>
                          {track.subtitle}
                        </div>
                      </div>
                      {active && <span style={{ color: theme.accentPrimary }}>当前</span>}
                    </button>
                  );
                })}
              </div>

              {audioStatus.usingFallbackSynth && (
                <p className="text-[11px] leading-relaxed" style={{ color: theme.textMuted }}>
                  提示：尚未放入对应 MP3 文件，已自动使用八音盒合成旋律播放；放入 MP3 或上传本地音频即可切换真实曲目。
                </p>
              )}

              <input
                ref={audioInputRef}
                type="file"
                accept="audio/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onUploadAudio(file);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => audioInputRef.current?.click()}
                className="w-full py-2 px-3 rounded-xl border text-xs flex items-center justify-center gap-1.5 cursor-pointer hover:bg-white/5"
                style={{ borderColor: theme.borderSubtle }}
              >
                <Upload className="w-3.5 h-3.5" />
                <span>
                  {audioStatus.isCustomTrack
                    ? `已载入：${audioStatus.trackTitle}`
                    : '上传本地音乐'}
                </span>
              </button>
            </div>
          </>
        )}

        {activeTab === 'share' && (
          <>
            <div className="space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-medium" style={{ color: theme.accentPrimary }}>
                <Share2 className="w-3.5 h-3.5" />
                <span>生成专属祝福链接</span>
              </div>
              <p className="text-xs leading-relaxed" style={{ color: theme.textMuted }}>
                收件人、祝福语、主题配色、粒子与挂件设置均已压缩编码进链接，发送给朋友打开即可还原你的专属圣诞树。
              </p>

              <button
                type="button"
                onClick={handleCopyShareUrl}
                className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition-transform active:scale-98"
                style={{ backgroundColor: theme.accentPrimary, color: '#14111c' }}
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? '已复制专属祝福链接' : '复制专属分享链接'}</span>
              </button>

              <button
                type="button"
                disabled={isGeneratingPoster}
                onClick={onGeneratePoster}
                className="w-full py-2.5 px-4 rounded-xl border text-xs font-medium flex items-center justify-center gap-2 cursor-pointer hover:bg-white/5 disabled:opacity-50"
                style={{ borderColor: theme.accentPrimary, color: theme.accentPrimary }}
              >
                <Sparkles className="w-4 h-4" />
                <span>{isGeneratingPoster ? '正在合成高清海报…' : '生成纪念海报（带二维码）'}</span>
              </button>
            </div>

            <div className="pt-3 border-t space-y-2.5" style={{ borderColor: theme.borderSubtle }}>
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium">3D 回忆相册（绕树悬浮）</span>
                <span className="text-[11px]" style={{ color: theme.textMuted }}>
                  {localPhotos.length} 张
                </span>
              </div>
              <p className="text-[11px] leading-relaxed" style={{ color: theme.textMuted }}>
                支持 JPG / PNG / WEBP，照片保存在本机浏览器（IndexedDB）并直接挂到 3D 金框照片墙上，点击或捏合可拉近放大。
              </p>

              <input
                ref={photoInputRef}
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                  if (e.target.files && e.target.files.length > 0) {
                    onUploadPhotos(e.target.files);
                  }
                  e.target.value = '';
                }}
              />

              <button
                type="button"
                onClick={() => photoInputRef.current?.click()}
                className="w-full py-2 px-3 rounded-xl border border-dashed text-xs flex items-center justify-center gap-1.5 cursor-pointer hover:bg-white/5"
                style={{ borderColor: theme.borderSubtle }}
              >
                <ImagePlus className="w-3.5 h-3.5" />
                <span>上传照片到 3D 照片墙</span>
              </button>

              {localPhotos.length > 0 && (
                <div className="grid grid-cols-3 gap-2">
                  {localPhotos.map((photo) => (
                    <div
                      key={photo.id}
                      className="relative group aspect-square rounded-lg overflow-hidden border"
                      style={{ borderColor: theme.borderSubtle }}
                    >
                      <img src={photo.url} alt={photo.name} className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => onDeletePhoto(photo.id)}
                        aria-label={`删除照片 ${photo.name}`}
                        className="absolute top-1 right-1 p-1 rounded-full bg-black/70 text-white opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
