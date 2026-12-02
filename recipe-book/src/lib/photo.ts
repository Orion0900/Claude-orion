/**
 * A photo from the camera roll, shrunk to what a recipe page needs and kept
 * as a JPEG data URL: a few hundred kilobytes instead of a few megabytes,
 * and part of the recipe, so a backup carries it.
 */
const LONGEST_SIDE = 1200
const QUALITY = 0.82

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error("That photo couldn't be opened. Try a screenshot or a JPEG."))
    img.src = src
  })
}

export async function photoFromFile(file: Blob): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    // An <img> turns the photo upright from its EXIF orientation before it's drawn.
    const img = await loadImage(url)
    const scale = Math.min(1, LONGEST_SIDE / Math.max(img.naturalWidth, img.naturalHeight))
    const width = Math.max(1, Math.round(img.naturalWidth * scale))
    const height = Math.max(1, Math.round(img.naturalHeight * scale))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error("That photo couldn't be opened. Try a screenshot or a JPEG.")
    // JPEG has no transparency; a see-through PNG goes on white, not black.
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, width, height)
    ctx.drawImage(img, 0, 0, width, height)
    return canvas.toDataURL('image/jpeg', QUALITY)
  } finally {
    URL.revokeObjectURL(url)
  }
}
