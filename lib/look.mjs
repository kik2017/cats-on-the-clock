// The same project always looks the same. What a project is called stays here: the page gets a number from 0 to 35, made from
// the name of the folder a session began in, and one number stands for a great many names.
export const LOOKS = 36;

// The last part of the path, in small letters. A worktree of Claude's own (<project>/.claude/worktrees/<name>) is its project.
// Only the text is looked at, nothing on the disk.
export function project(folder) {
  if (typeof folder !== 'string') return null;
  const parts = folder.slice(0, 4000).split(/[\\/]+/).filter(p => p && p !== '.'), at = parts.findIndex((p, i) => i > 0 && p === '.claude' && parts[i + 1] === 'worktrees');
  const name = (at > 0 ? parts[at - 1] : parts.at(-1))?.normalize('NFC').toLowerCase().trim();
  return !name || /^[a-z]:$/.test(name) ? null : name;
}
export function lookOf(name) {
  if (!name) return null;
  let h = 0x811c9dc5; for (const b of Buffer.from(name)) h = Math.imul(h ^ b, 0x01000193) >>> 0;      // FNV-1a
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d) >>> 0; h ^= h >>> 12;
  return (h >>> 0) % LOOKS;
}

// A session's folder can change while it works, so the first one seen is kept. Helpers look like the session that started them.
export function looks(max = 5000) {
  const first = new Map();
  return raw => {      // the engine's nodes -> Map id -> look
    const all = new Map(raw.filter(n => typeof n?.id === 'string').map(n => [n.id, n])), out = new Map();
    for (const [id, n] of all) {
      let top = n; for (let i = 0; i < 50 && typeof top.parent === 'string' && all.has(top.parent); i++) top = all.get(top.parent);
      const key = top.id, was = top.appId ? 'p:' + top.appId : null;
      if (!first.has(key)) { const look = first.get(was) ?? lookOf(project(top.cwd)); if (look !== null) { first.set(key, look); if (first.size > max) first.delete(first.keys().next().value); } }
      out.set(id, first.get(key) ?? null);
    }
    return out;
  };
}
