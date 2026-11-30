// relative asset paths so the build works from any folder or host (GitHub Pages subpath, claude.ai page)
export default {
  base: './',
  build: { rollupOptions: { input: { main: 'index.html', classic: 'classic.html' } } },
};
