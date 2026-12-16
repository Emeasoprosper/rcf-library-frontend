import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import TopAppBar from '../components/layout/TopAppBar'
import MultiFileUpload, { makeUploadEntry } from '../components/ui/MultiFileUpload'
import { uploadResourceFile, resourcesApi } from '../services/api'
import { createRipple } from '../lib/ripple'
import { takeSharedFiles } from '../lib/sharedFiles'
import { WobblyProgress, RocketSuccess } from '../components/ui/TransferFx'
import { noteFirstUse } from '../lib/feedbackMoments'

const resourceTypes = [
  {
    id: 'book',
    slug: 'book',
    icon: 'book',
    title: 'Book',
    description: 'Full textbooks, academic publications, or monographs in PDF or EPUB format.',
    accept: '.pdf,.epub,application/epub+zip',
    color: 'text-blue-400',
  },
  {
    id: 'past_question',
    slug: 'past_question',
    icon: 'quiz',
    title: 'Past Question',
    description: 'Previous examination papers, tests, and assessment materials for specific courses.',
    accept: '.pdf,image/*',
    color: 'text-amber-400',
  },
  {
    id: 'research_paper',
    slug: 'research_paper',
    icon: 'article',
    title: 'Research Paper',
    description: 'Peer-reviewed articles, journals, theses, or dissertation documents.',
    accept: '.pdf,.doc,.docx',
    color: 'text-purple-400',
  },
  {
    id: 'lecture_notes',
    slug: 'lecture_notes',
    icon: 'description',
    title: 'Lecture Notes',
    description: 'Course summaries, seminar materials, or handwritten digitized notes.',
    accept: '.pdf,.doc,.docx,image/*',
    color: 'text-cyan-400',
  },
  {
    id: 'video_course',
    slug: 'video',
    icon: 'video_library',
    title: 'Video Course',
    description: 'Recorded lectures, educational tutorials, or laboratory demonstrations.',
    accept: 'video/*',
    color: 'text-rose-400',
    authorLabel: 'Tutor',
  },
  {
    id: 'audio',
    slug: 'audio',
    icon: 'graphic_eq',
    title: 'Audio Recording',
    description: 'Recorded lectures, interviews, or study sessions in audio form.',
    accept: 'audio/*',
    color: 'text-emerald-400',
    authorLabel: 'Artist',
  },
  {
    id: 'other',
    slug: 'other',
    icon: 'more_horiz',
    title: 'Other',
    description: 'Datasets, software, or specialized educational media not listed above.',
    accept: '',
    color: 'text-slate-400',
  },
]

function SubmitResource() {
  const navigate = useNavigate()
  const [phase, setPhase] = useState('type') // 'type' | 'upload'
  const [selectedType, setSelectedType] = useState(null)
  const [files, setFiles] = useState([])
  const [submitted, setSubmitted] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [uploadError, setUploadError] = useState('')
  const [categories, setCategories] = useState([])
  // Files shared into the app from the phone's Share menu: shown at Step 1,
  // and already attached once they pick what kind of material it is.
  const [shared, setShared] = useState([])

  useEffect(() => {
    let cancelled = false
    takeSharedFiles().then((list) => {
      if (!cancelled && list.length) setShared(list)
    })
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    resourcesApi
      .allCategories()
      .then((data) => setCategories(data.items || []))
      .catch(() => setCategories([]))
  }, [])

  const handleCreateCategory = async (name) => {
    const created = await resourcesApi.createCategory(name)
    setCategories((prev) => {
      if (prev.some((c) => String(c.id) === String(created.id))) return prev
      return [...prev, { id: created.id, name: created.name }].sort((a, b) => a.name.localeCompare(b.name))
    })
    return created
  }

  const selectedTypeData = resourceTypes.find((t) => t.id === selectedType)
  const duplicates = files.filter((f) => f.duplicate)
  const canSubmit = files.length > 0 && duplicates.length === 0 && files.every((f) => f.name.trim() !== '') && !uploading

  const handleSelectType = (event, type) => {
    createRipple(event)
    window.setTimeout(() => {
      setSelectedType(type.id)
      setFiles(shared.map(makeUploadEntry))
      setShared([])
      setPhase('upload')
    }, 160)
  }

  const handleBack = () => {
    if (phase === 'upload') {
      setPhase('type')
      return
    }
    navigate(-1)
  }

  const handleSubmit = async () => {
    setUploading(true)
    setProgress(0)
    setUploadError('')

    const total = files.length
    let completed = 0

    try {
      for (const entry of files) {
        const formData = new FormData()
        formData.append('file', entry.file)
        if (entry.thumbnailBlob) {
          formData.append('thumbnail', entry.thumbnailBlob, 'thumbnail.jpg')
        }
        formData.append('title', entry.name.trim())
        if (entry.author) formData.append('author', entry.author)
        if (entry.courseCode) formData.append('courseCode', entry.courseCode)
        if (entry.description) formData.append('description', entry.description)
        if (entry.categoryNames) formData.append('categoryNames', entry.categoryNames)
        if (entry.chapter) formData.append('chapter', entry.chapter)
        if (entry.part) formData.append('part', entry.part)
        if (entry.volume) formData.append('volume', entry.volume)
        if (entry.edition) formData.append('edition', entry.edition)
        if (entry.collectionChoice === 'use' && entry.collectionMatch?.collectionId) {
          formData.append('collectionId', entry.collectionMatch.collectionId)
        }
        if (entry.tags) {
          const tagList = entry.tags.split(',').map((t) => t.trim()).filter(Boolean)
          if (tagList.length) formData.append('tags', JSON.stringify(tagList))
        }
        formData.append('resourceTypeSlug', selectedTypeData?.slug || 'other')

        await uploadResourceFile(formData, (pct) => {
          setProgress(Math.round(((completed + pct / 100) / total) * 100))
        })
        completed += 1
        setProgress(Math.round((completed / total) * 100))
      }
      setSubmitted(true)
      noteFirstUse('upload')
    } catch (err) {
      setUploadError(err.message || 'Upload failed. Please try again.')
    } finally {
      setUploading(false)
    }
  }

  if (submitted) {
    return (
      <div className="min-h-screen bg-background">
        <RocketSuccess
          title="Awaiting admin review"
          body={
            files.length > 1
              ? `Your ${files.length} resources are on their way to the admins. You'll be notified as each one is approved.`
              : "Your resource is on its way to the admins. You'll be notified once it's approved."
          }
          actionLabel="Finish"
          onAction={() => navigate('/contribute')}
        />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background text-on-surface font-body-md md:pl-80 lg:pr-80">
      <TopAppBar
        title="Submit a Resource"
        showBack
        onBack={handleBack}
        rightIcons={
          <span className="font-label-sm text-label-sm text-on-surface-variant px-3 py-1 bg-surface-container rounded-full">
            Step {phase === 'type' ? 1 : 2} of 2
          </span>
        }
      />

      {phase === 'type' && (
        <main className="pb-32 pt-[80px] md:pt-24 px-margin-mobile">
          {shared.length > 0 && (
            <section className="mb-stack-md p-stack-md rounded-xl border border-primary/40 bg-primary/10 flex items-start gap-3">
              <span className="material-symbols-outlined text-primary flex-none">upload_file</span>
              <div className="min-w-0">
                <p className="font-label-md text-label-md text-on-surface">
                  {shared.length === 1 ? 'Ready to upload:' : `${shared.length} files ready to upload:`}
                </p>
                {shared.slice(0, 3).map((f) => (
                  <p key={f.name} className="font-label-sm text-label-sm text-on-surface-variant truncate">{f.name}</p>
                ))}
                {shared.length > 3 && <p className="font-label-sm text-label-sm text-on-surface-variant">and {shared.length - 3} more</p>}
              </div>
            </section>
          )}
          <section className="mb-stack-lg">
            <p className="font-body-md text-body-md text-on-surface-variant">
              {shared.length > 0
                ? `What kind of material ${shared.length === 1 ? 'is it' : 'are they'}? Tap one and your ${shared.length === 1 ? 'file is' : 'files are'} added straight away.`
                : "What kind of material are you contributing? This decides which file types we'll ask for next."}
            </p>
          </section>

          <div className="grid grid-cols-1 gap-stack-md">
            {resourceTypes.map((type) => (
              <button
                key={type.id}
                onClick={(e) => handleSelectType(e, type)}
                className="relative overflow-hidden flex items-start gap-4 p-stack-md text-left rounded-xl border border-outline bg-surface-container hover:border-on-surface-variant transition-all active:scale-[0.99]"
              >
                <span className={`material-symbols-outlined text-3xl flex-none ${type.color}`}>{type.icon}</span>
                <div className="flex-1">
                  <h3 className="font-headline-md text-headline-md text-on-surface mb-1">{type.title}</h3>
                  <p className="font-label-sm text-label-sm text-on-surface-variant">{type.description}</p>
                </div>
              </button>
            ))}
          </div>
        </main>
      )}

      {phase === 'upload' && (
        <>
          <main className="pb-40 pt-[80px] md:pt-24 px-margin-mobile">
            <section className="mb-stack-lg">
              <p className="font-body-md text-body-md text-on-surface-variant">
                Add your {selectedTypeData?.title.toLowerCase()} file{selectedTypeData?.id !== 'other' ? 's' : ''} below.
                Tap the pencil on each to fill in its title, {(selectedTypeData?.authorLabel || 'author').toLowerCase()}, category, and description.
              </p>
            </section>

            <div className="flex flex-col gap-stack-md">
              <MultiFileUpload
                files={files}
                onFilesChange={setFiles}
                accept={selectedTypeData?.accept}
                authorLabel={selectedTypeData?.authorLabel || 'Author'}
                categories={categories}
                onCreateCategory={handleCreateCategory}
                resourceTypeSlug={selectedTypeData?.slug}
              />

              {duplicates.length > 0 && (
                <div className="p-stack-md rounded-xl bg-error/10 border border-error/30">
                  <p className="font-body-md text-body-md text-error">
                    {duplicates.length === 1
                      ? 'One of these files is already in the library, so it can’t be added again. Remove it to submit the rest.'
                      : `${duplicates.length} of these files are already in the library, so they can’t be added again. Remove them to submit the rest.`}
                  </p>
                </div>
              )}

              {uploadError && (
                <div className="p-stack-md rounded-xl bg-error/10 border border-error/30">
                  <p className="font-body-md text-body-md text-error">{uploadError}</p>
                </div>
              )}

              {uploading && (
                <div className="p-stack-md rounded-xl bg-surface-container border border-outline">
                  <WobblyProgress
                    pct={progress}
                    label={progress >= 100 ? 'Finishing up…' : files.length > 1 ? `Uploading ${files.length} files…` : 'Uploading…'}
                  />
                  <p className="font-label-sm text-label-sm text-on-surface-variant mt-1">
                    Please keep this page open until it's done.
                  </p>
                </div>
              )}
            </div>
          </main>

          <footer data-bottom-bar className="fixed bottom-0 md:left-[var(--sb-left)] md:w-[var(--sb-w-md)] lg:w-[var(--sb-w-lg)] md:left-80 md:w-[calc(100%-20rem)] lg:w-[calc(100%-40rem)] w-full bg-surface border-t border-outline z-50 px-margin-mobile py-stack-md">
            <button
              onClick={handleSubmit}
              disabled={!canSubmit}
              className={`w-full py-4 rounded-lg font-headline-md text-headline-md transition-all ${
                canSubmit
                  ? 'bg-primary text-on-primary active:scale-[0.98] hover:opacity-90'
                  : 'bg-primary text-on-primary opacity-50 cursor-not-allowed'
              }`}
            >
              {uploading ? `Uploading ${progress}%` : files.length > 1 ? `Submit ${files.length} Resources` : 'Submit'}
            </button>
          </footer>
        </>
      )}
    </div>
  )
}

export default SubmitResource