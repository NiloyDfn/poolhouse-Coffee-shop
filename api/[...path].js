/**
 * Vercel serverless entry. Every /api/* request lands here.
 * Translates Vercel's Node req/res into the framework-agnostic API core
 * (the same core the local Express server uses).
 */
import { createApi } from '../server/core/app.js'

let api = null

export default async function handler(req, res) {
  api ||= createApi()

  const url = new URL(req.url, 'http://localhost')
  const forwarded = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim()

  const response = await api.handle({
    method: req.method,
    pathname: url.pathname,
    search: url.search,
    headers: req.headers, // Node lowercases header names already
    body: req.body && typeof req.body === 'object' ? req.body : null,
    ip: forwarded || req.headers['x-real-ip'] || 'unknown',
  })

  for (const [key, value] of Object.entries(response.headers || {})) res.setHeader(key, value)
  res.setHeader('Cache-Control', 'no-store')
  if (response.body === null || response.body === undefined) return res.status(response.status).end()
  res.status(response.status).setHeader('Content-Type', 'application/json; charset=utf-8')
  res.send(JSON.stringify(response.body))
}
