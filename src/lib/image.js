/**
 * Photo choisie → image JPEG réduite (data URL), pour la couverture d'une liste.
 * Réduite à 1000 px de large au plus : quelques dizaines de Ko, chargée instantanément.
 */
export async function fileToCover(file, max = 1000, quality = 0.74) {
  if (!file || !file.type.startsWith('image/')) throw new Error('Ce fichier n’est pas une image.');
  let src;
  try {
    src = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    src = await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Image illisible.'));
      img.src = URL.createObjectURL(file);
    });
  }
  const w = src.width, h = src.height;
  const scale = Math.min(1, max / Math.max(w, h));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  canvas.getContext('2d').drawImage(src, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', quality);
}

/** Photo de profil : carré centré, 240 px, JPEG léger */
export async function fileToAvatar(file, size = 240, quality = 0.8) {
  if (!file || !file.type.startsWith('image/')) throw new Error('Ce fichier n’est pas une image.');
  let src;
  try { src = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch {
    src = await new Promise((resolve, reject) => { const img = new Image(); img.onload = () => resolve(img); img.onerror = () => reject(new Error('Image illisible.')); img.src = URL.createObjectURL(file); });
  }
  const side = Math.min(src.width, src.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  canvas.getContext('2d').drawImage(src, (src.width - side) / 2, (src.height - side) / 2, side, side, 0, 0, size, size);
  return canvas.toDataURL('image/jpeg', quality);
}
