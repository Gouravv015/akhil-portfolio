# Akhil Saurabh — Portfolio (earlier version)

**Live:** https://gouravv015.github.io/akhil-portfolio/

An earlier portfolio for **Akhil Saurabh**, AI Software Engineer, built with **Vite, GSAP, Lenis and three.js**.

> The current portfolio is at **https://gouravv015.github.io/** ([source](https://github.com/Gouravv015/Gouravv015.github.io)).

Designed and developed by **Gourav**.

---

## What's on the page

| Part | What it does | Code |
|---|---|---|
| **Preloader** | A "diffusion model" denoises full-screen pixel static into the wordmark. Those pixels then fly to the hero and become the real heading. | `src/preloader.js` |
| **Hero / About** | Intro and about, with React Bits-style effects (Tech Text, Folder Float, Pixel Trail) written on GSAP. | `src/bits.js`, `src/polish.js` |
| **Work** | Project cards on the inside of a spinning 3D drum, viewed through a fisheye lens. | `src/work.js` |
| **Case studies** | A full-screen case study for each project, opened with a pixel-sweep transition. | `src/case.js`, `src/pixels.js` |
| **Experience / Stack / Contact** | The rest of the one-page site. | `index.html`, `src/styles.css` |
| **Ask Akhil** | A small chat (AKHIL.EXE) that answers questions about Akhil from prepared answers. | `src/ask.js` |
| **Sound** | A tiny Web Audio synth for UI blips, with one on/off switch remembered per visitor. | `src/sound.js` |

All copy and project data live in `src/content.js`. The facts come from Akhil's résumé and the BUDDY README.

`src/studio.js` and `src/studio/` hold an experimental 3D studio version of the site (a three.js room). It's no longer loaded by the page.

## Tech

- **Vite 7**
- **GSAP 3.13** (ScrollTrigger)
- **Lenis**
- **three.js 0.178**
- **simple-icons**

## Getting started

```bash
npm install
npm run dev          # local dev server
npm run build        # production build in dist/
npm run preview      # preview the build
node --test src/     # chat tests
```

## Deploying

```bash
npm run deploy
```

This builds the site and force-pushes `dist/` to the `gh-pages` branch, which GitHub Pages serves. Asset paths are relative (`base: './'`), so the build works from any sub-path.

## Project structure

```
index.html
src/
  main.js        entry: smooth scroll and section setup
  content.js     projects, case studies and chat answers
  preloader.js   pixel-diffusion preloader
  work.js        3D drum of project cards
  case.js        case-study dialog
  pixels.js      pixel-sweep transition
  bits.js        Tech Text, Folder Float, Pixel Trail
  polish.js      hover, magnetic buttons, sound toggle, small motion
  ask.js         Ask Akhil chat (+ ask.test.js)
  sound.js       Web Audio blips
  styles.css     styles
  studio.js, studio/, studio.css   unused 3D studio version
```
