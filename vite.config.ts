import { defineConfig, type Plugin } from 'vite'
import path from 'path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { fetchNwsAlerts } from './lib/nws-alerts.ts'

/** Same-origin stand-in for /api/nws-alerts while `vite` is running. */
function nwsAlertsDevProxy(): Plugin {
  return {
    name: 'nws-alerts-dev-proxy',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const raw = req.url ?? ''
        if (raw.split('?')[0] !== '/api/nws-alerts') return next()
        try {
          const url = new URL(raw, 'http://localhost')
          const result = await fetchNwsAlerts(url.searchParams.get('lat'), url.searchParams.get('lon'))
          res.statusCode = result.status
          res.setHeader('Content-Type', result.contentType)
          res.end(result.body)
        } catch {
          res.statusCode = 502
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ error: 'Could not reach the National Weather Service' }))
        }
      })
    },
  }
}

export default defineConfig({
  plugins: [
    // The React and Tailwind plugins are both required for Make, even if
    // Tailwind is not being actively used – do not remove them
    react(),
    tailwindcss(),
    nwsAlertsDevProxy(),
  ],
  resolve: {
    alias: {
      // Alias @ to the src directory
      '@': path.resolve(__dirname, './src'),
    },
  },

  // File types to support raw imports. Never add .css, .tsx, or .ts files to this.
  assetsInclude: ['**/*.svg', '**/*.csv'],
})
