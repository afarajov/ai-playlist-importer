export const MAX_SONG_TEXT_CHARS = 100_000
export const MAX_EXTRACTED_SONGS = 1_000

export const songListSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['songs'],
  properties: {
    songs: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['artist', 'title', 'uncertain', 'note', 'youtubeId'],
        properties: {
          artist: { type: 'string' },
          title: { type: 'string' },
          uncertain: { type: 'boolean' },
          note: { type: 'string' },
          youtubeId: { type: 'string' },
        },
      },
    },
  },
}

export const extractionInstructions = [
  'Extract songs from messy user text.',
  'Correct obvious spelling of a well-known artist or title.',
  'Keep the user order.',
  'If a line does not clearly contain both an artist and a title, set uncertain to true, leave the unknown field as an empty string, and explain why in note.',
  'Do not invent a song the user did not mention.',
  'When a song is clear, set uncertain to false and note to an empty string.',
  'If the text contains a YouTube video URL, copy that video id into youtubeId on the song it belongs to.',
  'A YouTube link is enough. Leave artist and title empty when the text does not name them, set uncertain to false, and do not create a second song for the same link.',
  'Never invent a video id. Leave youtubeId empty when the text has no YouTube link.',
].join('\n')

export function normalizeSongText(value) {
  if (typeof value !== 'string') {
    throw coded('invalid_json', 400)
  }
  const text = value.trim()
  if (!text) {
    throw coded('empty_text', 400)
  }
  if (text.length > MAX_SONG_TEXT_CHARS) {
    throw coded('text_too_long', 413)
  }
  return text
}

export function extractionRequest(text) {
  return {
    model: 'gpt-6-luna',
    reasoning: { effort: 'none' },
    input: [
      { role: 'system', content: extractionInstructions },
      { role: 'user', content: text },
    ],
    text: {
      format: {
        type: 'json_schema',
        name: 'song_list',
        strict: true,
        schema: songListSchema,
      },
    },
  }
}

function youtubeUrlPattern() {
  return /https?:\/\/(?:www\.|m\.)?(?:youtube\.com|youtube-nocookie\.com|music\.youtube\.com|youtu\.be)\/[^\s<>()"']+/gi
}

export function youtubeLinksIn(text) {
  const links = []
  const seen = new Set()
  for (const match of text.matchAll(youtubeUrlPattern())) {
    const id = videoIdFromUrl(match[0])
    if (!id || seen.has(id)) {
      continue
    }
    seen.add(id)
    links.push({ id })
  }
  return links
}

export function songsFromYoutubeOnly(text) {
  const links = youtubeLinksIn(text)
  if (links.length === 0 || youtubeResidue(text).length > 0) {
    return null
  }
  return links.map((link) => linkedSong('', '', link.id))
}

export function readSongList(value, sourceText = '') {
  if (typeof value !== 'object' || value === null || !Array.isArray(value.songs) || value.songs.length > MAX_EXTRACTED_SONGS) {
    throw coded('invalid_model_response', 502)
  }

  const allowed = new Set(youtubeLinksIn(sourceText).map((link) => link.id))
  const songs = value.songs.map((item) => readSong(item, allowed))
  return reconcileYoutubeSongs(sourceText, songs)
}

function readSong(item, allowed) {
  if (
    typeof item !== 'object' ||
    item === null ||
    typeof item.artist !== 'string' ||
    typeof item.title !== 'string' ||
    typeof item.note !== 'string' ||
    typeof item.uncertain !== 'boolean' ||
    typeof item.youtubeId !== 'string'
  ) {
    throw coded('invalid_model_response', 502)
  }

  const mentioned = firstVideoId(`${item.youtubeId}\n${item.artist}\n${item.title}\n${item.note}`)
  const youtubeId = mentioned && allowed.has(mentioned) ? mentioned : ''
  const artist = stripYoutube(item.artist)
  const title = stripYoutube(item.title)
  const note = item.note.trim()
  const linked = youtubeId.length > 0
  const uncertain = linked ? false : item.uncertain || artist.length === 0 || title.length === 0
  return {
    artist,
    title,
    uncertain,
    note: uncertain && note.length === 0 ? 'Artist or title is missing.' : linked ? '' : note,
    youtubeId,
  }
}

function reconcileYoutubeSongs(sourceText, songs) {
  const links = youtubeLinksIn(sourceText)
  const folded = foldLinkOnlyRows(songs)
  const used = new Set(folded.map((song) => song.youtubeId).filter(Boolean))
  const unused = links.filter((link) => !used.has(link.id))
  const open = folded.filter((song) => song.youtubeId.length === 0)
  if (unused.length > 0 && unused.length === open.length) {
    let index = 0
    return folded.map((song) => {
      if (song.youtubeId) {
        return song
      }
      const link = unused[index]
      index += 1
      return linkedSong(song.artist, song.title, link.id)
    })
  }

  return [
    ...folded,
    ...unused.map((link) => linkedSong('', '', link.id)),
  ]
}

function foldLinkOnlyRows(songs) {
  const folded = []
  for (const song of songs) {
    const previous = folded.at(-1)
    if (song.youtubeId && !song.artist && !song.title && previous && !previous.youtubeId) {
      folded[folded.length - 1] = linkedSong(previous.artist, previous.title, song.youtubeId)
      continue
    }
    if (!song.youtubeId && (song.artist || song.title) && previous?.youtubeId && !previous.artist && !previous.title) {
      folded[folded.length - 1] = linkedSong(song.artist, song.title, previous.youtubeId)
      continue
    }
    folded.push(song)
  }
  return folded
}

function linkedSong(artist, title, youtubeId) {
  return { artist, title, uncertain: false, note: '', youtubeId }
}

function youtubeResidue(text) {
  return text
    .replace(youtubeUrlPattern(), ' ')
    .replace(/^\s*(?:[-*•]|\d+[.)])\s*$/gm, ' ')
    .replace(/\s+/g, '')
}

function stripYoutube(value) {
  const trimmed = value.trim()
  return youtubeLinksIn(trimmed).length > 0 && youtubeResidue(trimmed).length === 0 ? '' : trimmed
}

function firstVideoId(value) {
  if (/^[A-Za-z0-9_-]{11}$/.test(value.trim())) {
    return value.trim()
  }
  return youtubeLinksIn(value)[0]?.id ?? ''
}

function videoIdFromUrl(raw) {
  let url
  try {
    url = new URL(raw.replace(/[),.]+$/, ''))
  } catch {
    return null
  }
  const host = url.hostname.replace(/^www\./, '')
  if (host === 'youtu.be') {
    return videoId(url.pathname.slice(1).split('/')[0] ?? '')
  }
  if (host !== 'youtube.com' && host !== 'm.youtube.com' && host !== 'music.youtube.com' && host !== 'youtube-nocookie.com') {
    return null
  }
  const fromQuery = url.searchParams.get('v')
  if (fromQuery) {
    return videoId(fromQuery)
  }
  const parts = url.pathname.split('/').filter(Boolean)
  if (parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'live' || parts[0] === 'v') {
    return videoId(parts[1] ?? '')
  }
  return null
}

function videoId(value) {
  return /^[A-Za-z0-9_-]{11}$/.test(value) ? value : null
}

function coded(code, statusCode) {
  return Object.assign(new Error(code), { code, statusCode })
}
