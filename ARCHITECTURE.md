**TaskFlow-API Architecture**

Este documento descreve a arquitectura do `taskflow-api`: estrutura de pastas, modelo de dados (diagrama de entidades) e fluxo de uma request através do sistema. O conteúdo está em Português.

**Resumo**: API REST para gestão de tarefas (backend only). Autenticação com access + refresh tokens, blacklist de refresh tokens em Redis, PostgreSQL para persistência, NestJS + TypeScript + TypeORM, Docker Compose para infra local, Jest + Supertest para testes.

**Estrutura de Pastas**
- `src/`: código fonte da aplicação
  - `main.ts`: bootstrap da app
  - `app.module.ts`: módulo raiz
  - `common/`: guards, pipes, filtros, decorators e utilitários transversais
  - `modules/`
    - `auth/`: `auth.controller.ts`, `auth.service.ts`, `auth.module.ts`, DTOs, guards e estratégias JWT
    - `projects/`: controller, service, module, DTOs, entity
    - `tasks/`: controller, service, module, DTOs, entity

**Porquê esta organização**
- Modular: cada domínio (auth, projects, tasks) tem controller/service/module próprios.
- `common/` agrupa código reusável (ex.: `JwtAuthGuard`, filtros de excepção globais, ValidationPipe configurado com `class-validator`).

**Diagrama de Entidades (ER) — visão textual**

Tables principais:

- `users`
  - `id` UUID PK
  - `name` varchar
  - `email` varchar UNIQUE
  - `password_hash` varchar
  - `created_at` timestamp

- `refresh_tokens`
  - `id` UUID PK
  - `user_id` UUID FK -> `users.id`
  - `token` varchar (hash ou identificador)
  - `expires_at` timestamp
  - `is_revoked` boolean
  - `created_at` timestamp

- `projects`
  - `id` UUID PK
  - `user_id` UUID FK -> `users.id`
  - `name` varchar
  - `description` text
  - `created_at` timestamp

- `tasks`
  - `id` UUID PK
  - `project_id` UUID FK -> `projects.id`
  - `title` varchar
  - `description` text
  - `status` enum('pending','in_progress','completed')
  - `priority` enum('low','medium','high','urgent')
  - `due_date` timestamp NULLABLE
  - `created_at` timestamp
  - `updated_at` timestamp

Relações e constraints importantes:
- `users` 1:N `projects` (um utilizador tem muitos projectos)
- `projects` 1:N `tasks` (um projecto tem muitas tarefas)
- `refresh_tokens`  N:1 `users` (um utilizador pode ter várias sessões)
- `email` em `users` é UNIQUE
- `status` e `priority` definidos como ENUM no Postgres para integridade no nível do DB

Sugestões de constraints adicionais (recomendado):
- Check constraint para `due_date` em `tasks`: `CHECK (due_date IS NULL OR due_date >= now())` — evita datas limite no passado ao nível do DB.
- FK com `ON DELETE CASCADE` apenas quando fizer sentido; por exemplo não usar `CASCADE` em `projects -> tasks` se quiser obrigar validação antes de apagar um projecto. Preferir `RESTRICT` e validar na aplicação (regra de negócio: só apagar projecto se sem tarefas activas).

**Regras de negócio fundamentais (sumário)**
- Um utilizador só vê/manipula os seus próprios projectos e tarefas.
- Não é permitido criar uma tarefa com `due_date` no passado.
- Um projecto só pode ser apagado se não tiver tarefas activas (pending ou in_progress).
- Logout revoga refresh token: token é marcado como `is_revoked = true` e/ou adicionado à blacklist em Redis.

**Endpoints principais (resumo)**

- Auth
  - `POST /auth/register` — registar utilizador
  - `POST /auth/login` — retorna `{ accessToken, refreshToken }`
  - `POST /auth/refresh` — trocar refresh token por novo access token
  - `POST /auth/logout` — revogar refresh token

- Projects
  - `GET /projects` — listar projectos do utilizador autenticado
  - `POST /projects` — criar projecto
  - `GET /projects/:id` — detalhe
  - `PATCH /projects/:id` — atualizar
  - `DELETE /projects/:id` — apagar (só se sem tarefas activas)

- Tasks
  - `GET /projects/:id/tasks` — listar com filtros/paginação
  - `POST /projects/:id/tasks` — criar tarefa
  - `GET /projects/:id/tasks/:taskId` — detalhe
  - `PATCH /projects/:id/tasks/:taskId` — atualizar
  - `DELETE /projects/:id/tasks/:taskId` — apagar

Filtros de `GET /projects/:id/tasks`:
- `?status=pending|in_progress|completed`
- `?priority=low|medium|high|urgent`
- `?page=1&limit=10` — paginação
- `?sortBy=dueDate|priority&order=asc|desc`

**Fluxo de uma request (sequência resumida)**

1. Cliente faz request com headers/JSON para `Controller`.
2. **Global ValidationPipe** valida DTOs (class-validator). Request inválida -> 400.
3. **Auth Guard** valida JWT access token (se endpoint protegido). Token inválido/expirado -> 401.
4. Controller chama Service apropriado com dados validados.
5. Service executa lógica de negócio: valida autorizações de recurso (403 se tentar aceder recurso de outro utilizador), valida regras (ex.: due_date), e coordena repositórios/TypeORM.
6. Service usa repositórios/TypeORM para consultar/alterar PostgreSQL.
7. Eventuais blacklists de refresh tokens são consultadas no Redis (por exemplo no fluxo de refresh/logout).
8. Resposta é passada de volta ao Controller, transformada (se necessário) e enviada ao cliente. Excepções são capturadas por filtros globais e normalizadas.

Pontos de saída antecipada (erros comuns):
- 401 Unauthorized: token inválido/ausente
- 403 Forbidden: tentar aceder recurso de outro utilizador
- 400 Bad Request: validação falhada (DTO)

**Decisões técnicas (porquê)**
- NestJS: modularidade, DI e padrões que recrutadores esperam.
- TypeScript: tipagem forte para DTOs/entidades.
- PostgreSQL: relações e integridade (enums, constraints, migrations).
- TypeORM: integração com NestJS e suporte a migrations.
- Redis: blacklist de refresh tokens (dados voláteis com TTL).
- Docker Compose: ambiente local reproduzível (Postgres + Redis + API).
- JWT access (15m) + refresh (7d): equilíbrio entre UX e segurança. Logout -> blacklist.
- Migrations (não usar `synchronize: true` em produção): mostrar cuidado com evolução do schema.

**Checklist / Próximos passos recomendados**
- Gerar diagramas Mermaid/PNG para readme (ER + sequence flows).
- Verificar se `prisma/` existe e alinhar schema (actual repo usa TypeORM — se preferires Prisma, decidir qual usar).
- Adicionar uma secção curta no `README.md` com um link para este ficheiro.

Se quiseres, posso:
- gerar o diagrama ER em Mermaid e adicioná-lo aqui;
- criar um `docs/diagrams/` com PNGs (gerados a partir de Mermaid);
- actualizar o `README.md` para apontar para `ARCHITECTURE.md`.

---
Arquivo gerado automaticamente: `ARCHITECTURE.md`.
