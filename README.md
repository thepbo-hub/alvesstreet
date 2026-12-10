# ALVE'S STREET — E-commerce & Atendimento via WhatsApp

Aplicação full-stack em React, TypeScript, Tailwind CSS e Express para configuração de pedidos e encaminhamento ao WhatsApp pessoal da loja.

## Variáveis de Ambiente

Copie `.env.example` para `.env` e configure conforme necessário:

### WhatsApp Pessoal da Loja
A loja utiliza exclusivamente o link pessoal do proprietário (sem WhatsApp Business Platform nem WhatsApp Cloud API):

- `WHATSAPP_FALLBACK_LINK`: link oficial de atendimento no WhatsApp (`https://wa.link/iyy808`).

O envio no cliente utiliza:
1. **Compartilhamento nativo do navegador** (`navigator.share` / `navigator.canShare` com arquivos) para enviar a mensagem do pedido junto com a imagem original diretamente para o WhatsApp quando suportado pelo dispositivo.
2. **Fluxo manual assistido** quando o navegador não suporta compartilhamento de arquivos: botão para baixar a imagem original, copiar a mensagem estruturada do pedido e abrir `https://wa.link/iyy808` para anexar manualmente.

### Supabase (Opcional — Armazenamento de Imagens e Registro de Pedidos)
Quando configuradas no backend, as variáveis abaixo ativam o armazenamento privado no Supabase Storage e o registro auxiliar de pedidos. Quando ausentes, o servidor utiliza SQLite e armazenamento local privado em `data/`.

- `SUPABASE_URL`: URL do projeto Supabase (ex.: `https://seu-projeto.supabase.co`).
- `SUPABASE_SECRET_KEY`: chave secreta administrativa do novo padrão Supabase iniciada por `sb_secret_`. **Utilizada exclusivamente no servidor (`server/`) e nunca exposta ao navegador.**
- `SUPABASE_STORAGE_BUCKET`: nome do bucket privado no Supabase Storage (padrão: `custom-prints-private`).

### Outras Variáveis
- `APP_URL`: URL pública da aplicação.
- `FILE_RETENTION_DAYS`: prazo de retenção LGPD em dias (padrão: `90`).

## Scripts

```bash
npm run dev     # Servidor Express + Vite na porta 3000
npm run lint    # Verificação estática TypeScript (tsc --noEmit)
npm run build   # Build de produção em dist/
npm start       # Execução em produção (node server.ts)
```
