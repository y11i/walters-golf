export function characterFor(name) {
  const key = name?.trim().toLowerCase()
  return key === 'ali' || key === 'lory' ? key : null
}
