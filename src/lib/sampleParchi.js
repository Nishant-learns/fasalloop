export function compressImageFile(file, maxDimension = 900, quality = 0.8) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image format.'));
      img.onload = () => {
        const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve({ dataUrl, mimeType: 'image/jpeg', width, height });
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Converts a local /images/*.jpg or dataUrl into a compressed base64 JPEG data URL for Vision APIs.
 */
export async function resolveImageToDataUrl(urlOrDataUrl, maxDimension = 900, quality = 0.8) {
  if (!urlOrDataUrl) return '';
  if (urlOrDataUrl.startsWith('data:')) return urlOrDataUrl;

  const resp = await fetch(urlOrDataUrl);
  if (!resp.ok) throw new Error('Could not load sample image asset.');
  const blob = await resp.blob();
  const res = await compressImageFile(blob, maxDimension, quality);
  return res.dataUrl;
}

export async function getSampleParchiImage() {
  const dataUrl = await resolveImageToDataUrl('/images/sample-mandi-parchi.jpg');
  return { dataUrl, mimeType: 'image/jpeg' };
}
