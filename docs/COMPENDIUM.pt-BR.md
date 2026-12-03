---
title: Statblock Forge — Compendium
aliases:
  - Compêndio do Statblock Forge
  - Biblioteca de Collections
  - Compendium do Forge
tags:
  - statblock-forge
  - documentação
  - compendium
  - collections
forge-version: 0.9.7
---

# Compendium

O **Compendium** é uma biblioteca reutilizável de conteúdo vinculada a Fields da categoria **Collections** de um Template. Ele permite cadastrar habilidades, itens de lista, pares de valores e grupos de magias uma única vez e inserir cópias desses conteúdos em statblocks criados a partir do Template.

O Compendium pertence ao Template e ao Field que o possui. Ele não é uma biblioteca global do Vault, não é uma lista compartilhada automaticamente entre Templates e não sincroniza alterações feitas em uma ficha de volta para a biblioteca.

## 1. Para que serve

Use o Compendium quando vários statblocks precisarem reutilizar entradas com a mesma estrutura. Exemplos:

- Habilidades, ações, traços, reações e talentos em Fields `entries`.
- Opções reutilizáveis em Fields `list`.
- Ataques, perícias, defesas ou bônus em Fields `pairs`.
- Grupos de magias, poderes ou capacidades em Fields `spells`.

O fluxo normal é:

1. Configure um Field compatível no Template.
2. Abra a aba **Compendium** do Template Editor.
3. Cadastre e organize os conteúdos da biblioteca.
4. Salve o Template como `.forgetemplate`.
5. Abra um statblock criado com esse Template e entre em modo de edição.
6. Use o botão **Compendium** do Field para inserir uma cópia do conteúdo desejado.
7. Edite a cópia na ficha sem alterar o item original da biblioteca.

O Compendium é especialmente útil quando a mesma estrutura aparece em criaturas, personagens, equipamentos ou fichas de NPCs diferentes.

## 2. Fields compatíveis

O Compendium só é habilitado para Fields da categoria **Collections** cujo tipo nativo esteja entre os quatro tipos abaixo.

| Tipo do Field | Conteúdo de cada item | Exemplo de uso |
|---|---|---|
| `entries` | Uma entrada estruturada, normalmente uma habilidade com nome, descrição e Ability Parts. | Ações, traços, talentos, reações e habilidades especiais. |
| `list` | Um valor de texto por item. | Idiomas, resistências, proficiências, equipamentos ou etiquetas. |
| `pairs` | Um par nome/valor; o valor precisa ser numérico ou uma fórmula de dados reconhecida. | Ataques, bônus, perícias, CDs e dano. |
| `spells` | Um ou mais grupos no formato de Groups compatível com Atlas. | Magias organizadas por círculo, uso, categoria ou frequência. |

Fields de outras categorias — como `number`, `rating`, `dice`, `checkboxes`, `choice`, `text`, `markdown`, `image` e `counters` — não possuem uma biblioteca Compendium própria.

> [!important] O tipo precisa corresponder
> A biblioteca registra o tipo do Field (`fieldType`). Um item `entries` não pode ser inserido em um Field `list`, por exemplo. Para compartilhar uma biblioteca entre Fields, os dois precisam ter exatamente o mesmo tipo nativo.

## 3. Onde os dados ficam armazenados

O Compendium é metadado do Forge armazenado no layout do Template. Cada Field recebe uma identidade estável (`fieldId`) separada de sua `key` editável e de seu `label` visível.

No arquivo `.forgetemplate`, esses dados ficam dentro do objeto `statblockForge.layout`:

- `fieldIds`: associa a `key` atual de cada Field a um ID estável.
- `compendiumByFieldId`: armazena os itens da biblioteca, indexados pelo ID estável do Field proprietário.
- `compendiumSourceByFieldId`: registra Fields que usam a biblioteca pertencente a outro Field.

Exemplo estrutural simplificado:

```json
{
  "statblockForge": {
    "format": "statblock-forge-metadata",
    "version": 1,
    "layout": {
      "format": "statblock-forge-layout",
      "version": 1,
      "templateId": "example-template-id",
      "fieldIds": {
        "abilities": "field_abilities_001"
      },
      "compendiumByFieldId": {
        "field_abilities_001": [
          {
            "id": "fid_0123456789abcdef0123",
            "name": "Second Wind",
            "fieldType": "entries",
            "category": "Features",
            "value": {
              "name": "Second Wind",
              "desc": "Recover a small amount of stamina."
            }
          }
        ]
      },
      "compendiumSourceByFieldId": {}
    }
  }
}
```

O exemplo não é um arquivo completo; ele mostra somente os campos relevantes para o Compendium. O restante do Template e do layout foi omitido.

### 3.1 Identidade estável do Field

A biblioteca não é indexada pelo texto do rótulo. Ela usa o ID estável do Field. Por isso:

- Alterar o `label` não muda a biblioteca.
- Renomear a `key` no editor do Field preserva o ID e mantém a biblioteca ligada ao Field.
- Dois Fields com o mesmo `label` ainda podem ter bibliotecas independentes.
- Duplicar um Field não deve ser entendido como compartilhar sua biblioteca automaticamente; o compartilhamento precisa ser configurado na aba Compendium.

Não edite manualmente `fieldIds`, `compendiumByFieldId` ou `compendiumSourceByFieldId` sem compreender as referências entre eles. Um ID removido ou uma referência incompatível pode fazer a biblioteca deixar de aparecer para o Field.

### 3.2 `.forgetemplate` e Templates nativos do Atlas

A forma recomendada de preservar o Compendium é salvar o Template como arquivo Forge `.forgetemplate`. O formato incorpora os metadados Forge junto da estrutura nativa do Template.

Um `.atlastemplate` é um formato nativo do Atlas e não transforma o Compendium em uma biblioteca nativa do Atlas. O Forge pode importar um Template Atlas e criar uma cópia Forge; os recursos exclusivos do Forge, incluindo o Compendium, pertencem à cópia e aos metadados Forge. O espelho nativo publicado para compatibilidade com Atlas Roles não torna a biblioteca Compendium disponível no editor nativo do Atlas.

## 4. Abrir a aba Compendium

1. Abra o Template no **Template Editor**.
2. Na navegação lateral, selecione **Compendium**.
3. Use o seletor **Field** para escolher o Field `entries`, `list`, `pairs` ou `spells` que deseja administrar.
4. A lista mostra os itens da biblioteca efetiva daquele Field.

Se nenhum Field compatível existir, a aba informa que é necessário adicionar um Field da categoria **Collections**.

Cada Field tem uma biblioteca própria por padrão. O seletor de Field não muda o tipo nem a configuração do Field; apenas escolhe qual biblioteca será exibida e editada.

## 5. Criar e organizar itens

Clique em **Novo** para abrir o formulário. Todos os itens precisam de um **Nome** de biblioteca e aceitam uma **Categoria** opcional. Para alguns tipos, o formulário pode sugerir/preencher o nome a partir do próprio conteúdo.

### 5.1 Nome

O nome identifica o item na biblioteca e aparece como título no cartão do Compendium e no seletor do statblock.

- O nome não pode ficar vazio.
- O nome é uma identificação de biblioteca, não necessariamente o texto que será inserido no Field.
- Em `list`, se o nome ficar vazio, o texto do próprio item é usado como nome.
- Em `pairs`, se o nome ficar vazio, o rótulo do par é usado como nome.
- Em `spells`, se o nome ficar vazio, o Forge tenta usar o cabeçalho ou o primeiro valor como nome.

Não há uma exigência de que todos os nomes da biblioteca sejam únicos; use nomes claros para facilitar a pesquisa.

### 5.2 Categoria

A categoria é um rótulo opcional de organização da biblioteca. Exemplos: `Actions`, `Traits`, `Reactions`, `Weapons`, `Defenses`, `Level 1`.

- A categoria pertence ao item do Compendium, não ao Field nem ao conteúdo inserido.
- Categorias existentes aparecem como sugestões no formulário.
- Também é possível digitar uma categoria nova.
- A lista agrupa os itens por categoria em ordem alfabética.
- Itens sem categoria aparecem no grupo **Sem categoria**.
- A categoria não é inserida no valor do Field.
- Cada biblioteca tem suas próprias categorias; elas não são globais nem sincronizadas entre bibliotecas independentes.

### 5.3 Pesquisar e filtrar

A lista do editor permite pesquisar por texto e filtrar por categoria.

A pesquisa considera:

- Nome do item.
- Categoria.
- Resumo legível do conteúdo, de acordo com o tipo do Field.
- Representação JSON do valor armazenado, como fallback de pesquisa.

A pesquisa não diferencia maiúsculas de minúsculas e procura correspondências de texto. O filtro de categoria permite mostrar todas, uma categoria específica ou **Sem categoria**.

A pesquisa e o filtro afetam somente a visualização da lista; não alteram nem removem itens.

## 6. Formatos por tipo de Field

Os formulários são específicos para manter o conteúdo no formato nativo esperado pelo Field.

### 6.1 Entries — habilidades e entradas estruturadas

Um item `entries` é uma entrada de habilidade. O formulário oferece:

- **Nome** da habilidade.
- **Descrição**.
- Campos para cada **Ability Part** configurada no Field.

As chaves do nome e da descrição são configuráveis no formato do Field. Quando não há personalização, o Forge usa `name` e `desc`.

As Ability Parts são definidas na configuração do Field `entries` e podem ter os tipos suportados pelo editor de Parts, como `text`, `number`, `dice`, `list`, `tags`, `choice` e `counter`. O formulário do Compendium exibe os controles de acordo com as Parts configuradas.

| Ability Part | Como o conteúdo é salvo |
|---|---|
| `text` | Texto. |
| `number` | Número quando o texto inteiro é numérico; caso contrário, mantém o texto digitado. |
| `dice` | Texto da fórmula de dados, para que o renderer do Field possa interpretá-la. |
| `list` | Lista separada por vírgulas ou quebras de linha, respeitando separadores dentro de parênteses, colchetes ou chaves. |
| `tags` | Lista de tags separadas por vírgulas, cada uma exibida como uma tag independente. |
| `choice` | Texto escolhido/digitado; as opções permitidas vêm da configuração da Part. |
| `counter` | Marcas booleanas e máximo da linha. O máximo pode ser individual por entrada. |

O cartão de uma habilidade no Compendium apresenta uma prévia somente de leitura com nome, descrição e Parts. Counters são apresentados como marcas e contagem.

Exemplo simplificado do valor de uma habilidade:

```json
{
  "name": "Second Wind",
  "desc": "Recover stamina during a short rest.",
  "uses": [false, false, false],
  "range": "Self"
}
```

`uses` e `range` são exemplos de chaves de Parts; no seu Template, use as keys que realmente foram configuradas. Não copie esse exemplo se as Parts do Field tiverem outros nomes ou tipos.

### 6.2 List — itens de texto

Cada item da biblioteca armazena um único texto. O formulário pede o texto do item; o nome da biblioteca é opcional, pois pode ser preenchido automaticamente com o próprio texto.

Exemplos:

- `Darkvision 60 ft.`
- `Resistance to fire`
- `Thieves' tools`

Ao inserir, o texto é acrescentado à lista atual do Field. Os valores atuais são preservados. A inserção não substitui toda a lista.

### 6.3 Pairs — rótulo e valor

Cada item é um par com um rótulo e um valor. O rótulo identifica a linha; o valor aceita:

- Número, como `+5`, `12` ou `-2`.
- Fórmula de dados reconhecida pelo parser, como `2d8+3`.

Exemplos:

| Nome | Valor |
|---|---:|
| Perception | `+5` |
| Claw | `2d6+3` |
| Difficulty | `15` |

O valor numérico é armazenado como número. Fórmulas válidas permanecem como texto de fórmula para que a apresentação nativa possa reconhecê-las como rolagens. Texto arbitrário que não seja número nem fórmula válida é rejeitado.

Ao inserir, o Forge acrescenta um novo par ao valor atual. Não substitui os pares já existentes.

### 6.4 Spells — grupos compatíveis com Atlas

O editor organiza o conteúdo em **grupos**, e cada grupo contém linhas de **Categoria / uso** e **Valores**.

- **Nome do grupo** é opcional. Exemplo: `Arcane spells`.
- Cada linha possui um rótulo, como `At will`, `3/day`, `1/day`, `Recharge 5–6`, `Circle 2` ou `Passive`.
- O campo **Valores** aceita uma lista separada por vírgulas.
- É possível adicionar/remover grupos e linhas.
- Linhas sem valores são ignoradas ao salvar.
- Um rótulo de linha vazio recebe o padrão `Geral` em português ou `General` em inglês.

O Forge serializa o conteúdo no formato de Groups compatível com Atlas: cabeçalhos de grupo como strings terminadas em `:` e linhas como objetos de uma única chave.

Exemplo simplificado:

```json
[
  "Arcane spells:",
  { "At will": "Light, Mage Hand" },
  { "3/day": "Shield, Misty Step" },
  "Special abilities:",
  { "Recharge 5–6": "Arcane Burst" }
]
```

O **Nome** do item Compendium é usado para localizar e identificar o pacote na biblioteca; os grupos e linhas acima são o conteúdo efetivamente inserido no Field.

## 7. Compartilhar uma biblioteca entre Fields

O Compendium pode ser compartilhado entre dois ou mais Fields compatíveis do mesmo Template.

1. Abra a aba **Compendium**.
2. Selecione o Field que deverá reutilizar a biblioteca.
3. Em **Origem do Compendium**, escolha outro Field compatível.
4. A biblioteca exibida passa a ser a do Field de origem.

A lista de origens mostra somente Fields da categoria Collections que tenham exatamente o mesmo tipo nativo do Field selecionado. Por exemplo:

- `entries` pode compartilhar com `entries`.
- `list` pode compartilhar com `list`.
- `pairs` pode compartilhar com `pairs`.
- `spells` pode compartilhar com `spells`.
- `entries` não pode compartilhar com `list`, `pairs` ou `spells`.

### 7.1 O que significa compartilhar

O Field vinculado não recebe uma cópia da biblioteca. Ele passa a usar a biblioteca efetiva do Field de origem.

Consequências:

- Adicionar um item por qualquer Field vinculado adiciona à mesma biblioteca.
- Editar um item altera a versão compartilhada.
- Excluir um item remove-o da biblioteca compartilhada.
- Os demais Fields vinculados veem as alterações quando consultam a biblioteca.
- As categorias também são compartilhadas, pois pertencem aos itens da biblioteca.

O vínculo é resolvido até a biblioteca proprietária efetiva. Se um Field já compartilha uma biblioteca, outro Field pode usar essa mesma biblioteca sem criar uma cadeia independente. Referências circulares são rejeitadas/descartadas durante a normalização.

Escolher **Compendium próprio** remove o vínculo e volta a usar uma biblioteca independente daquele Field. Isso não copia automaticamente os itens compartilhados para a nova biblioteca própria.

> [!warning] Edições e exclusões são compartilhadas
> Se dois Fields usam a mesma biblioteca, não edite ou exclua um item supondo que a mudança afetará somente o Field atualmente selecionado. A alteração é feita na biblioteca compartilhada.

## 8. Inserir conteúdo em um statblock

O seletor aparece em Fields compatíveis quando o statblock está em um contexto editável.

1. Abra um statblock criado com o Template que contém o Compendium.
2. Entre no modo de edição permitido para esse statblock.
3. Localize o Field `entries`, `list`, `pairs` ou `spells`.
4. Clique em **Compendium**.
5. Pesquise pelo nome, categoria ou conteúdo, se necessário.
6. Clique em **Adicionar** no item desejado.

O popover inclui:

- Pesquisa de texto.
- Filtro por categoria.
- Contagem de itens.
- Grupos de categorias.
- Prévia de habilidade para Fields `entries`.
- Mensagens para biblioteca vazia ou filtro sem resultado.

O botão não aparece se o Field não puder ser editado ou se o tipo não for compatível.

### 8.1 A inserção é uma cópia

O Forge clona profundamente o valor do item antes de acrescentá-lo ao statblock. Isso protege a biblioteca: editar a cópia na ficha não altera o conteúdo armazenado no Template.

O conteúdo já presente no Field é preservado. A nova entrada é acrescentada, não mesclada automaticamente com um item existente e não substitui o Field inteiro.

### 8.2 O seletor trata Entries de forma especial

Para Fields `entries`, o Forge rastreia qual item da biblioteca originou uma cópia. Se a mesma habilidade já estiver presente sem ter sido modificada, ela fica indisponível no seletor nos Fields que compartilham aquela biblioteca. Essa verificação é feita em todos os Fields vinculados à mesma biblioteca.

Isso evita inserir a mesma habilidade várias vezes por engano em diferentes abas ou Fields que representam uma única coleção lógica.

- Remover a cópia do statblock torna o item disponível novamente.
- Editar a cópia faz com que ela se torne uma habilidade personalizada daquele statblock; o vínculo com o item de origem é liberado e o item da biblioteca pode ser inserido novamente.
- A cópia continua sendo independente da biblioteca, mesmo depois de editada.

O rastreamento de Entries é um recurso de disponibilidade do seletor, não uma sincronização em tempo real.

Para `list`, `pairs` e `spells`, o seletor não aplica a mesma regra de item único usado. Esses tipos podem permitir inserir o mesmo item mais de uma vez, conforme o caso de uso.

### 8.3 Conteúdo personalizado

Itens adicionados diretamente à ficha não entram automaticamente no Compendium.

- `list`, `pairs` e `spells` apresentam a ação **Personalizado** para abrir o editor do Field e incluir conteúdo exclusivo daquela ficha.
- `entries` usa o editor de habilidades/entradas do próprio Field para criar uma habilidade local.

Para cadastrar algo reutilizável em outros statblocks, abra o Template Editor e adicione-o na aba **Compendium**.

## 9. Editar e excluir itens da biblioteca

Na aba Compendium do Template Editor, cada cartão tem ações **Editar** e **Excluir**.

### Editar

1. Selecione o Field proprietário da biblioteca ou um Field vinculado a ela.
2. Clique em **Editar** no item.
3. Altere o nome, a categoria e os valores específicos daquele tipo.
4. Clique em **Salvar conteúdo**.

O ID do item é preservado durante a edição. Isso mantém a identidade do item para o rastreamento de Entries.

**Itens já copiados para statblocks não são atualizados automaticamente.** A edição muda a biblioteca para inserções futuras. Cada statblock continua com seu próprio conteúdo copiado.

### Excluir

1. Clique em **Excluir**.
2. Confirme a operação.

A exclusão remove o item da biblioteca efetiva. Não remove as cópias que já foram inseridas em statblocks. Uma cópia já presente continua existindo como conteúdo local.

> [!warning] Faça backup antes de alterações grandes
> Excluir ou modificar itens em uma biblioteca compartilhada afeta todos os Fields que usam aquela biblioteca para inserções futuras. Faça uma cópia do `.forgetemplate` antes de operações em lote.

## 10. O que acontece quando um Field é renomeado, removido ou muda de tipo

### Renomear a key

A identidade estável do Field é mantida pelo editor. A biblioteca continua ligada ao Field mesmo se sua `key` for alterada.

### Alterar o label

O `label` é apenas texto de apresentação. Alterá-lo não cria uma biblioteca nova nem altera o ID do Compendium.

### Remover o Field

A biblioteca pertencente ao Field removido também é removida do layout. Os vínculos apontados diretamente para aquele Field são limpos. Antes de excluir um Field que possui uma biblioteca compartilhada, verifique os outros Fields e faça backup do Template.

### Alterar o tipo

Os itens armazenados carregam o `fieldType` original. O seletor de biblioteca só mostra itens cujo tipo corresponde ao tipo atual do Field. Um vínculo de compartilhamento também precisa continuar entre Fields do mesmo tipo. Não use uma alteração de tipo como método de conversão de uma biblioteca; crie ou configure um Field compatível e revise o conteúdo.

## 11. Relação com outros recursos

| Recurso | Relação com o Compendium |
|---|---|
| **Category Collections** | Define os tipos de Field que podem possuir biblioteca. |
| **Entries** | Usa o Compendium para habilidades estruturadas e Ability Parts. |
| **Ability Parts** | Define os campos que o formulário de Entries exibe e salva. |
| **Counters dentro de Entries** | Os estados e máximos configurados para a habilidade são parte do valor copiado. |
| **Inline editing** | Permite editar a cópia no statblock; a edição de uma Entry libera o vínculo com o item de biblioteca. |
| **Template `.forgetemplate`** | Armazena a biblioteca e os vínculos de origem nos metadados Forge. |
| **Atlas native mirror** | Mantém compatibilidade de Template/Role, mas não expõe a biblioteca Forge como uma função nativa do Atlas. |

O Compendium não substitui `lookups` do Template. `lookups` são tabelas de substituição de texto para Patterns; o Compendium é uma biblioteca de itens completos inseridos em Fields Collection.

## 12. Diagnóstico e solução de problemas

| Sintoma | Causa provável | O que verificar |
|---|---|---|
| A aba Compendium informa que não há Fields | O Template não possui `entries`, `list`, `pairs` ou `spells`. | Crie um Field da categoria **Collections** com um desses tipos. |
| A biblioteca aparece vazia | O Field ainda não tem itens, o ID está ausente/incompatível ou está vinculado a outra biblioteca vazia. | Confira o Field selecionado e **Origem do Compendium**. Adicione um item ou selecione **Compendium próprio**. |
| Um Field não aparece como origem possível | Os dois Fields não têm o mesmo tipo nativo ou o Field não é Collections. | Use dois Fields do mesmo tipo (`entries`, `list`, `pairs` ou `spells`). |
| Um item não pode ser salvo | Nome vazio ou valor específico inválido. | Preencha o nome e confira o formato do valor de acordo com o tipo. |
| Pairs rejeita o valor | O valor não é número nem fórmula de dados reconhecida. | Use `+5`, `-2`, `12` ou uma fórmula como `2d8+3`. |
| Spells não exibe uma linha | A linha está vazia ou não tem valores. | Preencha **Valores**. Linhas sem valores são descartadas ao salvar. |
| O botão Compendium não aparece | O Field é incompatível ou o statblock está somente em leitura. | Confirme o tipo Collection e as permissões de edição. |
| Um item Entries não aparece no seletor | A habilidade já está presente em um Field vinculado à mesma biblioteca. | Edite ou remova a cópia existente; editar a cópia a desvincula da origem. |
| Uma cópia não mudou depois de editar a biblioteca | O Compendium insere cópias independentes. | Remova a cópia antiga e insira o item atualizado, ou atualize o conteúdo local manualmente. |
| Alterar item afeta outra Collection | Os Fields usam a mesma biblioteca compartilhada. | Confira **Origem do Compendium**; escolha **Compendium próprio** para separar a biblioteca. |
| Biblioteca desapareceu após excluir Field | A biblioteca pertencia ao Field removido. | Restaure o Template a partir do backup; a exclusão do Field remove sua biblioteca proprietária. |
| Biblioteca não aparece no Atlas nativo | O Compendium é metadado exclusivo do Forge. | Abra/salve a cópia `.forgetemplate` no Forge; o espelho `.atlastemplate` não disponibiliza esse recurso nativamente. |

## 13. Boas práticas

- Configure primeiro o Field e suas Parts; depois cadastre as entradas.
- Use nomes curtos, descritivos e consistentes.
- Use categorias para separar ações, traços, reações, equipamentos ou níveis.
- Compartilhe uma biblioteca somente quando os Fields realmente representarem o mesmo catálogo.
- Não compartilhe Fields com formatos diferentes.
- Lembre-se de que edição/exclusão em uma biblioteca compartilhada afeta todos os Fields vinculados.
- Trate itens inseridos como cópias locais; atualizações do Compendium não atualizam fichas antigas.
- Use **Personalizado** para exceções específicas de uma ficha e **Compendium** para conteúdo reutilizável.
- Faça backup do `.forgetemplate` antes de excluir Fields ou reorganizar bibliotecas.
- Para Entries, verifique se uma habilidade já existe em uma aba vinculada antes de tentar inseri-la novamente.

## Referências relacionadas

- [[05 - Fields]] — tipos de Fields e categoria Collections.
- [[06 - Criar e preencher statblocks]] — edição de Values por statblock.
- [[04 - Criar e editar templates]] — criação, salvamento e cópia de Templates.
- [[26 - Checkboxes e referências booleanas]] — campos de escolha que podem complementar habilidades.
- [[28 - Counters]] — Counters de Fields e recursos; Counters em Ability Parts têm configuração por entrada.
- [[36 - Compendium]] — esta referência.
