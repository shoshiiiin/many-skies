// Which file belongs to an address? Used by the local server. Refuses everything outside the repo and all hidden files.
import { realpath, stat } from 'node:fs/promises';
import { join, sep } from 'node:path';

/**
 * @returns {Promise<{file: string} | {redirect: string}>}  rejects when the address must not be served
 */
export async function findFile(root, pathname) {
  // realpath follows symbolic links, so a link that leads out of the repo is caught as well
  const base = await realpath(root),
    path = await realpath(join(base, decodeURIComponent(pathname))),
    inside = path === base || path.startsWith(base + sep);
  if (!inside || path.slice(base.length).includes(`${sep}.`)) throw new Error('not allowed');
  if (!(await stat(path)).isDirectory()) return { file: path };
  if (!pathname.endsWith('/')) return { redirect: `${pathname.replace(/^\/+/, '/')}/` };
  return findFile(root, `${pathname}index.html`);
}

/** Other websites can point their own name at this computer. They are not answered. */
export const isLocalHost = (host) => /^(?:localhost|127\.0\.0\.1)(?::\d+)?$/.test(host ?? '');
