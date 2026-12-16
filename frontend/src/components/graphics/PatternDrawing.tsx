'use client';

import { useState } from 'react';
import { PATTERN_F04 } from './patternDrawingData';
import { cn } from '@/lib/cn';

type LayerId = 'seam' | 'grading' | 'grain';

export function PatternDrawing() {
  const [seamOn, setSeamOn] = useState(true);
  const [gradingOn, setGradingOn] = useState(false);
  const [grainOn, setGrainOn] = useState(true);

  const toggleLayer = (id: LayerId) => {
    if (id === 'seam') setSeamOn((v) => !v);
    if (id === 'grading') setGradingOn((v) => !v);
    if (id === 'grain') setGrainOn((v) => !v);
  };

  const activeLabels: string[] = [];
  if (seamOn) activeLabels.push('1.0 cm seam');
  if (grainOn) activeLabels.push('grain and 6 notches');
  if (gradingOn) activeLabels.push('S to XL nest');
  const activeCaption =
    activeLabels.length > 0 ? activeLabels.join(', ') : 'Base cutting block';

  return (
    <div className="flex h-full flex-col justify-between">
      {/* Drawing canvas: anchored left to column edge, scales up to 640px and bleeds right */}
      <div
        role="img"
        aria-label="Drafted shirt front pattern block F04 showing cutting line, 1.0 cm seam allowance, graded size nest from S to XL, grainline arrow, six balance notches, 10 cm scale bar, and 58-inch 145 GSM fabric note"
        className="relative w-full lg:-mr-14 xl:-mr-28"
      >
        <svg
          viewBox="112 24 448 476"
          preserveAspectRatio="xMinYMid meet"
          className="block h-auto max-h-[min(56svh,460px)] w-full overflow-visible lg:max-h-[min(calc(100svh-196px),540px)]"
        >
          {/* Layer 1: Graded size nest (S, M, L, XL from per-point grade vectors) */}
          <g className="transition-opacity duration-200" opacity={gradingOn ? 1 : 0}>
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
          <g className="animate-g1-marks">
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
          </g>

          {/* Base block: Shirt Front F04 cutting line (continuous closed path via pathLength=1) */}
          <path
            d={PATTERN_F04.baseCutPath}
            pathLength={1}
            fill="none"
            stroke="var(--gold-500)"
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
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
          <g className="transition-opacity duration-200" opacity={grainOn ? 1 : 0}>
            <g stroke="var(--text-on-dark)" strokeWidth="1.25" fill="none">
              <line
                x1={PATTERN_F04.grainline.x}
                y1={PATTERN_F04.grainline.y1}
                x2={PATTERN_F04.grainline.x}
                y2={PATTERN_F04.grainline.y2}
                pathLength={1}
                vectorEffect="non-scaling-stroke"
                className="animate-g1-grainline"
              />
              <polyline
                points={`${PATTERN_F04.grainline.x - 5},${PATTERN_F04.grainline.y1 + 9} ${PATTERN_F04.grainline.x},${PATTERN_F04.grainline.y1} ${PATTERN_F04.grainline.x + 5},${PATTERN_F04.grainline.y1 + 9}`}
                vectorEffect="non-scaling-stroke"
                className="animate-g1-marks"
              />
              <polyline
                points={`${PATTERN_F04.grainline.x - 5},${PATTERN_F04.grainline.y2 - 9} ${PATTERN_F04.grainline.x},${PATTERN_F04.grainline.y2} ${PATTERN_F04.grainline.x + 5},${PATTERN_F04.grainline.y2 - 9}`}
                vectorEffect="non-scaling-stroke"
                className="animate-g1-marks"
              />
            </g>
            <text
              x={PATTERN_F04.grainline.x - 9}
              y={(PATTERN_F04.grainline.y1 + PATTERN_F04.grainline.y2) / 2}
              fill="var(--text-on-dark-muted)"
              fontSize="13"
              textAnchor="middle"
              transform={`rotate(-90 ${PATTERN_F04.grainline.x - 9} ${(PATTERN_F04.grainline.y1 + PATTERN_F04.grainline.y2) / 2})`}
              className="animate-g1-marks"
            >
              Grainline
            </text>

            <g className="animate-g1-marks">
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
          </g>

          {/* Direct piece annotations */}
          <text x="172" y="340" fill="var(--text-on-dark)" fontSize="13" fontWeight="500">
            Shirt front, F04
          </text>
          <text x="172" y="358" fill="var(--text-on-dark-muted)" fontSize="13">
            Cut 2 on fold
          </text>

          {/* 10 cm scale bar + fabric width annotation inside the drawing */}
          <g transform="translate(130, 480)">
            <line
              x1="0"
              y1="0"
              x2="100"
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
              x1="100"
              y1="-5"
              x2="100"
              y2="5"
              stroke="var(--text-on-dark-muted)"
              strokeWidth="1.25"
              vectorEffect="non-scaling-stroke"
            />
            <text
              x="114"
              y="4"
              fill="var(--text-on-dark-muted)"
              fontSize="12"
              className="tabular-nums"
            >
              10 cm
            </text>
            <text
              x="174"
              y="4"
              fill="var(--text-on-dark-muted)"
              fontSize="12"
              className="tabular-nums"
            >
              58-inch width, 145 GSM
            </text>
          </g>
        </svg>
      </div>

      {/* Interactive toggles directly below drawing (16px gap), aligned to left column edge, live caption on same row */}
      <div className="animate-g1-hero-cta mt-4 flex flex-wrap items-center justify-between gap-3 pt-1">
        <div
          className="inline-flex flex-wrap gap-1.5"
          role="group"
          aria-label="Pattern drawing layers"
        >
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
                'min-h-[40px] rounded-[6px] border px-3.5 text-[13px] font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold',
                btn.pressed
                  ? 'border-gold bg-ink-soft text-on-dark'
                  : 'border-on-dark-line bg-transparent text-on-dark-muted hover:border-on-dark-muted hover:text-on-dark'
              )}
            >
              {btn.label}
            </button>
          ))}
        </div>

        <p aria-live="polite" className="text-[13px] text-on-dark-muted tabular-nums">
          {activeCaption}
        </p>
      </div>
    </div>
  );
}
