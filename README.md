# Magic ASCII Portrait

A small web gallery that turns images into a "magic" ASCII reveal. Each image loads as scrambled ASCII characters that gradually lock into the portrait, then fades into the original photo.

## Features

- **ASCII Reveal Animation** – Images start as scrambled characters and progressively resolve into the final ASCII portrait.
- **Photo Fade-In** – After the reveal, the real image fades in smoothly.
- **Animated Image Support** – For animated formats (when `ImageDecoder` is available), frames play once as ASCII before revealing the original looping image.
- **Responsive Gallery Grid** – Card layout adapts to different screen sizes.
- **Lazy Loading** – Images use browser lazy loading and are animated when they enter the viewport.
- **Simple Image Manifest** – `images.json` controls which files from `img/` are shown.

## Tech Stack

- HTML5
- CSS3
- JavaScript (Canvas API, IntersectionObserver, Fetch API)
- Python 3 (optional, for regenerating `images.json`)

## Project Structure

```text
mascii/
├── img/                  # Source images displayed in the gallery
├── tools/
│   └── build_images.py   # Generates images.json from img/
├── images.json           # Image filename manifest
├── index.html            # Page markup
├── styles.css            # Layout and styling
├── wallpaper.js          # ASCII rendering and reveal logic
├── LICENSE
└── README.md
```

## Getting Started

### 1. Clone the repository

```bash
git clone <your-repo-url>
cd mascii
```

### 2. Run with a local server

This project loads `images.json` with `fetch()`, so open it through a local web server (not by double-clicking `index.html`).

**VS Code (Live Server):**
1. Open the project folder in VS Code.
2. Install the **Live Server** extension (if needed).
3. Open `index.html` and choose **Open with Live Server**.

You can also use any other static server, for example:

```bash
python -m http.server
```

Then open the shown local URL in your browser.

## Adding Images

1. Add image files to the `img/` folder.
2. Regenerate the manifest:

```bash
python tools/build_images.py
```

This scans `img/` for supported image files and writes their names to `images.json`.

Supported extensions: `.jpg`, `.jpeg`, `.png`, `.gif`, `.webp`, `.bmp`, `.avif`.

## How It Works

1. The page reads image filenames from `images.json`.
2. Each gallery card creates an image element and a canvas overlay.
3. When a card enters the viewport, the image is sampled into a character grid.
4. The canvas renders scrambled characters that lock into the target ASCII over time.
5. Once the reveal finishes, the ASCII canvas fades out and the original image fades in.

## Notes

- Animated frame decoding uses the `ImageDecoder` API when available; if unavailable or unsupported, the app falls back to the static ASCII reveal.
- For best results, use a local server so `images.json` and images can be fetched correctly.

## License

MIT License. See [LICENSE](LICENSE) for details.
