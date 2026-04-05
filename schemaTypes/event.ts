import {defineField, defineType} from 'sanity'

const STATUS_LABELS: Record<string, string> = {
  confirmado: 'Confirmado',
  cancelado: 'Cancelado',
  'em breve': 'Em breve',
}

export const eventType = defineType({
  name: 'event',
  title: 'Eventos / Agenda',
  type: 'document',
  fields: [
    defineField({
      name: 'title',
      title: 'Título',
      description: 'Nome do evento. Exibido como heading principal no card e na listagem da página /agenda.',
      type: 'string',
      validation: (Rule) => Rule.required().error('Título obrigatório'),
    }),
    defineField({
      name: 'slug',
      title: 'Slug',
      description: 'Identificador único do evento. Gerado automaticamente a partir do título. Reservado para uso futuro — o frontend ainda não usa rotas individuais de evento.',
      type: 'slug',
      options: {source: 'title', maxLength: 96},
    }),
    defineField({
      name: 'status',
      title: 'Status',
      description: 'Controla o badge exibido no card: "Confirmado" (verde), "Em breve" (amarelo) ou "Cancelado" (vermelho).',
      type: 'string',
      options: {
        list: [
          {title: 'Confirmado', value: 'confirmado'},
          {title: 'Em breve', value: 'em breve'},
          {title: 'Cancelado', value: 'cancelado'},
        ],
        layout: 'radio',
        direction: 'horizontal',
      },
      validation: (Rule) => Rule.required().error('Status obrigatório'),
      initialValue: 'confirmado',
    }),
    defineField({
      name: 'startDate',
      title: 'Data de início',
      description: 'Data e hora de início. Exibida no card do evento e usada para ordenar a agenda (mais próximos primeiro).',
      type: 'datetime',
      validation: (Rule) => Rule.required().error('Data de início obrigatória'),
    }),
    defineField({
      name: 'endDate',
      title: 'Data de término',
      description: 'Data e hora de encerramento. Opcional — use para eventos com duração definida.',
      type: 'datetime',
      validation: (Rule) =>
        Rule.custom((endDate, context) => {
          const startDate = (context.document as {startDate?: string})?.startDate
          if (!endDate || !startDate) return true
          return new Date(endDate as string) >= new Date(startDate)
            ? true
            : 'A data de término deve ser após a data de início'
        }),
    }),
    defineField({
      name: 'location',
      title: 'Local',
      description: 'Nome e endereço do local. Exibido como badge de localização no card do evento.',
      type: 'location',
    }),
    defineField({
      name: 'description',
      title: 'Descrição',
      description: 'Detalhes do evento exibidos abaixo do título no card. Inclua informações relevantes como programação, palestrantes ou requisitos de participação.',
      type: 'text',
      rows: 5,
    }),
    defineField({
      name: 'image',
      title: 'Imagem',
      description: 'Imagem de divulgação do evento. Prefira proporção 16:9 ou 4:3.',
      type: 'image',
      options: {hotspot: true},
    }),
    defineField({
      name: 'externalLink',
      title: 'Link externo',
      description: 'URL do botão "Saiba mais" no card. Use para inscrições, transmissão ao vivo ou página oficial do evento.',
      type: 'url',
    }),
  ],
  preview: {
    select: {
      title: 'title',
      startDate: 'startDate',
      status: 'status',
      media: 'image',
    },
    prepare(selection) {
      const {title, startDate, status, media} = selection
      const date = startDate ? new Date(startDate).toLocaleDateString('pt-BR') : ''
      const statusLabel = STATUS_LABELS[status] ?? status ?? ''
      return {
        title,
        subtitle: [date, statusLabel].filter(Boolean).join(' · '),
        media,
      }
    },
  },
})
