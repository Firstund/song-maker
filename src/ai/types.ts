export type AIPart =
  | { type: 'text'; text: string }
  | { type: 'image'; dataUrl: string }
  | { type: 'audio'; mime: string; base64: string }

export type TaskKind = 'concept' | 'revise' | 'section' | 'take-feedback' | 'test'

export interface AIRequest {
  task: TaskKind
  system: string
  parts: AIPart[]
  json: boolean
  /** 모의 AI가 그럴듯한 답을 만들 때 참고하는 정보 */
  meta?: Record<string, unknown>
}

export class AIError extends Error {}
