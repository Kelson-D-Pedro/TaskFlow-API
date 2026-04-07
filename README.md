# TaskFlow API

API REST para gestão de tarefas, focada em boas práticas de engenharia de software.

## 📖 Visão Geral

O TaskFlow API é um backend inspirado em ferramentas como Trello e Todoist. Permite que utilizadores criem contas, autentiquem-se e gerenciem projectos e tarefas de forma estruturada.

Este projeto não tem como objetivo inovar no domínio do problema, mas sim demonstrar rigor na execução, domínio técnico e solidez na implementação.

## 🎯 Objectivos

- Demonstrar domínio de:
  - Arquitetura de software (modular, escalável)
  - Autenticação e autorização
  - Modelagem de dados
  - Testes automatizados
  - Integração contínua (CI/CD)
  - Documentação de APIs

## 🚀 Funcionalidades

### Autenticação
- Registo de utilizador
- Login com JWT
- Refresh tokens
- Proteção de rotas

### Projectos
- Criar, listar, actualizar e remover projectos
- Associação de projectos a utilizadores

### Tarefas
- Criar tarefas dentro de projectos
- Atribuir:
  - Prioridade
  - Data limite
  - Estado (pendente, em progresso, concluída)
- Actualizar e remover tarefas

## 🏗️ Arquitetura

- Estrutura modular
- Separação de responsabilidades (controllers, services)
- Validação de dados centralizada
- Uso de DTOs
- Princípios de Clean Architecture

## 🔐 Segurança

- Autenticação baseada em JWT
- Refresh token strategy
- Hash de passwords (bcrypt ou equivalente)
- Validação de inputs
- Proteção contra acessos indevidos

## 🧪 Testes

- Testes unitários
- Testes de integração
- Cobertura de endpoints críticos

## 🔄 CI/CD

- Pipeline automatizado para:
  - Lint
  - Testes
  - Build
- Preparado para deploy contínuo

## 📚 Documentação

- Documentação via Swagger / OpenAPI
- Exemplos de requests/responses
- Definição clara de contratos da API

## 🛠️ Tecnologias (ajusta conforme implementares)

- Node.js
- NestJS / Express
- TypeScript
- PostgreSQL
- Prisma
- Docker

## ⚙️ Setup

```bash
# Clonar repositório
git clone https://github.com/Kelson-D-Pedro/taskflow-api.git

# Instalar dependências
npm install

# Configurar variáveis de ambiente
cp .env.example .env

# Rodar migrations
npm run migrate

# Iniciar servidor
npm run start:dev
