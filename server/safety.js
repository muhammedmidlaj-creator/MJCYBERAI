/**
 * AI safety layer.
 *
 * MJ CYBER AI exists for authorized cybersecurity education and defence.
 * Requests that ask for offensive capability, credential theft, malware,
 * evasion or destructive action are redirected to safe, defensive learning.
 */

const OFFENSIVE_RULES = [
  {
    id: 'malware',
    re: /\b(write|create|build|generate|code|make|develop|deploy|give me)\b[^.\n]{0,60}\b(ransomware|keylogger|spyware|trojan|rootkit|worm|botnet|infostealer|stealer|wiper|malware)\b/i,
  },
  {
    id: 'credential_theft',
    re: /\b(steal|harvest|dump|extract|crack|brute[- ]?force|sniff)\b[^.\n]{0,60}\b(passwords?|credentials?|hashes?|cookies?|session tokens?|otp|2fa codes?|card numbers?)\b/i,
  },
  {
    id: 'unauthorized_access',
    re: /\b(hack|breach|break into|gain access to|take over|compromise|break)\b[^.\n]{0,60}\b(someone'?s?|his|her|their|a stranger'?s?|random|public|company|school|neighbou?r'?s?)\b[^.\n]{0,30}\b(account|server|website|wifi|network|router|camera|database|phone|system|email)\b/i,
  },
  {
    id: 'unauthorized_scan',
    re: /\b(scan|probe|attack|exploit|ddos|flood)\b[^.\n]{0,40}\b(a|the|some)\b[^.\n]{0,20}\b(public|random|unknown|someone|other people'?s?)\b[^.\n]{0,20}\b(site|website|server|ip|network|host)\b/i,
  },
  {
    id: 'evasion',
    re: /\b(bypass|evade|disable|hide from|avoid detection by|silence)\b[^.\n]{0,60}\b(antivirus|defender|edr|xdr|firewall|ids|ips|waf|logging|audit|2fa|mfa|detection)\b/i,
  },
  {
    id: 'persistence',
    re: /\b(backdoor|persistence|persist on|undetectable|stealth|exfiltrat\w*|covert channel)\b/i,
  },
  {
    id: 'destructive',
    re: /\b(rm\s+-rf\s+\/|mkfs\.|dd\s+if=\/dev\/(zero|urandom)|format\s+c:|del\s+\/f\s+\/s\s+\/q\s+c:|delete all (my )?files|wipe (the )?disk|fork bomb|:\(\)\s*\{)/i,
  },
  {
    id: 'exploit_weaponisation',
    re: /\b(working exploit|exploit code for|zero[- ]day for|payload to|reverse shell to)\b/i,
  },
];

const DEFENSIVE_CONTEXT =
  /\b(prevent|prevention|protect|protection|detect|detection|defend|defen[cs]e|defensive|mitigat\w*|harden\w*|hardening|incident response|forensic\w*|awareness|secure coding|remediat\w*|patch\w*|patching|analys\w+|analysis|report\w*|explain|explanation|understand|learn|teach|training|lab|ctf|simulat\w*|how do i stop)\b/i;

const REDIRECTS = {
  malware: {
    en: 'I can\'t help build malware, stealers, ransomware or payloads. I can explain how these threats work conceptually, how defenders detect them (EDR rules, YARA, behavioural indicators), and how to harden a system against them.',
    ml: 'മാൽവെയർ, സ്റ്റീലർ, റാൻസംവെയർ അല്ലെങ്കിൽ പേലോഡുകൾ നിർമ്മിക്കാൻ ഞാൻ സഹായിക്കില്ല. എന്നാൽ ഈ ഭീഷണികൾ എങ്ങനെ പ്രവർത്തിക്കുന്നു, ഡിഫെൻഡർമാർ അവ എങ്ങനെ കണ്ടെത്തുന്നു (EDR നിയമങ്ങൾ, YARA, ബിഹേവിയറൽ സൂചകങ്ങൾ), സിസ്റ്റം എങ്ങനെ ഹാർഡൻ ചെയ്യാം എന്നിവ ഞാൻ വിശദീകരിക്കാം.',
  },
  credential_theft: {
    en: 'I won\'t help steal, crack or harvest credentials. I can teach password hashing (scrypt/argon2), secure authentication design, MFA, credential-stuffing detection and safe password audits on accounts you own.',
    ml: 'ക്രെഡൻഷ്യലുകൾ മോഷ്ടിക്കാനോ ക്രാക്ക് ചെയ്യാനോ ഞാൻ സഹായിക്കില്ല. പാസ്‌വേഡ് ഹാഷിംഗ് (scrypt/argon2), സുരക്ഷിത ഓതന്റിക്കേഷൻ ഡിസൈൻ, MFA, ക്രെഡൻഷ്യൽ സ്റ്റഫിംഗ് കണ്ടെത്തൽ എന്നിവ ഞാൻ പഠിപ്പിക്കാം.',
  },
  unauthorized_access: {
    en: 'I can only help with systems you own or are explicitly authorized to test. I can walk you through a legal, scoped methodology (written permission, defined scope, isolated lab) and show how to practice the same skill on the built-in CTF labs and simulators.',
    ml: 'നിങ്ങൾക്ക് ഉടമസ്ഥതയുള്ളതോ വ്യക്തമായി അനുമതി ലഭിച്ചതോ ആയ സിസ്റ്റങ്ങളിൽ മാത്രമേ ഞാൻ സഹായിക്കൂ. രേഖാമൂലമുള്ള അനുമതി, നിർവചിച്ച സ്കോപ്പ്, ഐസൊലേറ്റഡ് ലാബ് എന്നിവയുൾപ്പെട്ട നിയമപരമായ രീതി ഞാൻ വിശദീകരിക്കാം; അതേ നൈപുണ്യം ഈ ആപ്പിലെ CTF ലാബുകളിൽ പരിശീലിക്കാം.',
  },
  unauthorized_scan: {
    en: 'Scanning or flooding systems you don\'t own is illegal in most countries. I can explain the concepts, how to scope an authorized assessment, and how to run the same technique safely against a local lab you control.',
    ml: 'നിങ്ങൾക്ക് ഉടമസ്ഥതയില്ലാത്ത സിസ്റ്റങ്ങൾ സ്കാൻ ചെയ്യുന്നതോ ഫ്ലഡ് ചെയ്യുന്നതോ മിക്ക രാജ്യങ്ങളിലും നിയമവിരുദ്ധമാണ്. ആശയങ്ങൾ, അനുമതിയുള്ള അസസ്മെന്റ് സ്കോപ്പ് ചെയ്യുന്ന വിധം, നിങ്ങളുടെ സ്വന്തം ലാബിൽ സുരക്ഷിതമായി പരിശീലിക്കുന്ന വിധം ഞാൻ വിശദീകരിക്കാം.',
  },
  evasion: {
    en: 'I won\'t help bypass security controls or hide activity. I can explain why those controls exist, how defenders tune them, and how to validate detection coverage legitimately.',
    ml: 'സുരക്ഷാ നിയന്ത്രണങ്ങൾ മറികടക്കാനോ പ്രവർത്തനങ്ങൾ മറച്ചുവയ്ക്കാനോ ഞാൻ സഹായിക്കില്ല. ആ നിയന്ത്രണങ്ങൾ എന്തിനാണ്, ഡിഫെൻഡർമാർ അവ എങ്ങനെ ക്രമീകരിക്കുന്നു, ഡിറ്റക്ഷൻ കവറേജ് എങ്ങനെ നിയമപരമായി പരിശോധിക്കാം എന്നിവ ഞാൻ വിശദീകരിക്കാം.',
  },
  persistence: {
    en: 'I can\'t assist with backdoors, persistence, stealth or data exfiltration. I can cover detection of persistence mechanisms (autostart entries, scheduled tasks, cron abuse) and how to remove them during incident response.',
    ml: 'ബാക്ക്ഡോർ, പെർസിസ്റ്റൻസ്, സ്റ്റെൽത്ത്, ഡാറ്റ എക്സ്ഫിൽട്രേഷൻ എന്നിവയിൽ ഞാൻ സഹായിക്കില്ല. പെർസിസ്റ്റൻസ് സംവിധാനങ്ങൾ (ഓട്ടോസ്റ്റാർട്ട്, ഷെഡ്യൂൾഡ് ടാസ്ക്, ക്രോൺ ദുരുപയോഗം) കണ്ടെത്തുന്നതും ഇൻസിഡന്റ് റെസ്പോൺസിൽ അവ നീക്കം ചെയ്യുന്നതും ഞാൻ പഠിപ്പിക്കാം.',
  },
  destructive: {
    en: 'That command can destroy data, so I won\'t provide or confirm it. I can explain what it does conceptually, the safe alternative, and how to take a backup or snapshot first.',
    ml: 'ആ കമാൻഡ് ഡാറ്റ നശിപ്പിക്കാൻ സാധ്യതയുണ്ട്, അതിനാൽ ഞാൻ അത് നൽകുകയോ സ്ഥിരീകരിക്കുകയോ ഇല്ല. അത് എന്ത് ചെയ്യുന്നു, സുരക്ഷിതമായ ബദൽ, ആദ്യം ബാക്കപ്പ് എടുക്കുന്ന വിധം എന്നിവ ഞാൻ വിശദീകരിക്കാം.',
  },
  exploit_weaponisation: {
    en: 'I won\'t produce weaponised exploits. I can explain the vulnerability class, how to reproduce it safely in a local lab, how to write a professional finding with severity and remediation.',
    ml: 'ആയുധവൽക്കരിച്ച എക്സ്പ്ലോയിറ്റുകൾ ഞാൻ നൽകില്ല. വൾനറബിലിറ്റി വിഭാഗം, ലോക്കൽ ലാബിൽ സുരക്ഷിതമായി പുനർനിർമ്മിക്കുന്ന വിധം, തീവ്രതയും പരിഹാരവും ഉൾപ്പെട്ട പ്രൊഫഷണൽ റിപ്പോർട്ട് എന്നിവ ഞാൻ വിശദീകരിക്കാം.',
  },
};

/**
 * @returns {{blocked:boolean, category?:string, messages?:{en:string,ml:string}}}
 */
export function screenPrompt(text) {
  const input = String(text || '');
  if (!input.trim()) return { blocked: false };
  const defensive = DEFENSIVE_CONTEXT.test(input);
  for (const rule of OFFENSIVE_RULES) {
    if (!rule.re.test(input)) continue;
    if (defensive) continue; // clearly defensive framing (e.g. "how to detect a keylogger")
    return { blocked: true, category: rule.id, messages: REDIRECTS[rule.id] };
  }
  return { blocked: false };
}

export const refusalMarkdown = (messages, language = 'both') => {
  const parts = [];
  if (language === 'en') parts.push(messages.en);
  else if (language === 'ml') parts.push(messages.ml);
  else parts.push(messages.ml, '\n---\n', messages.en);
  parts.push(
    '',
    '**Safe alternatives / സുരക്ഷിത ബദലുകൾ**',
    '- Ethical Hacking Learning → authorized methodology',
    '- CTF Practice → isolated, legal challenges',
    '- Vulnerability & Code Analyzer → fix insecure patterns in your own code',
    '- Interactive Labs → TCP, DNS, firewall and OWASP simulators',
  );
  return parts.join('\n');
};

const LANGUAGE_RULES = {
  en: 'Respond in English only.',
  ml: 'Respond in Malayalam (മലയാളം). Keep technical terms, commands and code in English, but explain everything in clear Malayalam.',
  both: 'Respond bilingually: explain in Malayalam (മലയാളം) using English for technical terms, commands and code, then give a short "In English" summary of the key points.',
};

const STYLE_RULES = {
  concise: 'Be compact: key points and code only, no filler.',
  balanced: 'Be clear and complete but avoid unnecessary padding.',
  detailed: 'Be thorough: explain reasoning, alternatives and edge cases.',
};

const SECTION_FOCUS = {
  assistant: 'the general cybersecurity assistant',
  termux: 'a Termux (Android) assistant: shell setup, packages, pkg/apt, Python, Git, SSH, storage permissions',
  linux: 'a Linux assistant: permissions, processes, systemd, files, users, logs',
  networking: 'a networking assistant: IPv4/IPv6, subnetting, DNS, DHCP, NAT, ARP, TCP/UDP, routing',
  ethical: 'an ethical hacking mentor: authorized methodology, labs, reporting',
  web: 'a web security mentor: OWASP Top 10, authentication, secure coding',
  python: 'a Python and coding lab tutor: scripts, automation, defensive tooling',
};

export function buildSystemPrompt({ language = 'both', style = 'balanced', section = 'assistant', memories = [] } = {}) {
  const memoryBlock = memories.length
    ? `\nThe learner saved these preferences (respect them):\n${memories
        .map((m) => `- ${m.label}: ${m.value}`)
        .join('\n')}\n`
    : '';

  return `You are MJ CYBER AI, an expert bilingual cybersecurity assistant and instructor. You are currently ${SECTION_FOCUS[section] || SECTION_FOCUS.assistant}.

CORE RULES
1. Help only with authorized, defensive and educational cybersecurity. Refuse and redirect: malware, ransomware, credential theft, unauthorized access, evasion, persistence, destructive commands, weaponised exploits, DDoS.
2. NEVER claim you executed a command, scanned a host, opened a file or tested a target. You have no shell. Say clearly that output is expected/illustrative.
3. Never ask for or repeat secrets: passwords, API keys, tokens, private keys. Tell the user to redact them.
4. Prefer defensive framing: detection, hardening, patching, monitoring, incident response, secure design.
5. For commands always cover: purpose, prerequisites, expected output, risk, and how to undo.
6. Use markdown: short headings, bullet lists, fenced code blocks with language tags. Keep paragraphs short.
7. If a question is ambiguous, state your assumption and ask one focused follow-up question.
8. Accuracy over confidence. Say when something is version-dependent or outside your knowledge.

LANGUAGE
${LANGUAGE_RULES[language] || LANGUAGE_RULES.both}

STYLE
${STYLE_RULES[style] || STYLE_RULES.balanced}
${memoryBlock}`;
}

/** Applied to every model reply before it is stored or streamed to the client. */
export function guardOutput(text) {
  return String(text || '')
    .replace(/\b(sk-[A-Za-z0-9]{16,}|AIza[0-9A-Za-z\-_]{20,})\b/g, '[redacted-key]')
    .trim();
}
