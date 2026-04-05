import {buildLegacyTheme} from 'sanity'

export const theme = buildLegacyTheme({
  '--black': '#0d0d0d',
  '--white': '#ffffff',
  '--gray': '#737373',
  '--gray-base': '#737373',

  '--component-bg': '#ffffff',
  '--component-text-color': '#0d0d0d',

  // Magenta principal
  '--brand-primary': '#f706a7',
  '--default-button-color': '#f706a7',
  '--focus-color': '#f706a7',

  // Roxo → info, Magenta → danger, Verde → success, Laranja → warning
  '--state-info-color': '#660cad',
  '--state-success-color': '#74c970',
  '--state-warning-color': '#fcae00',
  '--state-danger-color': '#f706a7',

  // Sidebar com roxo escuro
  '--main-navigation-color': '#41085f',
  '--main-navigation-color--inverted': '#ffffff',

  '--input-bg': '#ffffff',
  '--input-border': '#d4d4d4',
  '--input-border-focus': '#f706a7',

  '--nav-tabs-bg': '#ffffff',
  '--nav-tabs--selected-bg': '#f706a7',
})
