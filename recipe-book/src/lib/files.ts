/**
 * Handing a file to the person. On an iPad or iPhone the share sheet is the
 * way out (Save to Files, AirDrop, Mail); everywhere else it downloads.
 * Returns false when the share sheet was dismissed.
 */
export async function saveFile(name: string, text: string, type = 'application/json'): Promise<boolean> {
  const file = new File([text], name, { type })
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: name })
      return true
    } catch (error) {
      // Dismissing the sheet is a choice, not a failure.
      if (error instanceof DOMException && error.name === 'AbortError') return false
    }
  }
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
  return true
}

/** Sends text through the share sheet, or copies it. Says which happened, or null if dismissed or impossible. */
export async function shareText(title: string, text: string): Promise<'shared' | 'copied' | null> {
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({ title, text })
      return 'shared'
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return null
    }
  }
  try {
    await navigator.clipboard.writeText(text)
    return 'copied'
  } catch {
    return null
  }
}
