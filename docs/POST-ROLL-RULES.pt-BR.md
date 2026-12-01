---
title: Statblock Forge — Regras Post-Roll
aliases:
  - Post-Roll Rules
  - Regras pós-rolagem
  - Dice Post-Roll
tags:
  - statblock-forge
  - documentação/rolagens
  - documentação/recursos-avançados
part: 5
versao-forge: 0.8.1
---

# Regras Post-Roll

As **Post-Roll Rules** são um sistema de processamento aplicado ao resultado de um **Dice Field** depois que a fórmula de dados já foi resolvida e rolada. Elas permitem contar sucessos, subtrair falhas, localizar pares e combinações, detectar sequências, classificar resultados individuais, aplicar modificadores e criar subconjuntos reutilizáveis de dados.

> [!important] O que Post-Roll não faz
> Post-Roll não altera a fórmula original, não rola dados novamente e não modifica automaticamente os Values de Fields da ficha. Ele interpreta o resultado já produzido. A única alteração persistente direta feita por uma regra é na configuração do Template quando você edita e salva as regras; os resultados de uma rolagem são dados daquela rolagem.

## 1. Onde configurar

1. Abra o Template no editor do Statblock Forge.
2. Abra a definição do Field do tipo **Dice** que deverá processar o resultado.
3. Localize a seção **Post-Roll Rules**.
4. Adicione uma ou mais regras, configure seus parâmetros e, quando necessário, crie grupos nomeados.
5. Salve o Template e teste a rolagem em um statblock criado a partir dele.

As regras pertencem ao **Dice Field**, não ao bloco visual que o apresenta. Dois Dice Fields do mesmo Template podem ter regras completamente diferentes. Uma rolagem feita por outro Dice Field não herda as regras deste Field.

As regras e grupos são armazenados diretamente na definição do Field:

```json
{
  "key": "attack_roll",
  "label": "Attack",
  "type": "dice",
  "diceFormula": "2d10",
  "postRollGroups": [],
  "postRollRules": []
}
```

`key` identifica o Field dentro do Template. `label` é o texto exibido na interface. Os IDs internos das regras e dos grupos são outra coisa: são identificadores estáveis usados nas dependências e expressões.

## 2. Modelo mental: um pipeline ordenado

O Forge avalia as regras de cima para baixo. Cada regra recebe os dados que continuam disponíveis naquele ponto, calcula seu próprio resultado e disponibiliza esse resultado para as regras seguintes.

```text
Fórmula do Dice Field
        ↓
Resultado original da rolagem
        ↓
Remoção de dados inelegíveis
        ↓
Regra 1 ── resultado, seleção, grupos e rastros
        ↓       └── pode consumir dados
Regra 2 ── pode consultar a Regra 1
        ↓       └── pode consumir dados
Regra 3 ── pode consultar as Regras 1 e 2
        ↓
Modificadores de resultados anteriores
        ↓
Total líquido e apresentação
```

### 2.1 Dados elegíveis

Antes da primeira regra, o Forge considera elegíveis os dados que:

- possuem um valor numérico finito;
- não foram marcados como rerrolados (`rerolled`);
- não foram descartados (`dropped`);
- não são dados negativos (`negative`).

Dados inelegíveis não entram no pipeline normal de Post-Roll. Os índices internos continuam apontando para a posição original do dado na rolagem completa. Por isso, os índices podem ter lacunas quando alguns dados foram descartados ou rerrolados.

### 2.2 Ordem das regras e dependências

A ordem do array `postRollRules` é significativa:

- Uma regra pode consultar somente regras que aparecem **antes** dela.
- Uma regra não pode consultar uma regra posterior nem a si própria.
- Um `result-modifier` só pode apontar para uma regra anterior que não seja outro `result-modifier`.
- As referências são feitas pelo **ID da regra**, nunca pelo nome ou pela posição visual.

Use os controles de copiar ID do editor para inserir a referência correta. Renomear o nome de exibição de um grupo não quebra uma expressão que referencia seu ID. Alterar o ID, porém, exige atualizar todas as referências.

### 2.3 Consumo de dados (`Consume dice`)

Uma regra que tenha **Consume dice** ativado remove os dados que ela selecionou do conjunto disponível antes da próxima regra.

- Desativado: a regra calcula seu resultado, mas os dados continuam disponíveis.
- Ativado: os dados selecionados são retirados do pipeline e não poderão ser selecionados por regras posteriores.

O consumo é global ao pipeline, não apenas ao grupo. Se um dado for consumido, ele deixa de estar disponível para qualquer grupo ou regra posterior, mesmo se pertencer a vários grupos.

> [!warning] Consumo altera o que as regras seguintes conseguem ver
> Se uma regra de sucessos consumir todos os dados que atingiram um limiar, uma regra posterior de críticos, pares ou sequências não poderá analisar esses mesmos dados. Para regras puramente analíticas ou visuais, normalmente deixe **Consume dice** desativado.

### 2.4 Como o total é calculado

Cada regra produz um valor numérico `successes`. Regras de contagem e agrupamento normalmente somam valores positivos; regras de cancelamento e classificação podem produzir penalidades. O total intermediário é a soma assinada dos resultados. O total exibido como sucessos é limitado a zero no final:

```text
netSuccesses = soma dos resultados das regras
successes    = max(0, netSuccesses)
```

Portanto, o total líquido pode ser negativo, mas o total final de sucessos não fica abaixo de zero. Um `result-modifier` altera o resultado da regra-alvo; a diferença entre o valor anterior e o novo valor é registrada na etapa do modificador.

## 3. Controles comuns das regras

Nem todos os tipos de regra exibem todos os controles, mas os campos abaixo são compartilhados quando fazem sentido.

| Controle | Significado |
|---|---|
| **Rule ID** | Identificador técnico, único no Dice Field, usado por fórmulas, grupos e modificadores. Não é o nome que aparece no resumo. |
| **Rule type** | Mecânica executada: contagem, cancelamento, conjuntos, combinações, total, extremos, sequência, outcomes ou modificador. |
| **Consume dice** | Remove os dados selecionados do conjunto disponível para as regras seguintes. |
| **Dice group** | Restringe a regra aos membros do grupo nomeado. Sem essa configuração, a regra examina todo o conjunto disponível. |
| **Die filter** | Aplica filtros adicionais à regra. Quando também há um grupo, os filtros são combinados por interseção. |
| **Visual classification** | Define um rótulo e uma cor próprios para os dados selecionados por essa regra. Não altera o total numérico. |

O editor limita cada Dice Field a **12 regras** e **8 grupos nomeados**. IDs de regra e grupo aceitam de 1 a 40 caracteres entre letras, números, `_` e `-`. Os IDs precisam ser únicos dentro de suas respectivas coleções.

### 3.1 Filtros de dados

Filtros podem restringir os dados pela identidade do dado ou pelo resultado:

| Propriedade | Efeito |
|---|---|
| **Minimum value** | Inclui resultados maiores ou iguais ao mínimo. |
| **Maximum value** | Inclui resultados menores ou iguais ao máximo. |
| **Die sides** | Inclui dados cuja quantidade de faces (`RolledDie.max`) esteja na lista. Ex.: `6`, `8`, `10`, `20`, `100`. |
| **Die names** | Inclui dados cujo nome ou notação coincida exatamente, sem diferenciar maiúsculas/minúsculas. Ex.: `d10`. |
| **Die labels** | Inclui dados cujo label coincida exatamente, sem diferenciar maiúsculas/minúsculas. Labels são comuns em pools que distinguem categorias de dados. |

Os limites de valor são inteiros entre `-100000` e `100000`; mínimo não pode ser maior que máximo. Cada lista de faces, nomes ou labels aceita até 16 entradas únicas. Nomes e labels têm limite de 40 caracteres por entrada.

Os filtros de grupo e de regra são cumulativos. Por exemplo, se um grupo contém dados rotulados `fire` e `ice`, e a regra restringe `Die labels` a `fire`, somente os dados `fire` daquele grupo entram na regra.

## 4. Tipos de regra

### 4.1 Count successes (`success-count`) — contar sucessos

Testa cada dado contra uma condição e soma uma quantidade configurável para cada dado aprovado.

| Propriedade | Descrição |
|---|---|
| **When** | Condição aplicada ao valor de cada dado. |
| **Successes per die** | Quantidade somada por dado que satisfaz a condição. Aceita valores de `1` a `1000` ou uma entrada numérica dinâmica. |

Exemplo: um pool de d10 onde cada resultado igual ou superior a 7 vale um sucesso:

```json
{
  "id": "successes",
  "type": "success-count",
  "consumeDice": false,
  "when": { "operator": ">=", "value": 7 },
  "successesPerDie": 1
}
```

Se três dados satisfizerem a condição, a regra retorna `3`. O campo `selectedDiceIndices` contém os três dados e o `dieTrace` marca cada um como `matched` ou `not-matched`.

### 4.2 Successes and failures (`cancel-successes`) — sucessos com cancelamento de falhas

Conta sucessos e falhas separadamente e calcula um resultado líquido:

```text
(success dice × successesPerSuccess)
− (failure dice × cancelsPerFailure)
```

| Propriedade | Descrição |
|---|---|
| **Success when** | Condição para um dado entrar na contagem de sucessos. |
| **Failure when** | Condição para um dado cancelar sucessos. |
| **Successes per success** | Peso de cada sucesso. |
| **Cancels per failure** | Quantidade cancelada por cada falha. |

As duas condições são avaliadas independentemente. Um mesmo dado pode satisfazer ambas e contar dos dois lados. Nesse caso, o rastreamento individual registra `success-and-failure`. O dado físico é selecionado uma vez e, se `consumeDice` estiver ativo, é consumido uma vez.

Exemplo: cada resultado `>= 6` vale `1`; cada `1` cancela `1`:

```json
{
  "id": "success-cancel",
  "type": "cancel-successes",
  "consumeDice": false,
  "successWhen": { "operator": ">=", "value": 6 },
  "failureWhen": { "operator": "=", "value": 1 },
  "successesPerSuccess": 1,
  "cancelsPerFailure": 1
}
```

### 4.3 Matching sets (`matching-sets`) — conjuntos de resultados iguais

Agrupa dados que mostram exatamente o mesmo valor. É a regra usada para pares, trincas e conjuntos maiores.

| Propriedade | Descrição |
|---|---|
| **Dice per set (`matchSize`)** | Quantos dados iguais formam um conjunto. Inteiro de `2` a `20`. |
| **Matching face (`face`)** | Um valor específico a ser agrupado. `null` significa qualquer resultado repetido. |
| **Successes per set** | Valor somado por conjunto completo. |
| **Selection** | Ao escolher entre dados iguais, usa os primeiros ou os últimos da ordem original da rolagem. |
| **Maximum groups** | Limita quantos conjuntos completos são contabilizados. Omitido significa todos. |
| **Group order** | Decide quais conjuntos recebem prioridade quando existe um limite. |

Exemplo de pares de qualquer valor:

```json
{
  "id": "pairs",
  "type": "matching-sets",
  "consumeDice": false,
  "matchSize": 2,
  "face": null,
  "successesPerSet": 1,
  "selection": "first-rolled"
}
```

Se os resultados forem `4, 4, 4, 9, 9`, a regra encontra um par de `4` e um par de `9`; o terceiro `4` fica sem par. Os conjuntos são disjuntos: um dado não pertence a dois conjuntos criados por esta mesma regra.

`face: 10` restringe o agrupamento aos dados que mostram `10`. `face: null` considera todas as faces iguais, mesmo que venham de dados com quantidades de faces diferentes; use **Die sides** se quiser separar d6 de d10, por exemplo.

`selection` escolhe quais cópias do mesmo valor são usadas: `first-rolled` (padrão) ou `last-rolled`. `groupOrder` controla a ordem dos conjuntos completos: `first-rolled`, `last-rolled`, `highest-value` ou `lowest-value`. Se `maxGroups` for menor que o número encontrado, somente os primeiros conjuntos nessa ordem recebem pontuação e seleção.

### 4.4 Dice combinations by sum (`sum-combination`) — combinações que atingem uma soma

Procura subconjuntos **sem sobreposição** cuja soma seja exatamente o alvo. É útil quando um grupo é definido por soma, não por faces iguais ou sequência.

| Propriedade | Descrição |
|---|---|
| **Target sum** | Soma exata exigida para cada combinação. Inteiro de `1` a `100000`. |
| **Successes per group** | Valor concedido por combinação encontrada. |
| **Selection** | Objetivo para escolher entre várias soluções: `max-groups`, `fewest-dice`, `most-dice`, `highest-values` ou `lowest-values`. |
| **Maximum groups** | Limita o número de combinações pontuadas. |
| **Group order** | Ordena os grupos encontrados para aplicar o limite. |
| **Search budget** | Número máximo de nós explorados pela busca combinatória. De `100` a `500000`; padrão `50000`. |

Somente dados com valor positivo e menor ou igual ao alvo podem participar. Dados de valor zero, negativos ou acima do alvo são ignorados nesta regra, mesmo que sejam elegíveis em outras regras.

`max-groups` procura maximizar a quantidade de combinações. As demais opções funcionam como critérios de desempate quando a quantidade de grupos é igual: usar menos dados, usar mais dados, preferir valores altos ou preferir valores baixos. O resultado contém grupos sem sobreposição.

A busca tem orçamento para evitar que pools grandes bloqueiem a interface. Se o limite for atingido antes de provar que a solução é ótima, o Forge retorna a melhor solução encontrada até aquele momento e marca `searchStats.optimal` como `false`. O Roll Log pode indicar que a busca não foi ótima. Aumentar o orçamento pode melhorar a busca, mas também aumenta o custo de processamento.

### 4.5 Total sum / raises (`total-threshold`) — total e etapas

Soma todos os dados que passaram pelos filtros e concede pontos por limiar e etapas adicionais.

```text
se total < target:
    resultado = 0
senão:
    etapas = 1 + floor((total - target) / step)
    resultado = etapas × successesPerStep
```

| Propriedade | Descrição |
|---|---|
| **Initial threshold (`target`)** | Total mínimo para alcançar a primeira etapa. Aceita `0` a `100000`. |
| **Raise step (`step`)** | Intervalo para cada etapa adicional. Deve ser maior que zero. |
| **Successes per step** | Pontos concedidos por etapa completa. |

Exemplo: `target = 10`, `step = 4`, `successesPerStep = 1`:

| Soma dos dados | Resultado |
|---:|---:|
| 9 | 0 |
| 10 | 1 |
| 13 | 1 |
| 14 | 2 |
| 18 | 3 |

Todos os dados considerados contribuem para a soma. O grupo lógico da regra registra esses dados mesmo quando o total não atinge o limiar; entretanto, `selectedDiceIndices` só contém dados quando pelo menos uma etapa foi atingida. Isso é intencional: contribuir para uma soma e ser selecionado como sucesso são conceitos diferentes.

### 4.6 Highest or lowest die (`highest-lowest`) — maior ou menor resultado

Escolhe um único dado — o maior ou o menor entre os dados disponíveis após os filtros — e testa esse resultado contra uma condição.

| Propriedade | Descrição |
|---|---|
| **Pick** | `highest` ou `lowest`. |
| **When** | Condição aplicada somente ao dado escolhido. |
| **Successes** | Pontuação concedida se o dado escolhido satisfizer a condição. |

Se houver empate, o primeiro dado encontrado na ordem original vence, pois o desempate usa comparação estrita. Se a condição falhar, a regra não seleciona nenhum dado e concede zero. Se passar, seleciona apenas o dado escolhido.

### 4.7 Number sequences (`sequence`) — sequências numéricas

Localiza grupos disjuntos de resultados inteiros consecutivos, em ordem crescente ou decrescente.

| Propriedade | Descrição |
|---|---|
| **Sequence length** | Quantos valores consecutivos formam a sequência. Inteiro de `2` a `20`. |
| **Direction** | `ascending` ou `descending`. |
| **Successes per sequence** | Pontos concedidos por sequência completa. |
| **Selection** | Escolhe a primeira ou a última ocorrência rolada de um valor duplicado. |
| **Maximum groups** | Limita a quantidade de sequências pontuadas. |
| **Group order** | Ordena as sequências antes de aplicar o limite. |

Uma sequência ascendente de comprimento `3` exige `n`, `n+1` e `n+2`. Os dados precisam existir para cada valor; não basta que a soma ou a diferença entre extremos seja adequada. Uma sequência usa no máximo um dado de cada valor exigido e os grupos encontrados não se sobrepõem.

`selection` decide qual dado é usado quando existem duplicatas de um mesmo valor. `groupOrder` ordena as sequências encontradas para aplicar `maxGroups`.

### 4.8 Critical successes and failures (`critical-outcomes`) — bandas de outcome

Classifica cada dado em uma de quatro categorias ou como neutro:

- `critical-success`
- `success`
- `failure`
- `critical-failure`
- `neutral` (quando nenhuma condição corresponde)

Cada categoria tem uma condição e um peso:

| Campo | Significado |
|---|---|
| **Critical success when** | Condição para sucesso crítico. |
| **Success when** | Condição para sucesso normal. |
| **Failure when** | Condição para falha normal. |
| **Critical failure when** | Condição para falha crítica. |
| **Critical successes per die** | Pontos somados por dado crítico. |
| **Successes per die** | Pontos somados por sucesso normal. |
| **Failure penalty per die** | Penalidade subtraída por falha normal. |
| **Critical failure penalty per die** | Penalidade subtraída por falha crítica. |
| **Outcome priority** | Ordem de precedência quando mais de uma condição corresponde ao mesmo dado. |

Os pesos aceitam `0` a `1000`. Um peso zero **não desativa a classificação**: o dado continua recebendo outcome no trace, pode ser usado por grupos e pode receber classificação visual; apenas não acrescenta nem subtrai pontos.

A ordem padrão de outcomes é `critical-success`, `critical-failure`, `success`, `failure`. Quando duas condições correspondem ao mesmo dado, a primeira categoria na lista vence; cada dado recebe no máximo uma categoria nesta regra. A prioridade é uma lista ordenada de categorias, não um número.

Exemplo de uma escala simples com d10:

```json
{
  "id": "outcomes",
  "type": "critical-outcomes",
  "consumeDice": false,
  "criticalSuccessWhen": { "operator": "=", "value": 10 },
  "successWhen": { "operator": ">=", "value": 7 },
  "failureWhen": { "operator": "<=", "value": 3 },
  "criticalFailureWhen": { "operator": "=", "value": 1 },
  "criticalSuccessesPerDie": 2,
  "successesPerDie": 1,
  "failurePenaltyPerDie": 1,
  "criticalFailurePenaltyPerDie": 2
}
```

Neste exemplo, um `1` também satisfaz `failureWhen`, mas `critical-failure` tem prioridade padrão maior e será a categoria escolhida. Se você mudar a lista de prioridade, altera qual categoria vence em sobreposição.

### 4.9 Result modifier (`result-modifier`) — modificar resultado ou outcomes anteriores

Um `result-modifier` não avalia um conjunto independente de dados. Ele aponta para uma regra anterior e modifica o resultado ou a classificação dessa regra. Não aceita **Consume dice**, grupo, filtro local ou `Visual classification` própria.

O alvo precisa ser uma regra anterior que não seja outro modificador.

#### Modificadores numéricos

| Operação | Efeito |
|---|---|
| `add` | Soma o operando ao resultado atual. |
| `subtract` | Subtrai o operando. |
| `multiply` | Multiplica o resultado pelo operando. |
| `divide` | Divide pelo operando; divisão por zero é rejeitada. |
| `set` | Substitui o resultado pelo operando. |
| `minimum` | Impõe um piso: resultado final = maior entre valor atual e operando. |
| `maximum` | Impõe um teto: resultado final = menor entre valor atual e operando. |
| `cancel-result` | Define o resultado-alvo como zero e impede modificações posteriores daquele alvo. |

O valor pode ser fixo, vir do resultado de outra regra anterior ou ser uma expressão numérica. Um `when` opcional testa o resultado atual do alvo antes de aplicar a mudança. Se a condição não for atendida, o modificador é ignorado.

Exemplo: garantir pelo menos 1 sucesso quando uma regra `success-count` produzir algum resultado positivo:

```json
{
  "id": "minimum-success",
  "type": "result-modifier",
  "targetRuleId": "successes",
  "operation": "minimum",
  "value": 1,
  "when": { "operator": ">", "value": 0 }
}
```

O detalhe do resultado registra o valor anterior, o novo valor e a regra que aplicou a mudança. A diferença entre o valor antigo e o novo entra no total líquido da pipeline; assim, o resultado original não é contado duas vezes. `ruleResult("successes")` após esse modificador passa a retornar o resultado atualizado. O resultado modificado é limitado a um valor absoluto de `10.000.000` e arredondado para seis casas decimais.

#### Modificadores de outcome

As operações `convert-outcomes`, `replace-outcomes` e `protect-outcomes` exigem que o alvo seja uma regra `critical-outcomes`.

**Convert outcomes**

Converte uma quantidade especificada de dados de uma categoria para outra. Exige:

- `fromOutcome` e `toOutcome` diferentes;
- `count` inteiro de `1` a `500`;
- opcionalmente `when`, que verifica o resultado agregado atual do alvo;
- opcionalmente `dieWhen`, que filtra os dados pelo valor rolado;
- `selection` para ordenar candidatos: primeiro/último rolado, maior valor ou menor valor;
- `priority` de `-100` a `100` para resolver concorrência entre conversões.

**Replace outcomes**

Tem o mesmo funcionamento de `convert-outcomes`, mas `count` é opcional. Sem `count`, tenta substituir todos os dados elegíveis que correspondam à categoria de origem.

**Protect outcomes**

Marca as categorias escolhidas como protegidas contra conversões ou substituições posteriores. Pode filtrar os dados com `dieWhen` e testar o resultado do alvo com `when`. Exige uma ou mais categorias entre `critical-success`, `success`, `failure` e `critical-failure`.

Uma classificação protegida não pode ser alterada por um modificador posterior. Para conversões não protegidas, uma prioridade maior pode substituir a classificação anterior. Em empate, a conversão anterior é preservada; para o mesmo outcome de origem, o código permite substituição com prioridade igual, mas uma classificação já convertida por outra origem exige prioridade estritamente maior.

> [!note] Três propriedades diferentes chamadas “priority”
> 1. `critical-outcomes.priority`: **ordem das categorias** ao classificar um dado inicialmente.
> 2. `result-modifier.priority`: prioridade numérica de uma conversão/substituição de outcome.
> 3. `visualClassification.priority`: prioridade numérica para escolher a **cor/rótulo visual** se várias classificações forem aplicáveis ao mesmo dado.
>
> Elas não são intercambiáveis e não alteram umas às outras.

## 5. Grupos nomeados

Um **grupo nomeado** é um subconjunto reutilizável dos dados de uma rolagem. Uma regra pode ser limitada a um grupo, e uma expressão pode consultar contagem, soma, média, mediana, mínimo, máximo e interseções de grupos.

Cada Dice Field aceita até **8 grupos**. Um grupo tem:

| Propriedade | Descrição |
|---|---|
| **ID** | Identificador técnico único, usado nas expressões. |
| **Name** | Nome de exibição, até 40 caracteres e único sem diferenciar maiúsculas/minúsculas. |
| **Filter** | Filtro estático de dados. |
| **Result condition** | Condição dinâmica avaliada para cada valor. |
| **Source** | Pertencimento derivado de uma regra anterior ou de outro grupo. |
| **Expression** | Expressão booleana avaliada separadamente para cada dado. |

Pelo menos um entre `filter`, `resultCondition`, `source` ou `expression` precisa restringir o grupo. Um `filter` vazio (`{}`) é válido quando outra propriedade dinâmica está configurada.

### 5.1 Como os critérios do grupo se combinam

Quando várias propriedades estão configuradas, todas precisam aprovar o dado. A lógica geral é **AND**:

```text
membros iniciais disponíveis
  → Filter
  → Source
  → Result condition
  → Expression
  = membros do grupo
```

- `Filter` restringe por valor, lados, nome ou label.
- `Source` restringe por procedência em uma regra ou em outros grupos.
- `Result condition` compara o resultado numérico do dado.
- `Expression` executa a expressão segura por dado.

Uma regra que referencia `groupId` recebe apenas os membros que sobreviveram a todos esses filtros, além do `dieFilter` local da própria regra.

Grupos são avaliados no contexto do pipeline no instante em que a regra é executada. Por isso, um dado consumido por uma regra anterior não volta a aparecer em um grupo usado por uma regra posterior.

### 5.2 Result condition

`resultCondition` é uma comparação ou um grupo de comparações contra o valor rolado de cada dado. Os operadores são `=`, `<`, `<=`, `>` e `>=`.

Você pode combinar de 2 a 8 comparações usando:

- `all`: todas devem ser verdadeiras (AND);
- `any`: pelo menos uma deve ser verdadeira (OR).

Exemplo: incluir resultados de 5 a 8:

```json
{
  "join": "all",
  "conditions": [
    { "operator": ">=", "value": 5 },
    { "operator": "<=", "value": 8 }
  ]
}
```

### 5.3 Source: grupos derivados de regras e grupos

`source` pode ser uma cláusula única, referência a grupo ou uma árvore de cláusulas `all`/`any`.

Modos de cláusula:

| Mode | Inclui o dado quando… |
|---|---|
| `selected` | A regra anterior selecionou aquele dado. |
| `not-selected` | O dado estava no escopo da regra anterior, mas não foi selecionado por ela. |
| `die-outcome` | O trace da regra anterior atribuiu ao dado um dos outcomes listados. |
| `rule-result` | O dado estava no escopo da regra e o resultado agregado da regra satisfaz a condição. |

Exemplo: selecionar os dados que foram classificados como falha por uma regra de outcomes:

```json
{
  "ruleId": "outcomes",
  "mode": "die-outcome",
  "outcomes": ["failure", "critical-failure"]
}
```

Exemplo: combinar duas fontes com AND:

```json
{
  "join": "all",
  "clauses": [
    { "ruleId": "successes", "mode": "selected" },
    { "groupId": "red-dice" }
  ]
}
```

O exemplo só inclui dados que foram selecionados pela regra `successes` **e** pertencem ao grupo `red-dice`. Troque `all` por `any` para incluir dados que atendam a qualquer uma das duas fontes.

As árvores podem ser aninhadas, mas há limites de segurança: profundidade máxima `4`, até `32` nós e de `2` a `8` cláusulas por nó composto. Ciclos entre grupos são rejeitados. Um grupo pode referenciar outro grupo; referências circulares não são aceitas.

### 5.4 Expression: pertinência calculada por dado

A expressão de grupo é avaliada uma vez para cada dado candidato. Ela precisa resultar em `true` ou `false`. Um número isolado, texto ou expressão inválida não cria pertinência.

Exemplo: grupo com dados de valor 10 rotulados `hunger`:

```text
die.value == 10 && die.label == "hunger"
```

Exemplo: dados selecionados por uma regra anterior que também pertençam a um grupo:

```text
ruleSelected("successes") && groupContains("special-dice")
```

As expressões de pertinência não podem usar `groupOutcomeCount` ou `groupOutcomeScore`; esses helpers são destinados a entradas numéricas agregadas. As referências a regras precisam apontar para regras anteriores.

### 5.5 Grupos podem se sobrepor

Um dado pode pertencer a vários grupos. Isso é permitido e útil para construir classificações compostas. O consumo, entretanto, não é independente por grupo: consumir o dado em uma regra remove-o do pipeline inteiro.

## 6. Linguagem de expressões Post-Roll

O Forge usa um interpretador aritmético/booleano próprio, com funções permitidas explicitamente. Não é JavaScript e não executa código arbitrário. Não existem acesso a `window`, objetos globais, atribuições, loops, chamadas arbitrárias ou navegação livre por propriedades.

Existem dois contextos importantes:

1. **Expressão de pertinência do grupo:** avaliada para cada dado e, por isso, tem acesso a `die.*`, `ruleSelected`, `ruleOutcome`, `ruleGroupCount` e `groupContains`.
2. **Entrada numérica dinâmica:** calculada uma vez como número agregado, sem um dado atual. Pode consultar resultados, Fields numéricos e estatísticas de grupos, mas não pode usar variáveis ou helpers que dependem de um dado individual.

As expressões aceitam até **500 caracteres** e **256 tokens**. Valores intermediários devem ser finitos e não podem ultrapassar o limite absoluto `1.000.000.000`. A entrada numérica final deve respeitar o intervalo específico daquele parâmetro.

### 6.1 Literais e operadores

| Categoria | Sintaxe |
|---|---|
| Números | `10`, `2.5`, `.5` |
| Booleanos | `true`, `false` |
| Texto | `"hunger"` ou `'hunger'` |
| Parênteses | `(a + b) * 2` |
| Unários | `+a`, `-a`, `!a` |
| Aritméticos | `+`, `-`, `*`, `/`, `%` |
| Comparação | `>`, `>=`, `<`, `<=` |
| Igualdade estrita | `==`, `!=` |
| Lógica | `&&`, `||` |
| Condicional | `condição ? valorSeVerdadeiro : valorSeFalso` |

Comparações de ordem exigem dois números. `==` e `!=` exigem tipos iguais e comparam valores estritamente. Portanto, `10 == "10"` não é verdadeiro.

Para lógica, `true` e números diferentes de zero são considerados verdadeiros. `false` e `0` são falsos. Strings não contam como verdadeiras em um teste lógico; use comparações explícitas como `die.label == "hunger"`. Os nomes das funções são interpretados sem diferenciar maiúsculas/minúsculas, mas IDs e keys passados como argumentos são consultados exatamente como escritos. O interpretador avalia os dois lados de `&&`/`||` e os dois ramos de uma expressão ternária antes de escolher o resultado; não use esses operadores como proteção para esconder uma referência inválida em um dos ramos.

Divisão ou resto por zero invalida a expressão. Resultados não finitos, referências desconhecidas, tipos incompatíveis ou estouro de limite fazem a avaliação ficar indisponível. A expressão não é interpretada parcialmente.

### 6.2 Variáveis `die.*` (somente por dado)

Estas variáveis só existem nas expressões de pertinência de grupos:

| Variável | Valor |
|---|---|
| `die.value` | Valor numérico rolado. |
| `die.index` | Índice zero-based do dado no resultado original completo. |
| `die.sides` | Quantidade de faces (`die.max`). |
| `die.max` | Máximo do dado (`RolledDie.max`). |
| `die.min` | Mínimo do dado; usa `1` quando não houver mínimo explícito. |
| `die.label` | Label do dado; string vazia quando ausente. |
| `die.name` | Nome do dado; se não existir, usa sua notação (como `d10`). |

Exemplos:

```text
die.value >= 8
```

```text
die.sides == 20 && die.value == die.max
```

```text
die.label == "fire" || die.label == "ice"
```

Labels usados em expressões de igualdade são sensíveis a maiúsculas/minúsculas. Já os filtros de labels e `ruleGroupCount` comparam labels sem diferenciar caixa.

### 6.3 `fieldValue("field-key")`

Lê o valor numérico exibido de um Field Number/Rating da ficha, usando a **key exata** do Field:

```text
fieldValue("difficulty")
```

Não use o label visível, aliases ou a key de outro Field. A comparação é por key exata. O valor é capturado no contexto da rolagem; não é uma leitura ao vivo que muda durante o pipeline.

Se o Field estiver vazio, não numérico ou não puder ser resolvido, `fieldValue` retorna valor indisponível (`null`) e uma expressão que dependa dele não consegue produzir resultado. Nesta versão, um fallback numérico ativo de **WhenEmpty** também é considerado quando se aplica de forma inequívoca ao Number/Rating; o fallback é apenas uma entrada de cálculo e não é gravado no Field. Um valor real preenchido sempre prevalece.

### 6.4 Funções que consultam regras anteriores

Todas as funções abaixo usam o ID exato da regra. Elas só podem consultar regras anteriores.

| Função | Contexto | Retorno |
|---|---|---|
| `ruleResult("id")` | Ambos | Resultado numérico agregado da regra, incluindo modificadores anteriores aplicados a ela. |
| `ruleSelected("id")` | Por dado | `true` se o dado atual está em `selectedDiceIndices` da regra. |
| `ruleConsumed("id")` | Por dado | `true` se o dado atual foi consumido por aquela regra. |
| `ruleSelectedCount("id")` | Ambos | Quantidade de dados selecionados pela regra. |
| `ruleConsumedCount("id")` | Ambos | Quantidade de dados consumidos. |
| `ruleRemainingCount("id")` | Ambos | Quantidade de dados disponíveis depois da regra. |
| `ruleInputCount("id")` | Ambos | Quantidade de dados disponíveis antes da regra. |
| `ruleOutcome("id", "outcome")` | Por dado | `true` se o trace da regra atribuiu o outcome indicado ao dado atual. |
| `ruleGroupCount("id", "label")` | Por dado | Quantidade de dados com aquele label no mesmo conjunto da regra `matching-sets` que contém o dado atual. |

`ruleGroupCount` exige uma regra anterior do tipo `matching-sets`. Se o dado atual não pertencer a nenhum conjunto daquela regra, a função retorna `0`. O label é comparado sem diferenciar maiúsculas/minúsculas.

Outcomes aceitos por `ruleOutcome`:

`filtered-out`, `neutral`, `matched`, `not-matched`, `success`, `failure`, `success-and-failure`, `grouped`, `not-grouped`, `not-selected`, `selected`, `below-threshold`, `critical-success`, `critical-failure`, `group-excluded`, `group-condition-excluded`, `group-source-excluded` e `group-expression-excluded`.

Exemplo: um dado está em uma regra anterior de sucessos e também não foi consumido:

```text
ruleSelected("successes") && !ruleConsumed("successes")
```

Exemplo: classificar os dados que estão em um par e que compartilham o par com pelo menos um dado marcado como `hunger`:

```text
ruleSelected("matching-pairs") && ruleGroupCount("matching-pairs", "hunger") > 0
```

`ruleGroupCount` olha somente o conjunto específico que contém o dado atual; não conta labels em todos os pares da rolagem.

### 6.5 Funções de grupos

As funções abaixo consultam os membros do grupo indicado por ID. Elas usam os dados disponíveis no estágio atual do pipeline.

| Função | Retorno |
|---|---|
| `groupCount("id")` | Quantidade de dados no grupo. |
| `groupSum("id")` | Soma dos valores. |
| `groupAvg("id")` / `groupAverage("id")` | Média aritmética. |
| `groupMedian("id")` | Mediana; média dos dois valores centrais quando a quantidade é par. |
| `groupMin("id")` | Menor valor. |
| `groupMax("id")` | Maior valor. |
| `groupContains("id")` | Por dado: `true` se o dado atual pertence ao grupo. |

Quando um grupo está vazio, count e sum retornam `0`; média, mediana, mínimo e máximo ficam indisponíveis (`null`). `groupContains` é falso se o dado atual não pertence ao grupo.

Exemplo: o grupo precisa conter pelo menos dois dados e soma mínima 15:

```text
groupCount("special") >= 2 && groupSum("special") >= 15
```

### 6.6 Operações entre grupos

Estas funções calculam operações de conjuntos usando os índices originais dos dados. Se o mesmo dado pertence a ambos os grupos, é contado uma vez na união.

| Função | Significado |
|---|---|
| `groupIntersectionCount("A", "B")` | Quantidade de dados presentes em A e B. |
| `groupUnionCount("A", "B")` | Quantidade de dados presentes em A ou B, sem duplicar. |
| `groupDifferenceCount("A", "B")` | Quantidade de dados em A que não estão em B. |
| `groupSymmetricDifferenceCount("A", "B")` | Quantidade de dados em somente um dos grupos. |
| `groupIntersectionSum("A", "B")` | Soma dos valores da interseção. |
| `groupUnionSum("A", "B")` | Soma dos valores da união sem duplicatas. |
| `groupDifferenceSum("A", "B")` | Soma dos valores que estão em A, mas não em B. |

Exemplo: detectar pelo menos um dado que pertença a `red` e `successes`:

```text
groupIntersectionCount("red", "successes") > 0
```

Não existe helper de soma para diferença simétrica; use as contagens disponíveis ou crie grupos intermediários que representem a operação necessária.

### 6.7 Outcomes agregados de grupos

Estes helpers são adequados a **entradas numéricas dinâmicas** (os parâmetros que aceitam `Formula`). Eles consultam um grupo e uma regra anterior `critical-outcomes`:

| Função | Retorno |
|---|---|
| `groupOutcomeCount("group-id", "outcome-rule-id", "success")` | Quantidade de membros do grupo com o outcome especificado. |
| `groupOutcomeScore("group-id", "outcome-rule-id")` | Soma dos pesos de outcome dos membros do grupo. |

Outcomes permitidos: `critical-success`, `critical-failure`, `success`, `failure`. O ID passado como segundo argumento precisa apontar para uma regra anterior `critical-outcomes` que forneça `outcomeValues`.

Exemplo de parâmetro numérico que concede 2 por sucesso no grupo:

```text
groupOutcomeCount("targets", "outcomes", "success") * 2
```

Esses dois helpers não são aceitos na expressão booleana de pertinência de grupo; use-os em um campo numérico dinâmico.

### 6.8 Funções matemáticas

`floor(x)`, `ceil(x)`, `round(x)`, `abs(x)`, `min(a, b, ...)` e `max(a, b, ...)` são aceitas. `floor`, `ceil`, `round` e `abs` recebem exatamente um número; `min` e `max` recebem um ou mais números.

Exemplo:

```text
max(0, groupSum("pool") - fieldValue("penalty"))
```

## 7. Entradas numéricas dinâmicas

Muitos parâmetros de Post-Roll podem receber mais do que um número fixo. A estrutura de entrada numérica aceita três formatos:

```json
5
```

```json
{ "ruleResult": "successes" }
```

```json
{ "expression": "groupCount(\"special\") + 1" }
```

- Número fixo: valor literal dentro do intervalo e tipo exigidos pelo parâmetro.
- Resultado de regra: lê o `successes` de uma regra anterior.
- Expression: calcula um número usando helpers agregados de regra/grupo e `fieldValue()`.

Entradas numéricas dinâmicas não têm um `die` atual. Portanto, `die.value`, `ruleSelected`, `ruleConsumed`, `ruleOutcome`, `ruleGroupCount` e `groupContains` não podem ser usados nelas. Esses helpers precisam de contexto por dado. O editor valida as referências e rejeita IDs de regras que ainda não foram declarados antes.

Alguns parâmetros exigem inteiros (por exemplo, quantidade de dados por conjunto, face específica, quantidade de grupos e comprimento de sequência). Outros aceitam decimais. A faixa também depende do parâmetro; consulte a tabela do tipo de regra.

## 8. Classificação visual personalizada

Uma regra que seleciona dados pode definir `Visual classification`: um label livre e uma cor hexadecimal. Isso separa a apresentação visual da terminologia do sistema de RPG.

```json
"visualClassification": {
  "label": "Special result",
  "color": "#09DB06",
  "priority": 20
}
```

| Propriedade | Limites e comportamento |
|---|---|
| `label` | Texto não vazio, de 1 a 40 caracteres. |
| `color` | Cor hexadecimal `#RRGGBB`. |
| `priority` | Inteiro de `-100` a `100`; padrão `0`. |
| `outcomes` | Opcional; um ou mais entre `critical-success`, `critical-failure`, `success`, `failure`. |

Quando `outcomes` não é informado, a cor se aplica aos dados selecionados pela regra (`selectedDiceIndices`). Quando `outcomes` é informado, a classificação considera os outcomes correspondentes no trace da regra. Para uma regra de pares ou sequências, normalmente omita `outcomes`, pois ela registra `grouped` em vez de uma categoria universal de outcome.

Se mais de uma regra atribuir classificação ao mesmo dado:

1. vence a classificação com maior prioridade numérica;
2. se houver empate, vence a primeira regra na ordem de `postRollRules`.

A prioridade padrão `0` é usada quando o campo não existe. Essa prioridade afeta somente rótulo/cor visual; não muda sucessos, consumo ou classificação numérica. `result-modifier.priority` é outro recurso, independente. A propriedade `outcomes` só funciona quando a regra produz no trace uma das quatro categorias listadas; `critical-outcomes` e `cancel-successes` podem produzi-las. Uma regra `success-count` usa `matched`/`not-matched`, e uma regra de pares usa `grouped`/`not-grouped`; nesses tipos, deixe `outcomes` omitido para colorir os dados selecionados.

A propriedade antiga `visualOutcome` (`messy`, `clean`, `bestial`) é mantida apenas para compatibilidade com Templates antigos. Para Templates novos, use `visualClassification`.

## 9. Presets reutilizáveis

O editor oferece presets genéricos como ponto de partida. Entre os presets internos estão:

- **Success Pool:** conta dados acima de um limiar.
- **Successes with Failure Cancellation:** conta sucessos e subtrai falhas.
- **Critical Outcome Bands:** classifica resultados críticos, sucessos e falhas.
- **Matching Pairs / Matching Triples:** encontra resultados repetidos.
- **Sum-to-Target Groups:** procura combinações cuja soma atinge um alvo.
- **Threshold Steps:** calcula total e etapas.
- **Highest Result / Lowest Result:** testa apenas o maior ou menor dado.
- **Ascending Sequence / Descending Sequence:** encontra sequências consecutivas.
- **Two-stage Success Pool:** consome dados em uma etapa e avalia o restante em outra.

Você pode salvar uma configuração do Field como preset próprio e reutilizá-la em outro Dice Field. O Template pode armazenar até **30 presets**. Um preset salvo inclui as regras e os grupos usados por elas.

> [!warning] Aplicar um preset substitui a configuração atual
> Ao aplicar um preset, o Forge substitui `postRollRules` e `postRollGroups` do Dice Field selecionado. Salve a configuração atual como preset antes de substituí-la se quiser preservá-la.

## 10. Estrutura JSON de referência

Um exemplo reduzido com contagem de sucessos, agrupamento de pares e duas classificações calculadas:

```json
{
  "key": "test_roll",
  "label": "Test Roll",
  "type": "dice",
  "diceFormula": "4d10",
  "postRollRules": [
    {
      "id": "successes",
      "type": "success-count",
      "consumeDice": false,
      "when": { "operator": ">=", "value": 6 },
      "successesPerDie": 1
    },
    {
      "id": "pairs",
      "type": "matching-sets",
      "consumeDice": false,
      "matchSize": 2,
      "face": null,
      "successesPerSet": 2,
      "visualClassification": {
        "label": "Matching pair",
        "color": "#2563EB",
        "priority": 0
      }
    }
  ],
  "postRollGroups": [
    {
      "id": "high-pairs",
      "name": "High pairs",
      "filter": {},
      "expression": "die.value >= 8 && ruleSelected(\"pairs\")"
    }
  ]
}
```

A regra `pairs` usa `face: null` e `matchSize: 2`, então agrupa quaisquer dois dados de mesmo valor. O grupo `high-pairs` contém os dados de valor `8` ou maior que também foram selecionados pela regra de pares. Observe que o ID da regra é `pairs`, e o ID do grupo é `high-pairs`; expressões precisam usar esses IDs exatamente.

### 10.1 Exemplo de classificação por composição do par

Suponha que os dados possuam labels `normal` e `hunger`. Depois de criar uma regra anterior `matching-pairs`, duas expressões podem separar os dados do par conforme exista ou não algum dado `hunger` naquele mesmo par:

**Par que contém pelo menos um dado `hunger`:**

```text
die.value == 10 &&
ruleSelected("matching-pairs") &&
ruleGroupCount("matching-pairs", "hunger") > 0
```

**Par sem dados `hunger`:**

```text
die.value == 10 &&
ruleSelected("matching-pairs") &&
ruleGroupCount("matching-pairs", "hunger") == 0
```

As duas expressões classificam os dois dados do par, não apenas o dado que contém o label `hunger`. Elas não decidem se o par é um crítico bem-sucedido: para exigir um total de sucessos mínimo, acrescente uma comparação com `ruleResult()` e `fieldValue()` à expressão.

## 11. Roll Log e diagnóstico

Cada regra produz uma trilha com:

- ID e tipo;
- descrição resumida (`detail`);
- valor numérico produzido (`successes`);
- quantidade de dados recebidos (`inputDice`);
- quantidade considerada após grupo e filtros;
- dados selecionados e consumidos;
- quantidade restante para a próxima regra;
- grupos lógicos e os índices dos dados que os compõem;
- rastreamento individual (`dieTrace`);
- contadores de outcomes, pesos e modificações, quando aplicável;
- estatísticas da busca para combinações por soma.

O `dieTrace` registra um outcome por dado para aquela regra, além de um motivo curto. Outcomes possíveis:

| Trace | Interpretação geral |
|---|---|
| `filtered-out` | Excluído pelo filtro local da regra. |
| `neutral` | Não recebeu outcome de sucesso/falha na regra. |
| `matched` / `not-matched` | Satisfez ou não a condição de `success-count`. |
| `success` / `failure` | Satisfez a condição de sucesso ou falha. |
| `success-and-failure` | Satisfez as duas condições de `cancel-successes`. |
| `grouped` / `not-grouped` | Entrou ou não em um conjunto, combinação ou sequência selecionada. |
| `not-selected` | Estava no escopo, mas não foi escolhido. |
| `selected` | Foi escolhido por uma regra agregada/extremo. |
| `below-threshold` | Contribuiu para um total que não atingiu o limiar. |
| `critical-success` / `critical-failure` | Outcome atribuído por `critical-outcomes`. |
| `group-excluded` | Não passou pelo filtro do grupo. |
| `group-source-excluded` | Não passou pela fonte de pertencimento do grupo. |
| `group-condition-excluded` | Não passou por `resultCondition` do grupo. |
| `group-expression-excluded` | Não passou pela expressão do grupo. |

O trace é relativo a uma regra; o mesmo dado pode ser `grouped` em uma regra e `critical-success` em outra.

### Problemas comuns

| Sintoma | Verificações |
|---|---|
| A regra retorna zero | Confirme a condição, o filtro, o grupo selecionado e se dados anteriores consumiram os candidatos. |
| Uma fórmula não consegue ler uma regra | Confirme que a regra referenciada aparece antes e use o ID, não o nome. |
| `fieldValue()` não funciona | Use a key exata de um Number/Rating numérico; um Field vazio sem WhenEmpty numérico resolvível não vira zero. |
| `ruleSelected()` retorna falso | O helper verifica seleção individual da regra anterior; não significa apenas que a regra teve resultado positivo. |
| `ruleGroupCount()` retorna zero | O dado atual precisa pertencer a um conjunto da regra `matching-sets`; o label é contado somente nesse conjunto. |
| Os pares aparecem, mas a cor não | Verifique se a regra de pares seleciona esses dados e se a classificação está configurada nessa regra ou numa regra posterior que também os seleciona. Confira prioridade e `outcomes`. |
| Um dado some das regras seguintes | Confira `consumeDice` nas regras anteriores. |
| O grupo está vazio | Verifique Filter, Source, Result condition e Expression; todos são combinados por AND. |
| A regra é ignorada | Verifique parâmetros numéricos, inteiro exigido, divisão por zero, referência a regra posterior ou condição que não foi atendida. |
| A busca por soma não encontra o melhor conjunto | Veja `searchStats.optimal`; se for `false`, o orçamento foi atingido antes de provar a solução ótima. |
| Um modificador de outcome não altera o dado | Confirme que o alvo é `critical-outcomes`, que o dado corresponde ao outcome de origem, não está protegido e a prioridade permite a mudança. |

## 12. Limites e validação

| Recurso | Limite |
|---|---:|
| Regras por Dice Field | 12 |
| Grupos nomeados por Dice Field | 8 |
| Presets por Template | 30 |
| ID de regra/grupo | 1–40 caracteres; letras, números, `_`, `-` |
| Nome de grupo | 1–40 caracteres; único sem diferenciar caixa |
| Condições em um grupo `all`/`any` | 2–8 |
| Cláusulas em um nó `source` composto | 2–8 |
| Profundidade máxima do `source` | 4 |
| Nós máximos no `source` | 32 |
| Expressão Post-Roll | 500 caracteres |
| Tokens por expressão | 256 |
| Resultado intermediário de expressão | valor absoluto até 1.000.000.000 |
| Comprimento de matching set | 2–20 dados |
| Tamanho de sequência | 2–20 valores |
| Máximo de grupos pontuados por regra | 1–500 |
| Search budget de soma | 100–500.000 nós; padrão 50.000 |
| Prioridade visual | inteiro de -100 a 100; padrão 0 |
| Peso de sucesso/penalidade | 0–1000 |

O Forge valida os dados antes de executar. Entre os motivos para uma configuração inválida estão IDs duplicados, grupo inexistente, referência circular entre grupos, regra consultando uma regra futura, referência a outcome em regra que não seja `critical-outcomes`, operação incompatível com o tipo de alvo, filtro malformado ou entrada numérica fora da faixa.

Templates antigos sem `postRollRules` ou `postRollGroups` continuam sem essas regras; ambas as propriedades são opcionais. A propriedade legada `visualOutcome` é lida para compatibilidade, mas novos Templates devem usar `visualClassification`.

## 13. Recomendações de arquitetura

- Comece com uma regra por função: contagem, agrupamento, outcomes e modificadores.
- Dê IDs curtos e semânticos: `successes`, `matching-pairs`, `outcomes`, `difficulty-adjustment`.
- Não use o nome visível do grupo em expressões; use o ID copiado do editor.
- Mantenha `consumeDice` desativado até ter certeza de que regras posteriores não precisam daqueles dados.
- Use grupos nomeados para centralizar critérios compartilhados, em vez de copiar expressões longas em várias regras.
- Use expressões de grupo para lógica por dado; use entradas numéricas dinâmicas para cálculos agregados.
- Separe classificação mecânica (`critical-outcomes`) de apresentação (`visualClassification`) sempre que possível.
- Dê prioridades visuais diferentes somente quando duas classificações realmente puderem atingir o mesmo dado.
- Salve configurações reutilizáveis como presets antes de aplicá-las a vários Dice Fields.
- Teste com resultados simples e previsíveis (por exemplo, dois dados com valores conhecidos) antes de testar pools grandes e fórmulas complexas.

## Referências relacionadas

- [[25 - Fórmulas em Number e Rating]] — fórmulas de Fields e referências numéricas.
- [[26 - Checkboxes e referências booleanas]] — Checkboxes como entradas de fórmulas.
- [[27 - Dice Fields e Set Dice]] — construção da fórmula e origem dos dados.
- [[28 - Counters]] — valores dinâmicos de recursos e usos.
- [[34 - Fórmulas em Tables]] — cálculos em células e agregados.
