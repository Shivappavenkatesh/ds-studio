# Sharing DS Studio with designers outside your network

DS Studio runs on your laptop and listens on localhost only. To let a few designers use it from anywhere, put
**Tailscale Serve** in front of it and turn on the **password sign-in**. Nothing is opened to the public internet:
only people you share the laptop with on Tailscale can reach it, and they still need the password.

Before sharing client work, check with IT or security that outside designers may see it.

## What you need

- Tailscale on your laptop and on each designer's computer (free for personal use): https://tailscale.com/download
- A password of at least 12 characters to give the designers. Send it separately from the link.

## 1. Turn on HTTPS for your tailnet (once)

In the Tailscale admin console, open **DNS** and make sure **MagicDNS** is on and **HTTPS Certificates** is enabled.

## 2. Start DS Studio with a password

In PowerShell, from the repo folder:

```powershell
$env:DS_STUDIO_PASSWORD = 'choose-a-long-password'
npm run web:build
npm run web:serve
```

The server prints `password sign-in on: ready to share`. From now on you sign in too, at http://localhost:5173/login.
The sign-in lasts 30 days, but restarting the server signs everyone out.

Without `DS_STUDIO_PASSWORD`, the server refuses anything that didn't come straight from your laptop, so starting it
without a password can't expose it by accident.

## 3. Serve it on your tailnet

```powershell
tailscale serve --bg 5173
```

Tailscale prints the address, `https://<your-laptop>.<your-tailnet>.ts.net`. It forwards that address to
localhost:5173 with a real HTTPS certificate. Check it with `tailscale serve status`. Stop it with
`tailscale serve reset`.

If `tailscale serve status` shows you already serve something else at that address, don't replace it: give DS Studio
its own HTTPS port instead. The address then ends in `:8443`, and the other app keeps running.

```powershell
tailscale serve --bg --https=8443 5173
```

Turn it off with `tailscale serve --https=8443 off`.

Do **not** use `tailscale funnel`: that makes the address public on the internet.

## 4. Share the laptop with each designer

In the admin console, open **Machines**, open the menu (⋯) next to your laptop, choose **Share…** and invite the
designer by email. They accept with their own Tailscale account, which gives them this one machine, not the rest of
your tailnet. Then send them the `https://….ts.net` address and, separately, the password.

To remove someone, revoke their share on the same screen. To lock everyone out at once, change the password and
restart the server.

## What the designers can and can't do

- They can use every screen, including capture: it runs on your laptop.
- **Everyone works in one shared workspace.** If two people edit at the same time, the last save wins. Agree who works
  on which project.
- **Send to Figma** pairs with the DS Studio plugin, which can only reach localhost. Designers elsewhere use
  **Download for the plugin (.json)** on the Deliver screen and load that file in the plugin instead.
- It works only while your laptop is on, awake and running the server. Change Windows power settings so it doesn't
  sleep while people are using it.

## How the sign-in protects it

- Every page and API needs the sign-in. The cookie is HttpOnly and SameSite=Strict, and marked Secure over HTTPS.
- After 10 wrong passwords from one address in 15 minutes, that address waits 15 minutes.
- The Figma plugin endpoints work by pairing code instead, since the plugin can't sign in. Guessing codes is limited
  the same way.
- Capture and the workspace accept requests only from DS Studio's own page.

This is for a few trusted designers. For wider use, host DS Studio properly: individual accounts, per-project saving
so people don't overwrite each other, capture limited to approved sites, HTTPS and backups.
