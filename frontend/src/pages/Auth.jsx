import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { isMock } from '../api'
import { Alert, Button, Card, Field } from '../components/ui'

function AuthShell({ title, children, footer }) {
  return (
    <div className="grid min-h-screen place-items-center bg-gradient-to-br from-brand-50 to-slate-100 px-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <span className="inline-grid size-10 place-items-center rounded-xl bg-brand-600 text-sm font-bold text-white">ATS</span>
          <h1 className="mt-3 text-xl font-semibold text-slate-900">{title}</h1>
          <p className="mt-1 text-sm text-slate-500">Optimisez votre CV pour les logiciels de recrutement.</p>
        </div>
        <Card>{children}</Card>
        <p className="mt-4 text-center text-sm text-slate-500">{footer}</p>
      </div>
    </div>
  )
}

function useAuthForm(action) {
  const navigate = useNavigate()
  const location = useLocation()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      await action(Object.fromEntries(new FormData(e.currentTarget)))
      navigate(location.state?.from?.pathname || '/', { replace: true })
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }
  return { error, busy, submit }
}

export function Login() {
  const { login, user } = useAuth()
  const { error, busy, submit } = useAuthForm(login)
  if (user) return <Navigate to="/" replace />
  return (
    <AuthShell title="Connexion" footer={<>Pas encore de compte ? <Link className="font-medium text-brand-600" to="/inscription">Créer un compte</Link></>}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Adresse e-mail" name="email" type="email" autoComplete="email" required />
        <Field label="Mot de passe" name="password" type="password" autoComplete="current-password" required />
        <Alert>{error}</Alert>
        <Button className="w-full" disabled={busy}>{busy ? 'Connexion…' : 'Se connecter'}</Button>
        {isMock && <p className="text-center text-xs text-slate-400">Démo admin : admin@demo.ma / admin123</p>}
      </form>
    </AuthShell>
  )
}

export function Register() {
  const { register, user } = useAuth()
  const { error, busy, submit } = useAuthForm(register)
  if (user) return <Navigate to="/" replace />
  return (
    <AuthShell title="Créer un compte" footer={<>Déjà inscrit ? <Link className="font-medium text-brand-600" to="/connexion">Se connecter</Link></>}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Nom complet" name="name" autoComplete="name" required />
        <Field label="Adresse e-mail" name="email" type="email" autoComplete="email" required />
        <Field label="Mot de passe" name="password" type="password" autoComplete="new-password" minLength={8} hint="8 caractères minimum" required />
        <Alert>{error}</Alert>
        <Button className="w-full" disabled={busy}>{busy ? 'Création…' : 'Créer mon compte'}</Button>
      </form>
    </AuthShell>
  )
}
