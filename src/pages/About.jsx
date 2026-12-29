// student-dashboard/src/pages/About.jsx
// /about — what the library is, and the developer credit (the only place it
// is shown), as an interactive file folder. Admins can edit it here.
import { useEffect, useState } from 'react'
import TopAppBar from '../components/layout/TopAppBar'
import BottomNav from '../components/layout/BottomNav'
import LibraryLoader from '../components/ui/LibraryLoader'
import DeveloperFolder from '../components/about/DeveloperFolder'
import AboutEditor from '../components/about/AboutEditor'
import { useAuth } from '../contexts/AuthContext'
import { aboutApi } from '../services/api'

const EMPTY = { ready: false, profile: { name: '', role: '', bio: '', links: [], main_photo_id: null }, photos: [] }

function About() {
  const { user } = useAuth()
  const isAdmin = user?.role === 'admin' || user?.role === 'superadmin'
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(false)

  useEffect(() => {
    aboutApi
      .get()
      .then(setData)
      .catch((err) => {
        setData(EMPTY)
        setError(err.message || 'Could not load this page.')
      })
  }, [])

  return (
    <div className="min-h-screen bg-background text-on-surface font-body-md md:pl-[var(--sb-left)] lg:pr-[var(--sb-right)] transition-[padding] duration-300 ease-in-out">
      <TopAppBar title="About" showBack />

      <main className="pb-28 pt-[80px] md:pt-24 md:max-w-3xl md:mx-auto px-margin-mobile flex flex-col gap-stack-lg">
        <section className="p-5 rounded-2xl border border-outline bg-gradient-to-br from-orange-500/15 via-surface-container to-surface-container">
          <div className="flex items-center gap-3">
            <img src="/android-chrome-192x192.png" alt="" className="w-12 h-12 rounded-xl" />
            <h1 className="font-headline-md text-headline-md font-display text-on-surface">RCF MOUAU Digital Library</h1>
          </div>
          <p className="font-body-md text-body-md text-on-surface-variant mt-3">
            The RCF MOUAU Digital Library provides academic and fellowship resources to support learning, teaching, research, and spiritual growth within the RCF MOUAU community.
          </p>
        </section>

        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-headline-md text-headline-md font-display text-on-surface">The developer</h2>
            {isAdmin && data?.ready && (
              <button
                type="button"
                onClick={() => setEditing((v) => !v)}
                aria-pressed={editing}
                className="inline-flex items-center gap-1 px-3 h-9 rounded-lg border border-outline text-on-surface font-label-md text-label-md hover:border-orange-500"
              >
                <span className="material-symbols-outlined text-[18px]">{editing ? 'done' : 'edit'}</span>
                {editing ? 'Done' : 'Edit'}
              </button>
            )}
          </div>
          <p className="font-label-sm text-label-sm text-on-surface-variant -mt-2">Tap the folder to open it.</p>

          {data === null && <LibraryLoader size={96} />}
          {error && <p className="font-label-sm text-label-sm text-error">{error}</p>}
          {isAdmin && data && !data.ready && !error && (
            <p className="font-label-sm text-label-sm text-amber-500">
              Admins: run the About page SQL in Supabase to start editing this.
            </p>
          )}
          {data && <DeveloperFolder profile={data.profile} photos={data.photos} isAdmin={isAdmin} />}
          {isAdmin && editing && data?.ready && <AboutEditor data={data} onChange={setData} />}
        </section>
      </main>

      <BottomNav />
    </div>
  )
}

export default About
