# Live cues

Use **Preacher’s Mode** for spoken references such as “First Corinthians thirteen verse four”. Start listening, choose a detected passage, and preview or take it live. Use **Song Cue** to match successive recognized phrases against the saved song library. It queues the matching lyric slide within the arrangement. Both panels provide a manual input when the microphone is unavailable.

Use a supported browser on localhost or HTTPS and allow microphone access. Browser speech recognition may send audio to the browser vendor. Input comes from the browser’s selected default microphone. For a rehearsal, set the mixer’s USB or line feed as the input when available. Speech recognition can mishear singing and typically struggles with instruments, overlapping voices and room noise. Leaving the listening panel stops microphone recognition.

Song Cue sends short microphone clips to Gemini for transcription in the
original language, including when the singing switches languages. Listen with
one button. Wordless vocal chants appear as [Chants] in the caption and are excluded from lyric matching. Recognizable words stay in their original language. Library matching accepts typed lyrics in other scripts and tolerates
missing Yorùbá tone marks and underdots.

Set the server-only `WORSHIP_TRANSCRIPTION_API_KEY` to a Gemini API key in
`.env.local` or Vercel. The default model is `gemini-3.5-flash-lite`. You can
set `WORSHIP_TRANSCRIPTION_MODEL` to another audio-capable Gemini model. Hosted
microphone transcription requires the app's Supabase operator sign-in. For
local use, run the app bound to loopback. The app keeps audio in memory while
sending it for transcription. Results can take several seconds, and quality
depends on the language, vocal clarity, and the transcription service. If the
service is unavailable, enter a phrase manually to match your saved lyrics.

**Picture-in-picture** pins the congregation program above other apps in supported browsers. Other browsers open a separate program tab. For OBS Browser Source, use the local **Outputs → OBS Browser Source** setup in DEPLOYMENT.md. On Vercel use a browser program window with OBS Window Capture.

## Online lyrics catalog

Without an adapter, Song Cue matches saved songs and accepts pasted lyrics in the app. For automatic online results, set WORSHIP_CATALOG_URL to an HTTPS endpoint for a catalog authorized to return complete lyrics for church presentation and livestream use. Optionally set WORSHIP_CATALOG_TOKEN as the server-only bearer credential. Deploy with operator authentication or keep the app loopback-only when enabling a paid catalog.

The endpoint receives GET requests with a URL-encoded q parameter containing the recognized words. Return a JSON array of objects with title, artist, lyrics (plain text, divided into lines) and attribution fields. Return an empty array for no results. An operator must opt into catalog search for each listening session; the adapter receives recognized words, and the operator decides when to publish the result. This integration does not fingerprint audio or identify a recording by melody.

## Licensed Bible editions

Open **Load another Bible edition** in Bible or Preacher’s Mode and select a licensed edition JSON file. The JSON shape is:

```json
{
  "translation": {
    "id": "EDITION",
    "name": "Licensed Bible edition",
    "language": "en",
    "attribution": "Publisher’s required display credit"
  },
  "books": {
    "JHN": {
      "3": [
        { "verse": 16, "text": "Verse text from your licensed source" }
      ]
    }
  }
}
```

Books use the IDs in src/data/bible/books.json. Chapters and ordered verses may be partial. The app reports missing references and keeps imported editions in memory until the tab reloads. Adding an imported passage to a service saves its selected verse text and attribution with that service. Use a source whose terms cover the intended storage, projection and any OBS broadcast. AMP, MSG and NIV require publisher-authorized source text; no text from those editions ships with the app. BSB, KJV, WEB, ASV, BBE, YLT, WBS and Yorùbá OYCB ship locally.

## Licensed editions on YouVersion

Register a project at https://platform.youversion.com and verify its access to the
editions you plan to use. AMP (2015, version 1588) uses Lockman’s agreement. NIV
(2011, version 111) and NIV Anglicized (version 113) use Biblica’s agreement.
Confirm that the license covers church projection,
streaming, and the app’s saved passage workflow. Set the app key as
YOUVERSION_APP_KEY in server environment variables and restart or redeploy.
Licensed editions appear in the Bible and Preacher’s Mode selectors after the
provider confirms access and supplies attribution. The hosted version also
requires Supabase operator sign-in. Online editions support whole chapters and
ranges within a chapter. ServiceFlow retrieves the selected passage from
YouVersion rather than downloading the entire edition. Set
`YOUVERSION_ALLOW_NIV=1` only with Biblica permission covering an AI-enabled app.

## Song banks

In Studio → Songs → Song bank, import or export the library as JSON. A bank
preserves lyrics, sections, arrangements, and credits. It merges new song IDs
without replacing existing songs. To keep different versions of one song, use
different song IDs. The optional starter hymns are public-domain texts:
https://hymnary.org/text/holy_holy_holy_lord_god_almighty_early and
https://hymnary.org/text/all_hail_the_power_of_jesus_name_let.
Use an authorized source for copyrighted songs and confirm projection,
export, and streaming rights when preparing a bank.

Preacher’s Mode uses the bundled KJV text to look for distinctive verbatim
quotations, shows a possible reference, and loads the verse in the selected
translation when the operator chooses it. Broad paraphrases and ambiguous short
phrases may not return a suggestion. The local index can be rebuilt with
`node scripts/prepare-quote-index.mjs`.
