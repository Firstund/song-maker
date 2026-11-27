import type { GeneratorBackend } from './types'
import { buildSunoPackage } from './suno'

/**
 * 나중에 붙일 로컬 생성기 자리 (예: PC에서 ACE-Step 서버를 켜고 http://localhost:7860 으로 요청).
 * 지금은 구현하지 않았다. 구현할 때는 generate()에서 pkg.style / pkg.lyrics 를 서버에 보내고
 * 돌아온 오디오를 Blob 배열로 돌려주면, 음원 탭이 업로드와 똑같이 저장한다.
 */
export const localStubBackend: GeneratorBackend = {
  id: 'local-ace-step',
  label: '내 PC 음악 AI (준비 중)',
  automatic: true,
  buildPackage: buildSunoPackage,
  async generate() {
    throw new Error('로컬 음악 생성기는 아직 준비 중이에요. 지금은 Suno에서 만든 음원을 올려 주세요.')
  },
}
