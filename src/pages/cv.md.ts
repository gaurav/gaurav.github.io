// /cv.md: the full CV as one Markdown document.
import type { APIRoute } from 'astro';
import { cvMarkdown } from '../lib/markdown';

export const GET: APIRoute = ({ site }) =>
  new Response(cvMarkdown(site!.href), { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
