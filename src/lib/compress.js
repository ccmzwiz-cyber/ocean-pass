// 기기가 열 수 있는 사진이면 형식·용량과 관계없이 업로드용으로 변환한다.
const LIMIT = 60*1024*1024

async function decode(file) {
  try {
    const image = await createImageBitmap(file)
    return {image, width:image.width, height:image.height, close:()=>image.close()}
  } catch { /* 일부 브라우저의 대용량 JPEG·HEIC는 img 요소에서만 열린다. */ }
  const src = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = src
    await image.decode()
    return {image, width:image.naturalWidth, height:image.naturalHeight, close:()=>URL.revokeObjectURL(src)}
  } catch {
    URL.revokeObjectURL(src)
    throw new Error(/hei[cf]$/i.test(file.type || file.name)
      ? '이 기기에서는 HEIC 사진을 열 수 없습니다. 아이폰에서 올리거나 JPG로 저장해 주세요.'
      : '사진 파일을 열 수 없습니다. 다른 사진을 선택해 주세요.')
  }
}

// Safari는 WebP로 저장하지 못한다. 저장소가 받는 형식으로 기기에서 직접 변환한다.
async function encodeWebp(context, quality) {
  const {width,height} = context.canvas
  const {default:encode} = await import('@jsquash/webp/encode')
  const bytes = new Uint8Array(await encode(context.getImageData(0,0,width,height),{quality:quality*100}))
  let binary = ''
  for (let i=0; i<bytes.length; i+=8192) binary += String.fromCharCode(...bytes.subarray(i,i+8192))
  return 'data:image/webp;base64,'+btoa(binary)
}

export async function compress(file, {edge=1600, max=400000}={}) {
  if (file.size > LIMIT) throw new Error('60MB 이하 사진을 선택하세요.')
  if (file.type && !file.type.startsWith('image/')) throw new Error('사진 파일을 선택하세요.')
  const {image,width,height,close} = await decode(file)
  try {
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('2d')
    for (const limit of [edge,1280,960,720]) {
      const scale = Math.min(1, limit/Math.max(width,height))
      canvas.width = Math.max(1, Math.round(width*scale))
      canvas.height = Math.max(1, Math.round(height*scale))
      // 투명 영역은 흰 배경으로 채운다.
      context.fillStyle = '#fff'
      context.fillRect(0,0,canvas.width,canvas.height)
      context.drawImage(image,0,0,canvas.width,canvas.height)
      for (const quality of [.84,.72,.6]) {
        let src = canvas.toDataURL('image/webp',quality)
        if (!src.startsWith('data:image/webp;base64,')) src = await encodeWebp(context,quality)
        if (src.length <= max) return src
      }
    }
    throw new Error('사진을 최적화하지 못했습니다. 다른 사진을 선택해 주세요.')
  } finally {
    close()
  }
}
