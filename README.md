# Sanity CMS for Campaign Landing Pages

This studio powers:
- posts/news (`post`)
- events/agenda (`event`)
- campaign landing pages (`campaign`)

## Current content model

### `campaign` (fixed structure)

`campaign` no longer uses dynamic `sections[]`.

Fields:
- `title`
- `slug`
- `active`
- `hero` (`title`, `image`, `text`)
- `cta` (`ctaText`, `whatsappButtonText`, `whatsappText`)
- `contentSection` (`title`, `image`, `content`)
- `form` (`title`, `campaignTag`)

### `post`

WordPress-compatible with:
- `content` (Portable Text, preferred for new posts)
- `contentHtml` (legacy fallback)
- `mainImage` + `mainImageUrl` fallback

## Run studio

```bash
npm run dev
```

If port 3333 is in use (Windows):

```powershell
Get-NetTCPConnection -LocalPort 3333 | Select-Object -First 1 -ExpandProperty OwningProcess
Stop-Process -Id <PID> -Force
npm run dev
```

## Deploy

```bash
npm run build
npm run deploy
```

## WordPress migration

### Full migration with images to Sanity assets

Dry-run:

```bash
node ./scripts/wp-migrate-images.mjs --wpUrl https://your-site.com --dryRun
```

Real import (with write token):

```bash
SANITY_TOKEN=<token> node ./scripts/wp-migrate-images.mjs --wpUrl https://your-site.com
```

On Windows PowerShell:

```powershell
$env:SANITY_TOKEN="<token>"
node ./scripts/wp-migrate-images.mjs --wpUrl https://your-site.com
Remove-Item Env:SANITY_TOKEN
```

Useful flags:
- `--startAt <index>`: resumes migration from a given item index
- `--forceImageUpload`: reuploads images even if the same `mainImageUrl` already exists on the document

NPM helpers:

```bash
npm run wp:migrate:full:dry -- --wpUrl https://your-site.com
npm run wp:migrate:full -- --wpUrl https://your-site.com
```

## GROQ queries (React-friendly and lean)

### Posts list (no overfetch)

```groq
*[_type == "post"] | order(publishedAt desc) {
  _id,
  title,
  "slug": slug.current,
  publishedAt,
  author,
  excerpt,
  featured,
  categories,
  mainImage,
  mainImageUrl
}
```

### Post detail (with content fallback)

```groq
*[_type == "post" && slug.current == $slug][0] {
  _id,
  title,
  "slug": slug.current,
  publishedAt,
  author,
  excerpt,
  categories,
  mainImage,
  mainImageUrl,
  "body": select(
    defined(content) && count(content) > 0 => content,
    contentHtml
  )
}
```

### Active campaign by slug

```groq
*[_type == "campaign" && active == true && slug.current == $slug][0] {
  _id,
  title,
  "slug": slug.current,
  active,
  hero,
  cta,
  contentSection,
  form
}
```
