# Sharing DS Studio with designers outside your network

DS Studio runs on your laptop and listens on localhost only. To let a few designers use it from anywhere, put
**Tailscale Serve** in front of it and give each designer an **account**. Nothing is opened to the public internet:
only people you share the laptop with on Tailscale can reach it, and they still need to sign in.

Before sharing client work, check with IT or security that outside designers may see it.

## What you need

- Tailscale on your laptop and on each designer's computer (free for personal use): https://tailscale.com/download
- A way to send each designer their password privately, separately from the link.

## 1. Turn on HTTPS for your tailnet (once)

In the Tailscale admin console, open **DNS** and make sure **MagicDNS** is on and **HTTPS Certificates** is enabled.

## 2. Create accounts and start DS Studio

In PowerShell, from the repo folder, create an account for yourself and one for each designer:

```powershell
cd C:\Users\Admin\ds-studio
npm.cmd run web:user -- add your-name
npm.cmd run web:user -- add designer-name
```

Each `add` prints a random password once. Keep yours, and send each designer theirs privately. Everyone changes their
own password in DS Studio on the **Profile** page (Settings in the sidebar, or click your name): at least 12 characters, not containing the username.

Other commands: `reset <name>` gives a new random password, `remove <name>` deletes the account, `list` shows who has
one. They take effect straight away, with no restart, and `reset` and `remove` sign that person out everywhere.
Accounts are kept in `%USERPROFILE%\.ds-studio\users.json`, with the passwords stored only as scrypt hashes.

Then build and start the server:

```powershell
npm.cmd run web:build
npm.cmd run web:serve
```

Use `npm.cmd`, not `npm`: if PowerShell says "running scripts is disabled on this system", `npm.cmd` still works
and the execution policy can stay as it is.

The server prints `sign-in on: N account(s)`. From now on you sign in too, at http://localhost:5173/login.
A sign-in lasts 30 days, but restarting the server signs everyone out.

With no accounts, the server refuses anything that didn't come straight from your laptop, so it can't be exposed by
accident.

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
your tailnet. Then send them the `https://….ts.net` address and, separately, their username and password.

To remove someone, revoke their share on the same screen and run `npm.cmd run web:user -- remove <name>`. To sign
everyone out at once, restart the server.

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
- Each person has their own account. Changing a password signs that account out on its other devices.
  The Profile page also shows how many devices are signed in and can sign out all the others.
- After 10 wrong passwords from one address in 15 minutes, that address waits 15 minutes.
- The Figma plugin endpoints work by pairing code instead, since the plugin can't sign in. Guessing codes is limited
  the same way.
- Capture and the workspace accept requests only from DS Studio's own page.

This is for a few trusted designers. For wider use, host DS Studio properly: per-project saving
so people don't overwrite each other, capture limited to approved sites, HTTPS and backups.
