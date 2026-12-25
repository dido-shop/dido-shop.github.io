export const IMAGE_OUTPUT = {
  width: 800,
  height: 1000,
  type: 'image/webp',
  fallbackType: 'image/jpeg',
  quality: 0.82,
  minQuality: 0.5,
  maxBytes: 300 * 1024,
}

function centerCrop(image, targetWidth, targetHeight) {
  const targetRatio = targetWidth / targetHeight
  const sourceRatio = image.width / image.height
  let sx = 0
  let sy = 0
  let sw = image.width
  let sh = image.height

  if (sourceRatio > targetRatio) {
    sw = image.height * targetRatio
    sx = (image.width - sw) / 2
  } else if (sourceRatio < targetRatio) {
    sh = image.width / targetRatio
    sy = (image.height - sh) / 2
  }

  return { sx, sy, sw, sh }
}

function canvasToBlob(canvas, type, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('image'))
          return
        }
        resolve(blob)
      },
      type,
      quality,
    )
  })
}

async function encodeUnderLimit(canvas) {
  const types = [IMAGE_OUTPUT.type, IMAGE_OUTPUT.fallbackType]
  for (const type of types) {
    for (let quality = IMAGE_OUTPUT.quality; quality >= IMAGE_OUTPUT.minQuality - 0.001; quality -= 0.08) {
      const blob = await canvasToBlob(canvas, type, Number(quality.toFixed(2)))
      if (blob.type && blob.type !== type) continue
      if (blob.size <= IMAGE_OUTPUT.maxBytes) return blob
    }
  }
  throw new Error('too-large')
}

export function prepareImage(file) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) {
      reject(new Error('image'))
      return
    }

    const url = URL.createObjectURL(file)
    const image = new Image()
    image.onload = async () => {
      try {
        const canvas = document.createElement('canvas')
        canvas.width = IMAGE_OUTPUT.width
        canvas.height = IMAGE_OUTPUT.height
        const context = canvas.getContext('2d')
        const crop = centerCrop(image, IMAGE_OUTPUT.width, IMAGE_OUTPUT.height)
        context.drawImage(image, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, IMAGE_OUTPUT.width, IMAGE_OUTPUT.height)
        URL.revokeObjectURL(url)
        const blob = await encodeUnderLimit(canvas)
        resolve(blob)
      } catch (error) {
        URL.revokeObjectURL(url)
        reject(error instanceof Error ? error : new Error('image'))
      }
    }
    image.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('image'))
    }
    image.src = url
  })
}

export function simulateUpload(onProgress) {
  return new Promise((resolve) => {
    let value = 0
    const timer = window.setInterval(() => {
      value = Math.min(100, value + 20)
      onProgress(value)
      if (value >= 100) {
        window.clearInterval(timer)
        resolve()
      }
    }, 90)
  })
}
