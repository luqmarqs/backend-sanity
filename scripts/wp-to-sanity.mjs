import {mkdir, readFile, writeFile} from 'node:fs/promises'
import {dirname, resolve} from 'node:path'
import {XMLParser} from 'fast-xml-parser'

function getArg(flag, fallback = undefined) {
  const index = process.argv.indexOf(flag)
  if (index === -1) return fallback
  return process.argv[index + 1] ?? fallback
}

function stripHtml(html = '') {
  return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
}

function toSlug(input = '') {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
}

function asArray(value) {
  if (!value) return []
  return Array.isArray(value) ? value : [value]
}

async function fetchAllPostsFromApi(wpBaseUrl) {
  const baseUrl = wpBaseUrl.replace(/\/$/, '')
  const categoriesMap = new Map()
  const usersMap = new Map()

  let categoryPage = 1
  while (true) {
    const categoryRes = await fetch(
      `${baseUrl}/wp-json/wp/v2/categories?per_page=100&page=${categoryPage}`,
    )
    if (!categoryRes.ok) break
    const categories = await categoryRes.json()
    if (!categories.length) break
    for (const category of categories) {
      categoriesMap.set(category.id, category.name)
    }
    categoryPage += 1
  }

  let usersPage = 1
  while (true) {
    const usersRes = await fetch(`${baseUrl}/wp-json/wp/v2/users?per_page=100&page=${usersPage}`)
    if (!usersRes.ok) break
    const users = await usersRes.json()
    if (!users.length) break
    for (const user of users) {
      usersMap.set(user.id, user.name)
    }
    usersPage += 1
  }

  const posts = []
  let page = 1
  while (true) {
    const postsRes = await fetch(
      `${baseUrl}/wp-json/wp/v2/posts?per_page=100&page=${page}&_embed=1&status=publish`,
    )
    if (!postsRes.ok) {
      if (postsRes.status === 400) break
      throw new Error(`Failed to fetch posts page ${page}: ${postsRes.status} ${postsRes.statusText}`)
    }

    const pagePosts = await postsRes.json()
    if (!pagePosts.length) break

    for (const post of pagePosts) {
      const embeddedMedia = post?._embedded?.['wp:featuredmedia']?.[0]
      const mainImageUrl = embeddedMedia?.source_url || null

      posts.push({
        id: post.id,
        title: stripHtml(post?.title?.rendered || ''),
        slug: post.slug || toSlug(stripHtml(post?.title?.rendered || '')),
        publishedAt: post.date || post.date_gmt || null,
        author: usersMap.get(post.author) || String(post.author || ''),
        mainImageUrl,
        excerpt: stripHtml(post?.excerpt?.rendered || ''),
        contentHtml: post?.content?.rendered || '',
        categories: asArray(post.categories)
          .map((id) => categoriesMap.get(id))
          .filter(Boolean),
        featured: Boolean(post.sticky),
      })
    }

    page += 1
  }

  return posts
}

async function parsePostsFromXml(xmlPath) {
  const xml = await readFile(resolve(xmlPath), 'utf8')
  const parser = new XMLParser({
    ignoreAttributes: false,
    processEntities: true,
  })
  const parsed = parser.parse(xml)
  const items = asArray(parsed?.rss?.channel?.item)

  return items
    .filter((item) => item?.['wp:post_type'] === 'post' && item?.['wp:status'] === 'publish')
    .map((item, index) => {
      const categories = asArray(item.category)
        .filter((category) => category?.['@_domain'] === 'category')
        .map((category) =>
          typeof category === 'string' ? category : category?.['#text'] || category?.['__cdata'],
        )
        .filter(Boolean)

      const title = stripHtml(item.title || '')
      const rawSlug = item?.['wp:post_name'] || ''
      const fallbackId = item?.['wp:post_id'] || String(index + 1)

      return {
        id: fallbackId,
        title,
        slug: rawSlug || toSlug(title) || `wp-post-${fallbackId}`,
        publishedAt: item?.['wp:post_date_gmt'] || item?.pubDate || null,
        author: item?.['dc:creator'] || '',
        mainImageUrl: null,
        excerpt: stripHtml(item?.['excerpt:encoded'] || ''),
        contentHtml: item?.['content:encoded'] || '',
        categories,
        featured: false,
      }
    })
}

function toIso(dateStr) {
  if (!dateStr) return null
  // Normalize "YYYY-MM-DD HH:MM:SS" → "YYYY-MM-DDTHH:MM:SS.000Z"
  const normalized = String(dateStr).trim().replace(' ', 'T')
  const d = new Date(normalized.endsWith('Z') ? normalized : normalized + 'Z')
  return isNaN(d.getTime()) ? null : d.toISOString()
}

function toSanityDoc(post) {
  return {
    _id: `wp-post-${post.id}`,
    _type: 'post',
    title: post.title,
    slug: {_type: 'slug', current: post.slug},
    publishedAt: toIso(post.publishedAt),
    author: post.author,
    mainImageUrl: post.mainImageUrl,
    excerpt: post.excerpt,
    contentHtml: post.contentHtml,
    content: [],
    categories: post.categories,
    featured: Boolean(post.featured),
  }
}

async function main() {
  const source = getArg('--source', 'api')
  const wpUrl = getArg('--wpUrl')
  const xmlPath = getArg('--xmlPath')
  const outPath = resolve(getArg('--out', './tmp/wp-posts.ndjson'))

  let posts
  if (source === 'xml') {
    if (!xmlPath) {
      throw new Error('Missing --xmlPath for XML source')
    }
    posts = await parsePostsFromXml(xmlPath)
  } else {
    if (!wpUrl) {
      throw new Error('Missing --wpUrl for API source')
    }
    posts = await fetchAllPostsFromApi(wpUrl)
  }

  const docs = posts
    .filter((post) => post.title && post.slug)
    .map(toSanityDoc)
    .map((doc) => JSON.stringify(doc))
    .join('\n')

  await mkdir(dirname(outPath), {recursive: true})
  await writeFile(outPath, `${docs}\n`, 'utf8')
  console.log(`Generated ${posts.length} posts in ${outPath}`)
  console.log('Import command:')
  console.log(`sanity dataset import "${outPath}" production --replace`) 
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})