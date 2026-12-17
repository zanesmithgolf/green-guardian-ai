import { defineConfig, loadEnv, type Plugin } from 'vite'
import path from 'path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { fetchNwsAlerts } from './lib/nws-alerts.ts'
import { buildPublicConfig } from './lib/server/public-config.js'
import { emailRouteDeps } from './lib/server/email-route.js'
import { processSendEmail } from './lib/server/email-request.js'

function applyServerEnv(mode: string, root: string) {
  const env = loadEnv(mode, root, '')
  for (const [key, value] of Object.entries(env)) {
    if (process.env[key] === undefined) process.env[key] = value
  }
}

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

/** Same-origin /api/public-config and /api/send-email while `vite` is running. */
function pilotApiDevProxy(): Plugin {
  return {
    name: 'pilot-api-dev-proxy',
    configureServer(server) {
      applyServerEnv(server.config.mode, server.config.root)
      server.middlewares.use(async (req, res, next) => {
        const pathname = req.url?.split('?')[0]
        if (pathname !== '/api/public-config' && pathname !== '/api/send-email') return next()
        try {
          if (pathname === '/api/public-config') {
            if (req.method !== 'GET') {
              res.statusCode = 405
              res.setHeader('Content-Type', 'application/json')
              res.end(JSON.stringify({ error: 'Method not allowed' }))
              return
            }
            res.statusCode = 200
            res.setHeader('Content-Type', 'application/json')
            res.setHeader('Cache-Control', 'no-store')
            res.end(JSON.stringify(buildPublicConfig(process.env)))
            return
          }
          if (req.method !== 'POST') {
            res.statusCode = 405
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({ ok: false, error: 'Method not allowed. Nothing was sent.' }))
            return
          }
          const chunks: Buffer[] = []
          for await (const chunk of req) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
          const header = req.headers.authorization
          const result = await processSendEmail(
            {
              authorization: Array.isArray(header) ? header[0] ?? null : header ?? null,
              body: Buffer.concat(chunks).toString('utf8'),
            },
            emailRouteDeps(),
          )
          res.statusCode = result.status
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify(result.body))
        } catch {
          res.statusCode = 500
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ ok: false, error: 'Email was not sent because the server hit an unexpected error.' }))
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
    pilotApiDevProxy(),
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
