/** Body measurements in cm (weight in kg); null means "not entered". The same shape the server stores. */
export interface Body {
  height: number | null
  weight: number | null
  shoulder: number | null
  waist: number | null
  hip: number | null
  leg: number | null
  chest: number | null
  arm: number | null
  thigh: number | null
  /** back length: base of the neck to the waist */
  torso: number | null
  type: BodyType | null
}

export type BodyType = 'MALE' | 'FEMALE'

/** The measurements typed as numbers; the body type is picked, not typed. */
export type BodyKey = Exclude<keyof Body, 'type'>

export const BODY_FIELDS: { key: BodyKey; label: string; unit: string }[] = [
  { key: 'height', label: '키', unit: 'cm' },
  { key: 'weight', label: '몸무게', unit: 'kg' },
  { key: 'shoulder', label: '어깨너비', unit: 'cm' },
  { key: 'chest', label: '가슴둘레', unit: 'cm' },
  { key: 'waist', label: '허리둘레', unit: 'cm' },
  { key: 'hip', label: '엉덩이둘레', unit: 'cm' },
  { key: 'thigh', label: '허벅지둘레', unit: 'cm' },
  { key: 'arm', label: '팔길이(어깨~손목)', unit: 'cm' },
  { key: 'torso', label: '상체길이(목 뒤~허리)', unit: 'cm' },
  { key: 'leg', label: '다리길이', unit: 'cm' },
]

/** The drawing is in cm: the feet stand on FLOOR, so a taller person reaches higher. */
export const VIEW = { width: 120, height: 232, center: 60, floor: 226 }

/** Average sizes in cm of a 170 cm person, used for what was not entered. */
const AVERAGE = {
  NONE: { height: 170, shoulder: 42, chest: 90, waist: 76, hip: 94 },
  MALE: { height: 173, shoulder: 44, chest: 96, waist: 80, hip: 94 },
  FEMALE: { height: 161, shoulder: 39, chest: 88, waist: 70, hip: 97 },
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

/**
 * Where the parts of a front-view figure go. Empty measurements are filled with average proportions, scaled by weight
 * where weight says something about them. Every value is clamped so that half-typed or extreme numbers still draw a
 * person.
 */
export function figure(body: Body) {
  const average = AVERAGE[body.type ?? 'NONE']
  const height = clamp(body.height ?? average.height, 100, 220)
  // 1 at a body mass index of 22; heavier is thicker
  const bmi = (body.weight ?? 22 * (height / 100) ** 2) / (height / 100) ** 2
  const build = clamp(Math.sqrt(bmi / 22), 0.75, 1.6)
  const scale = height / 170

  const shoulder = clamp(body.shoulder ?? average.shoulder * scale, 25, 70)
  // circumference -> width seen from the front
  const chest = clamp(body.chest ?? average.chest * scale * build, 60, 160) * 0.36
  const waist = clamp(body.waist ?? average.waist * scale * build, 40, 150) * 0.36
  const hip = clamp(body.hip ?? average.hip * scale * build, 50, 160) * 0.36
  const leg = clamp(body.leg ?? height * 0.45, height * 0.36, height * 0.54)

  const top = VIEW.floor - height
  const head = { rx: height * 0.047 * Math.sqrt(build), ry: height * 0.065 }
  const shoulderY = top + height * 0.175
  const crotchY = VIEW.floor - leg
  // The back length starts at the neck, a little above the shoulders. Height, legs and back length may contradict
  // each other, so the waist is kept between the chest and the crotch.
  const wanted = body.torso == null ? (crotchY - shoulderY) * 0.6 : clamp(body.torso, 30, 60) - 4
  const waistY = shoulderY + clamp(wanted, 22, Math.max(22, crotchY - shoulderY - 10))
  const armLength = body.arm == null ? 0 : clamp(body.arm, 40, 90) - height * 0.34
  return {
    top,
    head,
    shoulder,
    chest,
    waist,
    hip,
    shoulderY,
    chestY: shoulderY + (waistY - shoulderY) * 0.45,
    waistY,
    hipY: waistY + (crotchY - waistY) * 0.6,
    crotchY,
    arm: clamp(7.5 * scale * build, 4, 15),
    thigh: Math.min(hip / 2 + 3, clamp(body.thigh ?? 54 * scale * build, 30, 90) * 0.28),
    ankle: clamp(7 * scale * Math.sqrt(build), 4, 12),
    armEndY: crotchY + height * 0.02 + armLength,
  }
}

/** One named body a user keeps: their own, a friend's, a parent's. */
export interface Figure {
  id: number
  name: string
  body: Body
}

export const MAX_FIGURES = 5

/** True when anything was entered for it: only then can the AI use it. */
export const hasAnything = (body: Body) => Object.values(body).some((v) => v != null)
