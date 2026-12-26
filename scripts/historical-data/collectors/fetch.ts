// Sequential, rate-limited, cached downloader. A cached URL is never requested again,
// so an interrupted run resumes where it stopped.
import { createHash } from 'node:crypto'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { SourceEntry } from '../lib/types.ts'

export const USER_AGENT = 'genocyclopedia-research/0.1 (historical archive; low-volume)'
const MAX_BYTES = 50_000_000

export const sha256 = (data: Uint8Array | string) => createHash('sha256').update(data).digest('hex')

export interface CachedDocument { url: string; path: string; sha256: string; fetchedAt: string; contentType: string; fromCache: boolean }

export interface CollectorOptions {
  cacheDir: string
  delayMs?: number
  fetchImpl?: typeof fetch
}

export function createCollector({ cacheDir, delayMs = 3000, fetchImpl = fetch }: CollectorOptions) {
  const lastRequest = new Map<string, number>()
  const robots = new Map<string, string[]>()

  async function request(url: URL): Promise<Response> {
    const wait = (lastRequest.get(url.host) ?? 0) + delayMs - Date.now()
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait))
    lastRequest.set(url.host, Date.now())
    return fetchImpl(url, { redirect: 'manual', headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(60_000) })
  }

  async function disallowed(url: URL): Promise<boolean> {
    let rules = robots.get(url.host)
    if (!rules) {
      const response = await request(new URL('/robots.txt', url))
      if (response.status >= 500) throw new Error(`robots.txt unavailable for ${url.host} (${response.status}); not fetching.`)
      rules = response.ok ? parseRobots(await response.text()) : []
      robots.set(url.host, rules)
    }
    const target = url.pathname + url.search
    return rules.some((rule) => target.startsWith(rule))
  }

  return async function collect(address: string, source: SourceEntry): Promise<CachedDocument> {
    if (source.reuse.status === 'prohibited' || source.reuse.status === 'permission_required') {
      throw new Error(`${source.id}: reuse status is "${source.reuse.status}"; not collecting.`)
    }
    const base = join(cacheDir, sha256(address))
    try {
      const meta = JSON.parse(await readFile(`${base}.json`, 'utf8')) as Omit<CachedDocument, 'path' | 'fromCache'>
      const bytes = await readFile(`${base}.bin`)
      if (sha256(bytes) !== meta.sha256) throw new Error(`Cached copy of ${address} is corrupt; delete it and retry.`)
      return { ...meta, path: `${base}.bin`, fromCache: true }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    }

    let url = new URL(address)
    for (let hop = 0; hop < 5; hop += 1) {
      if (url.protocol !== 'https:') throw new Error(`Only https is collected: ${url.href}`)
      if (!source.allowedHosts.includes(url.hostname)) throw new Error(`${url.hostname} is not an allowed host for ${source.id}.`)
      if (await disallowed(url)) throw new Error(`robots.txt disallows ${url.href}`)
      const response = await request(url)
      const location = response.headers.get('location')
      if (response.status >= 300 && response.status < 400 && location) { url = new URL(location, url); continue }
      if (!response.ok) throw new Error(`HTTP ${response.status} for ${url.href}`)
      if (Number(response.headers.get('content-length') ?? 0) > MAX_BYTES) throw new Error(`Document too large: ${url.href}`)
      const bytes = new Uint8Array(await response.arrayBuffer())
      if (bytes.length > MAX_BYTES) throw new Error(`Document too large: ${url.href}`)
      const meta = { url: address, sha256: sha256(bytes), fetchedAt: new Date().toISOString(), contentType: response.headers.get('content-type') ?? '' }
      await mkdir(cacheDir, { recursive: true })
      await writeFile(`${base}.tmp`, bytes)
      await rename(`${base}.tmp`, `${base}.bin`)
      await writeFile(`${base}.json`, JSON.stringify(meta, null, 2))
      return { ...meta, path: `${base}.bin`, fromCache: false }
    }
    throw new Error(`Too many redirects: ${address}`)
  }
}

/** Disallow prefixes that apply to every agent. Wildcard rules are cut at the wildcard (stricter). */
export function parseRobots(text: string): string[] {
  const rules: string[] = []
  let applies = false
  let inAgentList = false
  for (const line of text.split(/\r?\n/)) {
    const match = /^\s*([A-Za-z-]+)\s*:\s*([^#]*)/.exec(line)
    if (!match) continue
    const [, key, raw] = match
    const value = raw.trim()
    if (key.toLowerCase() === 'user-agent') {
      applies = (inAgentList && applies) || value === '*' || value.toLowerCase().startsWith('genocyclopedia')
      inAgentList = true
      continue
    }
    inAgentList = false
    if (applies && key.toLowerCase() === 'disallow' && value) rules.push(value.split('*')[0] || '/')
  }
  return rules
}
