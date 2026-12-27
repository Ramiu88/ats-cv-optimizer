// Export a CV as PDF or DOCX. Both libraries are heavy, so they are loaded
// only when the user exports. No NLP processing is involved (report, ch. 3).

export const EXPORT_FORMATS = ['pdf', 'docx']

export async function exportCv(cv, format) {
  const blob =
    format === 'docx'
      ? await (await import('./CvDocx')).cvToDocxBlob(cv)
      : await (await import('./CvPdf')).cvToPdfBlob(cv)
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${(cv.title || 'cv').replace(/[^\w-]+/g, '_')}.${format}`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
