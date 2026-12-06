import { useEffect, useState } from 'react'
import { won } from '../lib/outfitSummary'
import { MANNEQUIN_SRC } from './MannequinCanvas'

/**
 * A small looping picture of what this tool does: a top, bottoms and shoes are put on the mannequin one after another.
 * Shown in the editor while nothing has been picked yet, and (with price tags) on the landing page.
 * Presentation only (bundled demo pictures).
 */
const LAYERS = [
  { key: 'bottom', src: '/demo/bottom-2.png', x: 0.5, y: 0.6, scale: 0.8, z: 1, step: 2, name: '베이지 슬랙스', price: 45900 },
  { key: 'shoes', src: '/demo/shoes-2.png', x: 0.5, y: 0.915, scale: 0.42, z: 2, step: 3, name: '검정 로퍼', price: 69900 },
  { key: 'top', src: '/demo/top-2.png', x: 0.5, y: 0.3, scale: 0.8, z: 3, step: 1, name: '네이비 후드', price: 39900 },
]
const TOTAL = LAYERS.reduce((sum, l) => sum + l.price, 0)
const STEP_MS = 1300
/** 0 = empty, 1..3 = items put on, 4 = a short pause with everything on before the loop restarts. */
const LAST_STEP = 4

/** Counts from 0 up to `target` once `on` turns true (the total tag rolling up like a register). */
function useCountUp(target: number, on: boolean, instant: boolean) {
  const [value, setValue] = useState(instant ? target : 0)
  useEffect(() => {
    if (instant) {
      setValue(target)
      return
    }
    if (!on) {
      setValue(0)
      return
    }
    const start = performance.now()
    let raf = requestAnimationFrame(function tick(now) {
      const t = Math.min((now - start) / 900, 1)
      setValue(Math.round(target * (1 - Math.pow(1 - t, 3))))
      if (t < 1) raf = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(raf)
  }, [target, on, instant])
  return value
}

/**
 * The mannequin on its own, played once. With `tags`, each item that goes on gets a price tag on a string, and a total tag
 * comes last, like in a fitting room.
 */
export function DressUpStage({ tags = false }: { tags?: boolean }) {
  const reduceMotion =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  const [step, setStep] = useState(reduceMotion ? LAST_STEP : 0)
  const [run, setRun] = useState(0)
  const total = useCountUp(TOTAL, step >= LAST_STEP, reduceMotion)

  // plays once and holds the finished outfit; "다시 보기" replays it
  useEffect(() => {
    if (reduceMotion) return
    setStep(0)
    const timer = setInterval(() => {
      setStep((s) => {
        if (s + 1 >= LAST_STEP) clearInterval(timer)
        return Math.min(s + 1, LAST_STEP)
      })
    }, STEP_MS)
    return () => clearInterval(timer)
  }, [reduceMotion, run])

  return (
    <div className={`stage${tags ? ' with-tags' : ''}`}>
      <div className="demo-canvas" aria-hidden="true">
        <img src={MANNEQUIN_SRC} alt="" draggable={false} className="base" />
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
      {tags && (
        <ul className="hang-tags" aria-hidden="true">
          {LAYERS.map((l) => (
            <li key={l.key} className={step >= l.step ? 'on' : undefined} style={{ top: `${l.y * 100 - 8}%` }}>
              <span className="tag-name">{l.name}</span>
              <span className="tag-price">{won(l.price)}</span>
            </li>
          ))}
          <li className={`total${step >= LAST_STEP ? ' on' : ''}`} style={{ top: '104%' }}>
            <span className="tag-name">합계</span>
            <span className="tag-price">{won(total)}</span>
          </li>
        </ul>
      )}
      {tags && !reduceMotion && step >= LAST_STEP && (
        <button type="button" className="link replay" onClick={() => setRun((r) => r + 1)}>
          다시 보기
        </button>
      )}
    </div>
  )
}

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
