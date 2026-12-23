/*
 * config.js — Lo propio de Directo (nivel 3). El código común está en /musica-comun/v1/.
 */
window.MusicaApp = {
  web: 'directo',
  nombre: 'Directo',
  prefijo: 'musica-directo',        // claves del navegador: no cambiarlo nunca
  instalarTitulo: 'Instala Directo en tu ordenador o móvil; funciona sin conexión',

  // Utilidades que salen, en este orden (ids de Musica.registrar)
  herramientas: ['conciertos', 'repertorio', 'escenario', 'armonia'],
  // Una por pantalla, con menú abajo en el móvil (menu-abajo.js). Sin conciertos todavía, se empieza por las canciones
  menuAbajo: {
    nombres: { repertorio: 'Canciones', escenario: 'Escenario', armonia: 'Armonía' },
    inicio: () => (window.Directo && Directo.conciertos.length ? 'conciertos' : 'repertorio')
  },

  notacion: null                    // 'latina' (Do Re Mi), 'anglo' (C D E) o null = según el idioma
};
window.MusicaApp.version = ((document.currentScript && document.currentScript.src) || '').split('v=')[1] || '1';   // los diccionarios i18n/ van con la versión de config.js
