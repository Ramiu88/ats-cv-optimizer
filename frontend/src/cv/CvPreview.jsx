// HTML preview of a CV. Every template is single-column and text-only (no
// tables, icons or images) so the exported file stays readable by an ATS.
import { lines, range } from './model'

const THEMES = {
  classic: {
    page: 'font-serif text-[13px] leading-snug',
    name: 'text-2xl font-bold text-center',
    sub: 'text-center',
    h2: 'mt-4 mb-1 border-b border-slate-800 pb-0.5 text-[12px] font-bold tracking-widest uppercase',
  },
  modern: {
    page: 'font-sans text-[13px] leading-snug',
    name: 'text-2xl font-semibold text-brand-700',
    sub: '',
    h2: 'mt-4 mb-1 border-b-2 border-brand-500 pb-0.5 text-sm font-semibold text-brand-700',
  },
  compact: {
    page: 'font-sans text-[12px] leading-tight',
    name: 'text-xl font-bold',
    sub: '',
    h2: 'mt-3 mb-0.5 text-[11px] font-bold tracking-wider text-slate-500 uppercase',
  },
}

export default function CvPreview({ content: c, template = 'classic' }) {
  const t = THEMES[template] ?? THEMES.classic
  const p = c.profile
  const contact = [p.email, p.phone, p.location].filter(Boolean).join(' | ')
  return (
    <article className={`mx-auto min-h-[1050px] w-full max-w-[794px] bg-white p-10 text-slate-800 shadow ${t.page}`}>
      <header className={t.sub}>
        <h1 className={t.name}>{p.fullName || 'Votre nom'}</h1>
        {p.headline && <p className="mt-0.5 font-medium">{p.headline}</p>}
        {contact && <p className="mt-1 text-slate-600">{contact}</p>}
        {p.links && <p className="text-slate-600">{p.links}</p>}
      </header>

      {p.summary && (
        <section>
          <h2 className={t.h2}>Profil</h2>
          <p className="whitespace-pre-line">{p.summary}</p>
        </section>
      )}

      {c.experiences.length > 0 && (
        <section>
          <h2 className={t.h2}>Expérience professionnelle</h2>
          {c.experiences.map((e, i) => (
            <div key={i} className="mb-2">
              <div className="flex flex-wrap justify-between gap-x-4">
                <strong>{[e.title, e.company].filter(Boolean).join(' — ')}</strong>
                <span className="text-slate-600">{[range(e.start, e.end), e.location].filter(Boolean).join(' | ')}</span>
              </div>
              {lines(e.bullets).length > 0 && (
                <ul className="mt-0.5 list-disc pl-5">
                  {lines(e.bullets).map((b, j) => <li key={j}>{b}</li>)}
                </ul>
              )}
            </div>
          ))}
        </section>
      )}

      {c.education.length > 0 && (
        <section>
          <h2 className={t.h2}>Formation</h2>
          {c.education.map((e, i) => (
            <div key={i} className="mb-1.5">
              <div className="flex flex-wrap justify-between gap-x-4">
                <strong>{[e.degree, e.school].filter(Boolean).join(' — ')}</strong>
                <span className="text-slate-600">{range(e.start, e.end)}</span>
              </div>
              {e.details && <p>{e.details}</p>}
            </div>
          ))}
        </section>
      )}

      {c.skills && (
        <section>
          <h2 className={t.h2}>Compétences</h2>
          <p>{c.skills}</p>
        </section>
      )}

      {c.projects.length > 0 && (
        <section>
          <h2 className={t.h2}>Projets</h2>
          {c.projects.map((pr, i) => (
            <p key={i} className="mb-1"><strong>{pr.name}</strong>{pr.description && ` — ${pr.description}`}</p>
          ))}
        </section>
      )}

      {c.languages.length > 0 && (
        <section>
          <h2 className={t.h2}>Langues</h2>
          <p>{c.languages.map((l) => [l.name, l.level].filter(Boolean).join(' : ')).join(' | ')}</p>
        </section>
      )}
    </article>
  )
}
