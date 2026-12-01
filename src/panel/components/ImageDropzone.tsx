import { useRef, useState, type DragEvent } from 'react'
import { ImageIcon, Loader2, UploadCloud, X } from 'lucide-react'
import { ACCEPTED_IMAGE_TYPES, uploadImage, validateImage } from '../services/media'

interface ImageDropzoneProps {
  id: string
  value: string
  onChange: (url: string) => void
  /** Storage folder the uploads go to (e.g. "blog"). */
  folder: string
}

/**
 * Image field: drag an image onto it or click to pick one from the computer; it is uploaded and
 * its URL saved in the field. A URL can still be pasted by hand below.
 */
export function ImageDropzone({ id, value, onChange, folder }: ImageDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [broken, setBroken] = useState(false)

  async function handleFile(file: File | undefined) {
    if (!file) return
    const problem = validateImage(file)
    if (problem) {
      setError(problem)
      return
    }
    setError(null)
    setUploading(true)
    try {
      const url = await uploadImage(file, folder)
      setBroken(false)
      onChange(url)
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : 'No se pudo subir la imagen.')
    } finally {
      setUploading(false)
    }
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    setDragging(false)
    if (uploading) return
    void handleFile(event.dataTransfer.files[0])
  }

  const hasImage = Boolean(value) && !broken

  return (
    <div className="image-dropzone">
      <div
        className={`image-dropzone__area${dragging ? ' is-dragging' : ''}${uploading ? ' is-uploading' : ''}`}
        role="button"
        tabIndex={0}
        aria-label="Subir imagen: arrastra una imagen aquí o pulsa para elegirla"
        onClick={() => !uploading && inputRef.current?.click()}
        onKeyDown={(event) => {
          if ((event.key === 'Enter' || event.key === ' ') && !uploading) {
            event.preventDefault()
            inputRef.current?.click()
          }
        }}
        onDragOver={(event) => {
          event.preventDefault()
          if (!dragging) setDragging(true)
        }}
        onDragLeave={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false)
        }}
        onDrop={handleDrop}
      >
        <div className="image-dropzone__preview">
          {hasImage ? (
            <img src={value} alt="" onError={() => setBroken(true)} />
          ) : (
            <ImageIcon size={22} aria-hidden="true" />
          )}
        </div>
        <div className="image-dropzone__text">
          {uploading ? (
            <strong>
              <Loader2 className="image-dropzone__spin" size={15} aria-hidden="true" /> Subiendo…
            </strong>
          ) : (
            <>
              <strong>
                <UploadCloud size={15} aria-hidden="true" />
                {dragging ? 'Suelta la imagen aquí' : 'Arrastra una imagen o haz clic'}
              </strong>
              <small>JPG, PNG, WebP o GIF · máx. 10 MB · horizontal, mín. 1200 px</small>
            </>
          )}
        </div>
        {value && !uploading && (
          <button
            type="button"
            className="image-dropzone__clear"
            aria-label="Quitar imagen"
            title="Quitar imagen"
            onClick={(event) => {
              event.stopPropagation()
              setError(null)
              setBroken(false)
              onChange('')
            }}
          >
            <X size={14} />
          </button>
        )}
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPTED_IMAGE_TYPES.join(',')}
          hidden
          onChange={(event) => {
            void handleFile(event.target.files?.[0])
            event.target.value = ''
          }}
        />
      </div>
      <input
        id={id}
        type="url"
        className="image-dropzone__url"
        placeholder="…o pega la URL de una imagen"
        value={value}
        onChange={(event) => {
          setBroken(false)
          onChange(event.target.value)
        }}
      />
      {error && <p className="form-field-error">{error}</p>}
      {!error && broken && <p className="form-field-error">No se puede cargar esta imagen.</p>}
    </div>
  )
}
