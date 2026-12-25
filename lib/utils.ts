/** 1064 -> "17 h 44 min". Hours don't turn into days: a day of practice isn't 24 hours. */
export const formatMinutes = (totalMinutes: number) => {
    const m = Math.round(totalMinutes);
    const h = Math.floor(m / 60), rest = m % 60;
    return h ? (rest ? `${h} h ${rest} min` : `${h} h`) : `${rest} min`;
};

// 125 -> "2:05"
export const formatClock = (totalSeconds: number) => {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
};

// 5400 -> "1h 30m", 600 -> "10 <minLabel>"
/** Minutes as every screen shows them: rounded, and never 0 for time that was saved. */
export const wholeMinutes = (secs: number) => secs > 0 ? Math.max(1, Math.round(secs / 60)) : 0;

export const formatKpiTime = (totalSecs: number, minLabel: string) => {
  if (!totalSecs) return `0 ${minLabel}`;
  const total = wholeMinutes(totalSecs);
  const h = Math.floor(total / 60);
  const m = total % 60;
  return h > 0 ? `${h}h ${m}m` : `${m} ${minLabel}`;
};

export const getYoutubeId = (url: string) => {
  const m = url.match(/^.*(youtu.be\/|v\/|u\/\w\/|embed\/|shorts\/|live\/|watch\?v=|&v=)([^#&?]*).*/);
  return (m && m[2].length === 11) ? m[2] : null;
};

export function getStartDate(filter: string): string | null {
  if (filter === 'all') return null;
  const days = parseInt(filter);
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
}

export const compressImage = (file: File, maxWidth: number = 400): Promise<File> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target?.result as string;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;

        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, width, height);

        canvas.toBlob((blob) => {
          if (blob) {
            resolve(new File([blob], file.name.replace(/\.[^/.]+$/, ".jpg"), {
              type: 'image/jpeg',
              lastModified: Date.now(),
            }));
          } else {
            reject(new Error('Compression failed'));
          }
        }, 'image/jpeg', 0.85);
      };
      img.onerror = (error) => reject(error);
    };
    reader.onerror = (error) => reject(error);
  });
};