# Google Play listing texts

One folder per Play Console locale, each with plain text files.

| File                    | Max characters |
| ----------------------- | -------------- |
| `title.txt`             | 30             |
| `short_description.txt` | 80             |
| `full_description.txt`  | 4000           |
| `release_notes.txt`     | 500            |

Locales: `en-US`, `pl-PL`, `es-ES`, `fr-FR`, `de-DE`.

Check the limits with `npm run store:check`. Release notes are for the version named in `RELEASE_NOTES.md`; rewrite them for each release.
