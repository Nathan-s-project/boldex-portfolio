# Exhibition preview

Open index.html directly in Chrome, keeping the repository folders together.
The room uses a bundled classic script and embedded texture data in file mode.
For a local server, run python3 -m http.server 8000 from this directory and open http://localhost:8000.

The editable scene is gallery-room.js. After editing it, rebuild the browser bundle with:

    npx --yes esbuild gallery-room.js --bundle --format=iife --platform=browser --target=es2020 --minify --outfile=gallery-room.bundle.js

After changing WebP artwork or the portrait, regenerate file-mode textures with:

    python3 tools/build-room-assets.py

The portrait is a separate transparent image at assets/portraits/cinematic/joseph-nathan-waist-up.webp. The original PNG remains alongside it.
