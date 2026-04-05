import {defineField, defineType} from 'sanity'

export const campaignType = defineType({
  name: 'campaign',
  title: 'Campanhas',
  type: 'document',
  fields: [
    defineField({
      name: 'title',
      title: 'Título',
      description: 'Nome interno e público da campanha. Aparece no card da listagem (/campanhas) e na home, e como fallback do título do hero.',
      type: 'string',
      validation: (Rule) => Rule.required().error('Título obrigatório'),
    }),
    defineField({
      name: 'slug',
      title: 'Slug',
      description: 'Define a URL da campanha: /campanha/[slug]. Gerado automaticamente — só edite se tiver certeza, pois alterar após a publicação quebra links existentes.',
      type: 'slug',
      options: {
        source: 'title',
        maxLength: 96,
        isUnique: async (slug, context) => {
          const {document, getClient} = context
          const client = getClient({apiVersion: '2024-01-01'})
          const id = document?._id?.replace(/^drafts\./, '')
          if (!slug || !id) return true
          const params = {draft: `drafts.${id}`, published: id, slug}
          const query =
            '!defined(*[_type == "campaign" && slug.current == $slug && !(_id in [$draft, $published])][0]._id)'
          return client.fetch(query, params)
        },
      },
      validation: (Rule) => Rule.required().error('Slug obrigatório'),
    }),
    defineField({
      name: 'active',
      title: 'Ativa',
      description: 'Somente campanhas ativas aparecem nas listagens da home e em /campanhas. Campanhas inativas redirecionam para a home ao acessar a URL diretamente.',
      type: 'boolean',
      initialValue: true,
    }),
    defineField({
      name: 'hero',
      title: 'Hero',
      description: 'Seção de destaque no topo da página da campanha (/campanha/[slug]).',
      type: 'object',
      validation: (Rule) => Rule.required(),
      fields: [
        defineField({
          name: 'title',
          title: 'Título do hero',
          description: 'Título principal exibido em destaque no topo da página da campanha (tag H1). Se vazio, o título geral da campanha é usado como fallback.',
          type: 'string',
          validation: (Rule) => Rule.required().error('Título do hero obrigatório'),
        }),
        defineField({
          name: 'image',
          title: 'Imagem do hero',
          description: 'Foto de fundo ou destaque do hero. Também usada como thumbnail nos cards de listagem da home e em /campanhas. Prefira imagens de alta resolução (mínimo 1200px de largura).',
          type: 'image',
          options: {hotspot: true},
          validation: (Rule) => Rule.required().error('Imagem do hero obrigatória'),
        }),
        defineField({
          name: 'text',
          title: 'Texto de apoio',
          description: 'Subtítulo exibido abaixo do título no hero. Também usado como descrição nos cards de listagem e nos metadados de SEO da página.',
          type: 'text',
          rows: 4,
        }),
      ],
    }),
    defineField({
      name: 'cta',
      title: 'Chamada para ação (CTA)',
      description: 'Botões de engajamento exibidos na seção hero da campanha.',
      type: 'object',
      validation: (Rule) => Rule.required(),
      fields: [
        defineField({
          name: 'ctaText',
          title: 'Texto do botão principal',
          description: 'Texto do botão de ação primário na página da campanha (ex: "Quero apoiar", "Assinar agora"). Aparece também como label nos cards quando nenhum outro CTA está definido.',
          type: 'string',
          validation: (Rule) => Rule.required().error('Texto do CTA obrigatório'),
        }),
        defineField({
          name: 'whatsappButtonText',
          title: 'Texto do botão WhatsApp',
          description: 'Label do botão secundário de compartilhamento via WhatsApp (ex: "Compartilhar no WhatsApp"). Se vazio, usa o texto padrão do template.',
          type: 'string',
        }),
        defineField({
          name: 'whatsappText',
          title: 'Mensagem pré-preenchida do WhatsApp',
          description: 'Texto enviado automaticamente ao clicar no botão do WhatsApp. Inclua o link da campanha para maximizar o alcance (ex: "Apoie a campanha: bancadafeminista.com.br/campanha/[slug]").',
          type: 'string',
          validation: (Rule) => Rule.required().error('Mensagem do WhatsApp obrigatória'),
        }),
      ],
    }),
    defineField({
      name: 'contentSection',
      title: 'Seção de conteúdo',
      description: 'Bloco opcional de texto e imagem exibido abaixo do hero na página da campanha. Use para detalhar a pauta, histórico ou objetivos.',
      type: 'object',
      fields: [
        defineField({
          name: 'title',
          title: 'Título da seção',
          description: 'Heading (H2) da seção de conteúdo. Também usado como fallback da descrição nos cards de listagem quando o campo "Texto de apoio" do hero estiver vazio.',
          type: 'string',
        }),
        defineField({
          name: 'image',
          title: 'Imagem',
          description: 'Imagem ilustrativa exibida ao lado do conteúdo textual. Opcional.',
          type: 'image',
          options: {hotspot: true},
        }),
        defineField({
          name: 'content',
          title: 'Conteúdo',
          description: 'Texto rico da seção. Suporta parágrafos, negrito, itálico e listas. Renderizado via PortableText na página da campanha.',
          type: 'array',
          of: [{type: 'block'}],
        }),
      ],
    }),
    defineField({
      name: 'form',
      title: 'Formulário',
      description: 'Configuração do formulário de captação de apoiadores exibido no final da página da campanha.',
      type: 'object',
      validation: (Rule) => Rule.required(),
      fields: [
        defineField({
          name: 'title',
          title: 'Título do formulário',
          description: 'Heading exibido acima do formulário na página da campanha (ex: "Junte-se à luta!", "Assine a petição").',
          type: 'string',
          validation: (Rule) => Rule.required().error('Título do formulário obrigatório'),
        }),
        defineField({
          name: 'campaignTag',
          title: 'Tag da campanha',
          description: 'Identificador enviado com cada resposta do formulário para rastrear a origem dos leads (ex: "feminicidio-2026", "creche-publica"). Aparece também como chip de categoria nos cards de listagem.',
          type: 'string',
          validation: (Rule) => Rule.required().error('Tag da campanha obrigatória'),
        }),
      ],
    }),
  ],
  preview: {
    select: {
      title: 'title',
      active: 'active',
      media: 'hero.image',
    },
    prepare(selection) {
      const {title, active, media} = selection
      return {
        title,
        subtitle: active ? 'Ativa' : 'Inativa',
        media,
      }
    },
  },
})
