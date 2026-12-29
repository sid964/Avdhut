# Vendored animation libraries

Served from this site so the app works offline and sends no request to a CDN.

| File | Package | Licence | Used by |
| --- | --- | --- | --- |
| gsap/gsap.min.js | gsap 3.15.1 | GSAP standard "no charge" licence, https://gsap.com/standard-license | book-motion.js, silk-reader.js |
| gsap/SplitText.min.js, gsap/CustomEase.min.js | gsap 3.15.1 | same | silk-reader.js |
| gsap/Flip.min.js, gsap/CustomEase.min.js | gsap 3.15.1 | same | book-motion.js |
| motion/spring.min.js | motion 15.0.3 | MIT | book-motion.js |
| fonts/psychdesk-display.woff2 | Fraunces, optical size 144, weight 300, basic Latin | SIL OFL 1.1 | Bookshelf title |

The GSAP files are the published `dist` builds without their source-map comments. To rebuild the Motion subset:

```
npm i motion@15.0.3 esbuild
echo "export {motionValue,springValue,styleEffect} from 'motion';" > entry.js
npx esbuild entry.js --bundle --minify --format=iife --global-name=PsychDeskSpring --target=es2020
```
