import { useState } from "react";

/*
  Category covers for the RCF MOUAU Digital Library.

  Pictures live in:
    public/covers/books/   (portrait 2:3)
    public/covers/audio/   (square 1:1)

  <ResourceCover src={thumbnailUrl} type="book" category="Computer Science" title="..." />
  <ResourceCover src={thumbnailUrl} type="audio" category="Sermons" title="..." />

  The real thumbnail shows first. If it is missing or fails to load,
  the cover for that category shows instead.
*/

/* The first line that matches wins, so keep the most specific ones on top. */
const BOOK_COVERS = [
  ["past-questions", /\b(past questions?|exams?|tests?|quiz(zes)?)\b/],
  ["computing", /\b(comput\w*|software|information technology|programming|coding|ict|cyber\w*|data|ai|web)\b/],
  ["agriculture", /\b(agric\w*|agro\w*|crops?|soil|farm\w*|animal|fisher\w*|forestry|horticulture)\b/],
  ["engineering", /\b(engineering|mechanical|electrical|civil)\b/],
  ["mathematics", /\b(math\w*|statistics|calculus|algebra|geometry)\b/],
  ["health", /\b(health|medic\w*|nurs\w*|anatomy|pharmac\w*|nutrition|veterinary)\b/],
  ["business", /\b(business|econom\w*|account\w*|financ\w*|money|wealth|banking|marketing|management|entrepreneur\w*|leadership|career\w*|cv|resume|interviews?|internships?|siwes|scholarships?|skills?|personal development)\b/],
  ["faith", /\b(faith|christian\w*|bible|biblical|theolog\w*|religio\w*|spiritual\w*|prayers?|devotion\w*|sermons?|discipleship|gospel|rcf|church|worship|praise|miracles?|thanksgiving|testimon\w*|evangelism|missions?|tracts?|doctrine|women|parenting|marriage|family|relationships?)\b/],
  ["society", /\b(law|legal|politic\w*|government|sociology|social|history|psychology|philosophy|education|counsel\w*)\b/],
  ["literature", /\b(literature|english|language|novels?|fiction|poetry|drama|writing|arts?|gst)\b/],
  ["science", /\b(scien\w*|chemistry|biochemistry|physics|biology|microbiology|zoology|botany)\b/],
];

const AUDIO_COVERS = [
  ["audiobook", /\b(audio ?books?|librivox)\b/],
  ["podcast", /\bpodcasts?\b/],
  ["worship", /\b(worship|praise|music|songs?|choir|hymns?|gospel)\b/],
  ["sermon", /\b(sermons?|messages?|preaching|teachings?|bible|biblical|theolog\w*|devotion\w*|discipleship|doctrine|prayers?|faith|christian\w*|spiritual\w*|miracles?|thanksgiving|testimon\w*|rcf)\b/],
  ["lecture", /\b(lectures?|class(es)?|tutorials?|courses?|academics?|lessons?|study|exams?|past questions?|notes)\b/],
];

/* category can be one name or a list of names */
// eslint-disable-next-line react-refresh/only-export-components -- small helper, kept beside the cover it picks
export function getCategoryCover(type, category) {
  const text = [].concat(category || []).join(" ").toLowerCase().replace(/[-_]+/g, " ");
  const isAudio = type === "audio";
  const covers = isAudio ? AUDIO_COVERS : BOOK_COVERS;
  const folder = isAudio ? "audio" : "books";

  for (const [name, words] of covers) {
    if (words.test(text)) return `/covers/${folder}/${name}.webp`;
  }
  return isAudio ? "/covers/audio/audio.webp" : "/covers/books/general.webp";
}

// The server marks cover cards it drew itself (no real preview) with
// card=1 in the link. Those count as "no picture" here.
const isDrawnCard = (url) => typeof url === "string" && /[?&]card=1(&|$)/.test(url);

export default function ResourceCover({ src, type = "book", category, title, className, style }) {
  // Remembers which address failed, so a new src gets a fresh try
  // (same as resetting on src change, without an effect).
  const [failedSrc, setFailedSrc] = useState(null);
  const useFallback = !src || isDrawnCard(src) || failedSrc === src;
  const picture = useFallback ? getCategoryCover(type, category) : src;

  const img = (
    <img
      src={picture}
      alt={title || "Library resource"}
      loading="lazy"
      onError={() => {
        if (!useFallback) setFailedSrc(src);
      }}
      className={useFallback ? undefined : className}
      // The category covers carry their name at the bottom: if a slot is
      // a different shape, keep the bottom (the name) in view.
      style={{ display: "block", width: "100%", height: "100%", objectFit: "cover", ...(useFallback ? { objectPosition: "center bottom" } : null), ...style }}
    />
  );

  // A real thumbnail already shows its own title. On a category cover the
  // title is written along the top (see .rc-title in index.css; hidden on
  // very small thumbnails where it can't be read).
  if (!useFallback || !title) return img;
  return (
    <div className={`rc-cover ${className || ""}`}>
      {img}
      <div className="rc-scrim" aria-hidden="true" />
      <p className="rc-title" aria-hidden="true">{title}</p>
    </div>
  );
}
