import {defineField, defineType} from 'sanity'

export const postType = defineType({
  name: 'post',
  title: 'Notícias / Artigos',
  type: 'document',
  fields: [
    defineField({
      name: 'title',
      title: 'Título',
      description: 'Título principal da notícia. Aparece no card de listagem, no topo da página de detalhe e como título da aba no navegador.',
      type: 'string',
      validation: (Rule) => Rule.required().min(5).max(120).error('Título obrigatório (5–120 caracteres)'),
    }),
    defineField({
      name: 'slug',
      title: 'Slug',
      description: 'Define a URL da notícia: /noticias/[slug]. Gerado automaticamente a partir do título — só edite se souber o que está fazendo.',
      type: 'slug',
      options: {
        source: 'title',
        maxLength: 96,
        isUnique: async (slug, context) => {
          const {document, getClient} = context
          const client = getClient({apiVersion: '2024-01-01'})
          const id = document?._id?.replace(/^drafts\./, '')

          if (!slug || !id) return true

          const params = {
            draft: `drafts.${id}`,
            published: id,
            slug,
          }

          const query =
            '!defined(*[_type == "post" && slug.current == $slug && !(_id in [$draft, $published])][0]._id)'

          return client.fetch(query, params)
        },
      },
      validation: (Rule) => Rule.required().error('Slug obrigatório'),
    }),
    defineField({
      name: 'publishedAt',
      title: 'Data de publicação',
      description: 'Controla a ordem de exibição na listagem (mais recentes primeiro) e aparece como data no card e na página de detalhe.',
      type: 'datetime',
      initialValue: () => new Date().toISOString(),
      validation: (Rule) => Rule.required().error('Data de publicação obrigatória'),
    }),
    defineField({
      name: 'author',
      title: 'Autor/a',
      description: 'Nome exibido na linha de crédito: "12/04/2026 | Nome do autor/a". Deixe em branco para omitir.',
      type: 'string',
    }),
    defineField({
      name: 'mainImage',
      title: 'Imagem principal',
      description: 'Imagem de destaque. Aparece como thumbnail no card da listagem e como foto de capa na página de detalhe. Prefira proporção 16:9.',
      type: 'image',
      options: {hotspot: true},
    }),
    defineField({
      name: 'mainImageUrl',
      title: 'URL da imagem (migração WordPress)',
      description: 'Usado apenas durante a migração do WordPress. Se "Imagem principal" estiver preenchida, este campo é ignorado.',
      type: 'url',
    }),
    defineField({
      name: 'excerpt',
      title: 'Resumo',
      description: 'Texto curto exibido no card da listagem e no início da página de detalhe. Também usado como descrição nos metadados de SEO. Recomendado: 1–2 frases.',
      type: 'text',
      rows: 4,
    }),
    defineField({
      name: 'content',
      title: 'Conteúdo',
      description: '✅ USE ESTE CAMPO para posts novos. Corpo em rich text renderizado na página de detalhe. Quando preenchido, o campo "Conteúdo HTML" abaixo é ignorado.',
      type: 'array',
      of: [{type: 'block'}],
    }),
    defineField({
      name: 'contentHtml',
      title: 'Conteúdo HTML (WordPress — legado)',
      description: '⚠️ Não edite. Conteúdo migrado do WordPress, usado apenas como fallback quando "Conteúdo" está vazio. Preserve para manter posts antigos funcionando.',
      type: 'text',
      rows: 20,
      readOnly: ({document}) => !!(document as {content?: unknown[]})?.content?.length,
    }),
    defineField({
      name: 'categories',
      title: 'Categorias',
      description: 'Tags que categorizam a notícia. Usadas para filtragem e organização. Você pode digitar uma nova categoria ou escolher uma existente.',
      type: 'array',
      of: [{type: 'string'}],
      options: {
        layout: 'tags',
        list: [
          {title: 'Feminismo', value: 'feminismo'},
          {title: 'Legislação', value: 'legislacao'},
          {title: 'Saúde', value: 'saude'},
          {title: 'Educação', value: 'educacao'},
          {title: 'Segurança pública', value: 'seguranca-publica'},
          {title: 'Meio ambiente', value: 'meio-ambiente'},
          {title: 'Raça e etnia', value: 'raca-etnia'},
          {title: 'LGBTQIA+', value: 'lgbtqia'},
          {title: 'Moradia', value: 'moradia'},
          {title: 'Trabalho', value: 'trabalho'},
          {title: 'Cultura', value: 'cultura'},
          {title: 'Nota de repúdio', value: 'nota-repudio'},
        ],
      },
    }),
    defineField({
      name: 'featured',
      title: 'Destaque',
      description: 'Quando ativado, marca a notícia como destaque (indicado com ★ na listagem do Studio). Use com moderação.',
      type: 'boolean',
      initialValue: false,
    }),
  ],
  preview: {
    select: {
      title: 'title',
      subtitle: 'publishedAt',
      media: 'mainImage',
      featured: 'featured',
    },
    prepare(selection) {
      const {title, subtitle, media, featured} = selection
      const date = subtitle ? new Date(subtitle).toLocaleDateString('pt-BR') : ''
      return {
        title: featured ? `★ ${title}` : title,
        subtitle: date,
        media,
      }
    },
  },
})
