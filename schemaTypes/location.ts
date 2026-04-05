import {defineField, defineType} from 'sanity'
import {GooglePlacesAddressInput} from '../components/GooglePlacesAddressInput'

export const locationType = defineType({
  name: 'location',
  title: 'Local',
  type: 'object',
  fields: [
    defineField({
      name: 'name',
      title: 'Nome do local',
      description: 'Nome exibido no badge de localização do evento (ex: "Câmara Municipal de SP", "MASP", "Online via YouTube").',
      type: 'string',
      validation: (Rule) => Rule.required().error('Nome do local obrigatório'),
    }),
    defineField({
      name: 'address',
      title: 'Endereço',
      description: 'Endereço completo exibido junto ao nome do local no card do evento. Digite pelo menos 3 caracteres para receber sugestões do Google Maps.',
      type: 'string',
      components: {
        input: GooglePlacesAddressInput,
      },
    }),
  ],
})
