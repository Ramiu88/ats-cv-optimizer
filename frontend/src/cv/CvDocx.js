// DOCX export with the `docx` library: real Word paragraphs and headings,
// single column, no tables or text boxes, so ATS parsers read it in order.
import { AlignmentType, BorderStyle, Document, HeadingLevel, Packer, Paragraph, TextRun } from 'docx'
import { lines, range } from './model'

const FONT = { classic: 'Times New Roman', modern: 'Calibri', compact: 'Arial' }
const ACCENT = { classic: '111827', modern: '1F40B8', compact: '64748B' }

export async function cvToDocxBlob({ title, content: c, template }) {
  const font = FONT[template] ?? FONT.classic
  const accent = ACCENT[template] ?? ACCENT.classic
  const size = template === 'compact' ? 19 : 21 // half-points
  const center = template === 'classic' ? AlignmentType.CENTER : AlignmentType.LEFT
  const p = c.profile

  const text = (t, opts = {}) => new TextRun({ text: t, font, size, ...opts })
  const para = (children, opts = {}) => new Paragraph({ children: [].concat(children), spacing: { after: 40 }, ...opts })
  const heading = (t) =>
    new Paragraph({
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 200, after: 80 },
      border: template === 'compact' ? undefined : { bottom: { style: BorderStyle.SINGLE, size: 6, color: accent, space: 1 } },
      children: [new TextRun({ text: template === 'modern' ? t : t.toUpperCase(), font, size: size + 2, bold: true, color: accent })],
    })
  const titleLine = (left, right) =>
    para([text(left, { bold: true }), ...(right ? [text(`   ${right}`, { color: '475569' })] : [])])

  const children = [
    new Paragraph({
      alignment: center,
      heading: HeadingLevel.TITLE,
      children: [new TextRun({ text: p.fullName || title, font, size: size + 18, bold: true, color: template === 'modern' ? accent : '0F172A' })],
    }),
  ]
  if (p.headline) children.push(para(text(p.headline, { bold: true }), { alignment: center }))
  const contact = [p.email, p.phone, p.location].filter(Boolean).join(' | ')
  if (contact) children.push(para(text(contact, { color: '475569' }), { alignment: center }))
  if (p.links) children.push(para(text(p.links, { color: '475569' }), { alignment: center }))

  if (p.summary) children.push(heading('Profil'), para(text(p.summary)))

  if (c.experiences.length) {
    children.push(heading('Expérience professionnelle'))
    for (const e of c.experiences) {
      children.push(titleLine([e.title, e.company].filter(Boolean).join(' — '), [range(e.start, e.end), e.location].filter(Boolean).join(' | ')))
      for (const b of lines(e.bullets)) children.push(para(text(b), { bullet: { level: 0 } }))
    }
  }
  if (c.education.length) {
    children.push(heading('Formation'))
    for (const e of c.education) {
      children.push(titleLine([e.degree, e.school].filter(Boolean).join(' — '), range(e.start, e.end)))
      if (e.details) children.push(para(text(e.details)))
    }
  }
  if (c.skills) children.push(heading('Compétences'), para(text(c.skills)))
  if (c.projects.length) {
    children.push(heading('Projets'))
    for (const pr of c.projects) children.push(para([text(pr.name, { bold: true }), ...(pr.description ? [text(` — ${pr.description}`)] : [])]))
  }
  if (c.languages.length) {
    children.push(heading('Langues'), para(text(c.languages.map((l) => [l.name, l.level].filter(Boolean).join(' : ')).join(' | '))))
  }

  const doc = new Document({
    creator: p.fullName || 'ATS CV Optimizer',
    title,
    sections: [{ properties: { page: { margin: { top: 800, bottom: 800, left: 900, right: 900 } } }, children }],
  })
  return Packer.toBlob(doc)
}
