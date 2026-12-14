// HU-07: receipt photo preparation and sharing. No dependency: canvas re-encoding drops EXIF/GPS metadata.

export const LADO_MAXIMO = 1600
export const TAMANO_MAXIMO = 5 * 1024 * 1024
const TAMANO_ORIGINAL_MAXIMO = 25 * 1024 * 1024

export function medidasReducidas(ancho: number, alto: number, maximo = LADO_MAXIMO) {
  const escala = Math.min(1, maximo / Math.max(ancho, alto))
  return { ancho: Math.round(ancho * escala), alto: Math.round(alto * escala) }
}

export function rutaComprobante(sucursalId: string, vendedorId: string, gastoId: string) {
  return `${sucursalId}/${vendedorId}/${gastoId}.jpg`
}

export async function prepararComprobante(archivo: File): Promise<File> {
  if (!archivo.type.startsWith('image/')) throw new Error('El comprobante debe ser una foto o imagen.')
  if (archivo.size > TAMANO_ORIGINAL_MAXIMO) throw new Error('La foto es demasiado grande. Tómala de nuevo con menor resolución.')
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(archivo, { imageOrientation: 'from-image' })
  } catch {
    throw new Error('No se pudo leer la imagen. Intenta con otra foto.')
  }
  const { ancho, alto } = medidasReducidas(bitmap.width, bitmap.height)
  const canvas = document.createElement('canvas')
  canvas.width = ancho
  canvas.height = alto
  const contexto = canvas.getContext('2d')
  if (!contexto) throw new Error('Tu navegador no permite procesar la foto.')
  contexto.drawImage(bitmap, 0, 0, ancho, alto)
  bitmap.close()
  const blob = await new Promise<Blob | null>((resolver) => canvas.toBlob(resolver, 'image/jpeg', 0.8))
  if (!blob) throw new Error('No se pudo procesar la foto. Inténtalo de nuevo.')
  if (blob.size > TAMANO_MAXIMO) throw new Error('La foto supera 5 MB incluso comprimida. Tómala de nuevo.')
  return new File([blob], 'comprobante.jpg', { type: 'image/jpeg' })
}

export function textoGasto(gasto: { tipo: string; monto: number; motivo: string }, fecha: string) {
  return `Gasto ${gasto.tipo} de $${gasto.monto.toLocaleString('es-CL')} · ${gasto.motivo} · ${fecha}`
}

export type ResultadoCompartir = 'compartido' | 'whatsapp' | 'cancelado'

// Web Share sends the real photo; WhatsApp always asks the seller to pick the chat and tap Send.
// Without file sharing (e.g. Firefox), wa.me opens WhatsApp with the text summary only.
export async function compartirComprobante(foto: File | null, texto: string): Promise<ResultadoCompartir> {
  if (foto && typeof navigator.canShare === 'function' && navigator.canShare({ files: [foto] })) {
    try {
      await navigator.share({ files: [foto], text: texto })
      return 'compartido'
    } catch (error: unknown) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelado'
      throw new Error('No se pudo compartir la foto. Inténtalo de nuevo.', { cause: error })
    }
  }
  window.open(`https://wa.me/?text=${encodeURIComponent(texto)}`, '_blank', 'noopener,noreferrer')
  return 'whatsapp'
}
