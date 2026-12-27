import { Navigate, Route, Routes } from 'react-router-dom'
import Layout, { ProtectedRoute } from './components/Layout'
import { Login, Register } from './pages/Auth'
import Dashboard from './pages/Dashboard'
import CvEditor from './pages/CvEditor'
import Readability from './pages/Readability'
import History from './pages/History'
import TargetJobs from './pages/TargetJobs'
import TargetJob from './pages/TargetJob'
import Comparison from './pages/Comparison'
import Recommendations from './pages/Recommendations'
import Admin from './pages/Admin'

export default function App() {
  return (
    <Routes>
      <Route path="/connexion" element={<Login />} />
      <Route path="/inscription" element={<Register />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="cv/:id" element={<CvEditor />} />
          <Route path="cv/:id/lisibilite" element={<Readability />} />
          <Route path="cv/:id/historique" element={<History />} />
          <Route path="postes" element={<TargetJobs />} />
          <Route path="postes/:id" element={<TargetJob />} />
          <Route path="postes/:jobId/comparaison/:cvId" element={<Comparison />} />
          <Route path="offres" element={<Recommendations />} />
          <Route element={<ProtectedRoute admin />}>
            <Route path="admin" element={<Admin />} />
          </Route>
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
