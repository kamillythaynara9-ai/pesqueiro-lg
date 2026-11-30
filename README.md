# Pesqueiro LG · pedido pelo celular

App do cliente do Pesqueiro LG. A pessoa escaneia o QR code do ponto do lago (ou da mesa), entra com Google ou e-mail (ou pede sem conta), escolhe no cardápio e o pedido chega na cozinha com o local certo. Ela acompanha cada pedido: Enviado, Preparando, Pronto (a caminho) e Entregue. O pagamento é no caixa.

- Site estático (HTML, CSS e JS puro), pronto para a Vercel, sem build.
- Endereço de cada ponto: `https://SEU-SITE/?p=L3` (lago) ou `?p=M2` (mesa). As placas saem prontas no sistema interno (QR codes).
- Sem `config.js` preenchido roda em **modo demonstração** (dados só no próprio celular, a cozinha "anda sozinha").
- Para ligar de verdade: preencher `config.js` com a URL e a chave anon do Supabase. O banco está em `banco.sql`, no repositório `sistema-pesqueiro-lg`.

Feito pela DERS.
