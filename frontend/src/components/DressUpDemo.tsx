import { useEffect, useState } from 'react'

/**
 * A small looping picture of what this tool does: a top, bottoms and shoes are put on the mannequin one after another.
 * Shown in the editor while nothing has been picked yet. Presentation only (bundled demo pictures).
 */
const LAYERS = [
  { key: 'bottom', src: '/demo/bottom-2.png', x: 0.5, y: 0.58, scale: 0.9, z: 1, step: 2 },
  { key: 'shoes', src: '/demo/shoes-2.png', x: 0.5, y: 0.9, scale: 0.5, z: 2, step: 3 },
  { key: 'top', src: '/demo/top-2.png', x: 0.5, y: 0.3, scale: 0.95, z: 3, step: 1 },
]
const STEP_MS = 1100
/** 0 = empty, 1..3 = items put on, 4 = a short pause with everything on before the loop restarts. */
const LAST_STEP = 4

/** The looping mannequin on its own; `captions` adds a row of labels that light up as each item goes on. */
export function DressUpStage({ captions = false }: { captions?: boolean }) {
  const reduceMotion =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  const [step, setStep] = useState(reduceMotion ? 3 : 0)

  useEffect(() => {
    if (reduceMotion) return
    const timer = setInterval(() => setStep((s) => (s + 1) % (LAST_STEP + 1)), STEP_MS)
    return () => clearInterval(timer)
  }, [reduceMotion])

  return (
    <div className="stage">
      <div className="demo-canvas" aria-hidden="true">
        <img src="/mannequin.svg" alt="" draggable={false} className="base" />
        {LAYERS.map((l) => (
          <img
            key={l.key}
            src={l.src}
            alt=""
            draggable={false}
            className={`layer${step >= l.step ? ' on' : ''}`}
            style={{ left: `${l.x * 100}%`, top: `${l.y * 100}%`, width: `${50 * l.scale}%`, zIndex: l.z }}
          />
        ))}
      </div>
      {captions && (
        <ul className="stage-steps" aria-hidden="true">
          {[...LAYERS].sort((a, b) => a.step - b.step).map((l) => (
            <li key={l.key} className={step >= l.step ? 'on' : undefined}>
              {CAPTION[l.key]}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

const CAPTION: Record<string, string> = { top: '상의', bottom: '하의', shoes: '신발' }

export default function DressUpDemo() {
  return (
    <div className="demo">
      <DressUpStage />
      <p>
        상의, 하의, 신발을 골라 마네킹에 입혀 보세요.
        <br />
        옷은 끌어서 옮기고, 슬라이더로 크기를 맞출 수 있어요.
      </p>
    </div>
  )
}
