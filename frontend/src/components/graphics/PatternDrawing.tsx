'use client';

import { useState, type CSSProperties } from 'react';
import { PATTERN_F04 } from './patternDrawingData';
import { cn } from '@/lib/cn';

type LayerId = 'seam' | 'grading' | 'grain';

const LAYER_LABELS: Record<LayerId, string> = {
  seam: 'Seam allowance 1.0 cm',
  grading: 'Sizes S to XL',
  grain: 'Grainline and 6 notches',
};

export function PatternDrawing() {
  const [seamOn, setSeamOn] = useState(true);
  const [gradingOn, setGradingOn] = useState(false);
  const [grainOn, setGrainOn] = useState(false);
  const [lastInteracted, setLastInteracted] = useState<LayerId>('seam');

  const toggleLayer = (id: LayerId) => {
    setLastInteracted(id);
    if (id === 'seam') setSeamOn((v) => !v);
    if (id === 'grading') setGradingOn((v) => !v);
    if (id === 'grain') setGrainOn((v) => !v);
  };

  const activeCaption = (() => {
    if (lastInteracted === 'seam') {
      return seamOn ? LAYER_LABELS.seam : 'Seam allowance hidden';
    }
    if (lastInteracted === 'grading') {
      return gradingOn ? LAYER_LABELS.grading : 'Size M base block only';
    }
    return grainOn ? LAYER_LABELS.grain : 'Grainline and notches hidden';
  })();

  const cutlineStyle = {
    '--cutline-len': String(PATTERN_F04.cutlineLength),
  } as CSSProperties;

  return (
    <div className="relative">
      {/* Drawing canvas: unboxed, bleeds right on wide viewports */}
      <div
        role="img"
        aria-label="Drafted shirt front pattern block F04 showing cutting line, 1.0 cm seam allowance, graded size nest from S to XL, grainline arrow, six balance notches, and 10 cm scale bar"
        className="w-full"
      >
        <svg
          viewBox={PATTERN_F04.viewBox}
          className="block h-auto w-full overflow-visible"
        >
          {/* Layer 1: Graded size nest (S, M, L, XL from grade vectors) */}
          <g
            className="transition-opacity duration-200"
            opacity={gradingOn ? 1 : 0}
          >
            {PATTERN_F04.gradedOutlines.map((grade) => (
              <g key={grade.size}>
                <path
                  d={grade.path}
                  fill="none"
                  stroke="var(--text-on-dark)"
                  strokeWidth="1"
                  strokeOpacity={grade.opacity}
                  vectorEffect="non-scaling-stroke"
                />
                {(grade.size === 'S' || grade.size === 'XL') && (
                  <text
                    x={grade.labelPos.x}
                    y={grade.labelPos.y}
                    fill="var(--text-on-dark-muted)"
                    fontSize="12"
                    fontWeight="500"
                  >
                    {grade.size}
                  </text>
                )}
              </g>
            ))}
          </g>

          {/* Layer 2: Precomputed 1.0 cm seam allowance offset */}
          <path
            d={PATTERN_F04.seamAllowancePath}
            fill="none"
            stroke="var(--text-on-dark)"
            strokeOpacity={seamOn ? 0.55 : 0}
            strokeWidth="1"
            strokeDasharray="6 4"
            vectorEffect="non-scaling-stroke"
            className="transition-opacity duration-200"
          />

          {/* Base block: Shirt Front F04 cutting line (animates once via CSS stroke-dashoffset) */}
          <path
            d={PATTERN_F04.baseCutPath}
            fill="none"
            stroke="var(--gold-500)"
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
            style={cutlineStyle}
            className="animate-g1-cutline"
          />

          {/* Center-front fold & button placket reference marks */}
          <line
            x1={PATTERN_F04.placketLine.x1}
            y1={PATTERN_F04.placketLine.y1}
            x2={PATTERN_F04.placketLine.x2}
            y2={PATTERN_F04.placketLine.y2}
            stroke="var(--text-on-dark)"
            strokeOpacity="0.28"
            strokeWidth="1"
            strokeDasharray="3 3"
            vectorEffect="non-scaling-stroke"
          />
          {PATTERN_F04.buttonMarks.map((btn, idx) => (
            <line
              key={idx}
              x1={btn.x - 4}
              y1={btn.y}
              x2={btn.x + 4}
              y2={btn.y}
              stroke="var(--text-on-dark)"
              strokeOpacity="0.4"
              strokeWidth="1"
              vectorEffect="non-scaling-stroke"
            />
          ))}

          {/* Pocket drill hole */}
          <circle
            cx={PATTERN_F04.drillHole.cx}
            cy={PATTERN_F04.drillHole.cy}
            r="3"
            fill="none"
            stroke="var(--gold-500)"
            strokeWidth="1.25"
            vectorEffect="non-scaling-stroke"
          />

          {/* Layer 3: Grainline arrow & 6 triangular notches */}
          <g
            className="transition-opacity duration-200"
            opacity={grainOn ? 1 : 0}
          >
            {/* Double-headed vertical grainline */}
            <g stroke="var(--text-on-dark)" strokeWidth="1.25" fill="none">
              <line
                x1={PATTERN_F04.grainline.x}
                y1={PATTERN_F04.grainline.y1}
                x2={PATTERN_F04.grainline.x}
                y2={PATTERN_F04.grainline.y2}
                vectorEffect="non-scaling-stroke"
              />
              <polyline
                points={`${PATTERN_F04.grainline.x - 5},${PATTERN_F04.grainline.y1 + 9} ${PATTERN_F04.grainline.x},${PATTERN_F04.grainline.y1} ${PATTERN_F04.grainline.x + 5},${PATTERN_F04.grainline.y1 + 9}`}
                vectorEffect="non-scaling-stroke"
              />
              <polyline
                points={`${PATTERN_F04.grainline.x - 5},${PATTERN_F04.grainline.y2 - 9} ${PATTERN_F04.grainline.x},${PATTERN_F04.grainline.y2} ${PATTERN_F04.grainline.x + 5},${PATTERN_F04.grainline.y2 - 9}`}
                vectorEffect="non-scaling-stroke"
              />
            </g>
            <text
              x={PATTERN_F04.grainline.x - 8}
              y={(PATTERN_F04.grainline.y1 + PATTERN_F04.grainline.y2) / 2}
              fill="var(--text-on-dark-muted)"
              fontSize="13"
              textAnchor="middle"
              transform={`rotate(-90 ${PATTERN_F04.grainline.x - 8} ${(PATTERN_F04.grainline.y1 + PATTERN_F04.grainline.y2) / 2})`}
            >
              Grainline
            </text>

            {/* Six matching pattern notches */}
            {PATTERN_F04.notches.map((notch) => (
              <path
                key={notch.label}
                d={notch.d}
                fill="none"
                stroke="var(--gold-500)"
                strokeWidth="1.5"
                vectorEffect="non-scaling-stroke"
              />
            ))}
          </g>

          {/* Direct piece annotations (sentence case, plain text on drawing) */}
          <text x="172" y="340" fill="var(--text-on-dark)" fontSize="13" fontWeight="500">
            Shirt front, F04
          </text>
          <text x="172" y="358" fill="var(--text-on-dark-muted)" fontSize="13">
            Cut 2 on fold
          </text>

          {/* 10 cm scale bar */}
          <g transform={`translate(${PATTERN_F04.scaleBar.x}, ${PATTERN_F04.scaleBar.y})`}>
            <line
              x1="0"
              y1="0"
              x2={PATTERN_F04.scaleBar.width}
              y2="0"
              stroke="var(--text-on-dark-muted)"
              strokeWidth="1.25"
              vectorEffect="non-scaling-stroke"
            />
            <line
              x1="0"
              y1="-5"
              x2="0"
              y2="5"
              stroke="var(--text-on-dark-muted)"
              strokeWidth="1.25"
              vectorEffect="non-scaling-stroke"
            />
            <line
              x1={PATTERN_F04.scaleBar.width}
              y1="-5"
              x2={PATTERN_F04.scaleBar.width}
              y2="5"
              stroke="var(--text-on-dark-muted)"
              strokeWidth="1.25"
              vectorEffect="non-scaling-stroke"
            />
            <text
              x={PATTERN_F04.scaleBar.width / 2}
              y="18"
              fill="var(--text-on-dark-muted)"
              fontSize="12"
              textAnchor="middle"
              className="tabular-nums"
            >
              10 cm
            </text>
          </g>
        </svg>
      </div>

      {/* Interactive layer toggles (replaces dead pills) */}
      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex flex-wrap gap-1.5" role="group" aria-label="Pattern drawing layers">
          {(
            [
              { id: 'seam', label: 'Seam allowance', pressed: seamOn },
              { id: 'grading', label: 'Size grading', pressed: gradingOn },
              { id: 'grain', label: 'Grain and notches', pressed: grainOn },
            ] as const
          ).map((btn) => (
            <button
              key={btn.id}
              type="button"
              aria-pressed={btn.pressed}
              onClick={() => toggleLayer(btn.id)}
              className={cn(
                'min-h-[44px] rounded-[6px] border px-3.5 text-[13px] font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold',
                btn.pressed
                  ? 'border-gold bg-ink-soft text-on-dark'
                  : 'border-on-dark-line bg-transparent text-on-dark-muted hover:border-on-dark-muted hover:text-on-dark'
              )}
            >
              {btn.label}
            </button>
          ))}
        </div>

        <p className="text-[13px] text-on-dark-muted tabular-nums">
          58-inch width, 145 GSM
        </p>
      </div>

      <p aria-live="polite" className="mt-2 text-[13px] text-on-dark-subtle tabular-nums">
        {activeCaption}
      </p>
    </div>
  );
}
