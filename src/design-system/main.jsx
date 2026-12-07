import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { MantineProvider } from '@mantine/core'
import '../index.css'
import { cssVariablesResolver, theme as mantineTheme } from '../theme.js'
import { LogoMark, LogoWord } from '../components/Logo.jsx'
import { Icon } from '../components/ui.jsx'
import DesignSystem from './DesignSystem.jsx'

function Documentation() {
  const [theme, setTheme] = useState(() => {
    try { const saved = localStorage.getItem('aoc-design-system-theme'); return ['light', 'dark', 'system'].includes(saved) ? saved : 'light' }
    catch { return 'light' }
  })
  useEffect(() => {
    try { localStorage.setItem('aoc-design-system-theme', theme) } catch { /* Keep the setting for this session. */ }
    const media = matchMedia('(prefers-color-scheme: dark)')
    const apply = () => { document.documentElement.dataset.theme = theme === 'system' ? (media.matches ? 'dark' : 'light') : theme }
    apply()
    if (theme !== 'system') return
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [theme])
  return <>
    <a href="#main" className="fixed -top-20 left-4 z-[100] rounded-control bg-action px-4 py-2 text-on-action focus:top-3">Đến nội dung chính</a>
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex max-w-[1520px] flex-wrap items-center justify-between gap-4 px-4 py-5 md:px-6 lg:px-8">
        <a href="./index.html" aria-label="AOC Design System — trang chủ" className="flex items-center gap-3">
          <LogoMark className="h-10 w-12" /><LogoWord className="h-5 w-[70px]" />
          <span className="hidden border-l border-line pl-4 text-[14px] text-muted sm:inline">Tài liệu giao diện</span>
        </a>
        <nav aria-label="Điều hướng tài liệu"><a href="../index.html" className="inline-flex min-h-10 items-center gap-2 rounded-control px-3 text-[14px] hover:bg-hover"><Icon name="back" />Về ứng dụng</a></nav>
      </div>
    </header>
    <main id="main" tabIndex={-1} className="mx-auto flex max-w-[1520px] flex-col gap-7 px-4 pt-8 pb-12 outline-none md:px-6 lg:px-8">
      <DesignSystem theme={theme} setTheme={setTheme} />
    </main>
    <footer className="mx-auto max-w-[1520px] px-4 pb-8 text-[14px] text-muted md:px-6 lg:px-8">AOC Design System · Token và component dùng chung với ứng dụng.</footer>
  </>
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <MantineProvider theme={mantineTheme} cssVariablesResolver={cssVariablesResolver} forceColorScheme="light">
      <Documentation />
    </MantineProvider>
  </StrictMode>,
)
