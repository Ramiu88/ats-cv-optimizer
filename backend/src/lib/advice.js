// Recommendations attached to a matching analysis.
export function matchingAdvice({ missing, probable, offerCount: n }) {
  return [
    ...missing.slice(0, 5).map((m) => ({
      priority: m.weight >= 0.5 ? 'haute' : 'moyenne',
      text: `Ajoutez « ${m.label} » si vous la maîtrisez : demandée dans ${m.freq} offre${m.freq > 1 ? 's' : ''} sur ${n}.`,
    })),
    ...probable.map((p) => ({
      priority: 'moyenne',
      text: `« ${p.label} » semble couverte par une phrase de votre CV : reprenez le terme exact de l’offre.`,
    })),
  ]
}

const firstLines = (text, max = 40) => (text || '').split('\n').map((l) => l.trim()).filter(Boolean).slice(0, max)

/**
 * Editor content built from an imported file: contact details and the text of
 * each detected section, as a starting point the candidate then completes.
 */
export function contentFromImport(index) {
  const p = index.parsed || {}
  const s = p.sections || {}
  const block = (title) => (s[title] ? firstLines(s[title]).join('\n') : '')
  return {
    profile: {
      fullName: p.fullName || '', headline: '', email: p.email || '', phone: p.phone || '',
      location: '', links: '', summary: block('profil'),
    },
    experiences: s.experience ? [{ title: 'Expérience (texte importé)', company: '', location: '', start: '', end: '', bullets: block('experience') }] : [],
    education: s.formation ? [{ degree: 'Formation (texte importé)', school: '', start: '', end: '', details: block('formation') }] : [],
    skills: firstLines(s.competences).join(', '),
    languages: [],
    projects: s.projets ? [{ name: 'Projets (texte importé)', description: block('projets') }] : [],
  }
}
