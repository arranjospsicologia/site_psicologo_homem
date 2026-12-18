/**
 * Busca em /artigos/: palavras do título (todas precisam aparecer, sem
 * diferenciar acentos ou maiúsculas) E autor. Sem JavaScript, a lista
 * completa aparece e o formulário fica escondido.
 * Aceita ?q=...&autor=... na URL, e mantém a URL em dia para compartilhar.
 */
import { enviarEvento } from './analytics';

const normalizar = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

export function iniciarBuscaArtigos(): void {
  const raiz = document.querySelector<HTMLElement>('[data-busca-artigos]');
  if (!raiz) return;
  const form = raiz.querySelector<HTMLFormElement>('[data-busca]')!;
  const campo = raiz.querySelector<HTMLInputElement>('[data-busca-texto]')!;
  const selAutor = raiz.querySelector<HTMLSelectElement>('[data-busca-autor]')!;
  const contagem = raiz.querySelector<HTMLElement>('[data-contagem]')!;
  const vazio = raiz.querySelector<HTMLElement>('[data-vazio]')!;
  const cards = [...raiz.querySelectorAll<HTMLElement>('[data-artigo]')];
  const titulos = new Map(cards.map((c) => [c, normalizar(c.dataset.titulo ?? '')]));

  form.hidden = false;
  form.addEventListener('submit', (e) => e.preventDefault());

  const params = new URLSearchParams(location.search);
  campo.value = params.get('q') ?? '';
  const autorUrl = params.get('autor');
  if (autorUrl && [...selAutor.options].some((o) => o.value === autorUrl)) selAutor.value = autorUrl;

  const aplicar = () => {
    const palavras = normalizar(campo.value).split(/\s+/).filter(Boolean);
    const autor = selAutor.value;
    let visiveis = 0;
    for (const c of cards) {
      const titulo = titulos.get(c)!;
      const ok = (autor === 'todos' || c.dataset.autor === autor) && palavras.every((p) => titulo.includes(p));
      c.hidden = !ok;
      if (ok) visiveis++;
    }
    vazio.hidden = visiveis > 0;
    const filtrando = palavras.length > 0 || autor !== 'todos';
    contagem.textContent = !filtrando ? ''
      : visiveis === 0 ? 'Nenhum artigo encontrado.'
      : visiveis === 1 ? '1 artigo encontrado.'
      : `${visiveis} artigos encontrados.`;
    contagem.classList.toggle('visualmente-oculto', visiveis === 0);

    const u = new URL(location.href);
    if (campo.value.trim()) u.searchParams.set('q', campo.value.trim()); else u.searchParams.delete('q');
    if (autor !== 'todos') u.searchParams.set('autor', autor); else u.searchParams.delete('autor');
    history.replaceState(history.state, '', u);
  };

  // Evento sem o texto digitado (pode conter dado pessoal): só se houve busca e qual autor.
  let tempo: number | undefined;
  const registrar = () => {
    clearTimeout(tempo);
    tempo = window.setTimeout(() => enviarEvento('article_search', {
      has_text: campo.value.trim() ? 'sim' : 'nao',
      author_id: selAutor.value,
    }), 1200);
  };

  campo.addEventListener('input', () => { aplicar(); registrar(); });
  selAutor.addEventListener('change', () => { aplicar(); registrar(); });
  raiz.querySelectorAll<HTMLButtonElement>('[data-limpar]').forEach((b) =>
    b.addEventListener('click', () => {
      campo.value = '';
      selAutor.value = 'todos';
      aplicar();
      campo.focus();
    }));

  aplicar();
}
