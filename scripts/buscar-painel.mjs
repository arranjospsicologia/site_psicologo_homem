// Traz do painel dos psicólogos (WordPress) os perfis e os textos aprovados e
// os encaixa nos arquivos do projeto antes do build. Roda no GitHub Actions:
// as mudanças valem só para aquela publicação e nunca entram no git.
//
// PAINEL_URL (variável do repositório) liga a busca. Ex.:
//   PAINEL_URL=https://painel.psicologohomem.com.br
//
// Se o painel não responder, o script falha e o site no ar continua como está.
// Para testar no computador: PAINEL_URL=... node scripts/buscar-painel.mjs --aqui
// (altera arquivos de data/, conteudo/ e public/; descarte com git depois).
import { mkdir, readFile, writeFile, readdir, rm } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const PAINEL = (process.env.PAINEL_URL ?? '').trim().replace(/\/+$/, '');
if (!PAINEL) {
  console.log('Painel não configurado (PAINEL_URL): o site usa só os arquivos do projeto.');
  process.exit(0);
}
if (!process.env.CI && !process.argv.includes('--aqui')) {
  console.error('Este script altera arquivos do projeto e foi feito para o GitHub Actions. Para testar aqui, use --aqui.');
  process.exit(1);
}

const avisos = [];
const lerJson = async (arquivo) => JSON.parse(await readFile(arquivo, 'utf8'));
const gravarJson = (arquivo, dados) => writeFile(arquivo, `${JSON.stringify(dados, null, 2)}\n`);

async function baixar(endereco) {
  let erro;
  for (let tentativa = 1; tentativa <= 3; tentativa += 1) {
    try {
      const r = await fetch(endereco, { signal: AbortSignal.timeout(30_000) });
      if (r.ok) return r;
      erro = new Error(`resposta ${r.status}`);
    } catch (e) {
      erro = e;
    }
    await new Promise((ok) => setTimeout(ok, tentativa * 2000));
  }
  throw new Error(`Não foi possível baixar ${endereco}: ${erro.message}`);
}

/** Só imagens do próprio painel são baixadas. */
async function baixarImagem(endereco) {
  if (new URL(endereco).origin !== new URL(PAINEL).origin) throw new Error(`Imagem fora do painel: ${endereco}`);
  return sharp(Buffer.from(await (await baixar(endereco)).arrayBuffer())).rotate();
}

const resposta = await baixar(`${PAINEL}/wp-json/painel/v1/conteudo?t=${Date.now()}`);
const painel = await resposta.json().catch(() => null);
if (!Array.isArray(painel?.profissionais) || !Array.isArray(painel?.artigos) || !Array.isArray(painel?.encerrados)) {
  throw new Error('O painel respondeu algo inesperado. Confira se o plugin está ativo e atualizado.');
}

const site = await lerJson('data/site.json');
const paginas = await lerJson('data/paginas.json');
const contatos = await lerJson('data/contatos.json');
const seo = await lerJson('data/seo.json');

/* ---------- Perfis ---------- */

/** "(27) 99999-0000" → "5527999990000" */
function numeroInternacional(numero) {
  const digitos = numero.replace(/\D/g, '').replace(/^0+/, '');
  if (digitos.length === 10 || digitos.length === 11) return `55${digitos}`;
  return digitos.length >= 12 && digitos.length <= 15 ? digitos : null;
}

// Nome, CRP e cidade não vêm do painel: aparecem também nos textos das páginas
// e são alterados no projeto.
for (const novo of painel.profissionais) {
  const p = site.profissionais.find((x) => x.id === novo.id);
  if (!p) {
    avisos.push(`"${novo.id}" está no painel, mas ainda não tem página no site.`);
    continue;
  }
  if (novo.abordagem) p.abordagem = novo.abordagem;
  if (novo.servicos.length) p.servicos = novo.servicos;
  else avisos.push(`${p.nome_exibicao} não marcou nenhum serviço no painel; ficaram os do projeto.`);
  p.formacao = novo.formacao;
  p.experiencia = novo.experiencia;
  p.endereco_presencial = novo.endereco_presencial;
  p.redes = novo.redes;

  const destinatario = contatos.destinatarios[p.contato];
  if (novo.whatsapp && destinatario) {
    const numero = numeroInternacional(novo.whatsapp);
    if (numero) destinatario.numero_internacional = numero;
    else avisos.push(`O WhatsApp de ${p.nome_exibicao} no painel parece incompleto; ficou o do projeto.`);
  }
  if (novo.foto) {
    // No lugar da foto do projeto: um retrato sem uso iria em tamanho original para a saída.
    const foto = await baixarImagem(novo.foto.url);
    await foto.resize({ width: 1600, withoutEnlargement: true }).png().toFile(path.join('public', p.foto));
  }
}

/* ---------- Quem saiu do grupo ---------- */

const assinaturas = {};
for (const id of painel.encerrados) {
  const p = site.profissionais.find((x) => x.id === id);
  if (!p) continue;
  assinaturas[id] = { autor_nome: p.nome_registro ?? p.nome_exibicao, autor_crp: p.crp };
  site.profissionais = site.profissionais.filter((x) => x !== p);
  const paginasDele = paginas.paginas.filter((x) => x.profissional === id);
  paginas.paginas = paginas.paginas.filter((x) => !paginasDele.includes(x));
  for (const imagem of [p.foto, ...paginasDele.map((x) => x.imagem)].filter(Boolean)) {
    await rm(path.join('public', imagem), { force: true });
  }
  await trocarLinks(p.pagina_local, '/atendimento-remoto/');
  avisos.push(`${p.nome_exibicao} saiu do site. Revise os textos que citam ${p.cidade}.`);
}
for (const artigo of paginas.paginas) {
  if (artigo.tipo === 'artigo') Object.assign(artigo, assinaturas[artigo.autor ?? site.artigos?.autor_padrao]);
}

async function trocarLinks(de, para) {
  const conteudo = (await readdir('conteudo', { recursive: true })).map((f) => path.join('conteudo', f));
  const fontes = paginas.paginas.map((x) => x.fonte).filter(Boolean);
  for (const arquivo of new Set([...conteudo, ...fontes].filter((f) => f.endsWith('.md')))) {
    const texto = await readFile(arquivo, 'utf8');
    const novo = texto.replaceAll(`](${de})`, `](${para})`);
    if (novo !== texto) await writeFile(arquivo, novo);
  }
}

/* ---------- Textos aprovados ---------- */

const entidades = { amp: '&', lt: '<', gt: '>', quot: '"', '#039': "'", nbsp: ' ' };
const textoPuro = (html) => html
  .replace(/<[^>]+>/g, ' ')
  .replace(/&(amp|lt|gt|quot|#039|nbsp);/g, (_m, e) => entidades[e])
  .replace(/\s+/g, ' ')
  .trim();

function resumir(texto, limite = 155) {
  if (texto.length <= limite) return texto;
  return `${texto.slice(0, limite).replace(/\s+\S*$/, '').replace(/[,;:.]$/, '')}…`;
}

/** "{{…}}" é a marca interna de informação pendente; em um texto do painel, é só pontuação. */
const semMarcas = (texto) => texto.replace(/\{{2,}/g, '{').replace(/\}{2,}/g, '}');

/** Traz as imagens do corpo para o site e descarta o que é próprio do WordPress. */
async function prepararHtml(artigo) {
  let html = semMarcas(artigo.html)
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<p>\s*<\/p>/g, '')
    .replace(/<(\/?)h1\b/gi, '<$1h2');
  let n = 0;
  for (const [marca] of html.matchAll(/<img\b[^>]*>/gi)) {
    const src = marca.match(/\ssrc="([^"]+)"/i)?.[1];
    if (!src) continue;
    const alt = marca.match(/\salt="([^"]*)"/i)?.[1] ?? '';
    n += 1;
    const destino = `/painel/${artigo.id}-${n}.webp`;
    await mkdir('public/painel', { recursive: true });
    const imagem = await baixarImagem(new URL(src.replaceAll('&amp;', '&'), `${PAINEL}/`).href);
    const { width, height } = await imagem.resize({ width: 1440, withoutEnlargement: true }).webp({ quality: 78 }).toFile(path.join('public', destino));
    html = html.replace(marca, () => `<img src="${destino}" alt="${alt}" width="${width}" height="${height}" loading="lazy" decoding="async">`);
  }
  // Sem linhas em branco, o Markdown trata o HTML como um bloco único.
  return html.replace(/\n\s*\n/g, '\n').trim();
}

const enderecos = new Set(paginas.paginas.map((x) => x.url));
for (const artigo of painel.artigos) {
  if (!/^painel-\d+$/.test(artigo.id) || !/^[a-z0-9-]+$/.test(artigo.slug)) {
    throw new Error(`Texto com identificação inválida no painel: ${artigo.id} (${artigo.slug})`);
  }
  let url = `/artigos/${artigo.slug}/`;
  if (enderecos.has(url)) url = `/artigos/${artigo.slug}-${artigo.id.slice('painel-'.length)}/`;
  enderecos.add(url);

  const html = await prepararHtml(artigo);
  const fonte = `conteudo/painel/${artigo.id}.md`;
  const titulo = textoPuro(semMarcas(artigo.titulo));
  await mkdir('conteudo/painel', { recursive: true });
  await writeFile(fonte, `# ${titulo.replace(/[\\`*_[\]<>#&!~]/g, '\\$&')}\n\n${html}\n`);

  let imagem;
  if (artigo.imagem) {
    imagem = `/imagens/paginas/${artigo.id}.jpg`;
    const capa = await baixarImagem(artigo.imagem.url);
    await capa.resize({ width: 1800, withoutEnlargement: true }).flatten({ background: '#ffffff' }).jpeg({ quality: 90 }).toFile(path.join('public', imagem));
  }

  const temPagina = site.profissionais.some((x) => x.id === artigo.autor);
  paginas.paginas.push({
    id: artigo.id,
    tipo: 'artigo',
    titulo,
    url,
    fonte,
    conteudo_status: 'aprovado_no_painel',
    ...(imagem ? { imagem } : {}),
    publicado_em: artigo.publicado_em,
    atualizado_em: artigo.atualizado_em,
    autor: artigo.autor ?? 'sem-perfil',
    ...(temPagina ? {} : { autor_nome: artigo.autor_nome, autor_crp: artigo.autor_crp }),
    revisor: artigo.revisor,
    ia: artigo.ia,
    ...(artigo.tema ? { tema: artigo.tema } : {}),
  });

  const corpo = textoPuro(html);
  const descricao = resumir(textoPuro(semMarcas(artigo.resumo)) || corpo);
  seo.paginas[artigo.id] = {
    titulo,
    descricao: descricao.length >= 20 ? descricao : `${titulo}: texto de ${artigo.autor_nome} no Psicólogo Homem.`,
  };
  contatos.mensagens[artigo.id] = `Olá, Bernardo! Li o texto “${titulo}” no Psicólogo Homem e queria saber mais sobre o atendimento.`;
  const regra = { destinatario: 'arranjos', mensagem: artigo.id };
  contatos.paginas[artigo.id] = { principal: regra, flutuante: regra };
}

await Promise.all([
  gravarJson('data/site.json', site),
  gravarJson('data/paginas.json', paginas),
  gravarJson('data/contatos.json', contatos),
  gravarJson('data/seo.json', seo),
]);

console.log(`Painel: ${painel.profissionais.length} perfil(is) e ${painel.artigos.length} texto(s) aprovados.`);
for (const aviso of avisos) console.log(process.env.GITHUB_ACTIONS ? `::warning::${aviso}` : `Aviso: ${aviso}`);
