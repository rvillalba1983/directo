/* sw.js — Service worker de Directo: todo el trabajo lo hace el común (/musica-comun/v1/base/sw-base.js). */
self.MUSICA_SW = { cache: 'directo-', fijos: [] };
importScripts('/musica-comun/v1/base/sw-base.js');
