/* global console, Headers, process, Request, URL */
import { createReadStream, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, resolve, sep } from 'node:path'
import { Readable } from 'node:stream'
import { fileURLToPath } from 'node:url'

import serverEntry from './dist/server/server.js'

const ROOT_DIR = fileURLToPath(new URL('.', import.meta.url))
const CLIENT_DIR = resolve(ROOT_DIR, 'dist', 'client')
const PORT = Number(process.env.PORT) || 3000
const HOST = process.env.HOST || '0.0.0.0'

const MIME_TYPES = {
  '.avif': 'image/avif',
  '.css': 'text/css; charset=utf-8',
  '.gif': 'image/gif',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.wasm': 'application/wasm',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
}

function getStaticFilePath(pathname) {
  let decoded
  try {
    decoded = decodeURIComponent(pathname)
  } catch {
    return null
  }
  if (!decoded || decoded.endsWith('/')) return null

  const candidate = resolve(CLIENT_DIR, `.${decoded}`)
  if (candidate !== CLIENT_DIR && !candidate.startsWith(CLIENT_DIR + sep)) return null

  try {
    const stats = statSync(candidate)
    if (stats.isFile()) return { filePath: candidate, size: stats.size }
  } catch {
    return null
  }
  return null
}

function serveStaticFile(req, res, fileInfo, pathname) {
  const ext = extname(fileInfo.filePath).toLowerCase()
  const contentType = MIME_TYPES[ext] || 'application/octet-stream'
  const cacheControl = pathname.startsWith('/assets/')
    ? 'public, max-age=31536000, immutable'
    : 'public, max-age=3600'

  res.writeHead(200, {
    'Content-Type': contentType,
    'Content-Length': String(fileInfo.size),
    'Cache-Control': cacheControl,
  })

  if (req.method === 'HEAD') {
    res.end()
    return
  }

  const stream = createReadStream(fileInfo.filePath)
  stream.on('error', () => {
    if (!res.headersSent) res.writeHead(500)
    res.end('Internal Server Error')
  })
  stream.pipe(res)
}

function firstHeaderValue(value) {
  if (Array.isArray(value)) return value[0]?.split(',')[0]?.trim()
  return value?.split(',')[0]?.trim()
}

function toWebRequest(req) {
  const proto = firstHeaderValue(req.headers['x-forwarded-proto']) || 'http'
  const host = firstHeaderValue(req.headers['x-forwarded-host']) || firstHeaderValue(req.headers.host) || `127.0.0.1:${PORT}`
  const url = new URL(req.url || '/', `${proto}://${host}`)

  const headers = new Headers()
  for (const [key, value] of Object.entries(req.headers)) {
    if (value === undefined) continue
    if (Array.isArray(value)) {
      for (const item of value) headers.append(key, item)
    } else {
      headers.set(key, value)
    }
  }

  const method = req.method || 'GET'
  const hasBody = method !== 'GET' && method !== 'HEAD'
  return new Request(url, {
    method,
    headers,
    ...(hasBody ? { body: Readable.toWeb(req), duplex: 'half' } : {}),
  })
}

async function sendWebResponse(res, webResponse) {
  const setCookies = typeof webResponse.headers.getSetCookie === 'function' ? webResponse.headers.getSetCookie() : []
  const headers = {}
  webResponse.headers.forEach((value, key) => {
    if (key.toLowerCase() === 'set-cookie') return
    headers[key] = value
  })
  if (setCookies.length > 0) {
    headers['set-cookie'] = setCookies
  }

  res.writeHead(webResponse.status, webResponse.statusText, headers)

  if (!webResponse.body || webResponse.status === 204 || webResponse.status === 304) {
    res.end()
    return
  }

  const nodeStream = Readable.fromWeb(webResponse.body)
  nodeStream.on('error', () => {
    if (!res.writableEnded) res.destroy()
  })
  nodeStream.pipe(res)
}

const server = createServer(async (req, res) => {
  try {
    const rawUrl = req.url || '/'
    const pathname = rawUrl.split('?')[0] || '/'

    if (req.method === 'GET' || req.method === 'HEAD') {
      const staticFile = getStaticFilePath(pathname)
      if (staticFile) {
        serveStaticFile(req, res, staticFile, pathname)
        return
      }
    }

    const webRequest = toWebRequest(req)
    const webResponse = await serverEntry.fetch(webRequest)
    await sendWebResponse(res, webResponse)
  } catch (error) {
    console.error('Server error:', error)
    if (!res.headersSent) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' })
      res.end('Internal Server Error')
    } else if (!res.writableEnded) {
      res.destroy()
    }
  }
})

// Listen on 0.0.0.0:PORT so production deployments and health checks can reach the app.
server.listen(PORT, HOST, () => {
  console.log(`CAISSEBOKA242 listening on http://${HOST}:${PORT}`)
})

// Handle clean shutdown.
process.on('SIGTERM', () => {
  server.close(() => process.exit(0))
})
process.on('SIGINT', () => {
  server.close(() => process.exit(0))
})
