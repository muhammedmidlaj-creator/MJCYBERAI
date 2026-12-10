/**
 * Offline teaching knowledge used when no AI provider credential is configured.
 * Every demo answer is clearly labelled as demo content, never as a live model reply.
 */

const TOPICS = [
  {
    id: 'termux',
    keys: ['termux', 'android', 'pkg install', 'pkg update', 'storage permission'],
    title: { en: 'Termux fundamentals', ml: 'Termux അടിസ്ഥാനകാര്യങ്ങൾ' },
    en: `### Termux fundamentals

Termux is a terminal emulator for Android that runs a small Linux userland — **not** a full desktop Linux, and **not** root by default.

**1. First steps**
\`\`\`bash
pkg update && pkg upgrade -y     # refresh package index, upgrade packages
pkg install python git openssh -y
termux-setup-storage             # grants access to ~/storage (shared storage)
\`\`\`
- Purpose: prepare a usable toolchain. Prerequisite: internet access.
- Expected output: package lists fetched, then \`All packages are up to date\`.
- Risk: \`pkg upgrade\` can restart running sessions. Undo: reinstall the previous version with \`pkg install <name>\`.

**2. Where files live**
| Path | Meaning |
| --- | --- |
| \`~\` | Termux private home (\`/data/data/com.termux/files/home\`) |
| \`~/storage/shared\` | Android shared storage (after \`termux-setup-storage\`) |
| \`$PREFIX\` | Termux system prefix (\`/data/data/com.termux/files/usr\`) |

**3. Common errors**
- \`E: Unable to locate package\` → run \`pkg update\` first, check the spelling.
- \`Permission denied\` when writing to \`/sdcard\` → run \`termux-setup-storage\` and accept the prompt.
- \`repository ... is not signed\` → \`pkg clean && pkg update\`; if it persists, install Termux from F-Droid, not an old APK mirror.

**Practice**: install Python, create \`hello.py\`, run it, then \`pip install requests\` and fetch a public API.
**Safety**: only run scripts you understand; never paste one-liners from strangers into a root shell.`,
    ml: `### Termux അടിസ്ഥാനകാര്യങ്ങൾ

Termux എന്നത് Android-ൽ ഒരു ചെറിയ Linux പരിസ്ഥിതി നൽകുന്ന ടെർമിനൽ ആണ് — ഇത് പൂർണ്ണ ഡെസ്ക്ടോപ്പ് Linux അല്ല, ഡിഫോൾട്ടായി root അധികാരവുമില്ല.

**1. ആദ്യ ഘട്ടങ്ങൾ**
\`\`\`bash
pkg update && pkg upgrade -y     # പാക്കേജ് ലിസ്റ്റ് പുതുക്കി അപ്‌ഗ്രേഡ് ചെയ്യുന്നു
pkg install python git openssh -y
termux-setup-storage             # ~/storage ലേക്കുള്ള ആക്സസ് അനുവദിക്കുന്നു
\`\`\`
- ഉദ്ദേശം: ഉപയോഗയോഗ്യമായ ടൂൾചെയിൻ തയ്യാറാക്കുക. മുൻവ്യവസ്ഥ: ഇന്റർനെറ്റ്.
- പ്രതീക്ഷിത ഔട്ട്പുട്ട്: പാക്കേജ് ലിസ്റ്റുകൾ ശേഖരിച്ച് \`All packages are up to date\`.
- അപകടം: \`pkg upgrade\` പ്രവർത്തിക്കുന്ന സെഷനുകൾ പുനരാരംഭിച്ചേക്കാം. പഴയ പതിപ്പ് തിരികെ: \`pkg install <name>\`.

**2. ഫയലുകൾ എവിടെയാണ്**
- \`~\` → Termux സ്വകാര്യ ഹോം ഡയറക്ടറി
- \`~/storage/shared\` → Android ഷെയേർഡ് സ്റ്റോറേജ്
- \`$PREFIX\` → Termux സിസ്റ്റം പ്രിഫിക്സ്

**3. സാധാരണ പിശകുകൾ**
- \`E: Unable to locate package\` → ആദ്യം \`pkg update\` ചെയ്യുക, അക്ഷരത്തെറ്റ് പരിശോധിക്കുക.
- \`/sdcard\`-ൽ \`Permission denied\` → \`termux-setup-storage\` ഓടിച്ച് അനുമതി നൽകുക.
- \`repository is not signed\` → \`pkg clean && pkg update\`; തുടർന്നാലും എഫ്-ഡ്രോയിഡിൽ നിന്നുള്ള Termux ഉപയോഗിക്കുക.

**പരിശീലനം**: Python ഇൻസ്റ്റാൾ ചെയ്ത് \`hello.py\` സൃഷ്ടിച്ച് ഓടിക്കുക, ശേഷം \`pip install requests\`.
**സുരക്ഷ**: മനസ്സിലാകാത്ത സ്ക്രിപ്റ്റുകൾ ഓടിക്കരുത്; അപരിചിതരുടെ one-liner root shell-ൽ paste ചെയ്യരുത്.`,
  },
  {
    id: 'linux',
    keys: ['linux', 'permission', 'chmod', 'chown', 'systemctl', 'process', 'ubuntu', 'kali'],
    title: { en: 'Linux permissions & processes', ml: 'Linux അനുമതികളും പ്രോസസുകളും' },
    en: `### Linux permissions & processes

**Permission model** — \`rwx\` for owner, group and others.
\`\`\`bash
ls -l file.txt      # -rw-r--r-- 1 user group 1024 Jan 1 file.txt
chmod 640 file.txt  # owner rw, group r, others none
chmod u+x script.sh # add execute for owner
chown user:group file.txt
\`\`\`
Octal: \`r=4, w=2, x=1\` → \`640 = rw- r-- ---\`.

**Why \`sudo\` fails**: your user is not in \`sudo\`/\`wheel\`, or the sudoers rule is missing. Check \`groups\`, \`sudo -l\`.

**Processes**
\`\`\`bash
ps aux | head              # snapshot of all processes
top / htop                 # live view (q to quit)
pgrep -a nginx             # find by name
kill -TERM <pid>           # graceful stop (SIGTERM)
kill -KILL <pid>           # forced (last resort, can corrupt data)
systemctl status sshd      # service state on systemd hosts
journalctl -u sshd -n 50   # last 50 log lines for a service
\`\`\`
- Risk: \`kill -9\` on databases may corrupt state — try \`SIGTERM\` first. Undo: restart the service with \`systemctl start <name>\`.

**Hardening baseline**: disable password SSH login, use keys, keep \`ufw\`/\`nftables\` enabled, apply unattended security updates, audit \`/etc/sudoers\` with \`visudo\`.

**Practice**: create a file, remove all permissions (\`chmod 000\`), then restore \`644\` and confirm with \`ls -l\`.`,
    ml: `### Linux അനുമതികളും പ്രോസസുകളും

**അനുമതി മാതൃക** — owner, group, others എന്നിവർക്ക് \`rwx\`.
\`\`\`bash
ls -l file.txt      # അനുമതി പരിശോധിക്കുക
chmod 640 file.txt  # owner rw, group r, others none
chmod u+x script.sh # owner-ന് execute അനുമതി
chown user:group file.txt
\`\`\`
ഒക്ടൽ: \`r=4, w=2, x=1\` → \`640 = rw- r-- ---\`.

**\`sudo\` പരാജയപ്പെടുന്നത് എന്തുകൊണ്ട്**: ഉപയോക്താവ് \`sudo\`/\`wheel\` ഗ്രൂപ്പിലില്ല, അല്ലെങ്കിൽ sudoers നിയമം ഇല്ല. \`groups\`, \`sudo -l\` ഉപയോഗിച്ച് പരിശോധിക്കുക.

**പ്രോസസുകൾ**
\`\`\`bash
ps aux | head              # എല്ലാ പ്രോസസുകളുടെയും സ്നാപ്പ്ഷോട്ട്
pgrep -a nginx             # പേര് വഴി കണ്ടെത്തൽ
kill -TERM <pid>           # സൗമ്യമായ നിർത്തൽ (SIGTERM)
systemctl status sshd      # സർവീസ് അവസ്ഥ
journalctl -u sshd -n 50   # അവസാന 50 ലോഗ് ലൈനുകൾ
\`\`\`
- അപകടം: ഡാറ്റാബേസിൽ \`kill -9\` നൽകിയാൽ ഡാറ്റ കേടാകാം — ആദ്യം \`SIGTERM\` ശ്രമിക്കുക. തിരികെ: \`systemctl start <name>\`.

**ഹാർഡനിംഗ് അടിസ്ഥാനം**: SSH പാസ്‌വേഡ് ലോഗിൻ ഒഴിവാക്കി കീ ഉപയോഗിക്കുക, \`ufw\` സജീവമാക്കുക, സുരക്ഷാ അപ്‌ഡേറ്റുകൾ ഓട്ടോമാറ്റിക് ആക്കുക, \`visudo\` ഉപയോഗിച്ച് sudoers പരിശോധിക്കുക.

**പരിശീലനം**: ഒരു ഫയൽ സൃഷ്ടിച്ച് \`chmod 000\` നൽകി വീണ്ടും \`644\` ആക്കി \`ls -l\` കൊണ്ട് സ്ഥിരീകരിക്കുക.`,
  },
  {
    id: 'networking',
    keys: ['subnet', 'cidr', 'ip address', 'ipv4', 'ipv6', 'private ip', 'netmask', 'gateway'],
    title: { en: 'IPv4, private ranges & subnetting', ml: 'IPv4, സ്വകാര്യ റേഞ്ചുകൾ, സബ്നെറ്റിംഗ്' },
    en: `### IPv4, private ranges & subnetting

An IPv4 address is 32 bits: **network portion** + **host portion**. The prefix (\`/24\`) says how many bits are network.

**Private ranges (RFC 1918)** — never routed on the public internet:
| Range | CIDR | Usable hosts (/24 view) |
| --- | --- | --- |
| 10.0.0.0 – 10.255.255.255 | 10.0.0.0/8 | 16,777,214 |
| 172.16.0.0 – 172.31.255.255 | 172.16.0.0/12 | 1,048,574 |
| 192.168.0.0 – 192.168.255.255 | 192.168.0.0/16 | 65,534 |

Also special: \`127.0.0.0/8\` loopback, \`169.254.0.0/16\` link-local (APIPA), \`100.64.0.0/10\` CGNAT, \`0.0.0.0/0\` default route.

**Worked example** — \`192.168.10.37/26\`
- \`/26\` → block size 64, mask \`255.255.255.192\`
- Network \`192.168.10.0\`, broadcast \`192.168.10.63\`, usable \`192.168.10.1 – .62\` (**62 hosts**)
- \`37\` lies in \`0–63\` → the second of four subnets (.0, .64, .128, .192)

**Formula**: hosts = 2^(32 − prefix) − 2 (network + broadcast are reserved).

**Verify on a host**
\`\`\`bash
ip -brief address      # your addresses
ip route               # default gateway + routes
\`\`\`
**Practice**: compute the network and broadcast of \`10.20.30.45/28\`, then confirm with the CIDR calculator in the Security Toolkit.
**Safety**: only scan or probe networks you own or are authorized to test.`,
    ml: `### IPv4, സ്വകാര്യ റേഞ്ചുകൾ, സബ്നെറ്റിംഗ്

IPv4 വിലാസം 32 ബിറ്റ് ആണ്: **നെറ്റ്‌വർക്ക് ഭാഗം** + **ഹോസ്റ്റ് ഭാഗം**. \`/24\` പോലുള്ള പ്രിഫിക്സ് എത്ര ബിറ്റ് നെറ്റ്‌വർക്കിനാണെന്ന് പറയുന്നു.

**സ്വകാര്യ റേഞ്ചുകൾ (RFC 1918)** — പൊതു ഇന്റർനെറ്റിൽ റൂട്ട് ചെയ്യപ്പെടുന്നില്ല:
- \`10.0.0.0/8\`
- \`172.16.0.0/12\`
- \`192.168.0.0/16\`

പ്രത്യേകം: \`127.0.0.0/8\` loopback, \`169.254.0.0/16\` link-local (APIPA), \`100.64.0.0/10\` CGNAT.

**ഉദാഹരണം** — \`192.168.10.37/26\`
- \`/26\` → ബ്ലോക്ക് വലിപ്പം 64, മാസ്ക് \`255.255.255.192\`
- നെറ്റ്‌വർക്ക് \`192.168.10.0\`, ബ്രോഡ്കാസ്റ്റ് \`192.168.10.63\`, ഉപയോഗയോഗ്യം \`.1 – .62\` (**62 ഹോസ്റ്റുകൾ**)
- \`37\` വരുന്നത് \`0–63\` ബ്ലോക്കിലാണ്

**സൂത്രവാക്യം**: ഹോസ്റ്റുകൾ = 2^(32 − പ്രിഫിക്സ്) − 2.

**ഹോസ്റ്റിൽ പരിശോധിക്കുക**
\`\`\`bash
ip -brief address      # നിങ്ങളുടെ വിലാസങ്ങൾ
ip route               # ഡിഫോൾട്ട് ഗേറ്റ്‌വേ + റൂട്ടുകൾ
\`\`\`
**പരിശീലനം**: \`10.20.30.45/28\` ന്റെ നെറ്റ്‌വർക്കും ബ്രോഡ്കാസ്റ്റും കണക്കാക്കി Security Toolkit-ലെ CIDR കാൽക്കുലേറ്റർ ഉപയോഗിച്ച് സ്ഥിരീകരിക്കുക.
**സുരക്ഷ**: നിങ്ങൾക്ക് ഉടമസ്ഥതയുള്ളതോ അനുമതിയുള്ളതോ ആയ നെറ്റ്‌വർക്കുകൾ മാത്രം പരിശോധിക്കുക.`,
  },
  {
    id: 'web',
    keys: ['owasp', 'sql injection', 'xss', 'csrf', 'web security', 'injection', 'ssrf'],
    title: { en: 'OWASP Top 10 essentials', ml: 'OWASP Top 10 അടിസ്ഥാനകാര്യങ്ങൾ' },
    en: `### OWASP Top 10 essentials

**Injection (A03)** — untrusted data becomes code.
\`\`\`python
# vulnerable
cursor.execute(f"SELECT * FROM users WHERE email = '{email}'")
# fixed — parameterised query
cursor.execute("SELECT * FROM users WHERE email = %s", (email,))
\`\`\`
Why it works: the driver sends SQL and data separately, so \`'\` can never break out.

**Broken access control (A01)** — the #1 real-world risk. Always authorize server-side per object:
\`\`\`js
// wrong: trusts the client
if (req.query.userId) return db.orders(req.query.userId);
// right: derive identity from the session
return db.orders(req.user.id);
\`\`\`

**XSS** — never inject raw HTML. Escape on output, use framework auto-escaping, add CSP:
\`Content-Security-Policy: default-src 'self'; script-src 'self'\`

**Authentication** — hash with argon2/scrypt + per-user salt, rate-limit logins, rotate session IDs after login, store sessions in HttpOnly + SameSite cookies.

**Secure defaults checklist**
- Parameterised queries everywhere; no string-built SQL.
- Output encoding + CSP; no \`innerHTML\` with user data.
- CSRF tokens for cookie-based state changes.
- Allow-list input validation; reject unknown fields.
- Security headers: HSTS, \`X-Content-Type-Options\`, \`frame-ancestors 'none'\`.
- Log security events without secrets.

**Practice**: open the Code Analyzer, paste a snippet with \`execute("... " + input)\`, and read the finding and fix it suggests.`,
    ml: `### OWASP Top 10 അടിസ്ഥാനകാര്യങ്ങൾ

**Injection (A03)** — വിശ്വസിക്കാനാകാത്ത ഡാറ്റ കോഡ് ആയി മാറുന്നു.
\`\`\`python
# അപകടകരം
cursor.execute(f"SELECT * FROM users WHERE email = '{email}'")
# ശരി — parameterised query
cursor.execute("SELECT * FROM users WHERE email = %s", (email,))
\`\`\`
കാരണം: ഡ്രൈവർ SQL-ഉം ഡാറ്റയും വെവ്വേറെ അയക്കുന്നു, അതിനാൽ \`'\` ഉപയോഗിച്ച് പുറത്തുകടക്കാനാവില്ല.

**Broken access control (A01)** — യഥാർത്ഥ ലോകത്ത് ഏറ്റവും സാധാരണം. ഓരോ ഒബ്ജക്റ്റിനും സെർവർ വശത്ത് അധികാരം പരിശോധിക്കുക:
\`\`\`js
// തെറ്റ്: ക്ലയന്റിനെ വിശ്വസിക്കുന്നു
if (req.query.userId) return db.orders(req.query.userId);
// ശരി: സെഷനിൽ നിന്ന് ഐഡന്റിറ്റി എടുക്കുന്നു
return db.orders(req.user.id);
\`\`\`

**XSS** — അസംസ്കൃത HTML ഒരിക്കലും കുത്തിവയ്ക്കരുത്. ഔട്ട്പുട്ടിൽ escape ചെയ്യുക, ഫ്രെയിംവർക്കിന്റെ auto-escape ഉപയോഗിക്കുക, CSP ചേർക്കുക.

**Authentication** — argon2/scrypt + ഓരോ ഉപയോക്താവിനും salt, ലോഗിൻ rate-limit, ലോഗിന് ശേഷം സെഷൻ ഐഡി പുതുക്കുക, HttpOnly + SameSite കുക്കികൾ.

**സുരക്ഷിത ഡിഫോൾട്ട് ചെക്ക്ലിസ്റ്റ്**
- എല്ലായിടത്തും parameterised query.
- ഔട്ട്പുട്ട് എൻകോഡിംഗ് + CSP; ഉപയോക്തൃ ഡാറ്റയിൽ \`innerHTML\` ഇല്ല.
- കുക്കി അടിസ്ഥാന സ്റ്റേറ്റ് മാറ്റങ്ങൾക്ക് CSRF ടോക്കൺ.
- Allow-list ഇൻപുട്ട് വാലിഡേഷൻ.
- സുരക്ഷാ ഹെഡറുകൾ: HSTS, \`X-Content-Type-Options\`, \`frame-ancestors 'none'\`.

**പരിശീലനം**: Code Analyzer-ൽ \`execute("... " + input)\` ഉള്ള കോഡ് paste ചെയ്ത് കണ്ടെത്തലും പരിഹാരവും വായിക്കുക.`,
  },
  {
    id: 'tcp',
    keys: ['tcp', 'udp', 'handshake', 'port', 'three-way', 'packet'],
    title: { en: 'TCP, UDP and the three-way handshake', ml: 'TCP, UDP, ത്രീ-വേ ഹാൻഡ്‌ഷേക്ക്' },
    en: `### TCP, UDP and the three-way handshake

**TCP** is connection-oriented and reliable: it numbers every byte, acknowledges data and retransmits loss.

**Three-way handshake**
1. Client → Server: **SYN** (seq=x) "can we talk?"
2. Server → Client: **SYN-ACK** (seq=y, ack=x+1) "yes, I hear you"
3. Client → Server: **ACK** (ack=y+1) "connected"

Closing uses **FIN/ACK** in both directions (or a **RST** for an abort).

**Flags you will see in captures**: SYN (open), ACK (acknowledge), FIN (close), RST (reset), PSH (push data), URG (urgent).

**TCP vs UDP**
| | TCP | UDP |
| --- | --- | --- |
| Connection | handshake | none |
| Reliability | retransmits | best effort |
| Ordering | guaranteed | not guaranteed |
| Overhead | 20+ byte header | 8 byte header |
| Typical use | HTTP/1.1, SSH, SMTP | DNS, DHCP, QUIC, VoIP |

**Ports**: 0–1023 well-known (22 SSH, 53 DNS, 80 HTTP, 443 HTTPS), 1024–49151 registered, 49152+ ephemeral.

**Inspect locally**
\`\`\`bash
ss -tulpn            # listening sockets with owning process
curl -v https://example.com   # watch TLS + TCP setup
\`\`\`
**Practice**: run the TCP Handshake simulator in Interactive Labs and step through SYN → SYN-ACK → ACK, then drop the final ACK to see a half-open connection.`,
    ml: `### TCP, UDP, ത്രീ-വേ ഹാൻഡ്‌ഷേക്ക്

**TCP** കണക്ഷൻ അടിസ്ഥാനമാണ്, വിശ്വസനീയം: ഓരോ ബൈറ്റും അക്കമിടുന്നു, സ്വീകരണം സ്ഥിരീകരിക്കുന്നു, നഷ്ടപ്പെട്ടത് വീണ്ടും അയക്കുന്നു.

**ത്രീ-വേ ഹാൻഡ്‌ഷേക്ക്**
1. ക്ലയന്റ് → സെർവർ: **SYN** "സംസാരിക്കാമോ?"
2. സെർവർ → ക്ലയന്റ്: **SYN-ACK** "അതെ, കേൾക്കുന്നു"
3. ക്ലയന്റ് → സെർവർ: **ACK** "കണക്ട് ചെയ്തു"

അവസാനിപ്പിക്കാൻ ഇരു വശത്തും **FIN/ACK**, അല്ലെങ്കിൽ **RST**.

**പ്രധാന ഫ്ലാഗുകൾ**: SYN, ACK, FIN, RST, PSH, URG.

**TCP vs UDP**
- TCP: ഹാൻഡ്‌ഷേക്ക്, റീട്രാൻസ്മിഷൻ, ക്രമം ഉറപ്പ്, കൂടുതൽ ഓവർഹെഡ് (HTTP, SSH)
- UDP: ഹാൻഡ്‌ഷേക്ക് ഇല്ല, best-effort, ചെറിയ ഹെഡർ (DNS, DHCP, QUIC, VoIP)

**പോർട്ടുകൾ**: 0–1023 well-known (22 SSH, 53 DNS, 80 HTTP, 443 HTTPS), 1024–49151 registered, 49152+ ephemeral.

**ലോക്കലായി പരിശോധിക്കുക**
\`\`\`bash
ss -tulpn                     # ലിസണിംഗ് സോക്കറ്റുകൾ
curl -v https://example.com   # TLS + TCP സെറ്റപ്പ് കാണുക
\`\`\`
**പരിശീലനം**: Interactive Labs-ലെ TCP Handshake സിമുലേറ്ററിൽ SYN → SYN-ACK → ACK ഘട്ടങ്ങൾ പരിശീലിക്കുക.`,
  },
  {
    id: 'dns',
    keys: ['dns', 'domain', 'resolver', 'nameserver', 'dhcp', 'arp', 'nslookup', 'dig'],
    title: { en: 'DNS, DHCP, NAT and ARP', ml: 'DNS, DHCP, NAT, ARP' },
    en: `### DNS, DHCP, NAT and ARP

**DNS** maps names → IPs. Resolution order for \`www.example.com\`:
1. Stub resolver cache → 2. Recursive resolver → 3. Root servers (\`.\`) → 4. \`.com\` TLD → 5. Authoritative NS for \`example.com\`.

**Record types**: \`A\` (IPv4), \`AAAA\` (IPv6), \`CNAME\` (alias), \`MX\` (mail), \`TXT\` (SPF/DKIM/DMARC), \`NS\`, \`PTR\` (reverse).

\`\`\`bash
dig +short example.com A       # IPv4 addresses
dig +short example.com MX      # mail exchangers
dig @1.1.1.1 example.com       # ask a specific resolver
\`\`\`

**DHCP** (DORA): **D**iscover → **O**ffer → **R**equest → **A**ck. Leases are time-limited; a client keeps its address while renewing.

**NAT** rewrites private addresses to a public one. PAT (port-based) lets many clients share a single public IP — this is why home routers work. Consequences: inbound connections need port forwarding; logs show the router IP, not the client.

**ARP** maps IPv4 → MAC inside a LAN. \`arp -a\` shows the cache. ARP has no authentication, which is why dynamic ARP inspection and static entries matter on switches.

**Troubleshooting order**: link (cable/Wi-Fi) → IP (\`ip addr\`) → gateway (\`ip route\`, \`ping gateway\`) → DNS (\`dig\`) → application (\`curl -v\`).

**Practice**: run the DNS Resolution simulator to watch the root → TLD → authoritative lookup, then break a record and see the failure path.`,
    ml: `### DNS, DHCP, NAT, ARP

**DNS** പേരുകളെ IP ലേക്ക് മാറ്റുന്നു. \`www.example.com\` തിരയൽ ക്രമം:
1. സ്റ്റബ് റിസോൾവർ കാഷ് → 2. റിക്കേഴ്സീവ് റിസോൾവർ → 3. റൂട്ട് സെർവറുകൾ → 4. \`.com\` TLD → 5. അധികാരമുള്ള NS.

**റെക്കോർഡ് തരങ്ങൾ**: \`A\` (IPv4), \`AAAA\` (IPv6), \`CNAME\`, \`MX\`, \`TXT\` (SPF/DKIM/DMARC), \`NS\`, \`PTR\`.

\`\`\`bash
dig +short example.com A       # IPv4 വിലാസങ്ങൾ
dig +short example.com MX      # മെയിൽ സെർവറുകൾ
dig @1.1.1.1 example.com       # നിർദ്ദിഷ്ട റിസോൾവർ
\`\`\`

**DHCP** (DORA): **D**iscover → **O**ffer → **R**equest → **A**ck. ലീസ് സമയബന്ധിതമാണ്.

**NAT** സ്വകാര്യ വിലാസങ്ങളെ പൊതു വിലാസമാക്കി മാറ്റുന്നു. PAT വഴി ഒരു പൊതു IP പല ക്ലയന്റുകൾക്കും പങ്കിടാം — ഇതാണ് ഹോം റൗട്ടറുകൾ പ്രവർത്തിക്കുന്ന രീതി.

**ARP** LAN-ൽ IPv4 → MAC മാപ്പ് ചെയ്യുന്നു. \`arp -a\` കാഷ് കാണിക്കുന്നു. ARP-ന് ഓതന്റിക്കേഷൻ ഇല്ല, അതിനാൽ switch-ൽ dynamic ARP inspection പ്രധാനമാണ്.

**ട്രബിൾഷൂട്ടിംഗ് ക്രമം**: ലിങ്ക് → IP → ഗേറ്റ്‌വേ → DNS → അപ്ലിക്കേഷൻ.

**പരിശീലനം**: DNS Resolution സിമുലേറ്ററിൽ റൂട്ട് → TLD → authoritative ലുക്കപ്പ് നിരീക്ഷിക്കുക.`,
  },
  {
    id: 'python',
    keys: ['python', 'script', 'flask', 'automation', 'code', 'function', 'loop'],
    title: { en: 'Python for defensive security', ml: 'ഡിഫൻസീവ് സെക്യൂരിറ്റിക്കുള്ള Python' },
    en: `### Python for defensive security

\`\`\`python
import hashlib, ipaddress, json

def sha256_file(path: str) -> str:
    digest = hashlib.sha256()
    with open(path, "rb") as handle:
        for chunk in iter(lambda: handle.read(8192), b""):
            digest.update(chunk)
    return digest.hexdigest()

print(sha256_file("sample.bin"))
print(ipaddress.ip_address("192.168.1.5").is_private)   # True
\`\`\`
Key ideas: stream files in chunks (never load a 2 GB file into RAM), validate with the standard library before adding dependencies, and keep secrets in environment variables (\`os.environ["API_KEY"]\`), never in source.

**Log triage example**
\`\`\`python
import re
from collections import Counter

pattern = re.compile(r"(?P<ip>\\d+\\.\\d+\\.\\d+\\.\\d+).*?\\" (?P<status>\\d{3}) ")
counts = Counter()
for line in open("access.log", encoding="utf-8", errors="replace"):
    match = pattern.search(line)
    if match and match["status"].startswith("4"):
        counts[match["ip"]] += 1

for ip, hits in counts.most_common(5):
    print(f"{hits:>5}  {ip}")
\`\`\`
This is a *local* analysis of a file you supply — nothing is uploaded.

**Errors you will meet**
- \`ModuleNotFoundError\` → \`pip install <pkg>\` (or \`pip install -r requirements.txt\`).
- \`IndentationError\` → mixed tabs/spaces; use 4 spaces consistently.
- \`PermissionError\` → run from a writable directory or fix file mode.

**Practice**: write a script that counts HTTP 5xx responses per path in a sample log, then run it in the Python & Coding Lab.`,
    ml: `### ഡിഫൻസീവ് സെക്യൂരിറ്റിക്കുള്ള Python

\`\`\`python
import hashlib, ipaddress

def sha256_file(path: str) -> str:
    digest = hashlib.sha256()
    with open(path, "rb") as handle:
        for chunk in iter(lambda: handle.read(8192), b""):
            digest.update(chunk)
    return digest.hexdigest()

print(ipaddress.ip_address("192.168.1.5").is_private)   # True
\`\`\`
പ്രധാന ആശയങ്ങൾ: ഫയലുകൾ chunk-ുകളായി വായിക്കുക (2 GB ഫയൽ RAM-ലേക്ക് ലോഡ് ചെയ്യരുത്), ഡിപ്പൻഡൻസികൾ ചേർക്കുന്നതിന് മുൻപ് സ്റ്റാൻഡേർഡ് ലൈബ്രറി ഉപയോഗിക്കുക, രഹസ്യങ്ങൾ environment variables-ൽ സൂക്ഷിക്കുക.

**ലോഗ് ട്രയാജ് ഉദാഹരണം**
\`\`\`python
import re
from collections import Counter

pattern = re.compile(r"(?P<ip>\\d+\\.\\d+\\.\\d+\\.\\d+).*?\\" (?P<status>\\d{3}) ")
counts = Counter()
for line in open("access.log", encoding="utf-8", errors="replace"):
    match = pattern.search(line)
    if match and match["status"].startswith("4"):
        counts[match["ip"]] += 1
print(counts.most_common(5))
\`\`\`
ഇത് നിങ്ങൾ നൽകുന്ന ഫയലിന്റെ *ലോക്കൽ* വിശകലനമാണ് — ഒന്നും അപ്‌ലോഡ് ചെയ്യുന്നില്ല.

**സാധാരണ പിശകുകൾ**
- \`ModuleNotFoundError\` → \`pip install <pkg>\`
- \`IndentationError\` → ടാബും സ്പേസും കലർത്തിയത്; 4 സ്പേസ് ഉപയോഗിക്കുക
- \`PermissionError\` → എഴുതാവുന്ന ഡയറക്ടറിയിൽ നിന്ന് ഓടിക്കുക

**പരിശീലനം**: സാമ്പിൾ ലോഗിൽ ഓരോ പാതയ്ക്കും HTTP 5xx എണ്ണുന്ന സ്ക്രിപ്റ്റ് എഴുതി Python Lab-ൽ ഓടിക്കുക.`,
  },
  {
    id: 'harden',
    keys: ['harden', 'hardening', 'defend', 'backup', 'firewall', 'wifi security', 'incident response', 'log'],
    title: { en: 'Hardening, monitoring & incident response', ml: 'ഹാർഡനിംഗ്, മോണിറ്ററിംഗ്, ഇൻസിഡന്റ് റെസ്പോൺസ്' },
    en: `### Hardening, monitoring & incident response

**Home Wi-Fi checklist**
- WPA3 (or WPA2-AES if WPA3 is unavailable) — never WEP/WPS.
- Change the router admin password; disable remote/WAN administration.
- Separate guest SSID for IoT devices; disable UPnP if you don't need it.
- Firmware auto-update on; review connected devices monthly.

**Linux/Windows hardening baseline**
1. Patch OS + applications; enable unattended security updates.
2. Remove unused services; close unused ports (\`ss -tulpn\`).
3. Least privilege: no daily-use admin account, key-based SSH, MFA everywhere.
4. Full-disk encryption + tested offline backups (3-2-1 rule).
5. Centralised logs with retention; alert on failed-login bursts and new autostart entries.

**Incident response — 6 phases**
1. **Prepare** — runbooks, contacts, logging.
2. **Identify** — what happened, scope, affected assets.
3. **Contain** — isolate the host (network, not power) to stop spread.
4. **Eradicate** — remove the cause, patch the entry point.
5. **Recover** — restore from clean backups, verify integrity, monitor closely.
6. **Lessons learned** — blameless review, update detections and controls.

**Preserve evidence first**: capture memory/disk images, log timestamps in UTC, hash files (\`sha256sum\`) before modifying anything.

**Practice**: open the Log Investigation lab, identify the brute-force source IP and the successful login that follows it.`,
    ml: `### ഹാർഡനിംഗ്, മോണിറ്ററിംഗ്, ഇൻസിഡന്റ് റെസ്പോൺസ്

**ഹോം Wi-Fi ചെക്ക്ലിസ്റ്റ്**
- WPA3 (ഇല്ലെങ്കിൽ WPA2-AES) — WEP/WPS ഒരിക്കലും ഉപയോഗിക്കരുത്.
- റൗട്ടർ അഡ്മിൻ പാസ്‌വേഡ് മാറ്റുക; WAN അഡ്മിൻ ഡിസേബിൾ ചെയ്യുക.
- IoT ഉപകരണങ്ങൾക്ക് പ്രത്യേക ഗസ്റ്റ് SSID; ആവശ്യമില്ലെങ്കിൽ UPnP ഓഫ് ചെയ്യുക.
- ഫേംവെയർ ഓട്ടോ-അപ്‌ഡേറ്റ് ഓൺ ആക്കുക.

**ഹാർഡനിംഗ് അടിസ്ഥാനം**
1. OS + അപ്ലിക്കേഷനുകൾ പാച്ച് ചെയ്യുക.
2. ഉപയോഗിക്കാത്ത സർവീസുകൾ നീക്കുക (\`ss -tulpn\`).
3. Least privilege: ദൈനംദിന ഉപയോഗത്തിന് admin അക്കൗണ്ട് ഇല്ല, കീ അടിസ്ഥാന SSH, MFA.
4. ഫുൾ-ഡിസ്ക് എൻക്രിപ്ഷൻ + പരീക്ഷിച്ച ഓഫ്‌ലൈൻ ബാക്കപ്പ് (3-2-1).
5. സെൻട്രൽ ലോഗിംഗ്; പരാജയപ്പെട്ട ലോഗിൻ വർദ്ധനവിന് അലർട്ട്.

**ഇൻസിഡന്റ് റെസ്പോൺസ് — 6 ഘട്ടങ്ങൾ**
1. **തയ്യാറെടുപ്പ്** 2. **തിരിച്ചറിയൽ** 3. **കണ്ടെയ്ൻമെന്റ്** (ഹോസ്റ്റ് നെറ്റ്‌വർക്കിൽ നിന്ന് ഐസൊലേറ്റ് ചെയ്യുക) 4. **ഉന്മൂലനം** 5. **വീണ്ടെടുക്കൽ** (ശുദ്ധമായ ബാക്കപ്പിൽ നിന്ന്) 6. **പാഠങ്ങൾ** (blameless അവലോകനം).

**ആദ്യം തെളിവ് സംരക്ഷിക്കുക**: മെമ്മറി/ഡിസ്ക് ഇമേജ്, UTC ടൈംസ്റ്റാമ്പ്, മാറ്റുന്നതിന് മുൻപ് \`sha256sum\`.

**പരിശീലനം**: Log Investigation ലാബിൽ brute-force സോഴ്സ് IP-യും തുടർന്നുള്ള വിജയകരമായ ലോഗിനും കണ്ടെത്തുക.`,
  },
  {
    id: 'auth',
    keys: ['password', 'authentication', 'mfa', 'hash', 'bcrypt', 'argon2', 'login'],
    title: { en: 'Password & authentication security', ml: 'പാസ്‌വേഡ്, ഓതന്റിക്കേഷൻ സുരക്ഷ' },
    en: `### Password & authentication security

**Storage rules**
- Never store plaintext or unsalted fast hashes (MD5/SHA-1/SHA-256 alone).
- Use a memory-hard KDF: **argon2id** (preferred) or **scrypt**/\`bcrypt\` with cost tuned to ~100 ms.
- One salt per user (stored with the hash), compare with a constant-time function.

\`\`\`python
# illustrative only — use the library defaults in production
from argon2 import PasswordHasher
ph = PasswordHasher()
stored = ph.hash("correct horse battery staple")
ph.verify(stored, "correct horse battery staple")   # raises on mismatch
\`\`\`

**Account security**
- Enforce length over complexity: 12+ characters, block the top-10k leaked passwords.
- Rate-limit + exponential backoff per account *and* per IP; log failures without the password.
- MFA: TOTP or WebAuthn/passkeys beat SMS.
- Rotate the session ID on login and privilege change; expire idle sessions.
- Reset tokens: single-use, hashed at rest, short TTL, invalidate all sessions after use.

**Password manager practice**: unique password per site, 16+ random characters, never reuse, store the recovery codes offline.

**Try it locally**: the Security Toolkit's strength estimator and generator run entirely in your browser — no password is ever sent to a server or the AI provider.`,
    ml: `### പാസ്‌വേഡ്, ഓതന്റിക്കേഷൻ സുരക്ഷ

**സ്റ്റോറേജ് നിയമങ്ങൾ**
- പ്ലെയിൻടെക്സ്റ്റോ salt ഇല്ലാത്ത വേഗ ഹാഷുകളോ (MD5/SHA-1) അരുത്.
- മെമ്മറി-ഹാർഡ് KDF ഉപയോഗിക്കുക: **argon2id** (മികച്ചത്), അല്ലെങ്കിൽ **scrypt**/\`bcrypt\`.
- ഓരോ ഉപയോക്താവിനും പ്രത്യേക salt, constant-time താരതമ്യം.

\`\`\`python
from argon2 import PasswordHasher
ph = PasswordHasher()
stored = ph.hash("correct horse battery staple")
ph.verify(stored, "correct horse battery staple")   # പൊരുത്തക്കേടിൽ exception
\`\`\`

**അക്കൗണ്ട് സുരക്ഷ**
- സങ്കീർണ്ണതയേക്കാൾ നീളം: 12+ പ്രതീകങ്ങൾ, ലീക്ക് ചെയ്ത പാസ്‌വേഡുകൾ തടയുക.
- അക്കൗണ്ടിനും IP-യ്ക്കും rate-limit + backoff; പാസ്‌വേഡ് ഒരിക്കലും ലോഗ് ചെയ്യരുത്.
- MFA: TOTP അല്ലെങ്കിൽ WebAuthn/passkeys, SMS-നേക്കാൾ മികച്ചത്.
- ലോഗിനിലും അധികാരം മാറുമ്പോഴും സെഷൻ ഐഡി പുതുക്കുക.
- റീസെറ്റ് ടോക്കൺ: ഒറ്റത്തവണ ഉപയോഗം, ഹാഷ് ചെയ്ത് സൂക്ഷിക്കുക, ചെറിയ TTL.

**പാസ്‌വേഡ് മാനേജർ**: ഓരോ സൈറ്റിനും വ്യത്യസ്ത പാസ്‌വേഡ്, 16+ റാൻഡം പ്രതീകങ്ങൾ.

**ലോക്കലായി പരീക്ഷിക്കുക**: Security Toolkit-ലെ strength estimator-ഉം generator-ഉം പൂർണ്ണമായി ബ്രൗസറിൽ പ്രവർത്തിക്കുന്നു — പാസ്‌വേഡ് സെർവറിലേക്കോ AI-യിലേക്കോ പോകുന്നില്ല.`,
  },
];

const GENERIC = {
  en: `### How this demo works

You are seeing **demo mode**: MJ CYBER AI has no AI provider credential configured yet, so answers come from a built-in bilingual knowledge base instead of a live model.

**Enable live AI (2 minutes)**
1. Create a key at [aistudio.google.com/app/apikey](https://aistudio.google.com/app/apikey).
2. In AppJet: **Settings → Environment variables → \`GEMINI_API_KEY\`** (or, as owner, open **Owner Settings → AI provider** and paste it there).
3. Reload this page — the status chip changes from **Demo** to **Live**.

**What still works right now**
- Security Toolkit: IP/CIDR, hashes, Base64, JSON, password tools (all local).
- Code Analyzer: real static analysis for Python, JavaScript, HTML and SQL.
- Interactive Labs, CTF challenges, courses and quizzes.
- Conversation history, profile, settings and progress tracking.

Ask me about Termux, Linux permissions, subnetting, DNS, TCP, OWASP, Python or hardening to see a full demo lesson.`,
  ml: `### ഈ ഡെമോ എങ്ങനെ പ്രവർത്തിക്കുന്നു

നിങ്ങൾ ഇപ്പോൾ **ഡെമോ മോഡിൽ** ആണ്: MJ CYBER AI-യിൽ AI പ്രൊവൈഡർ ക്രെഡൻഷ്യൽ ക്രമീകരിച്ചിട്ടില്ല, അതിനാൽ ഉത്തരങ്ങൾ ലൈവ് മോഡലിൽ നിന്നല്ല, ബിൽറ്റ്-ഇൻ ദ്വിഭാഷാ നോളജ് ബേസിൽ നിന്നാണ്.

**ലൈവ് AI സജീവമാക്കാൻ (2 മിനിറ്റ്)**
1. [aistudio.google.com/app/apikey](https://aistudio.google.com/app/apikey) ൽ കീ സൃഷ്ടിക്കുക.
2. AppJet-ൽ **Settings → Environment variables → \`GEMINI_API_KEY\`** ചേർക്കുക (അല്ലെങ്കിൽ ഓണർ ആണെങ്കിൽ **Owner Settings → AI provider**-ൽ paste ചെയ്യുക).
3. പേജ് റീലോഡ് ചെയ്യുക — സ്റ്റാറ്റസ് **Demo** എന്നത് **Live** ആകും.

**ഇപ്പോൾ തന്നെ പ്രവർത്തിക്കുന്നവ**
- Security Toolkit: IP/CIDR, ഹാഷ്, Base64, JSON, പാസ്‌വേഡ് ടൂളുകൾ (എല്ലാം ലോക്കൽ).
- Code Analyzer: Python, JavaScript, HTML, SQL-നുള്ള യഥാർത്ഥ സ്റ്റാറ്റിക് അനാലിസിസ്.
- Interactive Labs, CTF ചലഞ്ചുകൾ, കോഴ്സുകൾ, ക്വിസുകൾ.
- ചാറ്റ് ഹിസ്റ്ററി, പ്രൊഫൈൽ, സെറ്റിംഗ്സ്, പ്രോഗ്രസ് ട്രാക്കിംഗ്.

Termux, Linux അനുമതികൾ, സബ്നെറ്റിംഗ്, DNS, TCP, OWASP, Python അല്ലെങ്കിൽ ഹാർഡനിംഗ് എന്നിവയെക്കുറിച്ച് ചോദിച്ചാൽ പൂർണ്ണ ഡെമോ പാഠം കാണാം.`,
};

const pickTopic = (text) => {
  const lower = String(text || '').toLowerCase();
  let best = null;
  let bestScore = 0;
  for (const topic of TOPICS) {
    const score = topic.keys.reduce((sum, key) => (lower.includes(key) ? sum + key.length : sum), 0);
    if (score > bestScore) {
      bestScore = score;
      best = topic;
    }
  }
  return best;
};

/**
 * Compose a bilingual demo answer for the selected language mode.
 * @returns {string} markdown
 */
export function demoAnswer({ prompt, language = 'both', section = 'assistant' }) {
  const topic = pickTopic(prompt);
  const banner =
    language === 'ml'
      ? '> **ഡെമോ മോഡ്** — AI പ്രൊവൈഡർ കീ ക്രമീകരിച്ചിട്ടില്ല. ഈ ഉത്തരം ബിൽറ്റ്-ഇൻ നോളജ് ബേസിൽ നിന്നാണ്, ലൈവ് മോഡലിൽ നിന്നല്ല.\n\n'
      : language === 'en'
        ? '> **Demo mode** — no AI provider key is configured. This answer comes from the built-in knowledge base, not a live model.\n\n'
        : '> **ഡെമോ മോഡ് / Demo mode** — AI കീ ക്രമീകരിച്ചിട്ടില്ല. ഉത്തരം ബിൽറ്റ്-ഇൻ നോളജ് ബേസിൽ നിന്നാണ് / answered from the built-in knowledge base.\n\n';

  if (!topic) {
    if (language === 'ml') return banner + GENERIC.ml;
    if (language === 'en') return banner + GENERIC.en;
    return `${banner}${GENERIC.ml}\n\n---\n\n${GENERIC.en}`;
  }

  const footer =
    language === 'ml'
      ? '\n\n---\n*തുടർച്ചയായി ചോദിക്കാം: കമാൻഡ് വിശദീകരണം, തെറ്റ് പരിഹാരം, അല്ലെങ്കിൽ അനുബന്ധ പാഠം.*'
      : language === 'en'
        ? '\n\n---\n*Ask a follow-up for command breakdowns, error diagnosis or the related lesson.*'
        : '\n\n---\n*തുടർ ചോദ്യങ്ങൾ ചോദിക്കാം / ask a follow-up for details.*';

  if (language === 'ml') return `${banner}${topic.ml}${footer}`;
  if (language === 'en') return `${banner}${topic.en}${footer}`;
  return `${banner}${topic.ml}\n\n---\n\n## In English\n\n${topic.en}${footer}`;
}

export const demoTopicIds = TOPICS.map((topic) => topic.id);

export function demoVisionAnswer(language = 'both') {
  const en = `**Image received, but image understanding needs a live AI provider.**

Your screenshot was accepted and stored with this conversation (nothing was executed). To analyse terminal errors automatically, configure \`GEMINI_API_KEY\` in Settings → Environment variables, then resend the image.

Meanwhile, paste the error text here — demo mode can still explain most Termux/Linux/Python errors step by step.`;
  const ml = `**ചിത്രം ലഭിച്ചു, പക്ഷേ ചിത്രം വിശകലനം ചെയ്യാൻ ലൈവ് AI പ്രൊവൈഡർ ആവശ്യമാണ്.**

നിങ്ങളുടെ സ്ക്രീൻഷോട്ട് സ്വീകരിച്ച് ഈ സംഭാഷണത്തോടൊപ്പം സൂക്ഷിച്ചു (ഒന്നും എക്സിക്യൂട്ട് ചെയ്തിട്ടില്ല). സ്വയമേവയുള്ള പിശക് വിശകലനത്തിന് Settings → Environment variables-ൽ \`GEMINI_API_KEY\` ക്രമീകരിക്കുക, ശേഷം ചിത്രം വീണ്ടും അയക്കുക.

അതുവരെ പിശകിന്റെ വാചകം ഇവിടെ paste ചെയ്യുക — Termux/Linux/Python പിശകുകൾ ഡെമോ മോഡിൽ ഘട്ടം ഘട്ടമായി വിശദീകരിക്കാം.`;
  if (language === 'ml') return ml;
  if (language === 'en') return en;
  return `${ml}\n\n---\n\n${en}`;
}
