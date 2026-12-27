import { CUES, LENGTH } from './cues.js'
export { LENGTH, CUES }
export const FPS = 30, Q = Object.fromEntries(CUES.map(c => [c.id, c]))
