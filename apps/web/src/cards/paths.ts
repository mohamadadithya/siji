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
