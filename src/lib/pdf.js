let workerConfigured = false

export async function parseFileToText(file) {
  const extension = file.name.split('.').pop()?.toLowerCase()

  if (extension === 'txt') {
    return file.text()
  }

  if (extension !== 'pdf') {
    throw new Error('Only PDF and TXT files are supported right now.')
  }

  const [pdfjs, workerModule] = await Promise.all([
    import('pdfjs-dist/legacy/build/pdf.mjs'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ])

  if (!workerConfigured) {
    pdfjs.GlobalWorkerOptions.workerSrc = workerModule.default
    workerConfigured = true
  }

  const data = await file.arrayBuffer()
  const pdf = await pdfjs.getDocument({ data }).promise
  const pages = []

  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    const page = await pdf.getPage(pageNumber)
    const textContent = await page.getTextContent()
    const pageText = textContent.items
      .map((item) => ('str' in item ? item.str : ''))
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim()

    pages.push(pageText)
  }

  return pages.filter(Boolean).join('\n\n')
}
