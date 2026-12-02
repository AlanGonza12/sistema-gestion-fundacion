export const PESO_MAXIMO_IMAGEN_PROGRAMA = 614_400;
const DIMENSION_MAXIMA = 1600;

export function tipoImagenAdmitido(tipo: string): boolean {
  return ['image/jpeg', 'image/png', 'image/webp'].includes(tipo);
}

function canvasAWebp(canvas: HTMLCanvasElement, calidad: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('El navegador no pudo convertir la imagen'))),
      'image/webp',
      calidad
    );
  });
}

/** Convierte y comprime en el navegador antes de enviar datos al servidor (RF73). */
export async function convertirImagenPrograma(archivo: File): Promise<File> {
  if (!tipoImagenAdmitido(archivo.type)) {
    throw new Error('Seleccione una imagen JPG, PNG o WebP');
  }

  const imagen = await createImageBitmap(archivo);
  const escala = Math.min(1, DIMENSION_MAXIMA / Math.max(imagen.width, imagen.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(imagen.width * escala));
  canvas.height = Math.max(1, Math.round(imagen.height * escala));
  const contexto = canvas.getContext('2d');
  if (!contexto) throw new Error('No se pudo procesar la imagen');
  contexto.drawImage(imagen, 0, 0, canvas.width, canvas.height);
  imagen.close();

  let calidad = 0.86;
  let blob = await canvasAWebp(canvas, calidad);
  while (blob.size > PESO_MAXIMO_IMAGEN_PROGRAMA && calidad > 0.36) {
    calidad -= 0.1;
    blob = await canvasAWebp(canvas, calidad);
  }
  if (blob.size > PESO_MAXIMO_IMAGEN_PROGRAMA) {
    throw new Error('La imagen no pudo reducirse a menos de 600 KB');
  }

  const nombre = archivo.name.replace(/\.[^.]+$/, '') || 'programa';
  return new File([blob], `${nombre}.webp`, { type: 'image/webp' });
}
