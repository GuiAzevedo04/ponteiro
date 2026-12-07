# Horas

**Quanto já trabalhei hoje, que horas posso sair e quanto a bolsa já rendeu no
mês, num relance.** Controle de ponto pessoal para quem tem meta semanal de
horas e bolsa ou salário mensal — local, sem conta e sem nuvem.

<img src=".github/tela-hoje.png" width="640" alt="Tela Hoje (tema escuro, português, BRL, dados fictícios): 04:37:18 trabalhadas, chegada às 08:30, Posso sair às 15:30, R$ 115,54 feitos hoje e R$ 2.665,54 no mês">

<sub>Exemplo com dados fictícios (30h/semana, bolsa de R$ 3.000,00).</sub>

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

**Histórico** *(tema claro · português · BRL)*: dias editáveis com tipo, almoço, feriados, férias, valor do dia, valor da hora e saldo semanal.

<img src=".github/tela-historico.png" width="640" alt="Histórico (tema claro, português, BRL, dados fictícios): dias de outubro com chegada, almoço, saída, feriados, férias, R$ 150,00 por dia e saldo semanal">

<sub>Exemplo com dados fictícios (outubro com feriados e férias simuladas).</sub>

**Estatísticas** *(tema escuro · inglês · USD)*: médias do período, horas contra a meta, saldo acumulado e expediente dia a dia com conversão para dólar.

<img src=".github/tela-estatisticas.png" width="640" alt="Estatísticas (tema escuro, inglês, USD, dados fictícios): média de 6h 01m por dia, saldo de +1h 15m, expediente médio 8:29 AM–3:46 PM, valor da hora $4.64 e gráficos com queda em vermelho">

<sub>Exemplo com dados fictícios (mesmos registros convertidos para USD).</sub>

**Ajustes** *(tema claro · conversão BRL → USD)*: meta semanal, bolsa com cotação diária, idioma, tema, cores, ícone da aba, feriados extras, backups e exportação/importação.

<img src=".github/tela-ajustes.png" width="380" alt="Ajustes (tema claro, português, conversão BRL para USD, dados fictícios): 30h por semana, bolsa de 3000, cotação 1 BRL = 0,1818 USD, ícone da aba, feriados extras, backups e exportação/importação">

<sub>Exemplo com dados fictícios (Fulano de Tal (exemplo), bolsa e feriados simulados).</sub>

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
