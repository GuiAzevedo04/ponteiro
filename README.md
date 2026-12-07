# Horas

**Quanto já trabalhei hoje, que horas posso sair e quanto a bolsa já rendeu no
mês, num relance.** Controle de ponto pessoal para quem tem meta semanal de
horas e bolsa ou salário mensal — local, sem conta e sem nuvem.

![Tela Hoje no tema escuro: 11:52:42 trabalhadas, chegada às 03:00, "Posso sair às 05:00", R$ 50.000.000,00 feitos hoje e R$ 900.000.000,00 no mês](.github/tela-hoje.png)

<sub>Dados fictícios e exagerados de propósito: ninguém chega às 3 da manhã nem ganha R$ 50 milhões por dia. Ainda.</sub>

## O que faz

- **Hoje.** Relógio ao vivo com linha do tempo do expediente, hora de saída
  para bater a meta ou zerar o saldo da semana (com notificação do sistema),
  ganho do dia e do mês, ritmo da semana e projeção de fechamento do mês.
- **Histórico e relatório.** Todos os dias editáveis (trabalho, folga, férias,
  atestado ou feriado), aviso de dias sem chegada ou saída, exportação do mês em
  CSV e folha de ponto pronta para imprimir.
- **Estatísticas.** Horas contra a meta e saldo acumulado por semana ou por dia,
  mês a mês ou desde o primeiro registro, mais o expediente dia a dia e tabela
  para cada gráfico. Folgas contam como 0h na média diária.
- **Feriados, moedas e idiomas.** Feriados nacionais do Brasil (inclusive móveis)
  e extras configuráveis; real (BRL) e dólar (USD) com conversão pela cotação
  diária de `open.er-api.com` (única ida à internet); português e inglês.
- **Aparência e privacidade.** Tema claro, escuro ou do sistema, paleta para
  daltonismo (Okabe–Ito), ícone da aba dinâmico ou fixo e botão para ocultar
  valores (`•••••`).
- **Offline, backups e dados.** Funciona sem o servidor no navegador (instalável
  como app pelo Chrome) e sincroniza quando ele volta. Tudo fica em
  `dados/registro.json`, com backup diário automático do último ano em
  `dados/backups/` e exportação/importação em JSON (substituir ou juntar).

## Telas

**Histórico**: cada dia editável com tipo, almoço, valor do dia, valor da hora e saldo semanal.

![Histórico no tema claro: dias de outubro com chegada, almoço, saída, horas trabalhadas, valor do dia e valor da hora, semanas de férias no meio](.github/tela-historico.png)

**Estatísticas**: médias do período, horas contra a meta, saldo acumulado e expediente dia a dia.

![Estatísticas no tema escuro: média de 17h50 por dia, saldo de +626h45, expediente médio 03:22–23:18 e gráficos de barras, linha com trecho negativo em vermelho e expediente dia a dia](.github/tela-estatisticas.png)

**Ajustes**: meta semanal, bolsa, moedas, idioma, tema, cores, ícone da aba, feriados extras, backups e exportação/importação.

![Ajustes no tema escuro: 10 horas por semana, bolsa de 1000000000, ícone da aba, feriados extras como Dia da Mentira, backups e exportação/importação](.github/tela-ajustes.png)

## Escopo

- **Local e individual.** Atende só em `127.0.0.1` no Linux, usando apenas a
  biblioteca padrão do Python 3.8+.
- **Semana de segunda a sexta.** Finais de semana e feriados só entram no saldo
  quando têm registro ou são marcados como dia útil em Ajustes.
- **Bolsa por mês.** Alterar a bolsa vale do mês atual em diante, preservando o
  valor dos meses anteriores.
- **Cotação do dia.** Ao exibir em moeda diferente da bolsa, todos os meses
  usam a cotação atual (sem internet, vale a última guardada ou a da bolsa).

## Instalar no Linux

```sh
git clone https://github.com/GuiAzevedo04/ponteiro.git ~/Documentos/horas
cd ~/Documentos/horas
python3 servidor.py
```

Abra http://localhost:8765 (ou instale como app pelo ícone na barra do Chrome).
Para subir automático na sessão com `systemd`:

```sh
mkdir -p ~/.config/systemd/user
cp autostart/horas.service ~/.config/systemd/user/
systemctl --user daemon-reload
systemctl --user enable --now horas.service
```

| Ação | Comando |
|---|---|
| Ver status / logs | `systemctl --user status horas.service` / `journalctl --user -u horas.service -n 50` |
| Atualizar | `git -C ~/Documentos/horas pull && systemctl --user restart horas.service` |
| Trocar a porta | acrescente `Environment=HORAS_PORTA=8800` em `[Service]` no `horas.service` |
| Desligar | `systemctl --user disable --now horas.service` |

## Licença

MIT ([`LICENSE`](LICENSE)). Fonte IBM Plex Sans em `pagina/fontes/` sob a
licença OFL ([`pagina/fontes/OFL.txt`](pagina/fontes/OFL.txt)).
