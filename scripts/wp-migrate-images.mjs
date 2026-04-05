/**
 * wp-migrate-images.mjs
 *
 * Migra posts do WordPress para o Sanity, incluindo download e upload
 * das imagens destacadas (featured images).
 *
 * Uso:
 *   node scripts/wp-migrate-images.mjs \
 *     --wpUrl https://seusite.com \
 *     --token <sanity-write-token> \
 *     [--dataset production] \
 *     [--dryRun] \
 *     [--forceImageUpload]
 *
 * O token deve ter permissão de escrita (Editor ou acima).
 * Gere em: https://www.sanity.io/manage → projeto → API → Tokens
 */

import {createClient} from '@sanity/client'

// ─── Utilitários ─────────────────────────────────────────────────────────────

function getArg(flag, fallback = undefined) {
  const index = process.argv.indexOf(flag)
  if (index === -1) return fallback
  return process.argv[index + 1] ?? fallback
}

function hasFlag(flag) {
  return process.argv.includes(flag)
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

function toIso(dateStr) {
  if (!dateStr) return null
  const normalized = String(dateStr).trim().replace(' ', 'T')
  const d = new Date(normalized.endsWith('Z') ? normalized : normalized + 'Z')
  return isNaN(d.getTime()) ? null : d.toISOString()
}

function filenameFromUrl(url) {
  try {
    const pathname = new URL(url).pathname
    return pathname.split('/').pop() || 'image.jpg'
  } catch {
    return 'image.jpg'
  }
}

function log(message) {
  console.log(`[${new Date().toISOString()}] ${message}`)
}

function warn(message) {
  console.warn(`[WARN] ${message}`)
}

// ─── Fetch posts do WordPress ────────────────────────────────────────────────

async function fetchPosts(wpBaseUrl) {
  const baseUrl = wpBaseUrl.replace(/\/$/, '')

  // Mapas auxiliares: categorias e autores
  const categoriesMap = new Map()
  const usersMap = new Map()

  log('Buscando categorias...')
  for (let page = 1; ; page++) {
    const res = await fetch(`${baseUrl}/wp-json/wp/v2/categories?per_page=100&page=${page}`)
    if (!res.ok) break
    const items = await res.json()
    if (!items.length) break
    for (const c of items) categoriesMap.set(c.id, c.name)
  }

  log('Buscando autores...')
  for (let page = 1; ; page++) {
    const res = await fetch(`${baseUrl}/wp-json/wp/v2/users?per_page=100&page=${page}`)
    if (!res.ok) break
    const items = await res.json()
    if (!items.length) break
    for (const u of items) usersMap.set(u.id, u.name)
  }

  const posts = []
  log('Buscando posts...')
  for (let page = 1; ; page++) {
    const res = await fetch(
      `${baseUrl}/wp-json/wp/v2/posts?per_page=100&page=${page}&_embed=1&status=publish`,
    )

    if (!res.ok) {
      if (res.status === 400) break // sem mais páginas
      throw new Error(`Erro ao buscar posts (página ${page}): ${res.status} ${res.statusText}`)
    }

    const pagePosts = await res.json()
    if (!pagePosts.length) break

    log(`  Página ${page}: ${pagePosts.length} post(s) recebidos`)

    for (const post of pagePosts) {
      const embeddedMedia = post?._embedded?.['wp:featuredmedia']?.[0]
      posts.push({
        id: post.id,
        title: stripHtml(post?.title?.rendered || ''),
        slug: post.slug || toSlug(stripHtml(post?.title?.rendered || '')),
        publishedAt: toIso(post.date || post.date_gmt || null),
        author: usersMap.get(post.author) || String(post.author || ''),
        mainImageUrl: embeddedMedia?.source_url || null,
        mainImageAlt: embeddedMedia?.alt_text || '',
        excerpt: stripHtml(post?.excerpt?.rendered || ''),
        contentHtml: post?.content?.rendered || '',
        categories: (Array.isArray(post.categories) ? post.categories : [])
          .map((id) => categoriesMap.get(id))
          .filter(Boolean),
        featured: Boolean(post.sticky),
      })
    }

    page++
  }

  return posts
}

// ─── Download de imagem ──────────────────────────────────────────────────────

async function downloadImage(url) {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`HTTP ${res.status} ao baixar ${url}`)
  const buffer = Buffer.from(await res.arrayBuffer())
  const contentType = res.headers.get('content-type') || 'image/jpeg'
  return {buffer, contentType}
}

// ─── Upload de imagem para o Sanity ─────────────────────────────────────────

async function uploadImage(client, url, altText = '') {
  if (!url) return null

  let buffer, contentType
  try {
    ;({buffer, contentType} = await downloadImage(url))
  } catch (err) {
    warn(`Falha ao baixar imagem ${url}: ${err.message}`)
    return null
  }

  try {
    const asset = await client.assets.upload('image', buffer, {
      filename: filenameFromUrl(url),
      contentType,
    })
    return {
      _type: 'image',
      asset: {_type: 'reference', _ref: asset._id},
      ...(altText ? {alt: altText} : {}),
    }
  } catch (err) {
    warn(`Falha ao fazer upload de ${url}: ${err.message}`)
    return null
  }
}

async function getExistingPost(client, postId) {
  return client.fetch(
    `*[_type == "post" && _id == $id][0]{
      _id,
      mainImage,
      mainImageUrl
    }`,
    {id: `wp-post-${postId}`},
  )
}

// ─── Criar documento no Sanity ───────────────────────────────────────────────

async function saveToSanity(client, post, mainImage, dryRun) {
  const doc = {
    _id: `wp-post-${post.id}`,
    _type: 'post',
    title: post.title,
    slug: {_type: 'slug', current: post.slug},
    publishedAt: post.publishedAt,
    author: post.author,
    excerpt: post.excerpt,
    contentHtml: post.contentHtml,
    content: [],
    categories: post.categories,
    featured: post.featured,
    // mainImageUrl como fallback caso o upload da imagem falhe
    mainImageUrl: post.mainImageUrl,
    ...(mainImage ? {mainImage} : {}),
  }

  if (dryRun) {
    console.log('[DRY RUN]', JSON.stringify(doc, null, 2))
    return
  }

  await client.createOrReplace(doc)
}

// ─── Main ────────────────────────────────────────────────────────────────────

async function main() {
  const wpUrl = getArg('--wpUrl')
  const token = getArg('--token') || process.env.SANITY_TOKEN
  const dataset = getArg('--dataset', 'production')
  const dryRun = hasFlag('--dryRun')
  const forceImageUpload = hasFlag('--forceImageUpload')
  const startAt = parseInt(getArg('--startAt', '0'), 10) // retomar de um índice

  if (!wpUrl) {
    console.error('Erro: --wpUrl é obrigatório')
    console.error('Uso: node scripts/wp-migrate-images.mjs --wpUrl https://seusite.com --token <token>')
    process.exit(1)
  }

  if (!token && !dryRun) {
    console.error('Erro: --token ou variável SANITY_TOKEN é obrigatório para gravar no Sanity')
    console.error('Gere um token em: https://www.sanity.io/manage → projeto → API → Tokens')
    process.exit(1)
  }

  const client = createClient({
    projectId: '4z8utkvy',
    dataset,
    apiVersion: '2024-01-01',
    token: token || '',
    useCdn: false,
  })

  if (dryRun) log('Modo DRY RUN ativado — nenhum dado será salvo.')

  log(`Iniciando migração: ${wpUrl} → Sanity (${dataset})`)

  const posts = await fetchPosts(wpUrl)
  log(`Total de posts encontrados: ${posts.length}`)

  let success = 0
  let failed = 0
  let skipped = 0

  for (let i = startAt; i < posts.length; i++) {
    const post = posts[i]
    log(`[${i + 1}/${posts.length}] "${post.title}"`)

    if (!post.title || !post.slug) {
      warn(`Post ${post.id} ignorado — título ou slug ausente`)
      skipped++
      continue
    }

    let mainImage = null
    const existingPost = dryRun ? null : await getExistingPost(client, post.id)

    if (post.mainImageUrl) {
      if (dryRun) {
        log(`  [DRY RUN] Imagem seria enviada: ${post.mainImageUrl}`)
      } else {
        const canReuseImage =
          !forceImageUpload &&
          existingPost?.mainImage?.asset?._ref &&
          existingPost?.mainImageUrl === post.mainImageUrl

        if (canReuseImage) {
          mainImage = existingPost.mainImage
          log(`  Reusando imagem já existente: ${mainImage.asset._ref}`)
        } else {
          log(`  Fazendo upload da imagem: ${post.mainImageUrl}`)
          mainImage = await uploadImage(client, post.mainImageUrl, post.mainImageAlt)
          if (mainImage) {
            log(`  Imagem enviada com sucesso: ${mainImage.asset._ref}`)
          } else {
            warn(`  Imagem não enviada — será salvo mainImageUrl como fallback`)
          }
        }
      }
    } else {
      log('  Sem imagem destacada')
    }

    try {
      await saveToSanity(client, post, mainImage, dryRun)
      log(`  Salvo no Sanity: wp-post-${post.id}`)
      success++
    } catch (err) {
      warn(`  Falha ao salvar post ${post.id}: ${err.message}`)
      failed++
    }
  }

  log('─────────────────────────────────────────')
  log(`Migração concluída:`)
  log(`  ✓ Sucesso : ${success}`)
  log(`  ✗ Falhas  : ${failed}`)
  log(`  ○ Pulados : ${skipped}`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
