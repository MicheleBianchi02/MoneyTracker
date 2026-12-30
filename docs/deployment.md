# Deploying the MoneyTracker Server

This guide installs MoneyTracker on a server that is always on, so that phones and computers can use the same data. One program serves the Android app, the web app and the API.

1. [Install the server](#1-install-the-server): on any Linux server, with a Proxmox LXC container as the example.
2. [Make it reachable](#2-make-it-reachable): from anywhere with Tailscale, and from the local network.
3. [Maintenance](#3-maintenance): logs, updates and backups.
4. [Troubleshooting](#4-troubleshooting)

Replace these examples with your own values:

| Example | Meaning |
|---|---|
| `192.168.1.50` | The server's address on the local network |
| `<CTID>` | The number of the Proxmox container |
| `moneytracker.example.ts.net` | The server's Tailscale address |

Each command says where to run it. Commands for the server must be run as `root`.

---

## 1. Install the server

You need:

- A Linux server with systemd and Python **3.12.3** or newer, such as Debian 13 or Ubuntu 24.04. Debian 12 is too old.
- An internet connection on the server, to download the exchange rates.
- A computer with this repository, and with what the [PC app](../README.md#pc-app) needs to be built.

### 1.1. Create the container (Proxmox only)

Create an unprivileged container from the Debian 13 template. One core, 1 GB of memory and 8 GB of disk are plenty. Give it a fixed address, and add your SSH key so that you can copy files to it.

Use a container only for MoneyTracker. If you share it with other people through Tailscale, they get access to that machine, so nothing else should run there.

Then, on the **Proxmox host**, let the container use Tailscale and start together with Proxmox:

```bash
pct set <CTID> --dev0 /dev/net/tun --onboot 1
pct reboot <CTID>
```

If your version of Proxmox doesn't accept `--dev0`, see [Tailscale in LXC containers](https://tailscale.com/docs/features/containers/lxc/lxc-unprivileged).

### 1.2. Prepare the system

On the **server**, install the required packages and create the user that will run MoneyTracker. On systems other than Debian and Ubuntu, use their package manager:

```bash
apt update && apt install -y python3-venv rsync curl
useradd --system --create-home --home-dir /var/lib/moneytracker moneytracker
```

### 1.3. Copy the program

On **your computer**, from the main folder of the repository, build the web app and copy everything to the server:

```bash
npm run build:desktop --prefix frontend
rsync -aR --delete --chown=root:root --exclude __pycache__ \
  src pyproject.toml README.md LICENSE.txt frontend/desktop/build \
  root@192.168.1.50:/opt/moneytracker/
```

Then install it on the **server**:

```bash
cd /opt/moneytracker
python3 -m venv .venv
.venv/bin/pip install -e .
```

### 1.4. Bring existing data (optional)

Skip this to start with an empty database. Otherwise do it **before the first start** of the server.

Close MoneyTracker on your computer, then copy the database from there:

```bash
scp ~/.local/share/MoneyTracker/database.db root@192.168.1.50:/root/
```

On the **server**, put it in its place:

```bash
runuser -u moneytracker -- mkdir -p /var/lib/moneytracker/.local/share/MoneyTracker
install -o moneytracker -g moneytracker -m 600 /root/database.db \
  /var/lib/moneytracker/.local/share/MoneyTracker/database.db
```

From now on the two copies are separate: what you add on the server doesn't appear in the terminal app on your computer.

### 1.5. Add the commands

On the **server**, create the `moneytracker` command, used by the service, and `moneytracker-logs`, to read its log:

```bash
cat > /usr/local/bin/moneytracker <<'EOF'
#!/bin/sh
exec /opt/moneytracker/.venv/bin/python -m moneytracker.desktop "$@"
EOF

cat > /usr/local/bin/moneytracker-logs <<'EOF'
#!/bin/sh
cd /opt/moneytracker && exec runuser -u moneytracker -- \
  env HOME=/var/lib/moneytracker \
  .venv/bin/python -m moneytracker.api.main "${1:--l}"
EOF

chmod +x /usr/local/bin/moneytracker /usr/local/bin/moneytracker-logs
```

Don't run `moneytracker` by hand as `root`. Each Linux user has their own data, so it would use another, empty database.

### 1.6. Start it automatically

On the **server**, create the service:

```bash
cat > /etc/systemd/system/moneytracker.service <<'EOF'
[Unit]
Description=MoneyTracker
Wants=network-online.target
After=network-online.target

[Service]
User=moneytracker
WorkingDirectory=/var/lib/moneytracker
ExecStart=/usr/local/bin/moneytracker --server --port 8000
Restart=on-failure

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable --now moneytracker
```

Check that it answers:

```bash
curl http://127.0.0.1:8000/api/version
```

The answer is `{"app":"MoneyTracker","version":"…"}`. The server now starts by itself after every reboot.

---

## 2. Make it reachable

By default MoneyTracker answers only on the server itself, at `127.0.0.1`. This is on purpose: it doesn't encrypt connections, so something in front of it must do that.

| | From where | Encrypted | Android app | Web app |
|---|---|---|---|---|
| [Tailscale](#21-tailscale) | Anywhere | Yes | Yes | Yes |
| [Local address](#22-local-address) | Local network | No | No | Yes |

You can use both together. The Android app accepts only `https://` addresses, so it needs Tailscale or [another proxy](#23-another-proxy).

Anyone who can reach the server can create an account. Users see only their own data, but logins don't expire and password attempts aren't limited, so **don't expose the server to the internet**, for example with a port forward on the router.

### 2.1. Tailscale

[Tailscale](https://tailscale.com) connects your devices through a private, encrypted network, without opening ports on the router.

#### Set up the server

1. On the [DNS page](https://console.tailscale.com/admin/dns) of the Tailscale console, turn on **MagicDNS** and **HTTPS Certificates**. The name of the machine becomes public, but the server doesn't.
2. On the **server**, install Tailscale and open the login link that it prints:

   ```bash
   curl -fsSL https://tailscale.com/install.sh | sh
   tailscale up --hostname=moneytracker --accept-dns=false
   ```

3. Publish MoneyTracker on your Tailscale network:

   ```bash
   tailscale serve --bg 8000
   ```

   This prints the address of the server, such as `https://moneytracker.example.ts.net`.
4. On the [Machines page](https://console.tailscale.com/admin/machines), open the menu of `moneytracker` and choose **Disable key expiry**. Otherwise the server disconnects when its key expires.

You do this only once: after a reboot, Tailscale reconnects and publishes the server again.

#### Connect a device

Install Tailscale on the device, log in with the same account and keep it connected. Then:

- **Android app:** enter `https://moneytracker.example.ts.net`, with nothing after it.
- **Browser:** open the same address.

It works at home too. When both devices are on the same network, Tailscale normally connects them directly.

#### Use it with Pi-hole or another DNS server

Keep your DNS server as the global nameserver in the Tailscale console. MagicDNS answers the `.ts.net` names, and every other name still goes to your DNS server.

If the nameserver has a local address, such as `192.168.1.x`, devices away from home can reach it only through a [subnet router](https://tailscale.com/docs/features/subnet-routers). The alternative is to install Tailscale on the DNS server and use its `100.x.y.z` address.

#### Share it with other people

Share only this machine. Don't use **Invite users**, which adds people to your whole Tailscale network.

1. **Limit the access first.** Tailscale's default rule lets the people you share with reach every port of the machine, SSH included. On the [Access controls](https://console.tailscale.com/admin/acls) page, replace the rule that allows everything with:

   ```json
   "grants": [
     {"src": ["autogroup:member"], "dst": ["*"], "ip": ["*"]},
     {"src": ["autogroup:shared"], "dst": ["*"], "ip": ["tcp:443"]}
   ]
   ```

   The first rule keeps full access for your own devices. The second gives everyone else only the `https://` address. If you use tagged devices, or a subnet router for devices without Tailscale, keep the rules they need: `autogroup:member` doesn't include them.
2. On the [Machines page](https://console.tailscale.com/admin/machines), open the menu of `moneytracker` and choose **Share**. Send each person their own link, privately.
3. Each person installs Tailscale, accepts the link with their own account and opens the full address, `https://moneytracker.example.ts.net`. The short name `moneytracker` doesn't work for shared machines, and MagicDNS must be on in their account too.

To check the rules, ask one of them to open `http://moneytracker.example.ts.net:8000`: it must not work.

To remove someone, revoke their invitation from the same **Share** window. Their MoneyTracker account and data stay on the server.

### 2.2. Local address

Use this for a device on the local network that can't have Tailscale. It works only in the browser, at `http://192.168.1.50:8000`.

> **Warning:** this connection isn't encrypted. Someone on the same network could read the password and the data. Use it only on a network you trust, and prefer the Tailscale address on every other device.

On the **server**, make MoneyTracker answer on every address:

```bash
systemctl stop moneytracker
python3 - /var/lib/moneytracker/.config/MoneyTracker/server_settings.json <<'EOF'
import json, sys
path = sys.argv[1]
settings = json.load(open(path))
settings["host"] = "0.0.0.0"
json.dump(settings, open(path, "w"))
EOF
systemctl start moneytracker
```

Use `0.0.0.0`, not the address of the server: `tailscale serve` still needs `127.0.0.1`, and `0.0.0.0` includes both.

The server's address must not change, so set it as static or reserve it in the router. To go back, run the same commands with `127.0.0.1`.

### 2.3. Another proxy

Any proxy that adds HTTPS, such as nginx or Caddy, can take the place of `tailscale serve`. It needs a certificate that the devices trust, and it must pass every address to `http://127.0.0.1:8000` unchanged. The web app is at `/` and the API at `/api`, so MoneyTracker needs a name of its own, such as `money.example.com`.

---

## 3. Maintenance

### 3.1. Logs

On the **server**:

```bash
moneytracker-logs                # the last 100 entries
moneytracker-logs --log-custom   # choose dates, levels and number of entries
moneytracker-logs --log-access   # the last 100 requests received by the server
```

The requests are in a file of their own, `access.log`, because there are many. Look there for failed logins: they are the `POST /api/token` lines that end with `401`.

To follow the main log live:

```bash
tail -f /var/lib/moneytracker/.local/state/MoneyTracker/log/app.log
```

If MoneyTracker doesn't start at all, the reason is in `journalctl -u moneytracker`.

### 3.2. Updates

[Make a backup](#33-backups), then repeat the commands of [Copy the program](#13-copy-the-program) that run on your computer. On the **server**, update the packages and restart:

```bash
cd /opt/moneytracker
.venv/bin/pip install -e .
systemctl restart moneytracker
```

After an upgrade of the server's Python, delete `/opt/moneytracker/.venv` first and create it again.

### 3.3. Backups

All the data is in the home folder of the `moneytracker` user, `/var/lib/moneytracker/`:

| Folder | Contents |
|---|---|
| `.local/share/MoneyTracker/` | Database |
| `.config/MoneyTracker/` | Settings, with the secret key of the logins |
| `.local/state/MoneyTracker/` | Logs |

On Proxmox, the simplest way is a scheduled backup of the whole container, in **Datacenter → Backup**.

To make one by hand on the **server**, stop MoneyTracker first so that the copy is complete:

```bash
systemctl stop moneytracker
tar -czf /root/moneytracker-$(date +%F).tar.gz -C /var/lib/moneytracker \
  .local/share/MoneyTracker .config/MoneyTracker
systemctl start moneytracker
```

Keep the backups private, and store a copy on another machine.

---

## 4. Troubleshooting

| Problem | Cause and solution |
|---|---|
| `failed to connect to local tailscaled` | The Tailscale service isn't running. In a Proxmox container, `/dev/net/tun` is usually missing: check with `ls -l /dev/net/tun` and repeat [step 1.1](#11-create-the-container-proxmox-only). Then run `systemctl enable --now tailscaled`. For other causes, see `journalctl -u tailscaled`. |
| The `.ts.net` address doesn't open | Check that Tailscale is connected on the device you are using, not only on the server. On Android, also set **Private DNS** to automatic or off. |
| The `.ts.net` address shows an error 502 | Tailscale works, but MoneyTracker isn't running: see `systemctl status moneytracker`. |
| `/version` doesn't answer correctly | The API is under `/api`: use `/api/version`. |
| `http://192.168.1.50:8000` doesn't open | MoneyTracker answers only on the server itself until you set the [local address](#22-local-address). |
| The Android app refuses the address | It accepts only `https://` addresses. |
| The log is empty | You are reading the log of `root`. Use `moneytracker-logs`. |
| `The port is already in use.` | Another program uses port 8000. Choose another port in the service file and in `tailscale serve`. |
