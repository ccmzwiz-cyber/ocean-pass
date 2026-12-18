export async function compress(file) {
  if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 8*1024*1024)
    throw new Error('8MB 이하 JPG, PNG 또는 WebP 사진을 선택하세요.')
  const image = await createImageBitmap(file)
  try {
    const canvas = document.createElement('canvas')
    const scale = Math.min(1, 1280/Math.max(image.width,image.height))
    canvas.width = Math.max(1, Math.round(image.width*scale))
    canvas.height = Math.max(1, Math.round(image.height*scale))
    canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height)
    for (const quality of [.84,.72,.56,.4]) {
      const src = canvas.toDataURL('image/webp',quality)
      if (src.startsWith('data:image/webp;base64,') && src.length <= 400000) return src
    }
    throw new Error('사진을 최적화하지 못했습니다. 더 작은 사진을 선택하세요.')
  } finally {
    image.close()
  }
}
