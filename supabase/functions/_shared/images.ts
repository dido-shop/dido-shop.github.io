export function smallImageUrl(large: unknown, storedSmall?: unknown) {
  const small = String(storedSmall || '').trim()
  if (small) return small
  const url = String(large || '')
  if (!url) return ''
  const bare = url.split('?')[0]
  if (bare.includes('/categories/library/s/') || bare.includes('/products/s/')) return bare
  if (bare.includes('/categories/library/')) return bare.replace('/categories/library/', '/categories/library/s/')
  if (bare.includes('/products/') && !bare.includes('ik.imagekit.io')) return bare.replace('/products/', '/products/s/')
  if (bare.includes('ik.imagekit.io')) return `${bare}?tr=w-240,q-40`
  return url
}

export function largeImageUrl(large: unknown) {
  return String(large || '')
}
