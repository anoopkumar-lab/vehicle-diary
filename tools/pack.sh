#!/bin/bash
# Copies the app into repo/ with the installable-app extras. Run after any change, and raise V in repo/sw.js.
set -e; cd "$(dirname "$0")/.."
cp -r style.css logic.js art.js forms.js cloud-config.js cloud.js account.js app.js privacy.html fonts tools repo/
sed 's#<!--head-->#<meta name="theme-color" content="\#ffc71f" media="(prefers-color-scheme: light)"><meta name="theme-color" content="\#d39f00" media="(prefers-color-scheme: dark)"><link rel="manifest" href="manifest.json"><link rel="icon" href="icon-192.png"><link rel="apple-touch-icon" href="icon-192.png">#; s#<script>boot()</script>#<script>boot();if("serviceWorker"in navigator)navigator.serviceWorker.register("sw.js")</script>#' index.html > repo/index.html
