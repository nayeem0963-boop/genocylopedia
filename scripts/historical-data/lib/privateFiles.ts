// Writing inside the temporary directory or the Git-ignored private folder, and nowhere else.
// A link, whether it is a folder on the way or the file itself, is never followed out.
import { constants } from 'node:fs'
import { lstat, mkdir, mkdtemp, open, realpath, rename, rm } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { tmpdir } from 'node:os'
import { basename, dirname, join, relative, resolve, sep } from 'node:path'

const inside = (parent: string, child: string) => { const path = relative(parent, child); return path === '' || (path !== '..' && !path.startsWith(`..${sep}`) && resolve(parent, path) === child) }
const isLink = (path: string) => lstat(path).then((found) => found.isSymbolicLink(), () => false)
const REFUSED = 'Output must be under the temporary directory or data/historical/v2.'

export async function safeOutput(root: string, wanted?: string): Promise<string> {
  if (!wanted) return mkdtemp(join(await realpath(tmpdir()), 'geno-v2-'))
  const target = resolve(root, wanted)
  // lstat, not realpath: a link that points nowhere must still be seen as a link.
  let existing = target
  while (!await lstat(existing).catch(() => null)) existing = dirname(existing)
  const base = await realpath(existing).catch(() => { throw new Error(REFUSED) })
  const real = join(base, relative(existing, target))
  const allowed = [await realpath(tmpdir()), join(await realpath(root), 'data/historical/v2')]
  if (!allowed.some((folder) => inside(folder, real))) throw new Error(REFUSED)
  await mkdir(real, { recursive: true })
  if (await realpath(real) !== real) throw new Error(REFUSED)
  return real
}

/** Replaces the file whole. With `keep`, an existing file is never replaced. */
export async function writePrivate(folder: string, name: string, content: string, options: { keep?: boolean } = {}) {
  if (basename(name) !== name) throw new Error('A file name without folders is required.')
  const target = join(folder, name)
  if (await isLink(target)) throw new Error('Refusing to write through a symbolic link.')
  if (options.keep && await lstat(target).catch(() => null)) throw new Error(`${name} already exists and is kept. Move it aside first.`)
  const temporary = join(folder, `.${randomUUID()}.tmp`)
  const handle = await open(temporary, 'wx', 0o600)
  try {
    await handle.writeFile(content)
  } finally {
    await handle.close()
  }
  // Renaming replaces a link planted in the meantime rather than writing into what it points at.
  await rename(temporary, target).catch(async (error: unknown) => { await rm(temporary, { force: true }); throw error })
}

export async function appendPrivate(folder: string, name: string, line: string) {
  if (basename(name) !== name) throw new Error('A file name without folders is required.')
  const handle = await open(join(folder, name), constants.O_WRONLY | constants.O_APPEND | constants.O_CREAT | constants.O_NOFOLLOW, 0o600)
    .catch(() => { throw new Error('The history file cannot be opened safely.') })
  try {
    await handle.appendFile(`${line}\n`)
  } finally {
    await handle.close()
  }
}
