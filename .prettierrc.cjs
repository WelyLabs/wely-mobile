// Ionic's config, with Angular's template parser for every .html (Prettier only infers it for
// *.component.html, and the plain HTML one mangles @if/@for blocks in *.page.html).
const ionic = require('@ionic/prettier-config');

module.exports = { ...ionic, overrides: [...ionic.overrides, { files: '*.html', options: { parser: 'angular' } }] };
