import { NavLink, Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { isMock } from '../api'
import { Spinner } from './ui'

const link = ({ isActive }) =>
  `rounded-lg px-3 py-1.5 text-sm font-medium ${isActive ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-100'}`

export function ProtectedRoute({ admin }) {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) return <Spinner />
  if (!user) return <Navigate to="/connexion" replace state={{ from: location }} />
  if (admin && user.role !== 'admin') return <Navigate to="/" replace />
  return <Outlet />
}

export default function Layout() {
  const { user, logout } = useAuth()
  return (
    <div className="min-h-screen">
      {isMock && (
        <div className="bg-amber-100 px-4 py-1 text-center text-xs text-amber-900">
          Mode démo : données stockées dans ce navigateur, matching NLP simplifié (sans SBERT).
        </div>
      )}
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-2 px-4 py-3">
          <NavLink to="/" className="mr-4 flex items-center gap-2 font-semibold text-slate-900">
            <span className="grid size-7 place-items-center rounded-lg bg-brand-600 text-xs font-bold text-white">ATS</span>
            CV Optimizer
          </NavLink>
          <nav className="flex flex-wrap gap-1">
            <NavLink to="/" end className={link}>Tableau de bord</NavLink>
            <NavLink to="/postes" className={link}>Postes cibles</NavLink>
            <NavLink to="/offres" className={link}>Offres recommandées</NavLink>
            {user?.role === 'admin' && <NavLink to="/admin" className={link}>Administration</NavLink>}
          </nav>
          <div className="ml-auto flex items-center gap-3 text-sm">
            <span className="hidden text-slate-500 sm:inline">{user?.name}</span>
            <button onClick={logout} className="rounded-lg px-3 py-1.5 text-slate-600 hover:bg-slate-100">
              Déconnexion
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-8">
        <Outlet />
      </main>
    </div>
  )
}
