# Avisos de terceros

El código propio está bajo 0BSD (ver `LICENSE`). Los componentes de esta lista
**no** están bajo 0BSD: conservan su licencia y sus condiciones.

| Componente | Tipo | Licencia | Origen | Dónde |
|---|---|---|---|---|
| Código común de las apps (`/musica-comun/v1/…`) | dependencia propia | 0BSD (mismo autor) | https://github.com/rvillalba1983/musica-comun | se carga desde `/musica-comun/v1/` |
| lamejs (codificar grabaciones en MP3) | dependencia | LGPL-3.0 | https://github.com/zhuker/lamejs | lo carga musica-comun al grabar; no está en este repo |
| Anton | recurso (tipografía) | OFL-1.1 | Google Fonts | servida desde `/musica-comun/v1/fuentes/anton/` (con OFL.txt) |
| Figtree | recurso (tipografía) | OFL-1.1 | Google Fonts | servida desde `/musica-comun/v1/fuentes/figtree/` (con OFL.txt) |
| DM Mono | recurso (tipografía) | OFL-1.1 | Google Fonts | servida desde `/musica-comun/v1/fuentes/dm-mono/` (con OFL.txt) |
| Supabase | servicio | Términos de Supabase | https://supabase.com | sesión y métricas anónimas (vía musica-comun); un fork debe usar su propio proyecto |
| Iconos e imágenes (`img/`) | recurso | propios del autor, 0BSD | — | `img/` |
| Código asistido por IA (Claude) | IA | revisado y asumido por el autor; publicado como propio bajo 0BSD | commits con «Co-Authored-By: Claude» | todo el repo |
