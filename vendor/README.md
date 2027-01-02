# Vendored libraries and fonts

Served from this site so the app works offline and sends no request to a CDN.

| File | Package | Licence | Used by |
| --- | --- | --- | --- |
| gsap/gsap.min.js | gsap 3.15.1 | GSAP standard "no charge" licence, https://gsap.com/standard-license | book-motion.js, silk-reader.js |
| gsap/SplitText.min.js, gsap/CustomEase.min.js | gsap 3.15.1 | same | silk-reader.js |
| gsap/Flip.min.js, gsap/CustomEase.min.js | gsap 3.15.1 | same | book-motion.js |
| motion/spring.min.js | motion 15.0.3 | MIT | book-motion.js |
| three/three.subset.min.js | three 0.160.0, named exports only | MIT | shelf-3d.js, concept-scene.js |
| three-world/three.module.min.js, three.core.min.js, OrbitControls.js | three 0.180.0 | MIT | world/world.js and its parts |
| pdfjs/pdf.min.js, pdf.worker.min.js | pdfjs-dist 4.10.38 | Apache 2.0 | pdf-reader.js, autopilot/imports.js |
| fonts/display-*.woff2 | Fraunces, weights 300 to 500 with optical size | SIL OFL 1.1 | Headings (`--font-display`) |
| fonts/read-*.woff2 | Literata | SIL OFL 1.1 | Book notes (`--font-read`) |
| fonts/type-*.woff2 | Instrument Sans | SIL OFL 1.1 | Study notes page (`reader-page.css`) |
| fonts/mono-latin.woff2 | Geist Mono | SIL OFL 1.1 | Study notes page labels |
| fonts/ui-*.woff2 | Manrope | SIL OFL 1.1 | Interface text (`--font-ui`) |
| fonts/hand-latin.woff2 | Caveat | SIL OFL 1.1 | Handwritten notes (`--font-hand`) |
| icon sprite in `index.html` | Lucide | ISC | Navigation and tools |

The GSAP files are the published `dist` builds without their source-map comments. To rebuild the Motion subset:

```
npm i motion@15.0.3 esbuild
echo "export {motionValue,springValue,styleEffect} from 'motion';" > entry.js
npx esbuild entry.js --bundle --minify --format=iife --global-name=PsychDeskSpring --target=es2020
```

The three.js subset is built the same way, with `--format=esm`, from the names imported at the top of `shelf-3d.js` and `concept-scene.js`.

`three-world/` and `pdfjs/` hold the published files unchanged, so they can be compared with the npm packages named above. The two PDF.js files end in `.js` here and in `.mjs` there: the version check reads only `.js`. They are fetched when the World, or the first PDF, is opened, never at start-up. To take a new version, replace the files and write its number after `?v=` in `world/index.html` or `pdf-reader.js`.

The sources and licences of the Concept Lab's 3D models are in `concepts/models/README.md`.
