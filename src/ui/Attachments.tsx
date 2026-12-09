// Adjuntos para cualquier cosa: fotos, notas de voz y archivos (PDF de facturas, etc.).
// Uso: <Attachments entityType="recuerdo" entityId={m.id} />
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Camera, Mic, Paperclip, Square, Trash2, FileText, Download } from 'lucide-react'
import { api, useList } from '../lib/api'
import type { Attachment } from '../lib/types'
import { Button, IconButton, confirmar, intenta, toast } from './index'

const LIMITS = { foto: 6, audio: 1, archivo: 3 } as const
const MAX_BYTES = 5 * 1024 * 1024

async function compress(file: File): Promise<Blob> {
  if (!file.type.startsWith('image/') || file.type === 'image/gif') return file
  const img = await createImageBitmap(file).catch(() => null)
  if (!img) return file
  const max = 1600
  const k = Math.min(1, max / Math.max(img.width, img.height))
  const c = document.createElement('canvas')
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k)
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.82))
  return blob && blob.size < file.size ? blob : file
}

function useUrl(path: string) {
  const [url, setUrl] = useState('')
  useEffect(() => { api.fileUrl(path).then(setUrl).catch(() => setUrl('')) }, [path])
  return url
}

function Photo({ a, onDelete }: { a: Attachment; onDelete: () => void }) {
  const url = useUrl(a.storage_path)
  const [big, setBig] = useState(false)
  return (
    <div className="attach-thumb">
      {url && <img src={url} alt={a.caption ?? ''} onClick={() => setBig(true)} />}
      <span className="del"><IconButton size="sm" variant="secondary" icon={Trash2} label="Borrar foto" onClick={onDelete} /></span>
      {big && createPortal(<div className="lightbox" onClick={() => setBig(false)}><img src={url} alt="" /></div>, document.body)}
    </div>
  )
}
function Audio({ a, onDelete }: { a: Attachment; onDelete: () => void }) {
  const url = useUrl(a.storage_path)
  return (
    <div className="audio-row">
      <Mic size={16} className="faint" />
      {url && <audio controls src={url} preload="metadata" />}
      <IconButton size="sm" icon={Trash2} label="Borrar audio" onClick={onDelete} />
    </div>
  )
}
function FileRow({ a, onDelete }: { a: Attachment; onDelete: () => void }) {
  const url = useUrl(a.storage_path)
  const name = a.caption || a.storage_path.split('/').pop()?.replace(/^[0-9a-f-]{36}-/, '')
  return (
    <div className="audio-row">
      <FileText size={16} className="faint" />
      <span className="grow ellipsis small">{name}</span>
      {url && <a className="btn ghost icon-btn sm" href={url} target="_blank" rel="noreferrer" title="Abrir"><Download size={15} /></a>}
      <IconButton size="sm" icon={Trash2} label="Borrar archivo" onClick={onDelete} />
    </div>
  )
}

export function Attachments({ entityType, entityId, allow = ['foto', 'audio', 'archivo'], compact }: {
  entityType: string; entityId: string; allow?: ('foto' | 'audio' | 'archivo')[]; compact?: boolean
}) {
  const { data } = useList('attachments', { where: [['entity_type', 'eq', entityType], ['entity_id', 'eq', entityId]], order: [['created_at', 'asc']] }, [entityId])
  const photoInput = useRef<HTMLInputElement>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [rec, setRec] = useState<MediaRecorder | null>(null)
  const [secs, setSecs] = useState(0)

  async function save(blob: Blob, name: string, kind: Attachment['kind'], duration?: number) {
    if (blob.size > MAX_BYTES) throw new Error('El archivo pasa de 5 MB')
    if (data.filter((a) => a.kind === kind).length >= LIMITS[kind]) throw new Error(`Máximo ${LIMITS[kind]} ${kind === 'foto' ? 'fotos' : kind === 'audio' ? 'audio' : 'archivos'} aquí`)
    const path = await api.upload(blob, name)
    try {
      await api.insert('attachments', { entity_type: entityType, entity_id: entityId, kind, storage_path: path, mime: blob.type || null, caption: kind === 'archivo' ? name : null, size_bytes: blob.size, duration_s: duration ?? null })
    } catch (e) { await api.removeFile(path); throw e }
  }
  async function onFiles(files: FileList | null, kind: 'foto' | 'archivo') {
    if (!files?.length) return
    setBusy(true)
    await intenta(async () => {
      for (const f of Array.from(files)) {
        const isImg = f.type.startsWith('image/')
        await save(kind === 'foto' || isImg ? await compress(f) : f, isImg ? f.name.replace(/\.\w+$/, '.jpg') : f.name, isImg ? 'foto' : 'archivo')
      }
    }, files.length > 1 ? `${files.length} archivos guardados` : 'Guardado')
    setBusy(false)
  }
  async function startRec() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const mr = new MediaRecorder(stream)
      const chunks: Blob[] = []
      mr.ondataavailable = (e) => chunks.push(e.data)
      const t0 = Date.now()
      mr.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop())
        setRec(null)
        const blob = new Blob(chunks, { type: (mr.mimeType || 'audio/webm').split(';')[0] })
        const ext = (mr.mimeType || '').includes('mp4') ? 'm4a' : 'webm'
        await intenta(() => save(blob, `nota-de-voz.${ext}`, 'audio', Math.min(60, Math.round((Date.now() - t0) / 1000))), 'Nota de voz guardada')
      }
      mr.start()
      setTimeout(() => { if (mr.state === 'recording') { mr.stop(); toast('Grabación parada: máximo 1 minuto') } }, 60_000)
      setRec(mr); setSecs(0)
    } catch { toast('No hay permiso para el micrófono', 'error') }
  }
  const canAudio = data.filter((a) => a.kind === 'audio').length < LIMITS.audio
  useEffect(() => {
    if (!rec) return
    const t = setInterval(() => setSecs((s) => s + 1), 1000)
    return () => clearInterval(t)
  }, [rec])
  async function del(a: Attachment) {
    if (!(await confirmar('¿Borrar este adjunto?', { danger: true, detail: 'Se borra para siempre.' }))) return
    await intenta(async () => { await api.removeFile(a.storage_path); await api.remove('attachments', a.id) })
  }

  const photos = data.filter((a) => a.kind === 'foto')
  const audios = data.filter((a) => a.kind === 'audio')
  const files = data.filter((a) => a.kind === 'archivo')
  return (
    <div className="stack-sm">
      {photos.length > 0 && <div className="attach-grid">{photos.map((a) => <Photo key={a.id} a={a} onDelete={() => del(a)} />)}</div>}
      {audios.map((a) => <Audio key={a.id} a={a} onDelete={() => del(a)} />)}
      {files.map((a) => <FileRow key={a.id} a={a} onDelete={() => del(a)} />)}
      <div className="row-wrap">
        {allow.includes('foto') && <Button size="sm" variant="outline" icon={Camera} loading={busy} onClick={() => photoInput.current?.click()}>{compact ? '' : 'Foto'}</Button>}
        {allow.includes('audio') && (canAudio || rec) && (rec
          ? <Button size="sm" variant="danger" icon={Square} onClick={() => rec.stop()}><span className="rec-dot" /> Parar {Math.floor(secs / 60)}:{String(secs % 60).padStart(2, '0')} / 1:00</Button>
          : <Button size="sm" variant="outline" icon={Mic} onClick={startRec}>{compact ? '' : 'Nota de voz'}</Button>)}
        {allow.includes('archivo') && <Button size="sm" variant="outline" icon={Paperclip} loading={busy} onClick={() => fileInput.current?.click()}>{compact ? '' : 'Archivo'}</Button>}
      </div>
      <input ref={photoInput} type="file" accept="image/*" multiple hidden onChange={(e) => { onFiles(e.target.files, 'foto'); e.target.value = '' }} />
      <input ref={fileInput} type="file" accept="application/pdf,image/*,.doc,.docx,.xls,.xlsx" multiple hidden onChange={(e) => { onFiles(e.target.files, 'archivo'); e.target.value = '' }} />
    </div>
  )
}
