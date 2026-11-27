import type { Version } from '../types'

/** 곡을 실제로 만드는 쪽(Suno 수동 복사, 나중에 로컬 생성기 등)의 공통 모양 */
export interface GenPackage {
  title: string
  /** 스타일 + 제외("no x")를 합친 한 줄 (Suno Styles 칸) */
  style: string
  /** 합친 문자열에 들어간 "no x" 태그들 */
  excluded: string[]
  /** 중복/근사 중복이라 뺀 태그 */
  deduped: string[]
  lyrics: string
  instrumental: boolean
  /** 경고 (글자 수 초과로 잘라냄 등) */
  warnings: string[]
}

export interface GeneratorBackend {
  id: string
  label: string
  /** true면 앱이 직접 음원을 받아올 수 있음 */
  automatic: boolean
  buildPackage(v: Version, opts: { styleLimit: number }): GenPackage
  /** automatic 백엔드만 구현. 결과 음원 Blob 목록 */
  generate?(pkg: GenPackage, opts: { endpoint: string; signal?: AbortSignal }): Promise<Blob[]>
}
