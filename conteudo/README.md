# Textos das páginas e componentes

Redigidos em 2 de novembro de 2026, conforme o escopo do item 1 da lista de pendências. Esta entrega reúne a redação de marca e conversão para as cinco páginas de serviço e seus componentes.

| Página ou componente | Arquivo | Conteúdo |
|---|---|---|
| Home | [home.md](home.md) | Botão para a busca por cidade ou online, psicólogos com contato direto, passos para marcar, artigos e FAQ |
| Sobre Nós | [sobre.md](sobre.md) | Intenção do projeto, preferência, vínculo, ACP e autonomia |
| Vitória–ES | [vitoria-es.md](vitoria-es.md) | Apresentação de Bernardo, endereço, convites de contato e redes |
| São Paulo–SP | [sao-paulo-sp.md](sao-paulo-sp.md) | Apresentação de Raphael e convites de contato, redes e localização |
| Aracaju–SE | [aracaju-se.md](aracaju-se.md) | Apresentação de Klécio e convites de contato, redes e localização |
| Campo Grande–MS | [campo-grande-ms.md](campo-grande-ms.md) | Apresentação de Leandro e convites de contato, redes e localização |
| Atendimento Remoto | [atendimento-remoto.md](atendimento-remoto.md) | Apresentação nacional, filtros por localização e serviço, escolha e início do atendimento |
| Cards | [cards-profissionais.md](componentes/cards-profissionais.md) | Descrições, chamadas e microtextos dos estados da listagem |
| Rodapé | [rodape.md](componentes/rodape.md) | Apresentação da rede, contato, aviso de emergência e links exigidos |

## Como usar os arquivos

O texto após os metadados é a copy de cada página. Chamadas em negrito como **“Mandar mensagem para Bernardo”** e **“Entrar em contato”** são os rótulos dos botões na posição indicada; não devem ser convertidas em parágrafos soltos na construção.

Os comentários ocultos localizam componentes e vínculos de dados. Não fazem parte do texto público. Os metadados também são internos e não devem aparecer na página.

Os destinos e as mensagens continuam em `data/contatos.json`. A redação não altera a regra de São Paulo: CTA do perfil e do card para Raphael; flutuante local para Bernardo. A página Atendimento Remoto continua sem flutuante. O rodapé é compartilhado por todas as páginas, inclusive os artigos.

Os textos dos estados da listagem, ao final do arquivo de cards, aparecem apenas quando o estado correspondente é acionado.

## Dados profissionais e fontes

A formação, o CRP e o endereço usados para Bernardo foram conferidos em seu [site profissional](https://psicologobernardo.com.br/). O contato geral e o vínculo institucional foram conferidos no [site da Arranjos](https://arranjospsicologia.com.br/). A explicação breve sobre ACP foi apoiada na [apresentação da abordagem pela BACP](https://www.bacp.co.uk/about-therapy/types-of-therapy/person-centred-counselling/).

Para Raphael, a redação usa os dados confirmados pelo usuário: nome de apresentação, cidade, modalidades e ACP. Nome completo, CRP, endereço, número e redes entram como dados do cadastro, sem inventar biografia ou substituir seu contato pelo de outro profissional. A nota geral de formação e experiência segue a informação fornecida pelo usuário sobre o conjunto dos profissionais, sem atribuir uma quantidade exata de anos.

Na publicação, os componentes de identificação devem mostrar nome completo e CRP de cada profissional, mesmo onde a copy usa o nome de apresentação. Os comentários que apontam ao cadastro não devem resultar em dados faltantes na versão publicada.

A redação desta etapa está concluída. Permanecem separadas as tarefas de consolidar os dados e fotos, revisar os artigos, produzir o quarto artigo, implementar o site e preparar a política de privacidade.
