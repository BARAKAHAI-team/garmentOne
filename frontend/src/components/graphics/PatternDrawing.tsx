import { PATTERN_F04 } from './patternDrawingData';

export function PatternDrawing() {
  return (
    <div
      role="img"
      aria-label="Drafted shirt front pattern block F04 showing cutting line, 1.0 cm seam allowance, grainline arrow, six balance notches, 10 cm scale bar, and 58-inch 145 GSM fabric note"
      className="relative w-full lg:-mr-14 xl:-mr-28"
    >
      <svg
        viewBox="112 24 448 476"
        preserveAspectRatio="xMinYMid meet"
        className="block h-auto max-h-[min(62svh,520px)] w-full overflow-visible lg:max-h-[min(calc(100svh-140px),620px)]"
      >
        {/* Precomputed 1.0 cm seam allowance offset */}
        <g className="animate-g1-marks">
          <path
            d={PATTERN_F04.seamAllowancePath}
            fill="none"
            stroke="var(--text-on-dark)"
            strokeOpacity={0.55}
            strokeWidth="1"
            strokeDasharray="6 4"
            vectorEffect="non-scaling-stroke"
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

        {/* Grainline arrow & 6 triangular notches */}
        <g>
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
  );
}
