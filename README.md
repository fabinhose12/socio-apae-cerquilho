# Sócio Contribuinte • APAE de Cerquilho

Plataforma web desenvolvida como **Projeto de Extensão Universitária** do curso de **Sistemas de Informação (Anhanguera)** para apoiar a **APAE de Cerquilho/SP** na captação e gestão de novos **Sócios Contribuintes** (doações mensais recorrentes a partir de R$ 20,00).

🔗 **Acesse em produção:** https://socio-apae-cerquilho.vercel.app

---

## 🎯 Problema e Solução
Organizações assistenciais dependem de previsibilidade financeira para manter atendimentos gratuitos de saúde, educação especial e assistência social. Esta aplicação oferece um canal digital acessível para que moradores e empresas de Cerquilho manifestem interesse em contribuir mensalmente, enquanto fornece à secretaria da APAE um painel administrativo seguro para gerenciar os contatos e ativar as contribuições pelos canais oficiais da instituição (PIX, boleto ou débito automático).

## ✨ Funcionalidades Principais
- **Termo de Adesão Digital:** Seleção de planos mensais a partir de R$ 20,00 (com opção de valor livre) e escolha da forma de pagamento preferida.
- **Integração Direta com WhatsApp:** Após o envio do formulário, o apoiador pode iniciar o atendimento diretamente com a secretaria da APAE com mensagem pré-preenchida.
- **Privacidade e Conformidade (LGPD):** O mural público da comunidade exibe apenas o primeiro nome e inicial do sobrenome (ou *Apoiador Anônimo*), mantendo WhatsApp, e-mail e valor individual restritos ao painel administrativo.
- **Painel Administrativo da Secretaria:** Protegido por autenticação (`ADMIN_PASSWORD`), permite visualizar contatos completos, iniciar conversa no WhatsApp com um clique, alternar status (*Aguardando Contato* / *Contribuinte Ativo*), acompanhar a receita mensal ativa estimada e ajustar a meta da campanha.
- **Ciclo do Plano com Margaridas:** ao ativar um sócio, ele recebe por e-mail a confirmação com a margarida dele. No vencimento mensal, recebe um lembrete com 7 dias para renovar com a secretaria. Sem renovação, o plano é encerrado e a margarida sai do jardim.
- **Relatório para a APAE:** todo dia, por volta das 9h, a secretaria recebe os planos a vencer, os vencidos já avisados e os encerrados (só quando há algo a mostrar).
- **Acessibilidade Inclusiva:** Barra superior dedicada com ajuste dinâmico de tamanho de fonte (`A-`, `A`, `A+`) e modo de **Alto Contraste**.

## 🛠️ Stack Tecnológica
- **Front-end:** Next.js (App Router), React, TypeScript e Tailwind CSS
- **Back-end:** Next.js Route Handlers (API REST)
- **Banco de Dados & ORM:** PostgreSQL (Neon Serverless) + Prisma ORM
- **E-mails:** Nodemailer pelo Gmail da APAE, com disparo diário pelo Vercel Cron
- **Infraestrutura:** GitHub & Vercel

## 🔐 Variáveis de Ambiente
| Variável | Para que serve |
|---|---|
| `DATABASE_URL` | Conexão com o PostgreSQL |
| `ADMIN_PASSWORD` | Senha da Área da Secretaria |
| `SMTP_USER` | Conta do Gmail que envia os e-mails |
| `SMTP_PASS` | Senha de app dessa conta (não é a senha normal) |
| `CRON_SECRET` | Texto aleatório longo que protege o disparo diário |

`SMTP_HOST` e `SMTP_PORT` são opcionais (padrão: `smtp.gmail.com`, porta 465).
