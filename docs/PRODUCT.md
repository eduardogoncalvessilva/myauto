# PRODUCT.md — MyAuto (Garagem Pessoal Inteligente)

## 1. Visão Geral e Problema

**Problema:** Manter um veículo em dia exige acompanhar dezenas de itens (óleos, filtros, fluidos, pneus, freios, bateria, documentação e parcelas de seguro) com regras diferentes — alguns vencem por **quilometragem**, outros por **tempo**, e a maioria pelo **que vencer primeiro**. Sem um sistema centralizado, é fácil perder prazos ou não saber o estado real do veículo.

**Solução:** O **MyAuto** é uma aplicação web responsiva (desktop e mobile) para gerenciar a saúde, os custos e as manutenções de veículos com clareza visual imediata, combinando um **showroom 3D interativo** com **painel de prazos, alertas, gráficos e histórico**. Além do uso prático no dia a dia (no posto ou na oficina), o projeto é desenhado com acabamento visual de alto nível para compor **portfólio**.

---

## 2. Veículo Pré-Cadastrado (v1)

O sistema nasce pré-configurado para o veículo principal do proprietário, mantendo todos os campos editáveis:

- **Marca / Modelo:** Chevrolet Onix Hatch MT
- **Ano:** 2021
- **Cor:** Cinza
- **Motorização:** 1.0 Aspirado
- **Câmbio:** Manual
- **Especificações editáveis no perfil:** Apelido, placa, cor, quilometragem atual (`current_km`), especificação do óleo do motor, calibragem recomendada (dianteira/traseira) e observações gerais.

> **Nota:** Os intervalos iniciais de manutenção devem ser conferidos e ajustados conforme o Manual do Proprietário do veículo.

---

## 3. Modos de Acesso (Uso Pessoal + Portfólio)

Para atender ao uso real sem comprometer a privacidade e ainda permitir demonstração pública no portfólio:

1. **Modo Demo (Público — Rota Inicial):**
   - Acessível sem login para qualquer visitante do portfólio.
   - Carrega dados de exemplo em estado local do navegador (`localStorage` + `IndexedDB` para modelos 3D na v1.5), com opção de **Resetar Demo** a qualquer momento.
2. **Modo Pessoal (Privado):**
   - Acesso via login simples de proprietário único (Supabase Auth).
   - Lê e grava os dados reais dos veículos no banco de dados (PostgreSQL com RLS).

---

## 4. Non-Goals (Fora do Escopo Atual)

Para manter o produto enxuto e sustentável, ficam fora do escopo imediato:

- Múltiplos usuários, perfis de família ou compartilhamento de veículos entre contas.
- Integração com sistema financeiro pessoal externo.
- Controle de abastecimento e cálculo de consumo (km/L) *(planejado para v2)*.
- Upload de anexos (fotos de notas fiscais, PDFs de manual/CRLV) *(planejado para v2)*.
- Notificações push/e-mail/Telegram em segundo plano *(planejado para v2)*.

---

## 5. Escopo Funcional por Fase

### 5.1. v1 — Base Entregue (Concluído)

1. **Identidade Visual & Navegação Multi-Página:**
   - Marca **MyAuto** (ícone vetorial + wordmark horizontal + favicon SVG).
   - Sidebar retrátil à esquerda (desktop), Header fixo com tema Claro/Escuro e **Bottom Tab Bar** nativa no mobile.
   - 4 páginas dedicadas: `/` (Visão Geral 3D), `/manutencoes`, `/historico` e `/veiculo`.
2. **Showroom 3D Interativo:**
   - Modelo `.glb` otimizado com Draco + WebP (825 KB), auto-enquadramento, tingimento metálico cinza e rotação 360° bidirecional (esquerda/direita) com pausa inteligente fora da viewport.
   - Pinos minimalistas clicáveis (*Motor*, *Rodas*, *Cabine*, *Docs*), foco cinematográfico de câmera, anéis 3D pulsantes por região e **Painel de Inspeção 3D** (flutuante no desktop / Bottom Sheet no mobile).
3. **Motor de Manutenção (Regra Dupla) & Odômetro:**
   - Atualização rápida de `current_km` (com bloqueio para valores menores que o atual) e recálculo instantâneo.
   - Classificação automática (**Em dia**, **Atenção**, **Vencido**), CRUD completo de itens e filtros recolhíveis.
4. **Histórico, Custos e Gráficos:**
   - Registro de serviços renovando o ciclo automaticamente, filtros por período (*Tudo*, *12 meses*, *Este ano*), KPIs e gráficos recolhíveis de **Gastos por Mês** e **Gastos por Categoria** (`Recharts`).
5. **Central de Notificações & Feedback:**
   - Sino no Header com contador vermelho de não lidas, marcação individual/em massa como lida, lembrete configurável de **Parcela do Seguro** e Toaster (`sonner`).

---

### 5.2. v1.5 — Evolução de Produto e Portfólio (Próxima Fase)

1. **PWA (App Instalável no Celular):**
   - `src/app/manifest.ts` + ícones `192×192` e `512×512` derivados da logo **MyAuto**, permitindo instalar na tela inicial do Android/iOS em modo `standalone` (tela cheia sem barra do navegador).
2. **Dossiê de Manutenção em PDF (`jsPDF` + `jspdf-autotable`):**
   - Botão **"Exportar PDF"** em `/historico` gerando um relatório vetorial 100% no cliente (sem backend e compatível com React 19) com logo MyAuto, dados do veículo, tabela completa de serviços, oficinas e total investido — ideal para controle pessoal e valorização na revenda.
3. **Lembretes Personalizados + Integração Leve com Google Agenda:**
   - Permitir criar lembretes rápidos extras além da Parcela do Seguro (ex.: *IPVA*, *Lavagem*, *Renovar CNH*) no painel de notificações.
   - Botão **"Adicionar ao Google Agenda"** (1 clique) em lembretes e prazos de manutenção, abrindo o Google Calendar pré-preenchido (título, data, descrição e recorrência mensal `RRULE` quando aplicável), sem necessidade de OAuth/Google Cloud Console.
4. **Multi-Veículos (Carros, Motos e outros) + Tela `/garagem`:**
   - Nova tela **`/garagem`** listando todos os veículos cadastrados com resumo de saúde (*Vencidos / Atenção / Em dia*), botão **"+ Novo Veículo"** e seletor rápido no Header (`activeVehicleId` no `GarageContext`, mantendo todas as demais rotas simples).
   - Suporte a `vehicle_type` (`'car' | 'motorcycle'`) com **templates automáticos de manutenção** (ex.: moto nasce com *Óleo 2.000–3.000 km*, *Kit Relação/Corrente*, *Pastilhas*, *Pneus*, *Filtro de Ar*, *Licenciamento*).
   - Catálogo de **modelos 3D prontos leves** (*Hatch*, *Moto*, etc.) como opção rápida para quem não tiver um `.glb` próprio.
5. **Upload de `.glb` + Análise no Navegador + Seletor de Cor Inteligente:**
   - Ao criar/editar um veículo, permitir enviar um arquivo `.glb` próprio (limite recomendado até 15 MB).
   - **Análise instantânea no cliente:** preview 3D ao vivo exibindo tamanho (MB), contagem de vértices e selo de performance (*Leve / Moderado / Pesado*), com auto-enquadramento (`Box3`) e remoção automática de luzes/nós auxiliares.
   - **Seletor de cor condicional:** detecta automaticamente se o modelo possui lataria recolorível (material sólido ou `COLOR_0` claro); se sim, habilita paleta rápida de cores automotivas (*Cinza, Branco, Preto, Prata, Vermelho, Azul*); caso contrário, preserva a cor original do modelo.
   - **Persistência:** `IndexedDB` no Modo Demo (superando o limite de 5 MB do `localStorage`) e **Supabase Storage** no Modo Pessoal.

---

### 5.3. v1.6 — Gestão Real & Inteligência de Manutenção (Implementado)

1. **Abastecimento Rápido & Consumo Real:**
   - Cadastro em ~5 segundos com suporte nativo a **Mistura Flex** (ex.: R\$ 100 = R\$ 50 Gasolina + R\$ 50 Etanol) **sem exigir litros**, atualização automática do odômetro e aba dedicada em `/historico` (`R$/km` e `km/L` em tanque cheio).
2. **Previsão de Gastos nas Manutenções:**
   - Campo opcional `estimated_cost` por item e card de resumo em `/manutencoes` separando **Imediato (Vencidos)** e **Em breve (Atenção)**.
3. **Guia de Peças & Contatos de Emergência (`/veiculo`):**
   - Lista de peças compatíveis com cópia em 1 clique e contatos de emergência/oficina (Guincho 24h, Mecânico, Borracheiro, Seguradora) com atalhos diretos `tel:` e WhatsApp.
4. **Quarto Status de Manutenção — "A verificar" (Onboarding de Carro Usado):**
   - Novo status `to_verify` para itens sem histórico comprovado (ação rápida **"Não sei quando foi feito"** em 1 toque no card e no modal de edição), sem forjar datas antigas nem distorcer alertas/gráficos de atraso real. Limpa automaticamente ao registrar o serviço.
5. **Toggle de Uso Normal vs. Uso Severo (`/veiculo`):**
   - Seletor `usage_profile` (`normal` | `severe`). Em *Uso Severo*, reduz automaticamente pela metade (`50%`) os intervalos de **Motor e Fluidos**, **Pneus e Freios** e **Elétrica e Cabine**, preservando **Documentação** (`100%`).
6. **Código / Referência de Peça em cada Item:**
   - Campo opcional `part_code` em `MaintenanceItem` com exibição em pill e botão de **Copiar** em 1 clique no card de manutenção.
7. **Botão "Resumo para a Oficina" (WhatsApp):**
   - Modal em `/manutencoes` que gera texto limpo e copiável (com abertura direta no WhatsApp ou envio para mecânico salvo) listando especificações obrigatórias (`oil_spec`, calibragem) e itens *Vencidos*, *Atenção* e *A verificar* com seus códigos de peça.
8. **Score de Saúde do Veículo (0 a 100):**
   - Índice visual único com anel circular na Visão Geral 3D (`/`) ponderado por criticidade (`Motor: 3.0`, `Pneus e Freios: 2.8`, `Elétrica e Cabine: 1.5`, `Documentação: 1.2`).
9. **Postos de Combustível & Rendimento por Posto (`/postos`):**
   - Cadastro de postos da cidade (compartilhados entre todos os veículos do usuário) com bandeira, bairro/cidade, observações e captura opcional de GPS em 1 toque.
   - Seleção rápida do posto no `FuelModal` via shadcn `Select`, cadastro rápido inline e pré-seleção automática por GPS quando o usuário está próximo (< 250 m) de um posto salvo.
   - Ranking e gráfico comparativo de rendimento (**km a cada R\$ 100** e **R\$/km**, além de `km/L` em tanque cheio), com filtro por tipo de combustível (*Mistura Flex / Gasolina / Etanol*), proteção anti-outlier e inspetor individual por posto.

---

### 5.4. v2 — Evoluções Futuras (Roadmap)

- **Comparativo de Orçamentos por Serviço:** salvar 2–3 orçamentos de oficinas diferentes para o mesmo item de manutenção, destacar o menor preço e aprovar/registrar direto em `/historico`.
- **Checklist Pré-Viagem:** conferência rápida antes de pegar estrada (pneus, estepe, fluidos, palhetas, documentos).
- **Custo Total por Km (TCO completo):** consolidar manutenção + combustível + seguro + impostos em custo mensal e por km rodado.
- Sincronização 100% automática com **Google Calendar API** (OAuth 2.0 no Modo Pessoal).
- Upload de notas fiscais, documentos e modelos `.glb` customizados no **Supabase Storage**.
- Alertas ativos externos por e-mail ou Telegram.

---

## 6. Modelo de Dados Conceitual

- **`Vehicle`**: `id`, `owner_id`, `vehicle_type` (`car` | `motorcycle`), `name`, `brand`, `model`, `trim`, `year`, `engine`, `transmission`, `color`, `paint_hex`, `plate`, `current_km`, `usage_profile` (`normal` | `severe`), `oil_spec`, `tire_pressure_front`, `tire_pressure_rear`, `model_url`, `model_rotation`, `custom_hotspots`, `insurance_reminder`, `custom_reminders`, `notes`, `updated_at`
- **`MaintenanceItem`**: `id`, `vehicle_id`, `name`, `category` (`motor` | `pneus_freios` | `eletrica_cabine` | `documentacao`), `region_hotspot` (`engine` | `wheels` | `cabin` | `general`), `description`, `interval_km`, `interval_months`, `last_service_km`, `last_service_date`, `warning_km_threshold`, `warning_days_threshold`, `estimated_cost`, `needs_verification`, `part_code`
- **`MaintenanceLog`**: `id`, `vehicle_id`, `item_id`, `item_name`, `service_date`, `service_km`, `cost`, `location`, `notes`, `created_at`
- **`FuelLog`**: `id`, `vehicle_id`, `date`, `odometer_km`, `fuel_kind` (`gasoline` | `ethanol` | `flex_mix`), `total_amount`, `gasoline_amount`, `ethanol_amount`, `price_per_liter`, `liters`, `full_tank`, `station`, `station_id`, `notes`
- **`GasStation`**: `id`, `owner_id`, `name`, `brand`, `city`, `neighborhood`, `notes`, `latitude`, `longitude`, `created_at`
- **`SavedPart`**: `id`, `vehicle_id`, `name`, `code`, `notes`
- **`SavedContact`**: `id`, `vehicle_id`, `name`, `role`, `phone`, `notes`

---

## 7. Arquitetura e Stack Técnica

- **Framework Web:** Next.js 16 (App Router) + React 19 + TypeScript
- **Estilização & UI:** Tailwind CSS v4 + shadcn/ui (Radix UI + CVA) + Plus Jakarta Sans + Sonner (Toaster)
- **Gráficos & PDF:** Recharts + `jsPDF` / `jspdf-autotable` *(v1.5)*
- **Renderização 3D:** Three.js + React Three Fiber (`@react-three/fiber` + `@react-three/drei`) + Draco local
- **Backend e Banco de Dados:** Supabase (PostgreSQL + RLS + Auth + Storage na v1.5)
- **Hospedagem:** Vercel
