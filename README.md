# Puro Gardunho Trail Team

Site público da equipa: linha da época, atletas (com percentis), calendário por distância e provas.

- Gratuito: alojado no GitHub Pages, sem base de dados.
- Os dados estão em `data/epoca.json` (atletas, provas, inscrições e resultados).
- Percentil = (Total − Lugar) / (Total − 1) × 100. O 1.º lugar tem 100 e o último 0.
- Coletiva: mínimo de 3 atletas por distância (campo `min`), alterável prova a prova.
- Atletas menores aparecem só com as iniciais e sem foto (`"menor": true`).
- Fotos dos atletas: campo `foto` com o link da imagem. Fotos das provas: campo `fotos` com o link da pasta do Google Drive.

## Publicar
Settings → Pages → Source: "Deploy from a branch" → `main` / `(root)`.

## Próximas fases
1. Back office (login de administradores, edição de provas, inscrições e dados privados) com Supabase (plano gratuito).
2. Importação de resultados colando a tabela da cronometragem.
3. Redes sociais e galerias a partir de pastas do Google Drive.
