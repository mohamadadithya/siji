// An ellipse as path data, turned by `angle` degrees, so several can share one path.
export function oval(x: number, y: number, rx: number, ry: number, angle = 0): string {
  const turn = (angle * Math.PI) / 180;
  const [dx, dy] = [rx * Math.cos(turn), rx * Math.sin(turn)].map((n) => Number(n.toFixed(4))) as [
    number,
    number,
  ];
  const arc = `a${rx} ${ry} ${angle} 1 0`;
  return `M${x - dx} ${y - dy} ${arc} ${2 * dx} ${2 * dy} ${arc} ${-2 * dx} ${-2 * dy} Z`;
}

// A heart around a point, `r` from its middle to its tip.
export const heart = (x: number, y: number, r: number) =>
  `M${x} ${y + r} C${x - 1.7 * r} ${y - 0.1 * r} ${x - 0.9 * r} ${y - 1.3 * r} ${x} ${y - 0.4 * r} C${x + 0.9 * r} ${y - 1.3 * r} ${x + 1.7 * r} ${y - 0.1 * r} ${x} ${y + r} Z`;
