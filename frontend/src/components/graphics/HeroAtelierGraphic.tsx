'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { Layers, Ruler, Scissors } from 'lucide-react';
import { cn } from '@/lib/cn';

type LayerKey = 'seam' | 'grading' | 'grain';

const LAYERS: Array<{ id: LayerKey; label: string; icon: React.ReactNode }> = [
  { id: 'seam', label: 'Seam Allowance', icon: <Scissors className="h-3.5 w-3.5" strokeWidth={1.6} /> },
  { id: 'grading', label: 'Size Grading', icon: <Layers className="h-3.5 w-3.5" strokeWidth={1.6} /> },
  { id: 'grain', label: 'Grain & Notches', icon: <Ruler className="h-3.5 w-3.5" strokeWidth={1.6} /> },
];

export function HeroAtelierGraphic() {
  const [activeLayer, setActiveLayer] = useState<LayerKey>('seam');

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
      className="relative rounded-[6px] border border-on-dark-line bg-ink-soft/95 p-4 shadow-[var(--shadow-modal)] md:p-5"
    >
      {/* Top workbench bar */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-on-dark-line pb-3">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-[2px] bg-gold" aria-hidden="true" />
          <span className="text-[11px] font-bold uppercase tracking-[0.1em] text-on-dark-muted">
            CAD Block · SHIRT-F04
          </span>
        </div>
        <span className="rounded-[4px] border border-on-dark-line bg-ink px-2 py-0.5 text-[11px] font-bold text-gold">
          Scale 1:1 · A0 / A4
        </span>
      </div>

      {/* Interactive drafting canvas */}
      <div className="relative overflow-hidden rounded-[4px] border border-on-dark-line bg-ink bg-drafting-grid-dark p-3">
        <svg
          viewBox="0 0 420 300"
          className="h-auto w-full"
          role="img"
          aria-label="Interactive Garments One CAD pattern block showing bodice net line, seam allowance, grading nest and grainline"
        >
          {/* Grading nested size lines */}
          <motion.path
            d="M84 42 C114 64 156 64 178 39 L276 66 C254 110 258 152 300 176 L293 284 L84 284 Z"
            fill="none"
            stroke="var(--color-gold-hover)"
            strokeWidth={activeLayer === 'grading' ? 1.5 : 0.7}
            strokeDasharray="2 3"
            animate={{ opacity: activeLayer === 'grading' ? 0.95 : 0.25 }}
            transition={{ duration: 0.2 }}
          />
          <motion.path
            d="M96 54 C121 73 156 73 175 51 L260 75 C242 115 247 153 285 177 L280 274 L96 274 Z"
            fill="none"
            stroke="var(--color-gold)"
            strokeWidth={activeLayer === 'grading' ? 1.5 : 0.7}
            strokeDasharray="2 3"
            animate={{ opacity: activeLayer === 'grading' ? 0.85 : 0.25 }}
            transition={{ duration: 0.2 }}
          />

          {/* Outer seam allowance */}
          <motion.path
            d="M90 48 C118 68 158 68 178 44 L268 70 C248 112 252 152 292 174 L286 280 L90 280 Z"
            fill="none"
            stroke="var(--color-gold)"
            strokeWidth={activeLayer === 'seam' ? 1.75 : 1}
            strokeDasharray="6 4"
            initial={{ pathLength: 0, opacity: 0.4 }}
            animate={{
              pathLength: 1,
              opacity: activeLayer === 'seam' ? 1 : 0.45,
            }}
            transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
          />

          {/* Primary net sew block */}
          <motion.path
            d="M102 60 C125 78 156 78 174 57 L252 80 C235 118 240 154 278 178 L273 268 L102 268 Z"
            fill="rgba(233, 185, 46, 0.06)"
            stroke="var(--color-on-dark)"
            strokeWidth="1.75"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
          />

          {/* Bust dart + placket line */}
          <line
            x1="116"
            y1="66"
            x2="116"
            y2="268"
            stroke="var(--color-on-dark-subtle)"
            strokeWidth="1"
            strokeDasharray="3 3"
          />
          <path
            d="M168 168 L177 216 L168 254 L159 216 Z"
            fill="none"
            stroke="var(--color-gold)"
            strokeWidth="1.2"
          />

          {/* Grainline & Notches */}
          <motion.g
            animate={{ opacity: activeLayer === 'grain' ? 1 : 0.45 }}
            transition={{ duration: 0.2 }}
          >
            <g stroke="var(--color-gold)" strokeWidth={activeLayer === 'grain' ? 1.8 : 1.2} fill="none">
              <line x1="208" y1="102" x2="208" y2="240" />
              <polyline points="202,111 208,102 214,111" />
              <polyline points="202,231 208,240 214,231" />
            </g>
            {/* Notch ticks */}
            <line x1="240" y1="122" x2="256" y2="128" stroke="var(--color-gold-hover)" strokeWidth="2" />
            <line x1="271" y1="218" x2="287" y2="218" stroke="var(--color-gold-hover)" strokeWidth="2" />
            <line x1="90" y1="162" x2="104" y2="162" stroke="var(--color-gold-hover)" strokeWidth="2" />
          </motion.g>

          {/* Collar & Cuff auxiliary piece */}
          <motion.g
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.35, duration: 0.5 }}
          >
            <rect
              x="312"
              y="68"
              width="82"
              height="68"
              fill="rgba(255, 255, 255, 0.03)"
              stroke="var(--color-gold)"
              strokeWidth="1"
              strokeDasharray="4 3"
            />
            <rect
              x="320"
              y="76"
              width="66"
              height="52"
              fill="none"
              stroke="var(--color-on-dark)"
              strokeWidth="1.4"
            />
            <text
              x="320"
              y="152"
              fill="var(--color-on-dark-muted)"
              fontSize="9"
              fontWeight="700"
              letterSpacing="1"
            >
              CUFF · CUT 2
            </text>
          </motion.g>

          <text
            x="102"
            y="28"
            fill="var(--color-gold)"
            fontSize="10"
            fontWeight="800"
            letterSpacing="1.2"
          >
            {activeLayer === 'seam' && '1.0 CM SEAM ALLOWANCE ACTIVE'}
            {activeLayer === 'grading' && 'SIZES 38 – 46 NESTED GRADE'}
            {activeLayer === 'grain' && 'WARP GRAINLINE + NOTCH TICKS'}
          </text>
          <text
            x="216"
            y="176"
            fill="var(--color-on-dark-muted)"
            fontSize="9"
            fontWeight="700"
            letterSpacing="1"
          >
            GRAINLINE
          </text>
        </svg>
      </div>

      {/* Interactive Layer Switcher */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Pattern layer preview">
          {LAYERS.map((layer) => {
            const active = activeLayer === layer.id;
            return (
              <button
                key={layer.id}
                type="button"
                onClick={() => setActiveLayer(layer.id)}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-[4px] border px-2.5 py-1.5 text-[11px] font-bold transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold',
                  active
                    ? 'border-gold bg-gold text-ink'
                    : 'border-on-dark-line bg-ink text-on-dark-muted hover:border-gold/60 hover:text-on-dark'
                )}
              >
                {layer.icon}
                <span>{layer.label}</span>
              </button>
            );
          })}
        </div>

        <span className="text-[11px] font-medium text-on-dark-subtle">
          58&quot; width · 145 GSM
        </span>
      </div>
    </motion.div>
  );
}
