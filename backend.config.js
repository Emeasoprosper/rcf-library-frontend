// THE ONE PLACE that says which Render server the site talks to.
// Switching Render accounts (see HOSTING-NOTES.md in the project folder):
// change this AND the "/backend/:path*" line in vercel.json, then vercel --prod.
//   Current (new account, Dec 2026): https://rcf-library-backend-8zsw.onrender.com
//   Older: https://rcf-library-backend.onrender.com (Emeaso Prosper's account)
//          https://rcf-library-backend-b3g4.onrender.com (RCF MOUAU Library account)
export const BACKEND_ORIGIN = 'https://rcf-library-backend-8zsw.onrender.com'
