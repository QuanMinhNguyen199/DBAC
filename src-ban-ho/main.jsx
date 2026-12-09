import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { MantineProvider, localStorageColorSchemeManager } from '@mantine/core'
// Source Sans 3 cho toàn bộ giao diện, kể cả tài khoản, ID, phiên bản, KPI.
// IBM Plex Mono chỉ cho editor, log, đoạn code và đường dẫn kỹ thuật.
// File theo weight gồm mọi bộ ký tự (có tiếng Việt) chia theo unicode-range, phục vụ tại chỗ; trình duyệt chỉ tải phần cần.
import '@fontsource/source-sans-3/400.css'
import '@fontsource/source-sans-3/500.css'
import '@fontsource/source-sans-3/600.css'
import '@fontsource/ibm-plex-mono/400.css'
import '@fontsource/ibm-plex-mono/500.css'
import './app.css'
import './mantine.css'
import { cssVariablesResolver, theme } from './theme.js'

// giao diện sáng/tối do người dùng chọn trong hồ sơ, lưu trên trình duyệt; index.html đặt sẵn trước khi vẽ để không nháy
const colorSchemeManager = localStorageColorSchemeManager({ key: 'aoc-theme' })

const root = createRoot(document.getElementById('root'))

// data.js (window.AOC) do collect.py sinh, nằm ngoài git: thiếu file thì báo rõ thay vì trang trắng.
if (!window.AOC) {
  root.render(
    <main style={{ padding: 32 }}>
      <h1>Chưa có dữ liệu</h1>
      <p>Không tìm thấy <code>public/ban-ho/data.js</code>. Chép file dữ liệu vào đó rồi tải lại trang.</p>
    </main>,
  )
} else {
  import('./App.jsx').then(({ default: App }) => root.render(
    <StrictMode>
      <MantineProvider theme={theme} cssVariablesResolver={cssVariablesResolver} colorSchemeManager={colorSchemeManager} defaultColorScheme="light">
        <App />
      </MantineProvider>
    </StrictMode>,
  ))
}
