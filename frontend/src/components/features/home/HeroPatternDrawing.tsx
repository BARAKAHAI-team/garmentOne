export function HeroPatternDrawing() {
  return (
    <div className="rounded-[6px] border border-on-dark-line bg-ink p-4 md:p-6">
      <svg
        viewBox="0 0 420 320"
        className="h-auto w-full text-gold"
        role="img"
        aria-label="Technical bodice and shirt-front pattern block with grid lines, seam allowance and grainline"
      >
        {/* Technical grid lines */}
        <g stroke="currentColor" strokeWidth="0.5" opacity="0.22">
          <line x1="20" y1="40" x2="400" y2="40" />
          <line x1="20" y1="80" x2="400" y2="80" />
          <line x1="20" y1="120" x2="400" y2="120" />
          <line x1="20" y1="160" x2="400" y2="160" />
          <line x1="20" y1="200" x2="400" y2="200" />
          <line x1="20" y1="240" x2="400" y2="240" />
          <line x1="20" y1="280" x2="400" y2="280" />
          <line x1="70" y1="20" x2="70" y2="300" />
          <line x1="140" y1="20" x2="140" y2="300" />
          <line x1="210" y1="20" x2="210" y2="300" />
          <line x1="280" y1="20" x2="280" y2="300" />
          <line x1="350" y1="20" x2="350" y2="300" />
        </g>

        {/* Outer seam allowance dashed outline */}
        <path
          d="M90 48 C118 68 158 68 178 44 L268 70 C248 112 252 152 292 174 L286 286 L90 286 Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.25"
          strokeDasharray="5 4"
        />

        {/* Inner net sew line */}
        <path
          d="M102 60 C125 78 156 78 174 57 L252 80 C235 118 240 154 278 178 L273 274 L102 274 Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
        />

        {/* Centre front placket reference */}
        <line x1="116" y1="68" x2="116" y2="274" stroke="currentColor" strokeWidth="1" strokeDasharray="3 3" />

        {/* Bust / chest construction line */}
        <line x1="90" y1="162" x2="290" y2="162" stroke="currentColor" strokeWidth="1" opacity="0.7" />

        {/* Waist dart / contour */}
        <path
          d="M168 174 L177 224 L168 262 L159 224 Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.25"
        />

        {/* Grainline arrow */}
        <g stroke="currentColor" strokeWidth="1.4" fill="none">
          <line x1="210" y1="106" x2="210" y2="246" />
          <polyline points="204,115 210,106 216,115" />
          <polyline points="204,237 210,246 216,237" />
        </g>

        {/* Armhole and waist notch ticks */}
        <line x1="242" y1="126" x2="256" y2="132" stroke="currentColor" strokeWidth="1.5" />
        <line x1="274" y1="224" x2="288" y2="224" stroke="currentColor" strokeWidth="1.5" />

        {/* Sleeve cap / collar reference block on right */}
        <path
          d="M312 72 L386 72 L386 138 L312 138 Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.25"
          strokeDasharray="4 3"
        />
        <path
          d="M320 82 L378 82 L378 128 L320 128 Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        />

        {/* Plain technical annotations */}
        <text x="102" y="34" fill="currentColor" fontSize="10" fontWeight="700" letterSpacing="1.4">
          FRONT BODICE BLOCK · 1 CM SA
        </text>
        <text x="218" y="182" fill="currentColor" fontSize="9" fontWeight="700" letterSpacing="1">
          GRAINLINE
        </text>
        <text x="312" y="156" fill="currentColor" fontSize="9" fontWeight="700" letterSpacing="1">
          CUFF · CUT 2
        </text>
      </svg>
    </div>
  );
}
