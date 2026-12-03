import QRCode from 'qrcode';
import type { ThemePalette } from '../config/themes';
import type { GiftConfig } from '../types/gift';

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const paragraphs = text.split(/\r?\n/);
  const lines: string[] = [];

  for (const para of paragraphs) {
    if (lines.length >= maxLines) break;
    if (!para) {
      lines.push('');
      continue;
    }
    let current = '';
    for (const ch of Array.from(para)) {
      const candidate = current + ch;
      if (ctx.measureText(candidate).width > maxWidth && current.length > 0) {
        lines.push(current);
        current = ch;
        if (lines.length >= maxLines) break;
      } else {
        current = candidate;
      }
    }
    if (current && lines.length < maxLines) {
      lines.push(current);
    }
  }

  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export async function generateGiftPoster(options: {
  snapshotDataUrl: string;
  config: GiftConfig;
  theme: ThemePalette;
  shareUrl: string;
}): Promise<string> {
  const { snapshotDataUrl, config, theme, shareUrl } = options;
  const width = 1080;
  const height = 1620;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('无法创建海报画布上下文');
  }

  // Background gradient
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, theme.posterGradient[0]);
  grad.addColorStop(0.55, theme.posterGradient[1]);
  grad.addColorStop(1, theme.posterGradient[2]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Subtle decorative border
  ctx.strokeStyle = theme.accentPrimary;
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, 42, 42, width - 84, height - 84, 32);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Header typography
  ctx.fillStyle = theme.accentPrimary;
  ctx.textAlign = 'center';
  ctx.font = 'italic 54px "Playfair Display", Georgia, serif';
  ctx.fillText('Merry Christmas', width / 2, 132);

  ctx.fillStyle = theme.textMuted;
  ctx.font = '400 28px "Noto Serif SC", "Songti SC", serif';
  ctx.fillText(`璀璨圣诞树 · ${theme.name}`, width / 2, 184);

  // Load 3D scene snapshot
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('无法读取水晶球截图'));
    el.src = snapshotDataUrl;
  });

  // Draw framed 3D snow globe window
  const frameX = 96;
  const frameY = 230;
  const frameW = width - 192;
  const frameH = 740;

  ctx.save();
  drawRoundedRect(ctx, frameX, frameY, frameW, frameH, 36);
  ctx.clip();

  // Center-crop image into frame
  const imgAspect = img.width / img.height;
  const frameAspect = frameW / frameH;
  let drawW = frameW;
  let drawH = frameH;
  let drawX = frameX;
  let drawY = frameY;

  if (imgAspect > frameAspect) {
    drawH = frameH;
    drawW = frameH * imgAspect;
    drawX = frameX - (drawW - frameW) / 2;
  } else {
    drawW = frameW;
    drawH = frameW / imgAspect;
    drawY = frameY - (drawH - frameH) / 2;
  }

  ctx.drawImage(img, drawX, drawY, drawW, drawH);
  ctx.restore();

  ctx.strokeStyle = theme.accentPrimary;
  ctx.globalAlpha = 0.48;
  ctx.lineWidth = 2.5;
  drawRoundedRect(ctx, frameX, frameY, frameW, frameH, 36);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Recipient & message section
  ctx.textAlign = 'left';
  ctx.fillStyle = theme.accentPrimary;
  ctx.font = '600 42px "Noto Serif SC", "Songti SC", serif';
  ctx.fillText(`To ${config.to}：`, 108, 1068);

  ctx.fillStyle = theme.textPrimary;
  ctx.font = '400 34px "Noto Serif SC", "Songti SC", serif';
  const lines = wrapTextLines(ctx, config.msg, width - 216, 6);
  lines.forEach((line, idx) => {
    ctx.fillText(line, 108, 1138 + idx * 54);
  });

  ctx.fillStyle = theme.textMuted;
  ctx.font = 'italic 30px "Noto Serif SC", "Playfair Display", serif';
  ctx.fillText(`—— ${config.from}`, 108, 1485);

  // QR code block bottom-right
  const qrSize = 186;
  const qrX = width - 108 - qrSize;
  const qrY = height - 108 - qrSize - 32;

  ctx.fillStyle = '#ffffff';
  drawRoundedRect(ctx, qrX - 14, qrY - 14, qrSize + 28, qrSize + 28, 18);
  ctx.fill();

  const qrCanvas = document.createElement('canvas');
  await QRCode.toCanvas(qrCanvas, shareUrl, {
    width: qrSize,
    margin: 1,
    color: {
      dark: '#14111c',
      light: '#ffffff',
    },
  });
  ctx.drawImage(qrCanvas, qrX, qrY, qrSize, qrSize);

  ctx.fillStyle = theme.textMuted;
  ctx.textAlign = 'center';
  ctx.font = '400 22px "Noto Serif SC", sans-serif';
  ctx.fillText('扫码打开专属圣诞树', qrX + qrSize / 2, qrY + qrSize + 44);

  return canvas.toDataURL('image/png');
}
