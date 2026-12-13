import apiClient from '../api/client';
import logoWhiteSrc from '../assets/logoMyMoviesTxtWhite.webp';

const FONT_STACK = '-apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
const RENDER_SCALE = 1.5; // High-DPI export: 1620x2880 (Story) & 1620x2025 (Post) for razor-sharp social sharing

const imageCache = new Map();

const PALETTES = {
  mymovies: {
    base: '#0b0c14',
    glow1: 'rgba(140, 82, 255, 0.42)',
    glow2: 'rgba(194, 24, 91, 0.26)',
    glow3: 'rgba(59, 130, 246, 0.14)',
    cardBg: 'rgba(255, 255, 255, 0.068)',
    cardBorder: 'rgba(255, 255, 255, 0.13)',
    heroBgTop: 'rgba(140, 82, 255, 0.24)',
    heroBgBottom: 'rgba(23, 25, 38, 0.78)',
    heroBorder: 'rgba(196, 167, 255, 0.34)',
    accent: '#c4a7ff',
    accentStrong: '#8C52FF',
    avatarTop: '#8C52FF',
    avatarBottom: '#5e2ced',
    pillBg: 'rgba(140, 82, 255, 0.24)',
    pillBorder: 'rgba(196, 167, 255, 0.4)',
    pillText: '#ede9fe',
    actTop: '#a78bfa',
    actBottom: '#7030F0',
    actPeakTop: '#f472b6',
    actPeakBottom: '#8C52FF',
    barTop: '#60a5fa',
    barBottom: '#4f46e5',
    barPeakTop: '#38bdf8',
    barPeakBottom: '#4338ca'
  },
  holiday: {
    base: '#11090e',
    glow1: 'rgba(220, 38, 38, 0.42)',
    glow2: 'rgba(125, 211, 252, 0.22)',
    glow3: 'rgba(185, 28, 28, 0.18)',
    cardBg: 'rgba(255, 255, 255, 0.062)',
    cardBorder: 'rgba(125, 211, 252, 0.2)',
    heroBgTop: 'rgba(185, 28, 28, 0.32)',
    heroBgBottom: 'rgba(24, 14, 20, 0.82)',
    heroBorder: 'rgba(252, 165, 165, 0.34)',
    accent: '#7dd3fc',
    accentStrong: '#dc2626',
    avatarTop: '#dc2626',
    avatarBottom: '#991b1b',
    pillBg: 'rgba(56, 189, 248, 0.18)',
    pillBorder: 'rgba(125, 211, 252, 0.42)',
    pillText: '#e0f2fe',
    actTop: '#dc2626',
    actBottom: '#7f1d1d',
    actPeakTop: '#fb7185',
    actPeakBottom: '#be123c',
    barTop: '#7dd3fc',
    barBottom: '#0284c7',
    barPeakTop: '#bae6fd',
    barPeakBottom: '#0369a1'
  },
  backdrop: {
    base: '#0a0b10',
    glow1: 'rgba(140, 82, 255, 0.22)',
    glow2: 'rgba(15, 23, 42, 0.4)',
    glow3: 'rgba(255, 255, 255, 0.06)',
    cardBg: 'rgba(14, 16, 24, 0.68)',
    cardBorder: 'rgba(255, 255, 255, 0.16)',
    heroBgTop: 'rgba(18, 20, 30, 0.78)',
    heroBgBottom: 'rgba(10, 11, 16, 0.86)',
    heroBorder: 'rgba(255, 255, 255, 0.18)',
    accent: '#e2e8f0',
    accentStrong: '#8C52FF',
    avatarTop: '#8C52FF',
    avatarBottom: '#5e2ced',
    pillBg: 'rgba(255, 255, 255, 0.14)',
    pillBorder: 'rgba(255, 255, 255, 0.24)',
    pillText: '#ffffff',
    actTop: '#a78bfa',
    actBottom: '#7030F0',
    actPeakTop: '#f472b6',
    actPeakBottom: '#8C52FF',
    barTop: '#60a5fa',
    barBottom: '#4f46e5',
    barPeakTop: '#38bdf8',
    barPeakBottom: '#4338ca'
  }
};

function loadImageElement(src, crossOrigin = null) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (crossOrigin) img.crossOrigin = crossOrigin;
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

async function loadLogo() {
  if (imageCache.has('__logo__')) return imageCache.get('__logo__');
  try {
    const img = await loadImageElement(logoWhiteSrc);
    imageCache.set('__logo__', img);
    return img;
  } catch {
    return null;
  }
}

async function loadTmdbImageOnce(normalized, size) {
  const key = `${size}:${normalized}`;
  if (imageCache.has(key)) return imageCache.get(key);

  try {
    const res = await apiClient.get('/movies/image-proxy', {
      params: { path: normalized, size },
      responseType: 'blob'
    });
    const blobUrl = URL.createObjectURL(res.data);
    try {
      const img = await loadImageElement(blobUrl);
      imageCache.set(key, img);
      URL.revokeObjectURL(blobUrl);
      return img;
    } catch {
      URL.revokeObjectURL(blobUrl);
    }
  } catch {
    // Fall through to direct CORS attempt
  }

  try {
    const img = await loadImageElement(
      `https://image.tmdb.org/t/p/${size}${normalized}?canvas=1`,
      'anonymous'
    );
    imageCache.set(key, img);
    return img;
  } catch {
    return null;
  }
}

async function loadTmdbImage(path, size = 'w780', fallbackSize = null) {
  if (!path) return null;
  const normalized = path.startsWith('/') ? path : `/${path}`;
  const img = await loadTmdbImageOnce(normalized, size);
  if (img || !fallbackSize || fallbackSize === size) return img;
  return loadTmdbImageOnce(normalized, fallbackSize);
}

function roundRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawCoverImage(ctx, img, x, y, w, h, radius = 0, positionY = 0.5) {
  if (!img) return;
  ctx.save();
  if (radius > 0) {
    roundRectPath(ctx, x, y, w, h, radius);
    ctx.clip();
  } else {
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
  }

  const imgRatio = img.naturalWidth / img.naturalHeight;
  const boxRatio = w / h;
  let drawW, drawH, offsetX, offsetY;

  if (imgRatio > boxRatio) {
    drawH = h;
    drawW = h * imgRatio;
    offsetX = x - (drawW - w) / 2;
    offsetY = y;
  } else {
    drawW = w;
    drawH = w / imgRatio;
    offsetX = x;
    offsetY = y - (drawH - h) * positionY;
  }

  ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
  ctx.restore();
}

function drawGlassCard(ctx, x, y, w, h, r, palette, isHero = false) {
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.36)';
  ctx.shadowBlur = 32;
  ctx.shadowOffsetY = 14;
  roundRectPath(ctx, x, y, w, h, r);
  if (isHero) {
    const grad = ctx.createLinearGradient(x, y, x + w, y + h);
    grad.addColorStop(0, palette.heroBgTop);
    grad.addColorStop(1, palette.heroBgBottom);
    ctx.fillStyle = grad;
  } else {
    ctx.fillStyle = palette.cardBg;
  }
  ctx.fill();
  ctx.restore();

  ctx.save();
  roundRectPath(ctx, x, y, w, h, r);
  ctx.strokeStyle = isHero ? palette.heroBorder : palette.cardBorder;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

function drawPill(ctx, text, x, y, opts = {}) {
  const {
    font = `700 22px ${FONT_STACK}`,
    paddingX = 24,
    height = 46,
    bg = 'rgba(255,255,255,0.12)',
    border = 'rgba(255,255,255,0.2)',
    color = '#ffffff',
    align = 'left'
  } = opts;

  ctx.save();
  ctx.font = font;
  const textW = ctx.measureText(text).width;
  const pillW = textW + paddingX * 2;
  let startX = x;
  if (align === 'right') startX = x - pillW;
  else if (align === 'center') startX = x - pillW / 2;

  roundRectPath(ctx, startX, y, pillW, height, height / 2);
  ctx.fillStyle = bg;
  ctx.fill();
  if (border) {
    ctx.strokeStyle = border;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, startX + pillW / 2, y + height / 2 + 1);
  ctx.restore();
  return pillW;
}

function drawAuthorPill(ctx, cx, y, labelText, pseudo, palette, handle = '') {
  const initials = (pseudo || handle || '?').trim().slice(0, 2).toUpperCase();
  const cleanHandle = (handle || '').trim().replace(/^@/, '');
  const handleSuffix = cleanHandle && cleanHandle.toLowerCase() !== (pseudo || '').trim().toLowerCase()
    ? `  @${cleanHandle}`
    : '';
  const height = 52;
  const avatarR = 17;
  const font = `800 21px ${FONT_STACK}`;
  const handleFont = `700 18px ${FONT_STACK}`;

  ctx.save();
  ctx.font = font;
  const maxLabelW = handleSuffix ? 460 : 640;
  const safeLabel = truncateLine(ctx, labelText, maxLabelW);
  const textW = ctx.measureText(safeLabel).width;
  let handleW = 0;
  let safeHandle = '';
  if (handleSuffix) {
    ctx.font = handleFont;
    safeHandle = truncateLine(ctx, handleSuffix, 220);
    handleW = ctx.measureText(safeHandle).width;
  }
  const padLeft = 10;
  const padRight = 24;
  const gap = 12;
  const pillW = padLeft + avatarR * 2 + gap + textW + handleW + padRight;
  const startX = cx - pillW / 2;

  // Outer pill
  roundRectPath(ctx, startX, y, pillW, height, height / 2);
  ctx.fillStyle = palette.pillBg;
  ctx.fill();
  ctx.strokeStyle = palette.pillBorder;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Circular monogram avatar
  const acx = startX + padLeft + avatarR;
  const acy = y + height / 2;
  const grad = ctx.createLinearGradient(acx - avatarR, acy - avatarR, acx + avatarR, acy + avatarR);
  grad.addColorStop(0, palette.avatarTop);
  grad.addColorStop(1, palette.avatarBottom);
  ctx.beginPath();
  ctx.arc(acx, acy, avatarR, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.font = `800 15px ${FONT_STACK}`;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(initials, acx, acy + 1);

  // Label text
  const labelX = acx + avatarR + gap;
  ctx.font = font;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(safeLabel, labelX, acy + 1);

  if (safeHandle) {
    ctx.font = handleFont;
    ctx.fillStyle = palette.accent;
    ctx.fillText(safeHandle, labelX + textW, acy + 1);
  }
  ctx.restore();
  return height;
}

function formatRatingScore(val, locale = 'fr') {
  const num = Number(val);
  if (!num || Number.isNaN(num)) return '0';
  const rounded = Math.round(num * 10) / 10;
  if (Number.isInteger(rounded)) return String(rounded);
  return locale === 'en' ? rounded.toFixed(1) : rounded.toFixed(1).replace('.', ',');
}

function drawStarWithFill(ctx, cx, cy, outerR, innerR, fillFraction, fillColor, emptyColor) {
  if (fillFraction >= 0.98) {
    drawStar(ctx, cx, cy, outerR, innerR, fillColor);
    return;
  }
  if (fillFraction <= 0.02) {
    drawStar(ctx, cx, cy, outerR, innerR, emptyColor);
    return;
  }
  drawStar(ctx, cx, cy, outerR, innerR, emptyColor);
  ctx.save();
  ctx.beginPath();
  ctx.rect(cx - outerR - 1, cy - outerR - 1, (outerR * 2 + 2) * fillFraction, outerR * 2 + 2);
  ctx.clip();
  drawStar(ctx, cx, cy, outerR, innerR, fillColor);
  ctx.restore();
}

function drawStar(ctx, cx, cy, outerR, innerR, fillStyle, strokeStyle = null) {
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? outerR : innerR;
    const px = cx + Math.cos(angle) * r;
    const py = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  if (fillStyle) {
    ctx.fillStyle = fillStyle;
    ctx.fill();
  }
  if (strokeStyle) {
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
}

function drawSnowflake(ctx, cx, cy, radius, color) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.5, radius * 0.08);
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -radius);
    ctx.moveTo(0, -radius * 0.55);
    ctx.lineTo(-radius * 0.26, -radius * 0.78);
    ctx.moveTo(0, -radius * 0.55);
    ctx.lineTo(radius * 0.26, -radius * 0.78);
    ctx.stroke();
  }
  ctx.restore();
}

function wrapText(ctx, text, maxWidth, maxLines) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const words = clean.split(' ');
  const lines = [];
  let current = '';

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) {
        lines.push(current);
        current = word;
      } else {
        let cut = word;
        while (cut.length > 1 && ctx.measureText(`${cut}…`).width > maxWidth) {
          cut = cut.slice(0, -1);
        }
        lines.push(`${cut}…`);
        current = '';
      }
      if (lines.length === maxLines) break;
    }
  }

  if (current && lines.length < maxLines) {
    lines.push(current);
  } else if (lines.length === maxLines && current) {
    let last = lines[maxLines - 1];
    while (last.length > 1 && ctx.measureText(`${last}…`).width > maxWidth) {
      last = last.slice(0, -1);
    }
    lines[maxLines - 1] = `${last.replace(/[.,;:!?\s]+$/, '')}…`;
  }

  return lines;
}

function truncateLine(ctx, text, maxWidth) {
  const s = String(text || '').trim();
  if (ctx.measureText(s).width <= maxWidth) return s;
  let cut = s;
  while (cut.length > 1 && ctx.measureText(`${cut}…`).width > maxWidth) {
    cut = cut.slice(0, -1);
  }
  return `${cut}…`;
}

function drawBackground(ctx, w, h, themeKey, backdropImg = null) {
  const palette = PALETTES[themeKey] || PALETTES.mymovies;

  ctx.fillStyle = palette.base;
  ctx.fillRect(0, 0, w, h);

  if (backdropImg) {
    ctx.save();
    ctx.filter = themeKey === 'backdrop' ? 'blur(26px) saturate(1.25)' : 'blur(34px) saturate(1.1)';
    ctx.globalAlpha = themeKey === 'backdrop' ? 0.48 : 0.16;
    drawCoverImage(ctx, backdropImg, -40, -40, w + 80, h + 80, 0, 0.25);
    ctx.restore();

    const vig = ctx.createLinearGradient(0, 0, 0, h);
    vig.addColorStop(0, 'rgba(9, 10, 16, 0.72)');
    vig.addColorStop(0.45, 'rgba(9, 10, 16, 0.56)');
    vig.addColorStop(1, 'rgba(9, 10, 16, 0.94)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
  }

  const g1 = ctx.createRadialGradient(w * 0.15, h * 0.12, 0, w * 0.15, h * 0.12, w * 0.85);
  g1.addColorStop(0, palette.glow1);
  g1.addColorStop(1, 'transparent');
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, w, h);

  const g2 = ctx.createRadialGradient(w * 0.88, h * 0.82, 0, w * 0.88, h * 0.82, w * 0.8);
  g2.addColorStop(0, palette.glow2);
  g2.addColorStop(1, 'transparent');
  ctx.fillStyle = g2;
  ctx.fillRect(0, 0, w, h);

  const g3 = ctx.createRadialGradient(w * 0.5, h * 0.45, 0, w * 0.5, h * 0.45, w * 0.7);
  g3.addColorStop(0, palette.glow3);
  g3.addColorStop(1, 'transparent');
  ctx.fillStyle = g3;
  ctx.fillRect(0, 0, w, h);

  if (themeKey === 'holiday') {
    const flakes = [
      [w * 0.88, h * 0.12, 34, 0.2],
      [w * 0.12, h * 0.26, 22, 0.14],
      [w * 0.92, h * 0.48, 26, 0.14],
      [w * 0.08, h * 0.78, 30, 0.18],
      [w * 0.82, h * 0.90, 20, 0.16]
    ];
    flakes.forEach(([fx, fy, r, alpha]) => {
      drawSnowflake(ctx, fx, fy, r, `rgba(186, 230, 253, ${alpha})`);
    });
  }

  ctx.save();
  roundRectPath(ctx, 24, 24, w - 48, h - 48, 36);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

function drawHeader(ctx, w, logoImg, badgeText, palette, isStory, compact = false) {
  const padX = 72;
  const topY = compact ? (isStory ? 68 : 50) : isStory ? 84 : 62;
  const logoH = compact ? (isStory ? 52 : 46) : isStory ? 58 : 52;

  if (logoImg) {
    const logoW = (logoImg.naturalWidth / logoImg.naturalHeight) * logoH;
    ctx.drawImage(logoImg, padX, topY, logoW, logoH);
  } else {
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 40px ${FONT_STACK}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('MyMovies', padX, topY + logoH / 2);
  }

  if (badgeText) {
    drawPill(ctx, badgeText.toUpperCase(), w - padX, topY + (logoH - 42) / 2, {
      font: `700 19px ${FONT_STACK}`,
      paddingX: 22,
      height: 42,
      bg: palette.pillBg,
      border: palette.pillBorder,
      color: palette.pillText,
      align: 'right'
    });
  }
}

function drawFooter(ctx, w, h, rightText, isStory) {
  const padX = 72;
  const lineY = isStory ? h - 112 : h - 92;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(padX, lineY);
  ctx.lineTo(w - padX, lineY);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const textY = lineY + (isStory ? 42 : 36);
  ctx.font = `700 23px ${FONT_STACK}`;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('mymovies.charlesmassuard.com', padX, textY);

  if (rightText) {
    ctx.font = `600 21px ${FONT_STACK}`;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.58)';
    ctx.textAlign = 'right';
    ctx.fillText(truncateLine(ctx, rightText, 420), w - padX, textY);
  }
  ctx.restore();
}

function drawBarChartCard(ctx, x, y, w, h, title, items, palette, variant = 'rating', compact = false) {
  drawGlassCard(ctx, x, y, w, h, 26, palette, false);

  const innerPadX = compact ? 22 : 34;
  const titleY = y + (compact ? 22 : 24);

  ctx.save();
  ctx.font = `700 ${compact ? 17 : 19}px ${FONT_STACK}`;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.68)';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(truncateLine(ctx, title.toUpperCase(), w - innerPadX * 2), x + innerPadX, titleY);

  const count = items.length;
  if (count === 0) {
    ctx.restore();
    return;
  }

  const barsLeft = x + innerPadX;
  const barsW = w - innerPadX * 2;
  const barGap = compact ? 7 : count > 10 ? 12 : 16;
  const barW = (barsW - barGap * (count - 1)) / count;
  const topOffset = compact ? 64 : 74;
  const bottomOffset = compact ? 42 : 46;
  const maxBarH = Math.max(40, h - topOffset - bottomOffset);
  const barBaseY = y + h - bottomOffset;

  const normalTop = variant === 'activity' ? palette.actTop : palette.barTop;
  const normalBottom = variant === 'activity' ? palette.actBottom : palette.barBottom;
  const peakTop = variant === 'activity' ? palette.actPeakTop : palette.barPeakTop;
  const peakBottom = variant === 'activity' ? palette.actPeakBottom : palette.barPeakBottom;

  items.forEach((item, idx) => {
    const bx = barsLeft + idx * (barW + barGap);

    // Subtle track
    roundRectPath(ctx, bx, barBaseY - maxBarH, barW, maxBarH, compact ? 6 : 9);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.fill();

    // Fill & count above bar (only when non-zero; 0 stays completely empty)
    if (item.count > 0) {
      const bh = Math.max(12, (item.heightPct / 100) * maxBarH);
      const by = barBaseY - bh;

      roundRectPath(ctx, bx, by, barW, bh, compact ? 6 : 9);
      const grad = ctx.createLinearGradient(bx, by, bx, barBaseY);
      grad.addColorStop(0, item.isPeak ? peakTop : normalTop);
      grad.addColorStop(1, item.isPeak ? peakBottom : normalBottom);
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.font = `700 ${compact ? 14 : 17}px ${FONT_STACK}`;
      ctx.fillStyle = item.isPeak ? '#ffffff' : 'rgba(255, 255, 255, 0.72)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(String(item.count), bx + barW / 2, by - 5);
    }

    // Bottom axis label
    ctx.font = `700 ${compact ? 15 : 18}px ${FONT_STACK}`;
    ctx.fillStyle = item.isPeak ? '#ffffff' : 'rgba(255, 255, 255, 0.56)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(String(item.label), bx + barW / 2, barBaseY + 10);
  });

  ctx.restore();
}

/**
 * Renders a branded HD PNG stats recap card onto a Canvas element and returns { canvas, dataUrl, blob }.
 */
export async function renderStatsShareCard(options) {
  const {
    format = 'story', // 'story' (1080x1920 logical -> 1620x2880 px) | 'post' (1080x1350 -> 1620x2025 px)
    theme = 'mymovies', // 'mymovies' | 'holiday'
    period = 'all', // 'all' | 'year' | 'month'
    locale = 'fr',
    pseudo = '',
    username = '',
    periodLabel = '',
    headline = '',
    durationMain = '0h',
    durationSub = '',
    watchingsText = '',
    moviesCount = 0,
    moviesLabel = '',
    seriesCount = 0,
    seriesLabel = '',
    avgRating = '—',
    avgRatingLabel = '',
    topArtist = null, // { name, count, countText, profilePath }
    topArtistLabel = '',
    topWorks = [], // [{ title, posterPath, rating }]
    monthlyDistribution = [], // [{ label, count, heightPct, isPeak }] (12 months for annual recap)
    ratingDistribution = [], // [{ label, count, heightPct, isPeak }] (1..10)
    labels = {}
  } = options;

  const isStory = format === 'story';
  const isAnnual = period === 'year';
  const hasTopArtist = Boolean(topArtist && topArtist.name);
  const compactPost = !isStory && isAnnual && hasTopArtist;
  const w = 1080;
  const h = isStory ? 1920 : 1350;
  const padX = 72;
  const contentW = w - padX * 2;
  const palette = PALETTES[theme] || PALETTES.mymovies;

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * RENDER_SCALE);
  canvas.height = Math.round(h * RENDER_SCALE);
  const ctx = canvas.getContext('2d');
  ctx.scale(RENDER_SCALE, RENDER_SCALE);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // Preload logo + up to 3 high-res top posters + high-res top artist portrait in parallel
  const worksToShow = topWorks.slice(0, 3);
  const [logoImg, artistImg, ...posterImgs] = await Promise.all([
    loadLogo(),
    hasTopArtist && topArtist.profilePath ? loadTmdbImage(topArtist.profilePath, 'h632', 'w500') : Promise.resolve(null),
    ...worksToShow.map(item => loadTmdbImage(item.posterPath, 'w780', 'w500'))
  ]);

  drawBackground(ctx, w, h, theme, null);
  drawHeader(ctx, w, logoImg, periodLabel, palette, isStory, compactPost);

  // User Headline
  const handle = (username || pseudo || '').trim().replace(/^@/, '');
  const titleY = compactPost ? 128 : isStory ? 198 : isAnnual ? 148 : 162;
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  if (handle) {
    ctx.font = `700 ${compactPost ? 22 : 25}px ${FONT_STACK}`;
    ctx.fillStyle = palette.accent;
    ctx.fillText(`@${handle}`, padX, titleY);
  }
  ctx.font = `800 ${compactPost ? 38 : isStory ? 52 : isAnnual ? 42 : 44}px ${FONT_STACK}`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(truncateLine(ctx, headline, contentW), padX, titleY + (handle ? (compactPost ? 30 : 35) : 0));
  ctx.restore();

  // Hero Watch Time Card
  const heroY = compactPost ? 214 : isStory ? 320 : isAnnual ? 248 : 264;
  const heroH = compactPost ? 186 : isStory ? 276 : isAnnual ? 210 : 226;
  drawGlassCard(ctx, padX, heroY, contentW, heroH, 30, palette, true);

  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = `700 ${compactPost ? 19 : 21}px ${FONT_STACK}`;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.68)';
  ctx.fillText((labels.watchTime || 'TEMPS DE VISIONNAGE').toUpperCase(), padX + 38, heroY + (compactPost ? 26 : 36));

  const numFontSize = compactPost ? 76 : isStory ? 112 : isAnnual ? 86 : 92;
  ctx.font = `900 ${numFontSize}px ${FONT_STACK}`;
  ctx.fillStyle = '#ffffff';
  const numY = heroY + (compactPost ? 54 : isStory ? 74 : 66);
  ctx.fillText(durationMain, padX + 36, numY);

  if (durationSub) {
    const mainW = ctx.measureText(durationMain).width;
    ctx.font = `700 ${compactPost ? 31 : isStory ? 44 : 35}px ${FONT_STACK}`;
    ctx.fillStyle = palette.accent;
    ctx.fillText(`(${durationSub})`, padX + 52 + mainW, numY + (compactPost ? 36 : isStory ? 54 : 42));
  }

  if (watchingsText) {
    drawPill(ctx, watchingsText, padX + 36, heroY + heroH - (compactPost ? 50 : isStory ? 72 : 60), {
      font: `700 ${compactPost ? 19 : 21}px ${FONT_STACK}`,
      paddingX: 18,
      height: compactPost ? 36 : 40,
      bg: 'rgba(255, 255, 255, 0.11)',
      border: 'rgba(255, 255, 255, 0.16)',
      color: '#ffffff'
    });
  }
  ctx.restore();

  // KPI Bento Grid: 2x2 when a clear top artist exists, otherwise 1x3 row (no empty artist card)
  const gridY = heroY + heroH + (compactPost ? 18 : isStory ? 28 : 22);
  const cols = hasTopArtist ? 2 : 3;
  const gap = compactPost ? 18 : hasTopArtist ? (isStory ? 24 : 22) : 20;
  const tileW = (contentW - gap * (cols - 1)) / cols;
  const tileH = hasTopArtist
    ? compactPost
      ? 120
      : isStory
      ? 160
      : 138
    : isStory
    ? 176
    : isAnnual
    ? 146
    : 156;

  const tiles = [
    { kind: 'number', value: String(moviesCount), label: moviesLabel, accent: '#60a5fa', star: false },
    { kind: 'number', value: String(seriesCount), label: seriesLabel, accent: palette.accent, star: false },
    { kind: 'number', value: avgRating !== '—' ? `${avgRating}/10` : '—', label: avgRatingLabel, accent: '#fbbf24', star: avgRating !== '—' }
  ];
  if (hasTopArtist) {
    tiles.push({ kind: 'artist', artist: topArtist, label: topArtistLabel, accent: '#f472b6' });
  }

  tiles.forEach((tile, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const tx = padX + col * (tileW + gap);
    const ty = gridY + row * (tileH + gap);

    drawGlassCard(ctx, tx, ty, tileW, tileH, 24, palette, false);

    ctx.save();
    const headerY = ty + (compactPost ? 28 : 34);
    const leftPad = hasTopArtist ? 30 : 26;
    ctx.beginPath();
    ctx.arc(tx + leftPad + 2, headerY, 6.5, 0, Math.PI * 2);
    ctx.fillStyle = tile.accent;
    ctx.fill();

    ctx.font = `700 ${compactPost ? 18 : hasTopArtist ? 20 : 19}px ${FONT_STACK}`;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.64)';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(truncateLine(ctx, tile.label, tileW - leftPad - 42), tx + leftPad + 18, headerY + 1);

    if (tile.kind === 'artist') {
      const a = tile.artist;
      let textX = tx + 28;
      const bodyCenterY = ty + tileH * 0.66;
      if (artistImg) {
        const avSize = compactPost ? 48 : 58;
        const avX = tx + 28;
        const avY = bodyCenterY - avSize / 2;
        drawCoverImage(ctx, artistImg, avX, avY, avSize, avSize, avSize / 2, 0.2);
        ctx.beginPath();
        ctx.arc(avX + avSize / 2, avY + avSize / 2, avSize / 2, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        textX = avX + avSize + 16;
      }
      const availW = tx + tileW - 24 - textX;
      ctx.font = `800 ${compactPost ? 24 : 29}px ${FONT_STACK}`;
      ctx.fillStyle = '#ffffff';
      ctx.textBaseline = 'bottom';
      ctx.fillText(truncateLine(ctx, a.name, availW), textX, bodyCenterY + 2);

      if (a.countText) {
        ctx.font = `600 ${compactPost ? 17 : 20}px ${FONT_STACK}`;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.62)';
        ctx.textBaseline = 'top';
        ctx.fillText(truncateLine(ctx, a.countText, availW), textX, bodyCenterY + 6);
      }
    } else {
      let numSize = hasTopArtist
        ? compactPost
          ? 44
          : isStory
          ? 60
          : 52
        : tile.star
        ? isStory
          ? 44
          : 40
        : isStory
        ? 60
        : 50;

      const starReserve = tile.star ? (hasTopArtist ? 44 : 38) : 0;
      const maxValW = tileW - leftPad * 2 - starReserve;
      ctx.font = `800 ${numSize}px ${FONT_STACK}`;
      while (numSize > 28 && ctx.measureText(tile.value).width > maxValW) {
        numSize -= 2;
        ctx.font = `800 ${numSize}px ${FONT_STACK}`;
      }

      ctx.fillStyle = '#ffffff';
      ctx.textBaseline = 'top';
      let valX = tx + leftPad;
      const valY = ty + (compactPost ? 50 : tileH - numSize - (isStory ? 30 : 24));
      if (tile.star) {
        const starR = hasTopArtist ? 17 : 15;
        drawStar(ctx, valX + starR, valY + numSize * 0.48, starR, starR * 0.45, '#fbbf24');
        valX += starReserve;
      }
      ctx.fillText(tile.value, valX, valY);
    }
    ctx.restore();
  });

  const rows = Math.ceil(tiles.length / cols);
  const afterGridY = gridY + tileH * rows + gap * (rows - 1);

  // Helper to draw the Top 3 Posters Shelf at custom vertical position & poster width
  const drawTopWorksShelf = (topY, posterW, showTitles = true) => {
    if (worksToShow.length === 0) return topY;
    ctx.save();
    ctx.font = `700 ${compactPost ? 18 : 20}px ${FONT_STACK}`;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText((labels.topWorks || 'MES COUPS DE CŒUR').toUpperCase(), padX, topY);
    ctx.restore();

    const shelfY = topY + (compactPost ? 28 : 38);
    const posterGap = compactPost ? 28 : 34;
    const posterH = Math.round(posterW * 1.5);
    const totalShelfW = worksToShow.length * posterW + (worksToShow.length - 1) * posterGap;
    const startX = (w - totalShelfW) / 2;

    worksToShow.forEach((work, idx) => {
      const px = startX + idx * (posterW + posterGap);
      const img = posterImgs[idx];

      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
      ctx.shadowBlur = 24;
      ctx.shadowOffsetY = 12;
      roundRectPath(ctx, px, shelfY, posterW, posterH, 18);
      ctx.fillStyle = '#1b1d28';
      ctx.fill();
      ctx.restore();

      if (img) {
        drawCoverImage(ctx, img, px, shelfY, posterW, posterH, 18, 0.3);
      }

      ctx.save();
      roundRectPath(ctx, px, shelfY, posterW, posterH, 18);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();

      if (work.rating > 0) {
        const pillH = compactPost ? 30 : 36;
        const formattedWorkScore = formatRatingScore(work.rating, locale);
        drawPill(ctx, `★ ${formattedWorkScore}/10`, px + 10, shelfY + posterH - pillH - 10, {
          font: `800 ${compactPost ? 16 : 19}px ${FONT_STACK}`,
          paddingX: compactPost ? 12 : 14,
          height: pillH,
          bg: 'rgba(10, 11, 18, 0.86)',
          border: 'rgba(251, 191, 36, 0.55)',
          color: '#fde68a'
        });
      }

      if (showTitles) {
        ctx.save();
        ctx.font = `700 ${compactPost ? 17 : 20}px ${FONT_STACK}`;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText(truncateLine(ctx, work.title, posterW + 14), px + posterW / 2, shelfY + posterH + 10);
        ctx.restore();
      }
    });

    return shelfY + posterH + (showTitles ? (compactPost ? 36 : 46) : 12);
  };

  // Helper to draw both annual charts side-by-side on the same horizontal row (12-bar Monthly left, 10-bar Ratings right)
  const drawAnnualDualCharts = (chartY, chartH) => {
    const sideGap = 20;
    const leftW = 496; // Proportional 12:10 split so bars in both charts share identical crisp width
    const rightW = contentW - leftW - sideGap;

    drawBarChartCard(
      ctx,
      padX,
      chartY,
      leftW,
      chartH,
      labels.monthlyChart || 'VISIONNAGES PAR MOIS',
      monthlyDistribution,
      palette,
      'activity',
      true
    );

    drawBarChartCard(
      ctx,
      padX + leftW + sideGap,
      chartY,
      rightW,
      chartH,
      labels.ratingsChart || 'RÉPARTITION DES NOTES',
      ratingDistribution,
      palette,
      'rating',
      true
    );
  };

  const footerLimitY = isStory ? h - 134 : h - 114;

  if (isAnnual) {
    // --- ANNUAL RECAP: BOTH CHARTS SIDE-BY-SIDE ON THE SAME ROW (Story & Post) ---
    if (isStory) {
      let nextY = afterGridY + (hasTopArtist ? 36 : 46);
      if (worksToShow.length > 0) {
        const posterW = hasTopArtist ? 224 : 256;
        nextY = drawTopWorksShelf(nextY, posterW, true) + (hasTopArtist ? 24 : 36);
      } else {
        nextY += 16;
      }
      const availH = footerLimitY - nextY;
      const chartH = Math.min(340, Math.max(220, availH));
      const chartY = nextY + Math.max(0, Math.floor((availH - chartH) / 2));
      drawAnnualDualCharts(chartY, chartH);
    } else {
      let nextY = afterGridY + (compactPost ? 18 : 28);
      if (worksToShow.length > 0) {
        const posterW = compactPost ? 132 : 156;
        nextY = drawTopWorksShelf(nextY, posterW, true) + (compactPost ? 12 : 18);
      }
      const availH = footerLimitY - nextY;
      const chartH = Math.min(320, Math.max(200, availH));
      const chartY = nextY + Math.max(0, Math.floor((availH - chartH) / 2));
      drawAnnualDualCharts(chartY, chartH);
    }
  } else {
    // --- ALL TIME OR MONTHLY RECAP ---
    const hasRatings = ratingDistribution.some(r => r.count > 0);
    if (isStory) {
      const posterW = hasTopArtist ? 226 : 256;
      const shelfEndY = drawTopWorksShelf(afterGridY + (hasTopArtist ? 36 : 46), posterW, true);
      if (hasRatings) {
        const chartTop = worksToShow.length > 0 ? shelfEndY + (hasTopArtist ? 24 : 36) : afterGridY + 48;
        const availH = footerLimitY - chartTop;
        const chartH = Math.min(320, Math.max(210, availH));
        const chartY = chartTop + Math.max(0, Math.floor((availH - chartH) / 2));
        drawBarChartCard(
          ctx,
          padX,
          chartY,
          contentW,
          chartH,
          labels.ratingsChart || 'RÉPARTITION DES NOTES',
          ratingDistribution,
          palette,
          'rating',
          false
        );
      }
    } else if (worksToShow.length > 0) {
      if (!hasTopArtist && hasRatings) {
        // 1x3 KPI row frees enough vertical space on Post to show both posters and rating chart cleanly
        const shelfEndY = drawTopWorksShelf(afterGridY + 26, 146, true);
        const chartTop = shelfEndY + 18;
        const chartH = Math.max(200, footerLimitY - chartTop);
        drawBarChartCard(
          ctx,
          padX,
          chartTop,
          contentW,
          chartH,
          labels.ratingsChart || 'RÉPARTITION DES NOTES',
          ratingDistribution,
          palette,
          'rating',
          false
        );
      } else {
        const posterW = hasTopArtist ? 190 : 224;
        const topOffset = hasTopArtist ? 26 : 48;
        drawTopWorksShelf(afterGridY + topOffset, posterW, true);
      }
    } else if (hasRatings) {
      const chartY = afterGridY + 32;
      const chartH = Math.min(320, footerLimitY - chartY);
      drawBarChartCard(
        ctx,
        padX,
        chartY,
        contentW,
        chartH,
        labels.ratingsChart || 'RÉPARTITION DES NOTES',
        ratingDistribution,
        palette,
        'rating',
        false
      );
    }
  }

  drawFooter(ctx, w, h, labels.footerTagline || '', isStory);

  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png', 1));
  return { canvas, blob, dataUrl: canvas.toDataURL('image/png') };
}

/**
 * Renders a branded HD PNG rating / review card for a movie or series.
 */
export async function renderMediaShareCard(options) {
  const {
    format = 'story', // 'story' (1080x1920 logical -> 1620x2880 px) | 'post' (1080x1350 -> 1620x2025 px)
    theme = 'backdrop', // 'backdrop' | 'mymovies' | 'holiday'
    locale = 'fr',
    title = '',
    mediaBadge = 'FILM',
    metaLine = '',
    posterPath = '',
    backdropPath = '',
    tmdbRating = 0,
    userPseudo = '',
    userUsername = '',
    userRating = 0,
    averageSubtitle = '',
    userStatusLabel = '',
    userComment = '',
    watchedLabel = '',
    includeComment = true,
    includeDate = true,
    labels = {}
  } = options;

  const isStory = format === 'story';
  const w = 1080;
  const h = isStory ? 1920 : 1350;
  const padX = 72;
  const contentW = w - padX * 2;
  const palette = PALETTES[theme] || PALETTES.backdrop;

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * RENDER_SCALE);
  canvas.height = Math.round(h * RENDER_SCALE);
  const ctx = canvas.getContext('2d');
  ctx.scale(RENDER_SCALE, RENDER_SCALE);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // Fetch original full-resolution poster (with w780 fallback) & w1280 backdrop for crisp social sharing
  const [logoImg, posterImg, backdropImg] = await Promise.all([
    loadLogo(),
    loadTmdbImage(posterPath, 'original', 'w780'),
    loadTmdbImage(backdropPath || posterPath, 'w1280', 'w780')
  ]);

  drawBackground(ctx, w, h, theme, backdropImg);
  drawHeader(ctx, w, logoImg, mediaBadge, palette, isStory);

  const effectiveComment = includeComment && userComment ? userComment.trim() : '';
  const effectiveDate = includeDate && watchedLabel ? watchedLabel.trim() : '';

  if (isStory) {
    // --- STORY 9:16 LAYOUT ---
    const posterW = 420;
    const posterH = 630;
    const posterX = (w - posterW) / 2;
    const posterY = 196;

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
    ctx.shadowBlur = 50;
    ctx.shadowOffsetY = 24;
    roundRectPath(ctx, posterX, posterY, posterW, posterH, 28);
    ctx.fillStyle = '#181a24';
    ctx.fill();
    ctx.restore();

    if (posterImg) {
      drawCoverImage(ctx, posterImg, posterX, posterY, posterW, posterH, 28, 0.3);
    }

    ctx.save();
    roundRectPath(ctx, posterX, posterY, posterW, posterH, 28);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    ctx.save();
    const titleSize = title.length > 28 ? 48 : 58;
    ctx.font = `900 ${titleSize}px ${FONT_STACK}`;
    const titleLines = wrapText(ctx, title, contentW, 2);
    const titleLineH = titleSize + 10;
    let cursorY = posterY + posterH + 46;

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    titleLines.forEach(line => {
      ctx.fillText(line, w / 2, cursorY);
      cursorY += titleLineH;
    });

    if (metaLine) {
      cursorY += 10;
      ctx.font = `600 26px ${FONT_STACK}`;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.68)';
      ctx.fillText(truncateLine(ctx, metaLine, contentW), w / 2, cursorY);
      cursorY += 42;
    }
    ctx.restore();

    const availTop = cursorY + 30;
    const availBottom = h - 142;
    const cardH = Math.min(availBottom - availTop, effectiveComment ? 600 : averageSubtitle ? 450 : 420);
    const cardY = availTop + Math.max(0, (availBottom - availTop - cardH) / 2);

    drawVerdictCard(ctx, padX, cardY, contentW, cardH, palette, {
      locale,
      userPseudo,
      userUsername,
      userRating,
      averageSubtitle,
      userStatusLabel,
      tmdbRating,
      comment: effectiveComment,
      watchedLabel: effectiveDate,
      labels,
      maxCommentLines: 5,
      isCompact: false
    });
  } else {
    // --- POST / DM 4:5 MAGAZINE LAYOUT ---
    const posterW = 316;
    const posterH = 474;
    const posterX = padX;
    const posterY = 158;

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
    ctx.shadowBlur = 40;
    ctx.shadowOffsetY = 20;
    roundRectPath(ctx, posterX, posterY, posterW, posterH, 26);
    ctx.fillStyle = '#181a24';
    ctx.fill();
    ctx.restore();

    if (posterImg) {
      drawCoverImage(ctx, posterImg, posterX, posterY, posterW, posterH, 26, 0.3);
    }

    ctx.save();
    roundRectPath(ctx, posterX, posterY, posterW, posterH, 26);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    const infoX = posterX + posterW + 44;
    const infoW = w - padX - infoX;
    let infoY = posterY + 24;

    ctx.save();
    const titleSize = title.length > 26 ? 44 : 54;
    ctx.font = `900 ${titleSize}px ${FONT_STACK}`;
    const titleLines = wrapText(ctx, title, infoW, 3);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    titleLines.forEach(line => {
      ctx.fillText(line, infoX, infoY);
      infoY += titleSize + 10;
    });

    if (metaLine) {
      infoY += 14;
      ctx.font = `600 25px ${FONT_STACK}`;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
      const metaLines = wrapText(ctx, metaLine, infoW, 2);
      metaLines.forEach(line => {
        ctx.fillText(line, infoX, infoY);
        infoY += 34;
      });
    }

    infoY += 20;
    if (tmdbRating > 0) {
      drawPill(ctx, `★ ${tmdbRating.toFixed(1).replace('.', ',')}/10 TMDB`, infoX, infoY, {
        font: `700 21px ${FONT_STACK}`,
        paddingX: 20,
        height: 44,
        bg: 'rgba(251, 191, 36, 0.16)',
        border: 'rgba(251, 191, 36, 0.42)',
        color: '#fde68a'
      });
      infoY += 60;
    }

    if (effectiveDate) {
      drawPill(ctx, effectiveDate, infoX, infoY, {
        font: `600 20px ${FONT_STACK}`,
        paddingX: 20,
        height: 42,
        bg: 'rgba(255, 255, 255, 0.09)',
        border: 'rgba(255, 255, 255, 0.16)',
        color: 'rgba(255, 255, 255, 0.88)'
      });
    }
    ctx.restore();

    const cardY = posterY + posterH + 40;
    const cardH = h - 122 - cardY;
    drawVerdictCard(ctx, padX, cardY, contentW, cardH, palette, {
      locale,
      userPseudo,
      userUsername,
      userRating,
      averageSubtitle,
      userStatusLabel,
      tmdbRating,
      comment: effectiveComment,
      watchedLabel: '',
      labels,
      maxCommentLines: 4,
      isCompact: true
    });
  }

  const cleanUserHandle = (userUsername || '').trim().replace(/^@/, '');
  const footerAuthor = cleanUserHandle ? `@${cleanUserHandle}` : userPseudo;
  const footerRight = footerAuthor
    ? (labels.sharedBy || `Partagé par ${footerAuthor}`).replace('{pseudo}', footerAuthor).trim()
    : labels.footerTagline || '';
  drawFooter(ctx, w, h, footerRight, isStory);

  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png', 1));
  return { canvas, blob, dataUrl: canvas.toDataURL('image/png') };
}

function drawVerdictCard(ctx, x, y, w, h, palette, data) {
  drawGlassCard(ctx, x, y, w, h, 34, palette, true);

  const cx = x + w / 2;
  const hasUserRating = data.userRating > 0;
  const hasComment = Boolean(data.comment);
  const hasPseudo = Boolean(data.userPseudo);

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';

  const headerBadgeH = hasPseudo ? 52 : 30;
  const avgSubH = hasUserRating && data.averageSubtitle ? (data.isCompact ? 34 : 38) : 0;
  const scoreBlockH = hasUserRating ? (data.isCompact ? 148 : 172) + avgSubH : 106;
  let commentLines = [];
  const commentFontSize = data.isCompact ? 25 : 28;
  const commentLineH = commentFontSize + 12;
  if (hasComment) {
    ctx.font = `italic 500 ${commentFontSize}px ${FONT_STACK}`;
    commentLines = wrapText(ctx, `« ${data.comment} »`, w - 110, data.maxCommentLines);
  }
  const commentH = commentLines.length > 0 ? commentLines.length * commentLineH + 22 : 0;
  const dateH = data.watchedLabel ? 60 : 0;

  const totalInnerH = headerBadgeH + 20 + scoreBlockH + commentH + dateH;
  let cy = y + Math.max(24, (h - totalInnerH) / 2);

  // Clear Author Attribution Pill ("Note de Charles  @charles_m" with monogram avatar)
  if (hasPseudo) {
    const pillLabel = hasUserRating
      ? (data.labels.ratedBy || `Note de ${data.userPseudo}`).replace('{pseudo}', data.userPseudo).trim()
      : (data.labels.sharedBy || `Partagé par ${data.userPseudo}`).replace('{pseudo}', data.userPseudo).trim();
    drawAuthorPill(ctx, cx, cy, pillLabel, data.userPseudo, palette, data.userUsername);
    cy += headerBadgeH + 20;
  } else {
    const eyebrowText = hasUserRating
      ? data.labels.myRating || 'MA NOTE'
      : data.userStatusLabel
      ? data.labels.myStatus || 'MON SUIVI'
      : data.labels.tmdbScore || 'NOTE TMDB';
    ctx.font = `700 22px ${FONT_STACK}`;
    ctx.fillStyle = palette.accent;
    ctx.fillText(eyebrowText.toUpperCase(), cx, cy);
    cy += headerBadgeH + 18;
  }

  // Score + Fractional Stars + Optional Multi-Watch Average Subtitle OR Status Pill
  if (hasUserRating) {
    const scoreStr = formatRatingScore(data.userRating, data.locale);
    const bigSize = data.isCompact ? 82 : 100;
    ctx.font = `900 ${bigSize}px ${FONT_STACK}`;
    const scoreW = ctx.measureText(scoreStr).width;
    ctx.font = `700 ${data.isCompact ? 38 : 46}px ${FONT_STACK}`;
    const denomW = ctx.measureText('/10').width;
    const totalScoreW = scoreW + 8 + denomW;
    const startX = cx - totalScoreW / 2;

    ctx.textAlign = 'left';
    ctx.font = `900 ${bigSize}px ${FONT_STACK}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(scoreStr, startX, cy);

    ctx.font = `700 ${data.isCompact ? 38 : 46}px ${FONT_STACK}`;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.48)';
    ctx.fillText('/10', startX + scoreW + 8, cy + (data.isCompact ? 34 : 44));

    const starStep = 44;
    const starsW = 9 * starStep;
    const starStartX = cx - starsW / 2;
    const starY = cy + bigSize + (data.isCompact ? 26 : 32);
    for (let i = 1; i <= 10; i++) {
      const fillFraction = Math.max(0, Math.min(1, data.userRating - (i - 1)));
      drawStarWithFill(
        ctx,
        starStartX + (i - 1) * starStep,
        starY,
        16,
        7.5,
        fillFraction,
        '#fbbf24',
        'rgba(255, 255, 255, 0.14)'
      );
    }

    if (data.averageSubtitle) {
      ctx.textAlign = 'center';
      ctx.font = `700 ${data.isCompact ? 20 : 22}px ${FONT_STACK}`;
      ctx.fillStyle = palette.accent;
      ctx.fillText(data.averageSubtitle, cx, starY + (data.isCompact ? 26 : 30));
    }

    cy += scoreBlockH;
  } else if (data.userStatusLabel) {
    drawPill(ctx, data.userStatusLabel, cx, cy + 14, {
      font: `800 32px ${FONT_STACK}`,
      paddingX: 36,
      height: 66,
      bg: palette.pillBg,
      border: palette.pillBorder,
      color: '#ffffff',
      align: 'center'
    });
    cy += scoreBlockH;
  } else if (data.tmdbRating > 0) {
    const scoreStr = data.tmdbRating.toFixed(1).replace('.', ',');
    ctx.textAlign = 'center';
    ctx.font = `900 84px ${FONT_STACK}`;
    ctx.fillStyle = '#fde68a';
    ctx.fillText(`★ ${scoreStr}/10`, cx, cy + 8);
    cy += scoreBlockH;
  }

  // Review Comment Quote
  if (commentLines.length > 0) {
    cy += 16;
    ctx.textAlign = 'center';
    ctx.font = `italic 500 ${commentFontSize}px ${FONT_STACK}`;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    commentLines.forEach(line => {
      ctx.fillText(line, cx, cy);
      cy += commentLineH;
    });
  }

  // Watched Date Pill (Story layout)
  if (data.watchedLabel) {
    cy += 20;
    drawPill(ctx, data.watchedLabel, cx, cy, {
      font: `600 22px ${FONT_STACK}`,
      paddingX: 24,
      height: 44,
      bg: 'rgba(255, 255, 255, 0.09)',
      border: 'rgba(255, 255, 255, 0.16)',
      color: 'rgba(255, 255, 255, 0.85)',
      align: 'center'
    });
  }

  ctx.restore();
}

/**
 * Renders a branded HD PNG Top 10 showcase card (Podium #1-#3 + Ranked List #4-#10).
 */
export async function renderTopTenShareCard(options) {
  const {
    format = 'story', // 'story' (1080x1920 logical -> 1620x2880 px) | 'post' (1080x1350 -> 1620x2025 px)
    theme = 'mymovies', // 'mymovies' | 'holiday'
    locale = 'fr',
    pseudo = '',
    username = '',
    categoryBadge = 'TOP 10 GLOBAL',
    headline = '',
    items = [], // [{ rank, title, posterPath, mediaType, releaseYear, rating }]
    showTypeLabels = false,
    labels = {}
  } = options;

  const isStory = format === 'story';
  const w = 1080;
  const h = isStory ? 1920 : 1350;
  const padX = 72;
  const contentW = w - padX * 2;
  const palette = PALETTES[theme] || PALETTES.mymovies;

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * RENDER_SCALE);
  canvas.height = Math.round(h * RENDER_SCALE);
  const ctx = canvas.getContext('2d');
  ctx.scale(RENDER_SCALE, RENDER_SCALE);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const list = items.slice(0, 10);
  const podium = list.slice(0, 3);
  const rest = list.slice(3, 10);

  // Preload logo + high-res posters (#1-#3 w780, #4-#10 w342) in parallel
  const [logoImg, ...allPosters] = await Promise.all([
    loadLogo(),
    ...podium.map(item => loadTmdbImage(item.posterPath, 'w780', 'w500')),
    ...rest.map(item => loadTmdbImage(item.posterPath, 'w342', 'w185'))
  ]);
  const podiumImgs = allPosters.slice(0, podium.length);
  const restImgs = allPosters.slice(podium.length);

  drawBackground(ctx, w, h, theme, null);
  drawHeader(ctx, w, logoImg, categoryBadge, palette, isStory, !isStory);

  // User Headline
  const handle = (username || pseudo || '').trim().replace(/^@/, '');
  const titleY = isStory ? 186 : 134;
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  if (handle) {
    ctx.font = `700 ${isStory ? 25 : 22}px ${FONT_STACK}`;
    ctx.fillStyle = palette.accent;
    ctx.fillText(`@${handle}`, padX, titleY);
  }
  ctx.font = `800 ${isStory ? 48 : 40}px ${FONT_STACK}`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(truncateLine(ctx, headline, contentW), padX, titleY + (handle ? (isStory ? 34 : 28) : 0));
  ctx.restore();

  const footerLimitY = isStory ? h - 134 : h - 114;

  const medalStyles = [
    { bgStart: '#fbbf24', bgEnd: '#d97706', text: '#1c1917', border: 'rgba(251, 191, 36, 0.78)' },
    { bgStart: '#f1f5f9', bgEnd: '#94a3b8', text: '#0f172a', border: 'rgba(226, 232, 240, 0.65)' },
    { bgStart: '#f59e0b', bgEnd: '#92400e', text: '#ffffff', border: 'rgba(245, 158, 11, 0.65)' }
  ];

  // --- PODIUM #1 - #3 ---
  const hasRest = rest.length > 0;
  const posterW = hasRest ? (isStory ? 282 : 236) : isStory ? 290 : 276;
  const posterH = Math.round(posterW * 1.5);
  const posterGap = hasRest ? (isStory ? 45 : 44) : 34;
  const podiumBlockH = posterH + 54;
  const contentTopY = isStory ? 296 : 222;
  const podiumY = hasRest
    ? contentTopY
    : contentTopY + Math.max(0, Math.floor((footerLimitY - contentTopY - podiumBlockH) / 2));

  const totalPodiumW = podium.length * posterW + Math.max(0, podium.length - 1) * posterGap;
  const podiumStartX = (w - totalPodiumW) / 2;

  podium.forEach((item, idx) => {
    const px = podiumStartX + idx * (posterW + posterGap);
    const py = podiumY;
    const img = podiumImgs[idx];
    const medal = medalStyles[idx] || medalStyles[2];

    ctx.save();
    ctx.shadowColor = idx === 0 ? 'rgba(251, 191, 36, 0.22)' : 'rgba(0, 0, 0, 0.55)';
    ctx.shadowBlur = idx === 0 ? 34 : 26;
    ctx.shadowOffsetY = 14;
    roundRectPath(ctx, px, py, posterW, posterH, 20);
    ctx.fillStyle = '#1b1d28';
    ctx.fill();
    ctx.restore();

    if (img) {
      drawCoverImage(ctx, img, px, py, posterW, posterH, 20, 0.3);
    }

    ctx.save();
    roundRectPath(ctx, px, py, posterW, posterH, 20);
    ctx.strokeStyle = medal.border;
    ctx.lineWidth = idx === 0 ? 2.5 : 1.75;
    ctx.stroke();

    // Medal Rank Badge (#1, #2, #3)
    const badgeW = isStory ? 58 : 52;
    const badgeH = isStory ? 38 : 34;
    const bx = px + 12;
    const by = py + 12;
    roundRectPath(ctx, bx, by, badgeW, badgeH, 11);
    const mGrad = ctx.createLinearGradient(bx, by, bx + badgeW, by + badgeH);
    mGrad.addColorStop(0, medal.bgStart);
    mGrad.addColorStop(1, medal.bgEnd);
    ctx.fillStyle = mGrad;
    ctx.fill();

    ctx.font = `900 ${isStory ? 22 : 19}px ${FONT_STACK}`;
    ctx.fillStyle = medal.text;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`#${item.rank || idx + 1}`, bx + badgeW / 2, by + badgeH / 2 + 1);
    ctx.restore();

    if (item.rating > 0) {
      const pillH = isStory ? 34 : 30;
      const formattedScore = formatRatingScore(item.rating, locale);
      drawPill(ctx, `★ ${formattedScore}/10`, px + 12, py + posterH - pillH - 12, {
        font: `800 ${isStory ? 18 : 16}px ${FONT_STACK}`,
        paddingX: isStory ? 14 : 11,
        height: pillH,
        bg: 'rgba(10, 11, 18, 0.88)',
        border: 'rgba(251, 191, 36, 0.55)',
        color: '#fde68a'
      });
    }

    // Work title under poster
    ctx.save();
    ctx.font = `700 ${isStory ? 21 : 18}px ${FONT_STACK}`;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(truncateLine(ctx, item.title, posterW + 16), px + posterW / 2, py + posterH + 12);
    ctx.restore();
  });

  // --- RANKED LIST #4 - #10 ---
  if (hasRest) {
    const listTopY = podiumY + posterH + (isStory ? 62 : 52);
    const availH = footerLimitY - listTopY;

    if (isStory) {
      // Single-column crisp glass cards on Story 9:16
      const rowGap = 15;
      const rowH = Math.min(124, Math.floor((availH - rowGap * (rest.length - 1)) / rest.length));
      const totalListH = rest.length * rowH + (rest.length - 1) * rowGap;
      const startY = listTopY + Math.max(0, Math.floor((availH - totalListH) / 2));

      rest.forEach((item, idx) => {
        const rankNum = item.rank || idx + 4;
        const ry = startY + idx * (rowH + rowGap);
        drawGlassCard(ctx, padX, ry, contentW, rowH, 20, palette, false);

        ctx.save();
        // Rank pill
        const rBoxSize = 46;
        const rx = padX + 20;
        const rcy = ry + rowH / 2;
        roundRectPath(ctx, rx, rcy - rBoxSize / 2, rBoxSize, rBoxSize, 13);
        ctx.fillStyle = palette.pillBg;
        ctx.fill();
        ctx.strokeStyle = palette.pillBorder;
        ctx.lineWidth = 1.25;
        ctx.stroke();

        ctx.font = `800 22px ${FONT_STACK}`;
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`#${rankNum}`, rx + rBoxSize / 2, rcy + 1);

        // Mini poster
        const thumbH = Math.min(rowH - 22, 94);
        const thumbW = Math.round(thumbH * (2 / 3));
        const tx = rx + rBoxSize + 18;
        const ty = rcy - thumbH / 2;
        roundRectPath(ctx, tx, ty, thumbW, thumbH, 10);
        ctx.fillStyle = '#1b1d28';
        ctx.fill();
        if (restImgs[idx]) {
          drawCoverImage(ctx, restImgs[idx], tx, ty, thumbW, thumbH, 10, 0.3);
        }

        // Right-aligned rating pill (if rated)
        let rightReserve = 24;
        if (item.rating > 0) {
          const scoreStr = `★ ${formatRatingScore(item.rating, locale)}/10`;
          const pW = drawPill(ctx, scoreStr, padX + contentW - 22, rcy - 18, {
            font: `800 19px ${FONT_STACK}`,
            paddingX: 16,
            height: 36,
            bg: 'rgba(251, 191, 36, 0.14)',
            border: 'rgba(251, 191, 36, 0.4)',
            color: '#fde68a',
            align: 'right'
          });
          rightReserve = pW + 40;
        }

        // Title + Metadata
        const metaX = tx + thumbW + 20;
        const metaW = padX + contentW - rightReserve - metaX;
        const subParts = [];
        if (showTypeLabels) {
          subParts.push(item.mediaType === 'serie' ? labels.series || 'Série' : labels.movie || 'Film');
        }
        if (item.releaseYear) subParts.push(item.releaseYear);
        const subLine = subParts.join(' · ');

        ctx.textAlign = 'left';
        ctx.font = `800 26px ${FONT_STACK}`;
        ctx.fillStyle = '#ffffff';
        ctx.textBaseline = subLine ? 'bottom' : 'middle';
        ctx.fillText(truncateLine(ctx, item.title, metaW), metaX, subLine ? rcy - 1 : rcy + 1);

        if (subLine) {
          ctx.font = `600 19px ${FONT_STACK}`;
          ctx.fillStyle = 'rgba(255, 255, 255, 0.56)';
          ctx.textBaseline = 'top';
          ctx.fillText(truncateLine(ctx, subLine, metaW), metaX, rcy + 6);
        }
        ctx.restore();
      });
    } else {
      // 2-column compact glass grid on Post 4:5 (up to 4 rows)
      const cols = 2;
      const colGap = 18;
      const colW = (contentW - colGap) / cols;
      const numRows = Math.ceil(rest.length / cols);
      const rowGap = 14;
      const rowH = Math.min(130, Math.floor((availH - rowGap * (numRows - 1)) / numRows));
      const totalGridH = numRows * rowH + (numRows - 1) * rowGap;
      const startY = listTopY + Math.max(0, Math.floor((availH - totalGridH) / 2));

      rest.forEach((item, idx) => {
        const rankNum = item.rank || idx + 4;
        const row = Math.floor(idx / cols);
        const col = idx % cols;
        const isLastLonely = rest.length % 2 === 1 && idx === rest.length - 1;
        const cxCard = isLastLonely ? (w - colW) / 2 : padX + col * (colW + colGap);
        const cyCard = startY + row * (rowH + rowGap);
        const rcy = cyCard + rowH / 2;

        drawGlassCard(ctx, cxCard, cyCard, colW, rowH, 18, palette, false);

        ctx.save();
        // Rank badge
        const rBoxSize = 38;
        const rx = cxCard + 14;
        roundRectPath(ctx, rx, rcy - rBoxSize / 2, rBoxSize, rBoxSize, 11);
        ctx.fillStyle = palette.pillBg;
        ctx.fill();
        ctx.strokeStyle = palette.pillBorder;
        ctx.lineWidth = 1.2;
        ctx.stroke();

        ctx.font = `800 18px ${FONT_STACK}`;
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`#${rankNum}`, rx + rBoxSize / 2, rcy + 1);

        // Mini poster
        const thumbH = Math.min(rowH - 22, 92);
        const thumbW = Math.round(thumbH * (2 / 3));
        const tx = rx + rBoxSize + 12;
        const ty = rcy - thumbH / 2;
        roundRectPath(ctx, tx, ty, thumbW, thumbH, 9);
        ctx.fillStyle = '#1b1d28';
        ctx.fill();
        if (restImgs[idx]) {
          drawCoverImage(ctx, restImgs[idx], tx, ty, thumbW, thumbH, 9, 0.3);
        }

        // Title (up to 2 lines) + subtle meta/rating
        const textX = tx + thumbW + 14;
        const textW = cxCard + colW - 14 - textX;
        ctx.textAlign = 'left';
        ctx.font = `800 21px ${FONT_STACK}`;
        const lines = wrapText(ctx, item.title, textW, 2);

        const subParts = [];
        if (item.releaseYear) subParts.push(item.releaseYear);
        if (item.rating > 0) subParts.push(`★ ${formatRatingScore(item.rating, locale)}/10`);
        const subLine = subParts.join(' · ');

        const lineH = 26;
        const blockH = lines.length * lineH + (subLine ? 24 : 0);
        let textY = rcy - blockH / 2;

        ctx.fillStyle = '#ffffff';
        ctx.textBaseline = 'top';
        lines.forEach(line => {
          ctx.fillText(line, textX, textY);
          textY += lineH;
        });

        if (subLine) {
          ctx.font = `700 16px ${FONT_STACK}`;
          ctx.fillStyle = item.rating > 0 ? '#fde68a' : 'rgba(255, 255, 255, 0.56)';
          ctx.fillText(truncateLine(ctx, subLine, textW), textX, textY + 4);
        }
        ctx.restore();
      });
    }
  }

  drawFooter(ctx, w, h, labels.footerTagline || '', isStory);

  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png', 1));
  return { canvas, blob, dataUrl: canvas.toDataURL('image/png') };
}
