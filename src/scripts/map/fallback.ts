/**
 * Static 2D drawing of the freight map for devices without GPU-backed WebGL.
 * A canvas is not a Largest Contentful Paint candidate, so this costs the
 * page nothing in Core Web Vitals.
 */
import data from '../../data/europe.json';

type V2 = [number, number];

export function drawStaticMap(canvas: HTMLCanvasElement) {
  const g = data.grid;
  const bin = atob(g.cells);
  const cells: [number, number, boolean][] = [];
  for (let r = 0; r < g.rows; r++) {
    for (let c = 0; c < g.cols; c++) {
      const i = r * g.cols + c;
      const v = (bin.charCodeAt(i >> 2) >> ((i & 3) * 2)) & 3;
      if (v) cells.push([-1 + c * g.spacing + (r % 2 ? g.spacing / 2 : 0), -g.halfH + r * g.rowH, v === 2]);
    }
  }

  const draw = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    // Wide screens: map on the right, clear of the text. Phones: centred under the title.
    const wide = w / h > 1.05;
    const mapW = wide ? Math.min(w * 0.62, h * 1.25) : w * 1.3;
    const s = mapW / 2;
    const cx = wide ? w - mapW / 2 - w * 0.03 : w / 2;
    const cy = wide ? h * 0.5 : h * 0.58;
    const P = ([x, y]: V2 | [number, number, boolean]): V2 => [cx + x * s, cy - y * s];

    const r = Math.max(1, g.spacing * s * 0.27);
    for (const cell of cells) {
      const [px, py] = P(cell);
      ctx.fillStyle = cell[2] ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.4)';
      ctx.beginPath();
      ctx.arc(px, py, cell[2] ? r * 1.15 : r, 0, Math.PI * 2);
      ctx.fill();
    }
    const lane = (pts: V2[], color: string, width: number, dash: number[] = []) => {
      ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      ctx.setLineDash(dash);
      ctx.beginPath();
      pts.forEach((p, i) => { const [x, y] = P(p); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
      ctx.stroke();
    };
    const L = data.lanes as unknown as Record<string, V2[]>;
    lane(L['bg-ham'], 'rgba(255,255,255,0.5)', 2);
    lane(L['pl-fr'], 'rgba(255,255,255,0.5)', 2);
    lane(L['bg-de'], 'rgba(255,255,255,0.45)', 2, [5, 6]);
    lane(L['nl-bg'], '#ff6b1a', 3.5);
    ctx.setLineDash([]);
  };

  draw();
  new ResizeObserver(draw).observe(canvas);
}
