import { localStubBackend } from './localStub'
import { sunoBackend } from './suno'

export const BACKENDS = [sunoBackend, localStubBackend]
export type { GenPackage, GeneratorBackend } from './types'
