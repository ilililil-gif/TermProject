import { figure, VIEW, type Body } from './body'

/** A plain one-colour person shaped by the measurements. */
export default function Silhouette({ body, color }: { body: Body; color: 'black' | 'white' }) {
  const f = figure(body)
  const c = VIEW.center
  const half = { s: f.shoulder / 2, c: f.chest / 2, w: f.waist / 2, h: f.hip / 2 }
  const torso = [
    `M ${c - half.s * 0.45} ${f.shoulderY - 4}`,
    `Q ${c - half.s} ${f.shoulderY - 3} ${c - half.s} ${f.shoulderY + 7}`,
    `C ${c - half.s} ${f.shoulderY + 12} ${c - half.c} ${f.chestY - 6} ${c - half.c} ${f.chestY}`,
    `C ${c - half.c} ${f.chestY + 8} ${c - half.w} ${f.waistY - 8} ${c - half.w} ${f.waistY}`,
    `C ${c - half.w} ${f.waistY + 7} ${c - half.h} ${f.hipY - 7} ${c - half.h} ${f.hipY}`,
    `L ${c - half.h} ${f.crotchY} L ${c + half.h} ${f.crotchY} L ${c + half.h} ${f.hipY}`,
    `C ${c + half.h} ${f.hipY - 7} ${c + half.w} ${f.waistY + 7} ${c + half.w} ${f.waistY}`,
    `C ${c + half.w} ${f.waistY - 8} ${c + half.c} ${f.chestY + 8} ${c + half.c} ${f.chestY}`,
    `C ${c + half.c} ${f.chestY - 6} ${c + half.s} ${f.shoulderY + 12} ${c + half.s} ${f.shoulderY + 7}`,
    `Q ${c + half.s} ${f.shoulderY - 3} ${c + half.s * 0.45} ${f.shoulderY - 4}`,
    'Z',
  ].join(' ')
  /** -1 is the left side, 1 the right. */
  const legPath = (side: -1 | 1) => {
    const outer = c + side * half.h
    const inner = c + side * 0.8
    const footOuter = c + side * (2 + f.ankle)
    const footInner = c + side * 2
    const kneeY = (f.crotchY + VIEW.floor) / 2
    return [
      `M ${outer} ${f.crotchY - 1}`,
      `C ${c + side * (2 + f.thigh)} ${f.crotchY + 14} ${c + side * (2 + f.thigh * 0.75)} ${kneeY - 8} ${c + side * (2 + f.thigh * 0.72)} ${kneeY}`,
      `L ${footOuter} ${VIEW.floor - 3} L ${footInner} ${VIEW.floor - 3}`,
      `L ${inner} ${f.crotchY + 6} L ${inner} ${f.crotchY - 1} Z`,
    ].join(' ')
  }
  const armX = (side: -1 | 1) => c + side * (half.s - f.arm * 0.35)
  return (
    <svg
      className="silhouette"
      data-color={color}
      viewBox={`0 0 ${VIEW.width} ${VIEW.height}`}
      role="img"
      aria-label="입력한 치수로 그린 체형"
    >
      <g fill="currentColor" stroke="currentColor">
        <ellipse stroke="none" cx={c} cy={f.top + f.head.ry} rx={f.head.rx} ry={f.head.ry} />
        <rect stroke="none" x={c - f.head.rx * 0.45} y={f.top + f.head.ry * 1.7} width={f.head.rx * 0.9} height={f.shoulderY - f.top - f.head.ry * 1.7} />
        <path stroke="none" d={torso} />
        {([-1, 1] as const).map((side) => (
          <g key={side}>
            <line
              x1={armX(side)}
              y1={f.shoulderY + f.arm * 0.4}
              x2={c + side * (Math.max(half.s, half.c, half.h) + f.arm * 0.7)}
              y2={f.armEndY}
              strokeWidth={f.arm}
              strokeLinecap="round"
            />
            <path stroke="none" d={legPath(side)} />
            <ellipse stroke="none" cx={c + side * (2 + f.ankle * 0.7)} cy={VIEW.floor - 2} rx={f.ankle * 0.85} ry={2.6} />
          </g>
        ))}
      </g>
    </svg>
  )
}
