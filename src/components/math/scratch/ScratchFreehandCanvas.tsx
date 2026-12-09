import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { Download, Eraser, Grid, RotateCcw, Trash2 } from 'lucide-react';

type CanvasBgMode = 'grid' | 'axes' | 'blank';
type InkColor = '#34d399' | '#38bdf8' | '#fbbf24';

interface StrokePoint {
  x: number;
  y: number;
}

interface Stroke {
  color: string;
  width: number;
  isEraser: boolean;
  points: StrokePoint[];
}

const INK_COLORS: readonly { value: InkColor; label: string }[] = [
  { value: '#34d399', label: 'Emerald ink' },
  { value: '#38bdf8', label: 'Sky ink' },
  { value: '#fbbf24', label: 'Amber ink' },
];

export const ScratchFreehandCanvas = memo(function ScratchFreehandCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [bgMode, setBgMode] = useState<CanvasBgMode>('axes');
  const [ink, setInk] = useState<InkColor>('#34d399');
  const [isEraser, setIsEraser] = useState(false);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const activeStrokeRef = useRef<Stroke | null>(null);

  const redraw = useCallback(
    (list: readonly Stroke[], current?: Stroke | null) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Dark canvas background
      ctx.fillStyle = '#0d1016';
      ctx.fillRect(0, 0, w, h);

      if (bgMode === 'grid' || bgMode === 'axes') {
        ctx.strokeStyle = 'rgba(255,255,255,0.06)';
        ctx.lineWidth = 1;
        const step = 28;
        ctx.beginPath();
        for (let x = step; x < w; x += step) {
          ctx.moveTo(x, 0);
          ctx.lineTo(x, h);
        }
        for (let y = step; y < h; y += step) {
          ctx.moveTo(0, y);
          ctx.lineTo(w, y);
        }
        ctx.stroke();
      }

      if (bgMode === 'axes') {
        const cx = Math.round(w / 2);
        const cy = Math.round(h / 2);
        ctx.strokeStyle = 'rgba(255,255,255,0.28)';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(12, cy);
        ctx.lineTo(w - 12, cy);
        ctx.moveTo(cx, 12);
        ctx.lineTo(cx, h - 12);
        ctx.stroke();
      }

      const drawStroke = (s: Stroke) => {
        if (s.points.length === 0) return;
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = s.isEraser ? '#0d1016' : s.color;
        ctx.lineWidth = s.width;
        ctx.beginPath();
        ctx.moveTo(s.points[0].x, s.points[0].y);
        for (let i = 1; i < s.points.length; i += 1) {
          ctx.lineTo(s.points[i].x, s.points[i].y);
        }
        if (s.points.length === 1) {
          ctx.lineTo(s.points[0].x + 0.1, s.points[0].y + 0.1);
        }
        ctx.stroke();
        ctx.restore();
      };

      for (const s of list) drawStroke(s);
      if (current) drawStroke(current);
    },
    [bgMode]
  );

  useEffect(() => {
    redraw(strokes);
  }, [redraw, strokes]);

  const toCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>): StrokePoint => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / Math.max(1, rect.width)) * canvas.width,
      y: ((e.clientY - rect.top) / Math.max(1, rect.height)) * canvas.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = toCanvasPoint(e);
    const stroke: Stroke = {
      color: ink,
      width: isEraser ? 14 : 2.5,
      isEraser,
      points: [pt],
    };
    activeStrokeRef.current = stroke;
    redraw(strokes, stroke);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const cur = activeStrokeRef.current;
    if (!cur) return;
    cur.points.push(toCanvasPoint(e));
    redraw(strokes, cur);
  };

  const finishStroke = () => {
    const cur = activeStrokeRef.current;
    if (!cur) return;
    activeStrokeRef.current = null;
    setStrokes((prev) => [...prev, cur]);
  };

  const handleExportPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `math-sketch-${Date.now()}.png`;
    a.click();
  };

  return (
    <div data-testid="scratch-freehand-canvas" className="flex-1 min-h-0 flex flex-col gap-2">
      {/* Toolbar */}
      <div className="flex items-center justify-between gap-1.5 flex-wrap">
        <div className="flex items-center gap-1">
          {INK_COLORS.map((c) => (
            <button
              key={c.value}
              type="button"
              aria-label={c.label}
              onClick={() => {
                setInk(c.value);
                setIsEraser(false);
              }}
              className={`w-5 h-5 rounded-full border-2 transition-transform ${
                !isEraser && ink === c.value ? 'border-white scale-110' : 'border-transparent opacity-75 hover:opacity-100'
              }`}
              style={{ backgroundColor: c.value }}
            />
          ))}
          <button
            type="button"
            aria-label="Eraser"
            aria-pressed={isEraser}
            onClick={() => setIsEraser((v) => !v)}
            className={`ml-1 px-2 py-1 rounded text-[10.5px] inline-flex items-center gap-1 border ${
              isEraser
                ? 'bg-white/15 border-white/30 text-white'
                : 'bg-white/[0.04] border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-white'
            }`}
          >
            <Eraser className="w-3 h-3" aria-hidden="true" />
            <span>Erase</span>
          </button>
        </div>

        <div className="flex items-center gap-1 text-[10.5px] font-mono">
          <button
            type="button"
            onClick={() => setBgMode((m) => (m === 'axes' ? 'grid' : m === 'grid' ? 'blank' : 'axes'))}
            title="Cycle background: Axes / Grid / Blank"
            className="px-2 py-1 rounded bg-white/[0.05] hover:bg-white/[0.1] border border-[var(--border-subtle)] text-[var(--text-secondary)] inline-flex items-center gap-1"
          >
            <Grid className="w-3 h-3" aria-hidden="true" />
            <span className="capitalize">{bgMode}</span>
          </button>
          <button
            type="button"
            disabled={strokes.length === 0}
            onClick={() => setStrokes((prev) => prev.slice(0, -1))}
            title="Undo last stroke"
            aria-label="Undo last stroke"
            className="p-1 rounded bg-white/[0.05] hover:bg-white/[0.1] disabled:opacity-35 text-[var(--text-secondary)]"
          >
            <RotateCcw className="w-3 h-3" aria-hidden="true" />
          </button>
          <button
            type="button"
            disabled={strokes.length === 0}
            onClick={() => setStrokes([])}
            title="Clear canvas"
            aria-label="Clear canvas"
            className="p-1 rounded bg-white/[0.05] hover:bg-white/[0.1] disabled:opacity-35 text-rose-300"
          >
            <Trash2 className="w-3 h-3" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={handleExportPng}
            title="Download sketch as PNG"
            aria-label="Export PNG"
            className="px-2 py-1 rounded bg-white/[0.05] hover:bg-white/[0.1] border border-[var(--border-subtle)] text-emerald-300 inline-flex items-center gap-1"
          >
            <Download className="w-3 h-3" aria-hidden="true" />
            <span>PNG</span>
          </button>
        </div>
      </div>

      {/* Pointer-Event Canvas (mouse + iPad stylus friendly) */}
      <div className="flex-1 min-h-[200px] rounded-lg overflow-hidden border border-[var(--border-strong)] bg-[#0d1016]">
        <canvas
          ref={canvasRef}
          width={640}
          height={420}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishStroke}
          onPointerCancel={finishStroke}
          className="w-full h-full block cursor-crosshair touch-none"
        />
      </div>
    </div>
  );
});
