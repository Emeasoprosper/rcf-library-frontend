// The app guides: one short guide per part of the app (no admin pages).
// Shown on screen by components/tour/GuideRunner.jsx and listed, readable in
// full, on the App guide page (pages/GettingStarted.jsx).
//
// step.target / step.desktop: a data-tour name, or any CSS selector starting
// with "[" ; desktop falls back to target. No target = a card in the middle.
// Steps whose target isn't on screen are skipped. only: 'mobile' | 'desktop'.
// guide.match(path): pages it belongs to. guide.ready: something that must be
// on screen first. guide.device: limits a guide to phones or computers.
// guide.sample: the kind of resource to open when started from the guide page.

const nav = (name) => ({ target: `tour-nav-${name}`, desktop: `tour-nav-${name}-desktop` })

export const GUIDES = [
  {
    id: 'start', group: 'Start here', icon: 'explore', title: 'Finding your way around',
    summary: 'The main parts of the app and what each one is for.',
    path: '/home', match: (p) => p === '/home', auto: true,
    steps: [
      { icon: 'waving_hand', title: 'Welcome to the RCF Library', body: 'This short guide shows you where everything is. You can leave it at any time and come back to it from Profile, Help & Support.' },
      { target: 'tour-search', desktop: 'tour-nav-search-desktop', icon: 'search', title: 'Search', body: 'Looking for something specific? Search by title, author or course code.' },
      { ...nav('library'), icon: 'library_books', title: 'Library', body: 'Everything in the library, sorted by category. Browse here when you don’t have a title in mind.' },
      { ...nav('contribute'), icon: 'add_box', title: 'Contribute', body: 'Request a material we don’t have, or share one that will help other members.' },
      { target: 'study-button', icon: 'auto_stories', title: 'Reading Space', body: 'Your study area: saved material, notes, practice questions and a reading plan.' },
      { target: 'tour-notifications', desktop: 'tour-notifications-desktop', icon: 'notifications', title: 'Notifications', body: 'News, replies to your requests and updates on what you submitted arrive here.' },
      { ...nav('profile'), icon: 'person', title: 'Profile', body: 'Your saved resources, downloads, reading history, achievements and settings.' },
    ],
  },
  {
    id: 'search', group: 'Find materials', icon: 'search', title: 'Searching',
    summary: 'Find a book or note, and what to do when it isn’t there.',
    path: '/search', match: (p) => p === '/search',
    steps: [
      { target: 'search-input', icon: 'search', title: 'Type what you need', body: 'Start typing a title, author or course code. Results appear as you type, and things you opened before are listed when the box is empty.' },
      { target: 'search-browse', icon: 'grid_view', title: 'Browse without typing', body: 'Tap a tile to see everything in that category.' },
      { icon: 'travel_explore', title: 'Not in the library?', body: 'After a search you can also look for free textbooks, books and audiobooks online. If nothing turns up, request it from the same page.' },
    ],
  },
  {
    id: 'library', group: 'Find materials', icon: 'library_books', title: 'Browsing the Library',
    summary: 'Filter by category and open a resource.',
    path: '/shelf', match: (p) => p === '/shelf', ready: 'lib-tabs',
    steps: [
      { target: 'lib-search', icon: 'search', title: 'Search inside the Library', body: 'Narrow the list below by title as you type.' },
      { target: 'lib-tabs', icon: 'filter_list', title: 'Choose a category', body: 'Swipe sideways to see every category, then tap one to show only those resources.' },
      { target: '[data-tour="lib-grid"] > *', icon: 'menu_book', title: 'Open a resource', body: 'Tap a cover to see its details, then read, save, share or download it.' },
    ],
  },
  {
    id: 'book', group: 'Find materials', icon: 'menu_book', title: 'A resource’s page',
    summary: 'Read, download, save and share.',
    match: (p) => /^\/library\/[^/]+$/.test(p), ready: 'book-read', sample: 'book', sampleOpens: 'page',
    steps: [
      { target: 'book-read', icon: 'auto_stories', title: 'Open it', body: 'Starts the book, audio or video. On a computer it opens in the panel on the right.' },
      { target: 'book-download', icon: 'download', title: 'Keep it offline', body: 'Saves a copy inside the installed app, so you can open it later with no data. If you’re in a browser, you’ll be asked to install the app first.' },
      { target: 'book-save', icon: 'bookmark', title: 'Save for later', body: 'Adds it to Saved Resources and to your Reading Space, where you can take notes and practise on it. Saving is not the same as downloading.' },
      { target: 'book-share', icon: 'share', title: 'Share', body: 'Sends a link to this resource, for example on WhatsApp.' },
    ],
  },
  {
    id: 'reader', group: 'Reading', icon: 'chrome_reader_mode', title: 'Using the reader',
    summary: 'Pages, zoom, reading direction and jumping to a page.', device: 'mobile',
    match: (p) => /^\/resources\/[^/]+\/read$/.test(p), ready: 'reader-tools', settle: 1500, sample: 'book', sampleOpens: 'reader',
    steps: [
      { icon: 'chrome_reader_mode', title: 'Your reader', body: 'Scroll to move through the pages. Pinch with two fingers on a PDF to zoom: the page resizes when you lift them.' },
      { target: 'reader-title', icon: 'description', title: 'Where you are', body: 'The title, and the page you’re on out of the total.' },
      { target: 'reader-tools', icon: 'tune', title: 'Reader tools', body: 'This bar holds the reading controls. Drag it by the small handle at the top if it covers the text.' },
      { target: 'reader-in', icon: 'zoom_in', title: 'Zoom', body: 'Plus makes the text bigger and minus makes it smaller.' },
      { target: 'reader-rotate', icon: 'rotate_right', title: 'Rotate', body: 'Turns the pages. Useful when a page was scanned sideways.' },
      { target: 'reader-mode', icon: 'swap_horiz', title: 'Reading direction', body: 'Switch between scrolling up and down, and turning pages left and right like a book.' },
      { target: 'reader-close-tools', icon: 'keyboard_arrow_up', title: 'Hide the tools', body: 'Folds the bar into a small button. Tap that button to bring it back.' },
      { target: 'reader-strip', icon: 'view_carousel', title: 'Page strip', body: 'Small pictures of every page. Swipe and tap one to go straight to it.' },
      { target: 'reader-jump', icon: 'keyboard_return', title: 'Go to a page', body: 'Type a page number and press the arrow beside it, or use the arrows on the right to move one page at a time.' },
      { target: 'reader-strip-toggle', icon: 'expand', title: 'More room to read', body: 'Hide the page strip for a bigger page, and show it again whenever you need it.' },
      { target: 'reader-download', icon: 'download', title: 'Download', body: 'Keeps this file in the installed app for reading without data. A tick means it’s already saved.' },
      { target: 'reader-close', icon: 'close', title: 'Finish reading', body: 'Closes the reader and takes you back. Your reading progress is recorded as you go.' },
    ],
  },
  {
    id: 'reader-desktop', group: 'Reading', icon: 'chrome_reader_mode', title: 'Using the reader',
    summary: 'The reading panel on your computer.', device: 'desktop',
    match: (p) => !p.startsWith('/admin'), ready: 'mini-strip', settle: 800, sample: 'book', sampleOpens: 'reader',
    steps: [
      { target: 'mini-reader', icon: 'chrome_reader_mode', title: 'Reading panel', body: 'Books open here, so you can keep using the rest of the app while you read. Scroll inside it to see the whole page.' },
      { target: 'reader-tools', icon: 'tune', title: 'Zoom', body: 'Use plus and minus to resize the page. Drag the bar by its handle to move it, or fold it away with the arrow.' },
      { target: 'mini-prev', icon: 'chevron_left', title: 'Turn the page', body: 'These arrows, at both ends of the strip, move one page at a time.' },
      { target: 'mini-strip', icon: 'view_carousel', title: 'Page strip', body: 'Scroll it sideways and click a page to jump to it.' },
      { target: 'mini-close', icon: 'close', title: 'Close', body: 'Closes the book and clears the panel.' },
    ],
  },
  {
    id: 'audio', group: 'Reading', icon: 'headphones', title: 'Listening to audio',
    summary: 'Play, skip, change speed and set a sleep timer.', device: 'mobile',
    match: (p) => /^\/resources\/[^/]+\/read$/.test(p), ready: 'audio-controls', settle: 800, sample: 'audio', sampleOpens: 'reader',
    steps: [
      { target: 'audio-controls', icon: 'play_circle', title: 'Play and skip', body: 'Play or pause in the middle. The side buttons go back or forward 10 seconds.' },
      { target: 'audio-seek', icon: 'graphic_eq', title: 'Move through the audio', body: 'Tap or drag along the bar to any point.' },
      { target: 'audio-extras', icon: 'bedtime', title: 'Sleep timer and speed', body: 'Tap the timer to stop playback after some minutes, and the speed to listen slower or faster.' },
      { target: 'audio-download', icon: 'download', title: 'Listen offline', body: 'Saves the audio in the installed app.' },
    ],
  },
  {
    id: 'video', group: 'Reading', icon: 'smart_display', title: 'Watching video',
    summary: 'Playback, speed, rotation and full screen.', device: 'mobile',
    match: (p) => /^\/resources\/[^/]+\/read$/.test(p), ready: 'video-controls', settle: 800, sample: 'video', sampleOpens: 'reader',
    steps: [
      { target: 'video-controls', icon: 'play_circle', title: 'Playback', body: 'Play, pause, or jump 10 seconds either way. The controls hide while you watch: tap the video to see them.' },
      { target: 'video-extras', icon: 'fullscreen', title: 'Speed, rotate, download, full screen', body: 'From left to right: change the speed, turn the video, save it offline in the installed app, and fill the screen.' },
    ],
  },
  {
    id: 'space', group: 'Study', icon: 'auto_stories', title: 'Reading Space',
    summary: 'Your study area, weekly reading time and plans.',
    path: '/reading-space', match: (p) => p === '/reading-space', ready: 'space-week',
    steps: [
      { target: 'space-links', icon: 'apps', title: 'Your study tools', body: 'Saved material, your own notes, and practice questions.' },
      { target: 'space-week', icon: 'bar_chart', title: 'This week', body: 'How long you’ve read in the app over the last seven days.' },
      { target: 'space-plan', icon: 'event_note', title: 'Plan your reading', body: 'Tap Add plan, choose what to read, when and for how long. Mark it done when you finish.' },
    ],
  },
  {
    id: 'practice', group: 'Study', icon: 'quiz', title: 'Notes and practice questions',
    summary: 'Turn saved material into notes and questions.',
    path: '/reading-space/saved', match: (p) => p === '/reading-space/saved', ready: 'saved-head',
    steps: [
      { target: 'saved-head', icon: 'bookmarks', title: 'Your study shelf', body: 'Every resource you save appears here. If it’s empty, open a book and tap the bookmark.' },
      { target: 'saved-actions', icon: 'edit_note', title: 'Read, Notes, Questions', body: 'Read opens it. Notes keeps your own notes on it. Questions gives you past questions for the course where we have them, or lets AI write new ones.' },
      { icon: 'tune', title: 'Set up your questions', body: 'Choose Practice (no timer), CAT (timed) or Exam (timed, with theory). Pick a difficulty, how many questions from 5 to 30, and a page range if you want one chapter.' },
      { icon: 'fact_check', title: 'After you submit', body: 'Multiple choice is marked for you. Compare theory answers with the model answer. AI can make mistakes, so check anything important against your material.' },
    ],
  },
  {
    id: 'contribute', group: 'Take part', icon: 'add_box', title: 'Requesting and contributing',
    summary: 'Ask for a material, or add one.',
    path: '/contribute', match: (p) => p === '/contribute', ready: 'contrib-request',
    steps: [
      { target: 'contrib-request', icon: 'search_insights', title: 'Request a material', body: 'Ask for a book, past question or note. If we have no lecture notes for a course, our AI can write them, so include the course code.' },
      { target: 'contrib-submit', icon: 'cloud_upload', title: 'Submit a resource', body: 'Choose the type, add your file, then tap the pencil to fill in its details. Files already in the library are flagged, and an admin reviews yours before it appears.' },
      { target: 'contrib-headsup', icon: 'campaign', title: 'Heads Up', body: 'Announcements from the library team.' },
      { target: 'contrib-mine', icon: 'inventory_2', title: 'My contributions', body: 'Follow the status of everything you’ve submitted.' },
    ],
  },
  {
    id: 'profile', group: 'Your account', icon: 'person', title: 'Your profile',
    summary: 'Where your saved things and settings live.',
    path: '/profile', match: (p) => p === '/profile', ready: 'profile-menu',
    steps: [
      { target: 'profile-achievements', icon: 'emoji_events', title: 'Achievements & Streak', body: 'Your reading streak, weekly goal and badges.' },
      { target: 'profile-saved', icon: 'bookmark', title: 'Saved Resources', body: 'Everything you bookmarked to come back to.' },
      { target: 'profile-downloads', icon: 'download_for_offline', title: 'Downloads', body: 'Files you can open with no internet. They stay inside the app, so they won’t show in your phone’s file manager. Remove one with its bin button to free space.' },
      { target: 'profile-reading-history', icon: 'history', title: 'Reading History', body: 'What you’ve opened before.' },
      { target: 'profile-settings', icon: 'settings', title: 'Settings', body: 'Your details, privacy and notification choices.' },
      { target: 'profile-help', icon: 'help', title: 'Help & Support', body: 'These guides are always here, under App guide.' },
    ],
  },
  {
    id: 'achievements', group: 'Your account', icon: 'emoji_events', title: 'Goals and achievements',
    summary: 'Streaks, your weekly goal and badges.',
    path: '/achievements', match: (p) => p === '/achievements', ready: 'ach-goal',
    steps: [
      { target: 'ach-goal', icon: 'flag', title: 'Your weekly goal', body: 'Choose how many different resources you want to open each week, from Monday to Sunday.' },
      { target: 'ach-badges', icon: 'workspace_premium', title: 'Badges', body: 'Earned badges come first. Keep reading to unlock the rest.' },
    ],
  },
]

export const GUIDE_GROUPS = [...new Set(GUIDES.map((g) => g.group))]
export const guideById = (id) => GUIDES.find((g) => g.id === id)
export const guidesFor = (isDesktop) => GUIDES.filter((g) => !g.device || g.device === (isDesktop ? 'desktop' : 'mobile'))

// The element a name points to that is really on screen (some exist twice,
// once for phones and once for computers, with one of them hidden).
export function findTarget(name) {
  if (!name) return null
  const selector = name.startsWith('[') ? name : `[data-tour="${name}"]`
  for (const el of document.querySelectorAll(selector)) {
    const r = el.getBoundingClientRect()
    if (r.width > 4 && r.height > 4 && getComputedStyle(el).visibility !== 'hidden') return el
  }
  return null
}

export const stepTarget = (step, isDesktop) => (isDesktop && step.desktop) || step.target || null

export function stepsOnScreen(guide, isDesktop) {
  return guide.steps.filter((s) => {
    if (s.only && s.only !== (isDesktop ? 'desktop' : 'mobile')) return false
    const t = stepTarget(s, isDesktop)
    return !t || findTarget(t)
  })
}
