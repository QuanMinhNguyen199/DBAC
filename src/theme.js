import { createTheme, defaultVariantColorsResolver, rem } from '@mantine/core'

/* Màu và trạng thái Mantine dùng chung token với các control HTML trong index.css. */

const mix = (color, pct, base = 'transparent') => `color-mix(in oklab, ${color} ${pct}%, ${base})`

const TOKENS = {
  action: { base: 'var(--color-action)', hover: 'var(--color-action-hover)', on: 'var(--color-on-action)' },
  accent: { base: 'var(--color-accent)', hover: 'var(--color-accent-hover)', on: 'var(--color-on-accent)' },
  neg: { base: 'var(--color-neg)', hover: mix('var(--color-neg)', 88, 'black'), on: 'var(--color-on-neg)' },
  ink: { base: 'var(--color-ink)', hover: mix('var(--color-ink)', 86, 'var(--color-surface)'), on: 'var(--color-surface)' },
}

function variantColorResolver(input) {
  const none = `${rem(1)} solid transparent`
  if (input.variant === 'default') {
    return {
      background: 'var(--color-surface)', hover: 'var(--color-hover)',
      color: 'var(--color-ink)', hoverColor: 'var(--color-ink)',
      border: `${rem(1)} solid var(--color-line)`,
    }
  }
  const t = TOKENS[input.color]
  if (!t) return defaultVariantColorsResolver(input)
  switch (input.variant) {
    case 'filled': return { background: t.base, hover: t.hover, color: t.on, hoverColor: t.on, border: none }
    case 'light': return { background: mix(t.base, 10, 'var(--color-surface)'), hover: mix(t.base, 16, 'var(--color-surface)'), color: t.base, hoverColor: t.base, border: none }
    case 'outline': return { background: 'transparent', hover: mix(t.base, 8, 'var(--color-surface)'), color: t.base, hoverColor: t.base, border: `${rem(1)} solid ${t.base}` }
    case 'subtle': return { background: 'transparent', hover: 'var(--color-hover)', color: t.base, hoverColor: t.base, border: none }
    default: return defaultVariantColorsResolver(input)
  }
}

const tuple = v => Array(10).fill(v)

export const theme = createTheme({
  fontFamily: "'Lexend Variable', 'Segoe UI', system-ui, sans-serif",
  fontFamilyMonospace: "ui-monospace, 'Cascadia Mono', Consolas, monospace",
  headings: { fontFamily: "'Lexend Variable', 'Segoe UI', system-ui, sans-serif", fontWeight: '400' },
  fontSizes: { xs: rem(13), sm: rem(14), md: rem(15), lg: rem(18), xl: rem(20) },
  lineHeights: { md: '1.6' },
  radius: { xs: rem(6), sm: rem(10), md: rem(14), lg: rem(24), xl: rem(9999) },
  defaultRadius: 'md',
  colors: { accent: tuple('var(--color-accent)'), action: tuple('var(--color-action)') },
  primaryColor: 'accent',
  focusRing: 'auto',
  cursorType: 'pointer',
  variantColorResolver,
  components: {
    Button: { defaultProps: { radius: 'xl', size: 'md' } },
    ActionIcon: { defaultProps: { radius: 'xl' } },
    TextInput: { defaultProps: { radius: 'xl', size: 'md' } },
    Select: { defaultProps: { radius: 'xl', size: 'md' } },
    Textarea: { defaultProps: { radius: 'md', size: 'md' } },
    Tooltip: { defaultProps: { openDelay: 250, withArrow: true, arrowSize: 6, radius: 'sm', color: 'var(--color-tooltip)' } },
    Checkbox: { defaultProps: { color: 'var(--color-accent)', radius: 'xs' } },
    Switch: { defaultProps: { color: 'var(--color-accent)' } },
    Progress: { defaultProps: { radius: 'xl' } },
    Tabs: { defaultProps: { color: 'var(--color-accent)' } },
  },
})

/** Biến Mantine ở :root lấy từ token; `.theme-dark` khai báo lại trong index.css. */
export const cssVariablesResolver = () => ({
  variables: {},
  light: {
    '--mantine-color-body': 'var(--color-surface)',
    '--mantine-color-text': 'var(--color-ink)',
    '--mantine-color-dimmed': 'var(--color-muted)',
    '--mantine-color-placeholder': 'var(--color-muted)',
    '--mantine-color-default': 'var(--color-surface)',
    '--mantine-color-default-hover': 'var(--color-hover)',
    '--mantine-color-default-color': 'var(--color-ink)',
    '--mantine-color-default-border': 'var(--color-line)',
    '--mantine-color-error': 'var(--color-neg)',
    '--mantine-primary-color-filled': 'var(--color-accent)',
  },
  dark: {},
})
