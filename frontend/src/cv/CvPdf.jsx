// PDF export with @react-pdf/renderer: the text in the file stays real,
// selectable text, which is what an ATS needs. Loaded lazily (heavy bundle).
import { Document, Page, StyleSheet, Text, View, pdf } from '@react-pdf/renderer'
import { lines, range } from './model'

const ACCENT = { classic: '#111827', modern: '#1f40b8', compact: '#64748b' }

const makeStyles = (template) => {
  const accent = ACCENT[template] ?? ACCENT.classic
  const compact = template === 'compact'
  return StyleSheet.create({
    page: { padding: 40, fontSize: compact ? 9.5 : 10.5, fontFamily: template === 'classic' ? 'Times-Roman' : 'Helvetica', color: '#1e293b', lineHeight: 1.35 },
    name: { fontSize: compact ? 17 : 20, fontFamily: template === 'classic' ? 'Times-Bold' : 'Helvetica-Bold', color: template === 'modern' ? accent : '#0f172a', textAlign: template === 'classic' ? 'center' : 'left' },
    centered: { textAlign: template === 'classic' ? 'center' : 'left' },
    muted: { color: '#475569' },
    h2: { marginTop: compact ? 8 : 12, marginBottom: 3, paddingBottom: 2, fontSize: compact ? 9 : 11, fontFamily: template === 'classic' ? 'Times-Bold' : 'Helvetica-Bold', textTransform: template === 'modern' ? 'none' : 'uppercase', color: accent, borderBottomWidth: compact ? 0 : 1, borderBottomColor: accent },
    row: { flexDirection: 'row', justifyContent: 'space-between' },
    bold: { fontFamily: template === 'classic' ? 'Times-Bold' : 'Helvetica-Bold' },
    item: { marginBottom: 4 },
    bullet: { flexDirection: 'row', paddingLeft: 8 },
  })
}

function CvDocument({ title, content: c, template }) {
  const s = makeStyles(template)
  const p = c.profile
  const contact = [p.email, p.phone, p.location].filter(Boolean).join(' | ')
  return (
    <Document title={title} author={p.fullName}>
      <Page size="A4" style={s.page}>
        <Text style={s.name}>{p.fullName}</Text>
        {p.headline ? <Text style={[s.centered, s.bold]}>{p.headline}</Text> : null}
        {contact ? <Text style={[s.centered, s.muted]}>{contact}</Text> : null}
        {p.links ? <Text style={[s.centered, s.muted]}>{p.links}</Text> : null}

        {p.summary ? (<View><Text style={s.h2}>Profil</Text><Text>{p.summary}</Text></View>) : null}

        {c.experiences.length ? (
          <View>
            <Text style={s.h2}>Expérience professionnelle</Text>
            {c.experiences.map((e, i) => (
              <View key={i} style={s.item} wrap={false}>
                <View style={s.row}>
                  <Text style={s.bold}>{[e.title, e.company].filter(Boolean).join(' — ')}</Text>
                  <Text style={s.muted}>{[range(e.start, e.end), e.location].filter(Boolean).join(' | ')}</Text>
                </View>
                {lines(e.bullets).map((b, j) => (
                  <View key={j} style={s.bullet}><Text>• {b}</Text></View>
                ))}
              </View>
            ))}
          </View>
        ) : null}

        {c.education.length ? (
          <View>
            <Text style={s.h2}>Formation</Text>
            {c.education.map((e, i) => (
              <View key={i} style={s.item}>
                <View style={s.row}>
                  <Text style={s.bold}>{[e.degree, e.school].filter(Boolean).join(' — ')}</Text>
                  <Text style={s.muted}>{range(e.start, e.end)}</Text>
                </View>
                {e.details ? <Text>{e.details}</Text> : null}
              </View>
            ))}
          </View>
        ) : null}

        {c.skills ? (<View><Text style={s.h2}>Compétences</Text><Text>{c.skills}</Text></View>) : null}

        {c.projects.length ? (
          <View>
            <Text style={s.h2}>Projets</Text>
            {c.projects.map((pr, i) => (
              <Text key={i} style={s.item}><Text style={s.bold}>{pr.name}</Text>{pr.description ? ` — ${pr.description}` : ''}</Text>
            ))}
          </View>
        ) : null}

        {c.languages.length ? (
          <View>
            <Text style={s.h2}>Langues</Text>
            <Text>{c.languages.map((l) => [l.name, l.level].filter(Boolean).join(' : ')).join(' | ')}</Text>
          </View>
        ) : null}
      </Page>
    </Document>
  )
}

export async function downloadCvPdf(cv) {
  const blob = await pdf(<CvDocument title={cv.title} content={cv.content} template={cv.template} />).toBlob()
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${(cv.title || 'cv').replace(/[^\w-]+/g, '_')}.pdf`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
