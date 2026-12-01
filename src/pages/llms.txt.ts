import type { APIRoute } from 'astro';
import { site } from '../config/site';
import { faq, featureList, steps } from '../content/copy';

/** A plain-text summary for AI assistants and answer engines (llmstxt.org convention). */
export const GET: APIRoute = ({ site: origin }) => {
  const url = new URL('/', origin).href;
  const body = [
    `# ${site.name}`,
    '',
    `> ${site.tagline}. ${site.description}`,
    '',
    `${site.name} is for road freight carriers and freight forwarders in Europe. It connects to the TIMOCOM freight exchange through the customer's own API access and to the company mailbox (Gmail / Google Workspace or Outlook / Microsoft 365). ${site.name} is independent and not affiliated with TIMOCOM.`,
    '',
    '## How it works',
    ...steps.map((s, i) => `${i + 1}. ${s.title}: ${s.body}`),
    '',
    '## Features',
    ...featureList.map((f) => `- ${f}`),
    '',
    '## FAQ',
    ...faq.flatMap((f) => [`### ${f.q}`, f.a, '']),
    '## Links',
    `- [Homepage](${url})`,
    `- [Apply for the pilot](${url}#pilot)`,
    `- Contact: ${site.email}`,
    '',
  ].join('\n');
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
