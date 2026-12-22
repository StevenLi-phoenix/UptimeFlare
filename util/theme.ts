import { Accordion, Button, Modal, Select, Tooltip, createTheme } from '@mantine/core'

// Mantine side of the console look; colours and everything else are in styles/console.css.
export const theme = createTheme({
  fontFamily: 'var(--lt-font)',
  fontFamilyMonospace: 'var(--lt-font-mono)',
  headings: { fontFamily: 'var(--lt-font)', fontWeight: '600' },
  components: {
    Accordion: Accordion.extend({ classNames: { item: 'ut-group' } }),
    Button: Button.extend({ defaultProps: { radius: 999 } }),
    Modal: Modal.extend({ classNames: { content: 'ut-modal', overlay: 'ut-overlay' } }),
    Select: Select.extend({ classNames: { root: 'ut-select', dropdown: 'ut-dropdown' } }),
    Tooltip: Tooltip.extend({ classNames: { tooltip: 'ut-tooltip' } }),
  },
})
