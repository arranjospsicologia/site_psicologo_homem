/**
 * Busca de profissionais por modalidade, cidade e serviço (lógica E), contagem acessível, estado sem resultados
 * e ordem aleatória por visita (sessionStorage, sem cookie).
 * Aceita ?modalidade=...&cidade=...&servico=... e mantém a URL em dia para compartilhar.
 */
import { enviarEvento } from './analytics';

const CHAVE_ORDEM = 'ph-ordem-profissionais';

function embaralhar<T>(lista: T[]): T[] {
  const a = lista.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function ordemDaVisita(ids: string[]): string[] {
  try {
    const salva = JSON.parse(sessionStorage.getItem(CHAVE_ORDEM) ?? 'null') as string[] | null;
    // Reaproveita o sorteio se ele cobrir exatamente os mesmos profissionais.
    if (salva && salva.length === ids.length && ids.every((id) => salva.includes(id))) return salva;
  } catch { /* armazenamento indisponível */ }
  const nova = embaralhar(ids);
  try { sessionStorage.setItem(CHAVE_ORDEM, JSON.stringify(nova)); } catch { /* ignora */ }
  return nova;
}

/** "psicoterapia-casais:online,presencial grupos:online" → serviço e modalidade na mesma oferta. */
function temOferta(ofertas: string, servico: string, modalidade: string): boolean {
  return ofertas.split(' ').some((oferta) => {
    const [id, modalidades = ''] = oferta.split(':');
    return (servico === 'todos' || id === servico) && (modalidade === 'todos' || modalidades.split(',').includes(modalidade));
  });
}

export function iniciarLista(): void {
  const raiz = document.querySelector<HTMLElement>('[data-lista]');
  if (!raiz) return;
  const form = raiz.querySelector<HTMLFormElement>('[data-filtros]')!;
  const selModalidade = raiz.querySelector<HTMLSelectElement>('[data-filtro="modalidade"]')!;
  const selLocal = raiz.querySelector<HTMLSelectElement>('[data-filtro="localizacao"]')!;
  const selServico = raiz.querySelector<HTMLSelectElement>('[data-filtro="servico"]')!;
  const filtros = [['modalidade', selModalidade], ['cidade', selLocal], ['servico', selServico]] as const;
  const lista = raiz.querySelector<HTMLElement>('[data-cards]')!;
  const contagem = raiz.querySelector<HTMLElement>('[data-contagem]')!;
  const vazio = raiz.querySelector<HTMLElement>('[data-vazio]')!;
  const cards = [...raiz.querySelectorAll<HTMLElement>('[data-card]')];

  // Ordem aleatória da visita.
  const porId = new Map(cards.map((c) => [c.dataset.id!, c]));
  for (const id of ordemDaVisita([...porId.keys()])) lista.appendChild(porId.get(id)!);

  form.hidden = false;
  const params = new URLSearchParams(location.search);
  for (const [nome, sel] of filtros) {
    const valor = params.get(nome);
    if (valor && [...sel.options].some((o) => o.value === valor)) sel.value = valor;
  }
  const tUm = contagem.dataset.textoUm ?? '1 profissional encontrado.';
  const tVarios = contagem.dataset.textoVarios ?? '{quantidade} profissionais encontrados.';

  const aplicar = (anunciar: boolean) => {
    const local = selLocal.value;
    const servico = selServico.value;
    const modalidade = selModalidade.value;
    let visiveis = 0;
    for (const c of cards) {
      const okLocal = local === 'todos' || c.dataset.localizacao === local;
      const mostrar = okLocal && temOferta(c.dataset.ofertas ?? '', servico, modalidade);
      c.hidden = !mostrar;
      if (mostrar) visiveis++;
    }
    vazio.hidden = visiveis > 0;
    const texto = visiveis === 0 ? '' : visiveis === 1 ? tUm : tVarios.replace('{quantidade}', String(visiveis));
    // Sem resultado: o aviso do estado vazio é anunciado pela própria região de status.
    contagem.textContent = visiveis === 0 ? (vazio.querySelector('p')?.textContent ?? '') : texto;
    contagem.classList.toggle('visualmente-oculto', visiveis === 0);
    if (!anunciar) contagem.setAttribute('data-inicial', '');
  };

  const atualizarUrl = () => {
    const u = new URL(location.href);
    for (const [nome, sel] of filtros) {
      if (sel.value === 'todos') u.searchParams.delete(nome);
      else u.searchParams.set(nome, sel.value);
    }
    history.replaceState(history.state, '', u);
  };
  const registrar = () => enviarEvento('professional_filter_change', {
    modality_id: selModalidade.value, region_id: selLocal.value, service_id: selServico.value,
  });

  const aoMudar = () => {
    aplicar(true);
    atualizarUrl();
    registrar();
  };
  for (const [, sel] of filtros) sel.addEventListener('change', aoMudar);

  raiz.querySelectorAll<HTMLButtonElement>('[data-limpar]').forEach((b) =>
    b.addEventListener('click', () => {
      const mudou = filtros.some(([, sel]) => sel.value !== 'todos');
      for (const [, sel] of filtros) sel.value = 'todos';
      aplicar(true);
      atualizarUrl();
      if (mudou) registrar();
      selModalidade.focus();
    }));

  aplicar(false);
  // Quem já chega com a escolha feita (?modalidade=...#psicologos) vai direto aos cards;
  // os filtros só aparecem agora e empurrariam a lista para baixo.
  if (location.hash === '#psicologos') contagem.scrollIntoView();
}
