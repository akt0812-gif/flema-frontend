// 写真を長い辺 1280px までに縮めて JPEG にし、base64 の文字列で返す(送る量を減らすため)
// AI 試着と AI 出品アシストで使う
export async function toJpegBase64(blob: Blob, maxSize = 1280): Promise<string> {
  const bitmap = await createImageBitmap(blob)
  const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('画像を読み込めませんでした')
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return canvas.toDataURL('image/jpeg', 0.9).split(',')[1]
}

// 出品の写真を作り直して JPEG の Blob にする(長い辺 1600px まで)。
// 作り直すと、スマホの写真に入っている「撮った場所」などの情報(Exif)が消える
export async function toJpegBlob(blob: Blob, maxSize = 1600): Promise<Blob> {
  const bitmap = await createImageBitmap(blob)
  const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('画像を読み込めませんでした')
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('画像を作れませんでした'))), 'image/jpeg', 0.9)
  })
}