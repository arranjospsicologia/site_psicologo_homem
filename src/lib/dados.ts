/** Acesso tipado aos dados do projeto (fontes de verdade em /data). */
import site from '../../data/site.json';
import contatos from '../../data/contatos.json';
import servicosCatalogo from '../../data/servicos.json';
import paginasJson from '../../data/paginas.json';
import seo from '../../data/seo.json';

export type Modalidade = 'online' | 'presencial';
export interface Oferta { servico_id: string; modalidades: Modalidade[] }
export interface Rede { rede: string; usuario?: string; url: string }
export interface Profissional {
  id: string;
  nome_exibicao: string;
  /** Nome completo, como consta no CRP (Código de Ética, art. 20). */
  nome_registro?: string;
  cidade: string;
  uf: string;
  pagina_local: string;
  contato: string;
  abordagem: string;
  crp?: string;
  formacao?: string[];
  /** Experiência profissional, um item por linha do perfil. */
  experiencia?: string[];
  endereco_presencial?: string | null;
  redes?: Rede[];
  foto: string;
  foto_alt: string;
  servicos: Oferta[];
}
export interface Pagina {
  id: string;
  titulo: string;
  url: string;
  tipo: string;
  fonte?: string;
  profissional?: string;
  conteudo_status: string;
  /** Imagem de ambiência (arquivo mestre em public/). */
  imagem?: string;
  /** Artigos: datas AAAA-MM-DD, autor e revisor (ids de profissionais) e tema. */
  publicado_em?: string;
  atualizado_em?: string;
  autor?: string;
  /** Assinatura de quem não tem perfil no site (ex.: saiu do grupo). */
  autor_nome?: string;
  autor_crp?: string;
  revisor?: string | null;
  tema?: string;
  /** Artigos: houve auxílio de IA? null = ainda não informado. */
  ia?: boolean | null;
}

export const dadosSite = site;
export const dadosContatos = contatos;
export const servicos = servicosCatalogo.servicos as { id: string; rotulo: string }[];
export const paginas = paginasJson.paginas as unknown as Pagina[];

const colator = new Intl.Collator('pt-BR', { sensitivity: 'base' });

/** Profissionais em ordem alfabética (ordem do HTML; a visita sorteia via JS). */
export const profissionais = (site.profissionais as unknown as Profissional[])
  .slice()
  .sort((a, b) => colator.compare(a.nome_exibicao, b.nome_exibicao));

export function profissional(id: string): Profissional {
  const p = profissionais.find((x) => x.id === id);
  if (!p) throw new Error(`Profissional não cadastrado: ${id}`);
  return p;
}

export function pagina(id: string): Pagina {
  const p = paginas.find((x) => x.id === id);
  if (!p) throw new Error(`Página não cadastrada: ${id}`);
  return p;
}

export function rotuloServico(id: string): string {
  return servicos.find((s) => s.id === id)?.rotulo ?? id;
}

export function seoDe(id: string): { titulo: string; descricao: string } {
  const s = (seo.paginas as Record<string, { titulo: string; descricao: string }>)[id];
  if (!s) throw new Error(`SEO não definido para: ${id}`);
  return s;
}
export const sufixoTitulo = seo.sufixo_titulo;

/** Rótulo de cidade no padrão do projeto: "Vitória–ES". */
export const cidadeUf = (p: Profissional) => `${p.cidade}–${p.uf}`;
export const idLocalizacao = (p: Profissional) =>
  `${p.cidade}-${p.uf}`.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, '-');

export function textoModalidades(m: Modalidade[]): string {
  const tem = (x: Modalidade) => m.includes(x);
  if (tem('online') && tem('presencial')) return 'Online e presencial';
  if (tem('online')) return 'Online';
  if (tem('presencial')) return 'Presencial';
  return '';
}

/* ---------- Artigos ---------- */

const autorPadrao = (site as { artigos?: { autor_padrao?: string } }).artigos?.autor_padrao ?? 'bernardo';

/** Artigos publicados, do mais recente para o mais antigo. */
export const artigos = paginas
  .filter((p) => p.tipo === 'artigo')
  .slice()
  .sort((a, b) => (b.publicado_em ?? '').localeCompare(a.publicado_em ?? '') || colator.compare(a.titulo, b.titulo));

export function autorDe(p: Pagina): Profissional | undefined {
  return profissionais.find((x) => x.id === (p.autor ?? autorPadrao));
}
/** Artigos assinados por um profissional, do mais recente para o mais antigo. */
export function artigosDe(id: string): Pagina[] {
  return artigos.filter((a) => autorDe(a)?.id === id);
}
export function revisorDe(p: Pagina): Profissional | undefined {
  return p.revisor ? profissionais.find((x) => x.id === p.revisor) : undefined;
}

/**
 * Página inicial: abre com o texto mais recente sobre masculinidades, o assunto
 * do site, e segue com os mais recentes, um por tema enquanto houver.
 */
export function artigosDaHome(quantidade = 3): Pagina[] {
  const primeiro = artigos.find((a) => a.tema === 'Masculinidades');
  const escolhidos = primeiro ? [primeiro] : [];
  for (const a of artigos) if (!escolhidos.some((x) => x.id === a.id || (x.tema && x.tema === a.tema))) escolhidos.push(a);
  for (const a of artigos) if (!escolhidos.includes(a)) escolhidos.push(a);
  return escolhidos.slice(0, quantidade);
}

/** "29 de outubro de 2026" (data AAAA-MM-DD lida sem fuso). */
export function dataPorExtenso(iso?: string): string {
  if (!iso) return '';
  const [a, m, d] = iso.split('-').map(Number);
  return new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(a, m - 1, d)));
}

/** Artigos relacionados: mesmo tema primeiro, depois os mais recentes. */
export function relacionados(p: Pagina, quantidade = 3): Pagina[] {
  const outros = artigos.filter((x) => x.id !== p.id);
  const mesmo = outros.filter((x) => p.tema && x.tema === p.tema);
  return [...mesmo, ...outros.filter((x) => !mesmo.includes(x))].slice(0, quantidade);
}
