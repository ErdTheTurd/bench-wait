# Bench Wait

A quiet watercolor game about sitting on a bench. You draw who is waiting, sit down, and watch other people come and go. Their little paper tags say how long they have been there. When the minutes drag, there are three small ways to pass them.

## Play

From this folder, start any static server (ES modules do not load from a `file://` page):

```bash
python3 -m http.server 4173
```

Open `http://localhost:4173`.

- Draw a person: shape, skin, hair, face, clothes, and a few things they carry. **Try another** shuffles the drawing. **Sit down** keeps them on this device.
- On the bench, your own wait counts up. Other people arrive, wait, and leave when a bus, a bicycle, or a dog comes. Tap or hover a tag to read what they are doing.
- Pass the time with **count the pigeons**, **catch the leaves**, or **the notebook** (a scratched game of tic-tac-toe).
- **Sound** is off until you turn it on. It is a soft generated hush, not a recording.
- The person and the total time waited are stored in `localStorage` under `bench-wait-v1`.

Mouse and touch both work. On a narrow screen the stop tightens around the bench.

## GitHub Pages

`.github/workflows/pages.yml` deploys the static site on every push to `main`. In the repository settings, set **Pages → Build and deployment → Source** to **GitHub Actions**. The workflow does not run for an unmerged pull request, and Pages will 404 until that setting is on.

## Fonts

Hand-lettered display type is [Caveat](https://github.com/googlefonts/caveat) (SIL Open Font License). Body type is [Literata](https://github.com/googlefonts/literata) (SIL Open Font License). Latin subsets and the full license texts live in `fonts/`.

## Art

People, the park, the pigeons, and the leaves are original SVG drawn in the page: wobbly paths, layered washes, and SVG filters (`feTurbulence`, `feDisplacementMap`, paper grain). Nothing here is a photo, a stock illustration, or a copied character.
