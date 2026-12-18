import type { APIRoute } from 'astro';
import { artigos, autorDe, seoDe } from '../lib/dados';
import { urlAbsoluta } from '../lib/caminhos';

/** Feed RSS dos artigos (mais recentes primeiro), sem dependências extras. */
const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const dataRss = (iso?: string) => (iso ? new Date(`${iso}T12:00:00-03:00`).toUTCString() : '');

export const GET: APIRoute = ({ site }) => {
  const itens = artigos.map((a) => {
    const link = urlAbsoluta(a.url, site);
    const autor = autorDe(a);
    return [
      '<item>',
      `<title>${esc(a.titulo)}</title>`,
      `<link>${link}</link>`,
      `<guid isPermaLink="true">${link}</guid>`,
      `<description>${esc(seoDe(a.id).descricao)}</description>`,
      a.publicado_em ? `<pubDate>${dataRss(a.publicado_em)}</pubDate>` : '',
      a.tema ? `<category>${esc(a.tema)}</category>` : '',
      autor ? `<dc:creator>${esc(autor.nome_exibicao)}</dc:creator>` : '',
      '</item>',
    ].filter(Boolean).join('');
  });
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>Psicólogo Homem · Artigos</title>
<link>${urlAbsoluta('/artigos/', site)}</link>
<atom:link href="${urlAbsoluta('/rss.xml', site)}" rel="self" type="application/rss+xml" />
<description>Textos de psicólogos homens sobre terapia, masculinidades e as notícias do país.</description>
<language>pt-BR</language>
${itens.join('\n')}
</channel>
</rss>
`;
  return new Response(xml, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } });
};
