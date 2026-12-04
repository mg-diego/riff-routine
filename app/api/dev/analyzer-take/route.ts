import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

/**
 * Development only: saves an exported pass (lib/passExport.ts) into .analyzer/takes/ for
 * scripts/analyzer-lab.mjs. Doesn't exist in production builds.
 */
export async function POST(req: Request) {
    if (process.env.NODE_ENV !== 'development') return new Response('Not found', { status: 404 });
    const name = new URL(req.url).searchParams.get('name') ?? '';
    if (!/^[a-z0-9-]{1,120}\.json$/.test(name)) return new Response('Bad name', { status: 400 });
    const dir = path.join(process.cwd(), '.analyzer', 'takes');
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, name), await req.text());
    return Response.json({ saved: `.analyzer/takes/${name}` });
}
