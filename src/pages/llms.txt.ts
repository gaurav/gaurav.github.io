// /llms.txt: a map of the site for language models.
import type { APIRoute } from 'astro';
import { llmsTxt } from '../lib/markdown';

export const GET: APIRoute = ({ site }) =>
  new Response(llmsTxt(site!.href), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
