import type { Project } from '../types'

const DB_NAME = 'song-maker'
const DB_VER = 1
let dbp: Promise<IDBDatabase> | null = null

function db(): Promise<IDBDatabase> {
  if (!dbp) {
    dbp = new Promise((res, rej) => {
      const r = indexedDB.open(DB_NAME, DB_VER)
      r.onupgradeneeded = () => {
        const d = r.result
        if (!d.objectStoreNames.contains('projects')) d.createObjectStore('projects', { keyPath: 'id' })
        if (!d.objectStoreNames.contains('audio')) d.createObjectStore('audio')
      }
      r.onsuccess = () => res(r.result)
      r.onerror = () => rej(r.error)
    })
  }
  return dbp
}

function tx<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return db().then(
    (d) =>
      new Promise<T>((res, rej) => {
        const t = d.transaction(store, mode)
        const req = fn(t.objectStore(store))
        req.onsuccess = () => res(req.result)
        req.onerror = () => rej(req.error)
      }),
  )
}

export const listProjects = () => tx<Project[]>('projects', 'readonly', (s) => s.getAll() as IDBRequest<Project[]>)
export const getProject = (id: string) => tx<Project | undefined>('projects', 'readonly', (s) => s.get(id))
export const saveProject = (p: Project) => tx('projects', 'readwrite', (s) => s.put(p))
export async function deleteProject(p: Project) {
  for (const t of p.takes) await deleteAudio(t.id)
  await tx('projects', 'readwrite', (s) => s.delete(p.id))
}
export const putAudio = (id: string, blob: Blob) => tx('audio', 'readwrite', (s) => s.put(blob, id))
export const getAudio = (id: string) => tx<Blob | undefined>('audio', 'readonly', (s) => s.get(id))
export const deleteAudio = (id: string) => tx('audio', 'readwrite', (s) => s.delete(id))

// ---------- 내보내기 / 가져오기 ----------
interface ExportFile {
  app: 'song-maker'
  format: 1
  exportedAt: number
  projects: Project[]
  audio: Record<string, { mime: string; base64: string }>
}

const blobToB64 = (b: Blob) =>
  new Promise<string>((res, rej) => {
    const r = new FileReader()
    r.onload = () => res(String(r.result).split(',')[1] ?? '')
    r.onerror = () => rej(r.error)
    r.readAsDataURL(b)
  })

export async function exportProjects(ps: Project[], withAudio: boolean): Promise<Blob> {
  const audio: ExportFile['audio'] = {}
  if (withAudio)
    for (const p of ps)
      for (const t of p.takes) {
        const b = await getAudio(t.id)
        if (b) audio[t.id] = { mime: b.type || t.mime, base64: await blobToB64(b) }
      }
  const data: ExportFile = { app: 'song-maker', format: 1, exportedAt: Date.now(), projects: ps, audio }
  return new Blob([JSON.stringify(data)], { type: 'application/json' })
}

export async function importProjects(text: string): Promise<number> {
  const data = JSON.parse(text) as ExportFile
  if (data.app !== 'song-maker' || !Array.isArray(data.projects)) throw new Error('송메이커 백업 파일이 아니에요.')
  for (const [id, a] of Object.entries(data.audio ?? {})) {
    const bin = Uint8Array.from(atob(a.base64), (c) => c.charCodeAt(0))
    await putAudio(id, new Blob([bin], { type: a.mime }))
  }
  for (const p of data.projects) await saveProject(p)
  return data.projects.length
}
