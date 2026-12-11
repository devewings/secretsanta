type RgbTuple = [number, number, number];

interface SkyStop {
  hour: number;
  top: RgbTuple;
  mid: RgbTuple;
  bottom: RgbTuple;
}

const SKY_STOPS: SkyStop[] = [
  { hour: 0, top: [6, 14, 27], mid: [11, 26, 49], bottom: [18, 40, 72] },
  { hour: 5, top: [10, 23, 43], mid: [18, 39, 70], bottom: [30, 59, 99] },
  { hour: 6.5, top: [29, 59, 102], mid: [58, 100, 148], bottom: [110, 151, 190] },
  { hour: 8.5, top: [108, 168, 219], mid: [156, 201, 238], bottom: [203, 228, 250] },
  { hour: 12, top: [158, 206, 244], mid: [196, 227, 251], bottom: [228, 242, 254] },
  { hour: 15.5, top: [126, 184, 231], mid: [172, 212, 245], bottom: [212, 234, 252] },
  { hour: 17.5, top: [35, 67, 110], mid: [58, 96, 143], bottom: [93, 130, 172] },
  { hour: 19.5, top: [15, 35, 64], mid: [24, 52, 92], bottom: [35, 73, 123] },
  { hour: 22, top: [7, 17, 31], mid: [13, 31, 56], bottom: [19, 42, 74] },
  { hour: 24, top: [6, 14, 27], mid: [11, 26, 49], bottom: [18, 40, 72] },
];

function lerpChannel(a: number, b: number, t: number): number {
  return Math.round(a + (b - a) * t);
}

function lerpRgb(a: RgbTuple, b: RgbTuple, t: number): RgbTuple {
  return [
    lerpChannel(a[0], b[0], t),
    lerpChannel(a[1], b[1], t),
    lerpChannel(a[2], b[2], t),
  ];
}

function toHex([r, g, b]: RgbTuple): string {
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

function relativeLuminance([r, g, b]: RgbTuple): number {
  const [rs, gs, bs] = [r, g, b].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
}

export function applyTimeOfDaySkyTheme(date: Date = new Date()): void {
  const hour = date.getHours() + date.getMinutes() / 60;

  let prev = SKY_STOPS[0];
  let next = SKY_STOPS[SKY_STOPS.length - 1];
  for (let i = 0; i < SKY_STOPS.length - 1; i += 1) {
    if (hour >= SKY_STOPS[i].hour && hour <= SKY_STOPS[i + 1].hour) {
      prev = SKY_STOPS[i];
      next = SKY_STOPS[i + 1];
      break;
    }
  }

  const span = next.hour - prev.hour || 1;
  const rawT = Math.min(1, Math.max(0, (hour - prev.hour) / span));
  // Smoothstep easing for natural sky transitions
  const t = rawT * rawT * (3 - 2 * rawT);

  const top = lerpRgb(prev.top, next.top, t);
  const mid = lerpRgb(prev.mid, next.mid, t);
  const bottom = lerpRgb(prev.bottom, next.bottom, t);

  const isDarkSky = relativeLuminance(mid) < 0.34;
  const root = document.documentElement;
  const topHex = toHex(top);

  root.style.setProperty('--sky-top', topHex);
  root.style.setProperty('--sky-mid', toHex(mid));
  root.style.setProperty('--sky-bottom', toHex(bottom));
  root.style.setProperty('--sky-ink', isDarkSky ? '#FFFFFF' : '#0F2438');
  root.style.setProperty('--sky-ink-muted', isDarkSky ? '#BFD4E8' : '#334E68');
  root.style.setProperty('--sky-ink-subtle', isDarkSky ? '#9FB9D1' : '#486581');
  root.style.setProperty('--sky-hover', isDarkSky ? 'rgba(255, 255, 255, 0.12)' : 'rgba(255, 255, 255, 0.65)');
  root.style.setProperty('--sky-header-bg', isDarkSky ? 'rgba(9, 21, 38, 0.82)' : 'rgba(240, 248, 255, 0.86)');
  root.style.setProperty('--sky-header-border', isDarkSky ? 'rgba(255, 255, 255, 0.12)' : 'rgba(182, 216, 242, 0.85)');
  root.style.setProperty('--snow-glow', isDarkSky ? 'rgba(219, 238, 255, 0.55)' : 'rgba(96, 152, 198, 0.52)');
  root.dataset.skyTone = isDarkSky ? 'dark' : 'light';

  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) {
    themeMeta.setAttribute('content', topHex);
  }
}
