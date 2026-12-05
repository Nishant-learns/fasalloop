export function compressImageFile(file, maxDimension = 960, quality = 0.78) {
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

export function generateSampleParchiDataUrl() {
  const canvas = document.createElement('canvas');
  canvas.width = 760;
  canvas.height = 500;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#FBF6E6';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = '#D9CFB4';
  ctx.lineWidth = 1;
  for (let y = 76; y < 480; y += 36) {
    ctx.beginPath();
    ctx.moveTo(28, y);
    ctx.lineTo(732, y);
    ctx.stroke();
  }

  ctx.strokeStyle = '#D97B6C';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(64, 20);
  ctx.lineTo(64, 480);
  ctx.stroke();

  ctx.fillStyle = '#1E3A2F';
  ctx.font = 'bold 22px Georgia, serif';
  ctx.fillText('SHARMA GRAIN TRADERS — GULABBAGH YARD (SAMPLE PARCHI)', 80, 52);

  ctx.fillStyle = '#1D2B53';
  ctx.font = 'italic 21px Georgia, serif';
  const lines = [
    'Date: 05 Dec 2026    Crop: Yellow Maize (Makka)',
    'Lot Weight: 22 Quintals (44 bags @ 50 kg)   Meter: 20.5% Moisture',
    'Wet Spot Rate (as-is): Rs 2,200 / qtl   Tempo Bhada: Rs 700',
    'Dry Rate Offer (at 14% Moisture): Rs 2,560 / qtl',
    'Deduction: 1.5 kg Karda cut per 50 kg bag + Rs 20/qtl Palledari',
    'Drying (Sukhai) est: Rs 30 / qtl   Note: Payment 48 hrs after weight',
  ];

  lines.forEach((line, idx) => {
    ctx.fillText(line, 84, 108 + idx * 54);
  });

  ctx.fillStyle = '#8B2E1E';
  ctx.font = 'bold 16px monospace';
  ctx.fillText('[Illustrative Trader Slip for FasalLoop Vision Audit Demo]', 84, 456);

  return { dataUrl: canvas.toDataURL('image/png'), mimeType: 'image/png' };
}
