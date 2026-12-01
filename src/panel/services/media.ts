import type { SupabaseClient } from '@supabase/supabase-js'
import { supabase } from '../../lib/supabase'

/** Public bucket for site images (10 MB max, see the bucket's settings in Supabase). */
const BUCKET = 'cms-media'
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024
export const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']

function requireClient() {
  if (!supabase) throw new Error('Falta configurar la conexión con Supabase.')
  return supabase as unknown as SupabaseClient
}

/** "Foto Carretilla (1).JPG" → "foto-carretilla-1" */
function safeBaseName(name: string) {
  return (
    name
      .replace(/\.[^.]+$/, '')
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'imagen'
  )
}

/** Checks type and size before uploading; returns the error message, or null when it's fine. */
export function validateImage(file: File): string | null {
  if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
    return 'Formato no admitido. Usa una imagen JPG, PNG, WebP o GIF.'
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return 'La imagen pesa más de 10 MB. Redúcela antes de subirla.'
  }
  return null
}

/**
 * Uploads an image to the public media bucket under `folder/` and returns its public URL.
 * Needs a signed-in admin (storage policy `cms_media_admin_*`).
 */
export async function uploadImage(file: File, folder: string): Promise<string> {
  const problem = validateImage(file)
  if (problem) throw new Error(problem)

  const client = requireClient()
  const extension = (file.name.split('.').pop() ?? 'jpg').toLowerCase()
  const path = `${folder}/${Date.now()}-${safeBaseName(file.name)}.${extension}`

  const { error } = await client.storage.from(BUCKET).upload(path, file, {
    cacheControl: '31536000',
    contentType: file.type,
    upsert: false,
  })
  if (error) throw new Error(`No se pudo subir la imagen: ${error.message}`)

  return client.storage.from(BUCKET).getPublicUrl(path).data.publicUrl
}
