# Unicorn Wonderland

A free single-player browser playground with three animals, baby dinosaurs, walking flowers and snacks.

## Run locally

Use Node.js 20 or newer. Run npm ci, npm run build and npm run serve. The static build is in out.

## GitHub Pages

The docs folder contains the checked-in playable build. Publish main from /docs in the repository's Pages settings. After making changes, run npm run build and copy the updated contents of out into docs before committing. Keep docs/.nojekyll in place.

The game uses MIT-licensed Phaser. Its license notice is in docs/phaser-LICENSE.md. Artwork and audio are included locally. The game supports offline play after an initial visit over HTTPS.

## Family Play

For multiplayer on your own home Wi-Fi, see [the Family Play server and setup guide](family-play/README.md).
