import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import TopAppBar from '../components/layout/TopAppBar'
import BottomNav from '../components/layout/BottomNav'
import ToggleSwitch from '../components/ui/ToggleSwitch'
import { useAuth } from '../contexts/AuthContext'
import { authApi } from '../services/api'
import { openFeedback } from '../lib/feedbackMoments'

import { useLanguage, AVAILABLE_LANGUAGES } from '../contexts/LanguageContext'
import { useTheme } from '../contexts/ThemeContext'

function Settings() {
  const navigate = useNavigate()
  const { theme, setTheme } = useTheme()
  const { language, setLanguage, t } = useLanguage()
  const { user, refreshUser } = useAuth()
  const [openSection, setOpenSection] = useState(null)

  const [profileDraft, setProfileDraft] = useState({ name: '', bio: '', department: '', level: '', gender: '' })
  const [profileSaved, setProfileSaved] = useState(false)
  const [profileError, setProfileError] = useState('')
  const [savingProfile, setSavingProfile] = useState(false)

  // Sync draft with real user data once it loads/changes.
  useEffect(() => {
    if (user) {
      setProfileDraft({
        name: user.name || '',
        bio: user.bio || '',
        department: user.department || '',
        level: user.level || '',
        gender: user.gender || '',
      })
    }
  }, [user])



  const [privacy, setPrivacy] = useState({
    showProfile: true,
    showHistory: false,
  })
  const [privacySaving, setPrivacySaving] = useState(false)
  const [privacyError, setPrivacyError] = useState('')

  useEffect(() => {
    if (user) {
      setPrivacy({
        showProfile: user.showProfile ?? true,
        showHistory: user.showHistory ?? false,
      })
    }
  }, [user])

  const savePrivacy = async (next) => {
    setPrivacySaving(true)
    setPrivacyError('')
    try {
      await authApi.updatePrivacy(next)
      await refreshUser()
    } catch (err) {
      setPrivacyError(err.message || 'Failed to save.')
    } finally {
      setPrivacySaving(false)
    }
  }

  const toggleSection = (key) => {
    setOpenSection(openSection === key ? null : key)
  }

  const saveProfile = async () => {
    if (!profileDraft.name.trim()) {
      setProfileError('Name is required.')
      return
    }
    setProfileError('')
    setSavingProfile(true)
    try {
      await authApi.updateMe({
        name: profileDraft.name.trim(),
        bio: profileDraft.bio.trim(),
        department: profileDraft.department.trim(),
        level: profileDraft.level,
        gender: profileDraft.gender,
      })
      await refreshUser()
      setProfileSaved(true)
      setTimeout(() => setProfileSaved(false), 2000)
    } catch (err) {
      setProfileError(err.message || 'Failed to save. Try again.')
    } finally {
      setSavingProfile(false)
    }
  }

  return (
    <div className="min-h-screen bg-background text-on-surface font-body-md md:pl-80 lg:pr-80">
      <TopAppBar title="Settings" showBack />

      <main className="pb-24 pt-[80px] md:pt-24 px-margin-mobile">
        <section className="mb-stack-lg">
          <h2 className="font-label-md text-label-md text-on-surface-variant uppercase tracking-wider mb-stack-sm">
            Account
          </h2>
          <div className="rounded-xl bg-surface-container border border-outline overflow-hidden">
            <button
              onClick={() => toggleSection('profile')}
              className="w-full flex items-center gap-4 p-stack-md text-left"
            >
              <span className="material-symbols-outlined text-on-surface-variant">person</span>
              <span className="font-body-md text-body-md text-on-surface flex-grow">Edit Profile</span>
              <span
                className={`material-symbols-outlined text-on-surface-variant text-[18px] transition-transform ${
                  openSection === 'profile' ? 'rotate-180' : ''
                }`}
              >
                expand_more
              </span>
            </button>
            {openSection === 'profile' && (
              <div className="px-stack-md pb-stack-md flex flex-col gap-stack-md border-t border-outline/30 pt-stack-md">
                <div>
                  <label className="font-label-md text-label-md text-on-surface-variant mb-1 block">Name</label>
                  <input
                    type="text"
                    value={profileDraft.name}
                    onChange={(e) => setProfileDraft((p) => ({ ...p, name: e.target.value }))}
                    className="w-full h-11 px-4 bg-surface-container-low border border-outline rounded text-on-surface focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30 transition-all font-body-md"
                  />
                </div>
                <div>
                  <label className="font-label-md text-label-md text-on-surface-variant mb-1 block">Bio</label>
                  <textarea
                    rows={2}
                    value={profileDraft.bio}
                    onChange={(e) => setProfileDraft((p) => ({ ...p, bio: e.target.value }))}
                    className="w-full px-4 py-2 bg-surface-container-low border border-outline rounded text-on-surface focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30 transition-all font-body-md resize-none"
                  />
                </div>
                <div>
                  <label className="font-label-md text-label-md text-on-surface-variant mb-1 block">Department</label>
                  <input
                    type="text"
                    value={profileDraft.department}
                    onChange={(e) => setProfileDraft((p) => ({ ...p, department: e.target.value }))}
                    className="w-full h-11 px-4 bg-surface-container-low border border-outline rounded text-on-surface focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30 transition-all font-body-md"
                  />
                </div>
                <div>
                  <label className="font-label-md text-label-md text-on-surface-variant mb-1 block">Level</label>
                  <div className="grid grid-cols-3 gap-2">
                    {['100', '200', '300', '400', '500', 'PG'].map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setProfileDraft((p) => ({ ...p, level: lvl }))}
                        className={`py-2 rounded-lg border font-label-md text-label-md transition-colors ${
                          profileDraft.level === lvl
                            ? 'bg-primary text-on-primary border-primary'
                            : 'bg-surface-container-low text-on-surface border-outline'
                        }`}
                      >
                        {lvl === 'PG' ? 'PG' : `${lvl}L`}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="font-label-md text-label-md text-on-surface-variant mb-1 block">Gender</label>
                  <div className="grid grid-cols-2 gap-2">
                    {['Male', 'Female'].map((g) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => setProfileDraft((p) => ({ ...p, gender: g }))}
                        className={`py-2 rounded-lg border font-label-md text-label-md transition-colors ${
                          profileDraft.gender === g
                            ? 'bg-primary text-on-primary border-primary'
                            : 'bg-surface-container-low text-on-surface border-outline'
                        }`}
                      >
                        {g}
                      </button>
                    ))}
                  </div>
                </div>
                {profileError && (
                  <p className="font-label-sm text-label-sm text-error">{profileError}</p>
                )}
                <button
                  onClick={saveProfile}
                  disabled={savingProfile}
                  className="self-start px-6 py-2 bg-primary text-on-primary rounded-lg font-label-md text-label-md active:scale-[0.98] hover:opacity-90 transition-all disabled:opacity-50"
                >
                  {savingProfile ? 'Saving…' : profileSaved ? 'Saved' : 'Save Changes'}
                </button>

                <div className="pt-stack-sm border-t border-outline/30 flex flex-col gap-2">
                  <p className="font-label-sm text-label-sm text-on-surface-variant uppercase tracking-wider">
                    Can't be changed
                  </p>
                  <div className="flex justify-between">
                    <span className="font-body-md text-body-md text-on-surface-variant">Email</span>
                    <span className="font-body-md text-body-md text-on-surface">{user?.email || '—'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-body-md text-body-md text-on-surface-variant">Student ID</span>
                    <span className="font-body-md text-body-md text-on-surface">{user?.studentId || '—'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-body-md text-body-md text-on-surface-variant">RCF Member</span>
                    <span className="font-body-md text-body-md text-on-surface">
                      {user?.isRcfMember === true ? 'Yes' : user?.isRcfMember === false ? 'No' : '—'}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>

        <section className="mb-stack-lg">
          <h2 className="font-label-md text-label-md text-on-surface-variant uppercase tracking-wider mb-stack-sm">
            Appearance
          </h2>
          <div className="grid grid-cols-2 gap-gutter" role="radiogroup" aria-label="Theme">
            {[
              { key: 'light', label: 'Light mode', icon: 'light_mode', preview: 'bg-[#f6f7f9]', bar: 'bg-[#dfe3ea]', card: 'bg-white' },
              { key: 'dark', label: 'Dark mode', icon: 'dark_mode', preview: 'bg-[#141414]', bar: 'bg-[#2c2c2c]', card: 'bg-[#3a3a3a]' },
            ].map((opt) => {
              const active = theme === opt.key
              return (
                <button
                  key={opt.key}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={(e) => { if (!active) setTheme(opt.key, e) }}
                  className={`rounded-xl p-2.5 text-left border-2 transition-colors bg-surface-container ${active ? 'border-orange-500' : 'border-outline'}`}
                >
                  <span className={`block h-20 rounded-lg ${opt.preview} p-2 flex flex-col gap-1.5 border border-black/10`} aria-hidden="true">
                    <span className={`h-2 w-1/2 rounded-full ${opt.bar}`} />
                    <span className="flex gap-1.5">
                      <span className={`h-6 flex-1 rounded-md ${opt.card} shadow-sm`} />
                      <span className={`h-6 flex-1 rounded-md ${opt.card} shadow-sm`} />
                    </span>
                    <span className="h-3 rounded-md bg-gradient-to-r from-[#1f4b33] to-[#d2ad5a]" />
                  </span>
                  <span className="mt-2 flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[18px] text-on-surface-variant">{opt.icon}</span>
                    <span className="font-body-md text-body-md text-on-surface flex-grow">{opt.label}</span>
                    {active && <span className="material-symbols-outlined text-[18px] text-orange-500">check_circle</span>}
                  </span>
                </button>
              )
            })}
          </div>
        </section>

        <section className="mb-stack-lg">
          <h2 className="font-label-md text-label-md text-on-surface-variant uppercase tracking-wider mb-stack-sm">
            Preferences
          </h2>
          <div className="flex flex-col gap-gutter">
            <button
              onClick={() => navigate('/settings/notifications')}
              className="flex items-center gap-4 p-stack-md rounded-xl bg-surface-container border border-outline text-left"
            >
              <span className="material-symbols-outlined text-on-surface-variant">notifications</span>
              <span className="font-body-md text-body-md text-on-surface flex-grow">Notification Preferences</span>
              <span className="material-symbols-outlined text-on-surface-variant text-[18px]">chevron_right</span>
            </button>

            <div className="rounded-xl bg-surface-container border border-outline overflow-hidden">
              <button
                onClick={() => toggleSection('privacy')}
                className="w-full flex items-center gap-4 p-stack-md text-left"
              >
                <span className="material-symbols-outlined text-on-surface-variant">lock</span>
                <span className="font-body-md text-body-md text-on-surface flex-grow">Privacy & Security</span>
                <span
                  className={`material-symbols-outlined text-on-surface-variant text-[18px] transition-transform ${
                    openSection === 'privacy' ? 'rotate-180' : ''
                  }`}
                >
                  expand_more
                </span>
              </button>
              {openSection === 'privacy' && (
                <div className="px-stack-md pb-stack-md flex flex-col gap-4 border-t border-outline/30 pt-stack-md">
                  <div className="flex items-center justify-between">
                    <span className="font-body-md text-body-md text-on-surface">Show Profile to Others</span>
                    <ToggleSwitch
                      checked={privacy.showProfile}
                      onChange={(v) => {
                        const next = { ...privacy, showProfile: v }
                        setPrivacy(next)
                        savePrivacy(next)
                      }}
                      label="Show Profile to Others"
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="font-body-md text-body-md text-on-surface">Show Reading History</span>
                    <ToggleSwitch
                      checked={privacy.showHistory}
                      onChange={(v) => {
                        const next = { ...privacy, showHistory: v }
                        setPrivacy(next)
                        savePrivacy(next)
                      }}
                      label="Show Reading History"
                    />
                  </div>
                  {privacyError && (
                    <p className="font-label-sm text-label-sm text-error pt-2">{privacyError}</p>
                  )}
                </div>
              )}
            </div>

            <div className="rounded-xl bg-surface-container border border-outline overflow-hidden">
              <button
                onClick={() => toggleSection('language')}
                className="w-full flex items-center gap-4 p-stack-md text-left"
              >
                <span className="material-symbols-outlined text-on-surface-variant">language</span>
                <span className="font-body-md text-body-md text-on-surface flex-grow">Language</span>
                <span
                  className={`material-symbols-outlined text-on-surface-variant text-[18px] transition-transform ${
                    openSection === 'language' ? 'rotate-180' : ''
                  }`}
                >
                  expand_more
                </span>
              </button>
              {openSection === 'language' && (
                <div className="px-stack-md pb-stack-md border-t border-outline/30 pt-stack-md">
                  {AVAILABLE_LANGUAGES.map((lang) => (
                    <button
                      key={lang.code}
                      onClick={() => setLanguage(lang.code)}
                      className="w-full flex items-center justify-between py-2 text-left"
                    >
                      <span className="font-body-md text-body-md text-on-surface">{lang.label}</span>
                      {language === lang.code && (
                        <span className="material-symbols-outlined text-primary text-[18px]">check_circle</span>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>

        <section>
          <h2 className="font-label-md text-label-md text-on-surface-variant uppercase tracking-wider mb-stack-sm">
            About
          </h2>
          <div className="flex flex-col gap-gutter">
            <button
              onClick={() => navigate('/help')}
              className="flex items-center gap-4 p-stack-md rounded-xl bg-surface-container border border-outline text-left"
            >
              <span className="material-symbols-outlined text-on-surface-variant">help</span>
              <span className="font-body-md text-body-md text-on-surface flex-grow">Help & Support</span>
              <span className="material-symbols-outlined text-on-surface-variant text-[18px]">chevron_right</span>
            </button>

            <button
              onClick={() => openFeedback('settings')}
              className="flex items-center gap-4 p-stack-md rounded-xl bg-surface-container border border-outline text-left"
            >
              <span className="material-symbols-outlined text-on-surface-variant">reviews</span>
              <span className="flex-grow">
                <span className="block font-body-md text-body-md text-on-surface">Rate the app</span>
                <span className="block font-label-sm text-label-sm text-on-surface-variant">Stars, a review, or a complaint</span>
              </span>
              <span className="material-symbols-outlined text-on-surface-variant text-[18px]">chevron_right</span>
            </button>

            <button
              onClick={() => openFeedback('settings_complaint', { complaint: true })}
              className="flex items-center gap-4 p-stack-md rounded-xl bg-surface-container border border-outline text-left"
            >
              <span className="material-symbols-outlined text-on-surface-variant">report</span>
              <span className="font-body-md text-body-md text-on-surface flex-grow">Report a problem</span>
              <span className="material-symbols-outlined text-on-surface-variant text-[18px]">chevron_right</span>
            </button>

            <button
              onClick={() => navigate('/help/getting-started')}
              className="flex items-center gap-4 p-stack-md rounded-xl bg-surface-container border border-outline text-left"
            >
              <span className="material-symbols-outlined text-on-surface-variant">help</span>
              <span className="font-body-md text-body-md text-on-surface flex-grow">App guide</span>
              <span className="material-symbols-outlined text-on-surface-variant text-[18px]">chevron_right</span>
            </button>

            <div className="rounded-xl bg-surface-container border border-outline overflow-hidden">
              <button
                onClick={() => toggleSection('about')}
                className="w-full flex items-center gap-4 p-stack-md text-left"
              >
                <span className="material-symbols-outlined text-on-surface-variant">info</span>
                <span className="font-body-md text-body-md text-on-surface flex-grow">About</span>
                <span
                  className={`material-symbols-outlined text-on-surface-variant text-[18px] transition-transform ${
                    openSection === 'about' ? 'rotate-180' : ''
                  }`}
                >
                  expand_more
                </span>
              </button>
              {openSection === 'about' && (
                <div className="px-stack-md pb-stack-md border-t border-outline/30 pt-stack-md flex flex-col gap-2">
                  <div className="flex justify-between">
                    <span className="font-body-md text-body-md text-on-surface-variant">Version</span>
                    <span className="font-body-md text-body-md text-on-surface">1.0.0</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-body-md text-body-md text-on-surface-variant">Developed for</span>
                    <span className="font-body-md text-body-md text-on-surface">RCF MOUAU Chapter</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>
      </main>

      <BottomNav />
    </div>
  )
}

export default Settings