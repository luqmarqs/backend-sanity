import {defineConfig} from 'sanity'
import {structureTool} from 'sanity/structure'
import {visionTool} from '@sanity/vision'
import {schemaTypes} from './schemaTypes'
import {theme} from './theme'

export default defineConfig({
  name: 'default',
  title: 'Bancada Feminista',

  projectId: '4z8utkvy',
  dataset: 'production',

  theme,

  plugins: [
    structureTool({title: 'Conteúdo'}),
    visionTool({title: 'GROQ'}),
  ],

  schema: {
    types: schemaTypes,
  },
})
