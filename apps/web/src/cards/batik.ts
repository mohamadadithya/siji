// The batik behind the characters: one small tile per color, repeated over the card. Tiles are
// in card units (a card is 100 wide) and seamless on every side.
import { heart, oval } from './paths';

export type Batik = { width: number; height: number; art: string };

const fill = (d: string, color: string) => `<path d="${d}" fill="${color}"/>`;
const line = (d: string, color: string, width: number) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round"/>`;

// Parang: rows of leaning blades with a line between them. The rows run at 45 degrees, so a
// square tile of one diagonal step repeats without a seam.
function parang(color: string): Batik {
  const step = 11;
  const steps = [-2, -1, 0, 1, 2];
  const rows = steps.flatMap((row) =>
    steps.map((column) => {
      const [x, y] = [column * step, row * step];
      return `M${x + 1} ${y + 8.6} c4 0 4 -6.4 7.6 -6.4 s3.4 4 0 4`;
    }),
  );
  const seams = steps.map((row) => `M${-3 * step} ${row * step} H${3 * step}`);
  const size = step * Math.SQRT2;
  const art = `<g transform="rotate(-45)">${line(rows.join(''), color, 1.8)}${line(seams.join(''), color, 1)}</g>`;
  return { width: size, height: size, art };
}

// Kawung: palm fruit cut across, four seeds around a point.
function kawung(color: string): Batik {
  const seeds = [
    oval(6, 6, 4, 7.4, 45),
    oval(18, 6, 4, 7.4, -45),
    oval(6, 18, 4, 7.4, -45),
    oval(18, 18, 4, 7.4, 45),
  ];
  const points = [0, 24].flatMap((x) => [0, 24].map((y) => oval(x, y, 1.6, 1.6)));
  const art = fill([...seeds, ...points, oval(12, 12, 1.6, 1.6)].join(''), color);
  return { width: 24, height: 24, art };
}

// Mega mendung: rain clouds in layered outlines, every other row shifted by half a cloud.
function megaMendung(color: string): Batik {
  const cloud = (x: number, y: number) =>
    [0, 3.6, 7.2]
      .map((inset) => {
        const [left, right] = [x + 3 + inset, x + 41 - inset];
        const [low, side, high] = [y + 19, y + 8 + inset * 0.7, y + inset];
        return `M${left} ${low} C${left} ${side + 1} ${left + 9} ${side} ${x + 14} ${side + 2} C${x + 15} ${high} ${x + 29} ${high} ${x + 30} ${side + 2} C${right - 9} ${side} ${right} ${side + 1} ${right} ${low}`;
      })
      .join('');
  const art = line([cloud(0, 1), cloud(-22, 23), cloud(22, 23)].join(''), color, 1.9);
  return { width: 44, height: 44, art };
}

// Truntum: small scattered stars.
function truntum(color: string): Batik {
  const star = (x: number, y: number) =>
    [0, 45, 90, 135].map((angle) => oval(x, y, 1.1, 4.2, angle)).join('');
  const art = fill(
    star(5, 5) + star(15, 15) + oval(15, 5, 1.2, 1.2) + oval(5, 15, 1.2, 1.2),
    color,
  );
  return { width: 20, height: 20, art };
}

// Hearts, large and small, for the night market.
function hearts(color: string): Batik {
  const art = fill(
    heart(6, 6, 4) + heart(18, 18, 4) + heart(18, 6, 1.8) + heart(6, 18, 1.8),
    color,
  );
  return { width: 24, height: 24, art };
}

export const batik = {
  koral: parang('#FF816F'),
  kunyit: kawung('#FFD56A'),
  laut: megaMendung('#467FEB'),
  plum: truntum('#6D3C9A'),
  wild: truntum('#3F2C58'),
  back: kawung('#1D907E'),
};

export const nightBatik: typeof batik = {
  koral: parang('#A92B4A'),
  kunyit: kawung('#EDAA1F'),
  laut: megaMendung('#2350BF'),
  plum: truntum('#5E2299'),
  wild: hearts('#4A1F4E'),
  back: hearts('#1B3F63'),
};

// For a CSS background: the browser draws the tile once and shares it between cards.
export const batikUrl = ({ width, height, art }: Batik) =>
  `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}">${art}</svg>`,
  )}")`;
