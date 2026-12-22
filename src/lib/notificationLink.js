// Where tapping an update should go. An update about a book that's live in
// the library (Bro Paul added it, AI notes, a fulfilled request) opens that
// book's preview, even older updates that were saved with another link.
// A book still waiting for review keeps its saved link (the review page).
export function notificationLink(n) {
  const live = n?.resource_id && n.resource_status !== 'pending' && n.resource_status !== 'rejected'
  if (live) return `/library/${n.resource_id}`
  return n?.link_to || '/notifications'
}
