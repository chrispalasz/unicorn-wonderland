# Host Unicorn Wonderland Family Play

You need Node.js 20 or newer and a computer connected to the same home Wi-Fi as the phones or tablets. Up to three players can play in a private room. Nobody needs a game account.

Clone or download this repository, then open a terminal in its root. Run these commands once to install dependencies and build the game.

```text
npm ci
npm run build
npm ci --prefix family-play
```

Find your computer's private Wi-Fi IPv4 address in its network settings. Replace 192.168.1.50 below with that address.

### Windows PowerShell

```powershell
$env:BLOOM_FAMILY_BIND = '192.168.1.50'
npm.cmd --prefix family-play start
```

### macOS or Linux

```bash
BLOOM_FAMILY_BIND=192.168.1.50 npm --prefix family-play start
```

Open the address printed in the terminal, such as http://192.168.1.50:4186/. Select **Create Game**. On each phone or tablet, scan the QR code with the Camera app, open the link, and choose an animal. Keep the host computer and terminal running while anyone is playing. Press Ctrl+C in the terminal to stop the server.

If the link does not open on another device, confirm it is on the same Wi-Fi and that the host firewall permits Node.js connections on the private network. Guest Wi-Fi may isolate devices. The server uses port 4186 by default.

The [public GitHub Pages build](https://chrispalasz.github.io/unicorn-wonderland/) is for single-player. Family Play uses the local server and needs no router port forwarding.
