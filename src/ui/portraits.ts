export interface AvatarOverride {
  bg?: string;
  shirt?: string;
  skin?: string;
  hair?: string;
  accent?: string;
  initials?: string;
  portrait?: string;
}

export function getCharacterAvatarSVG(speaker: string, override?: AvatarOverride): string {
  const key = speaker.toLowerCase();

  if (key.includes('arjun') && (!override || override.portrait !== 'svg')) {
    const src = override?.portrait || './assets/portraits/arjun.png';
    return `<img src="${src}" alt="Arjun" class="avatar-photo" loading="eager" onerror="this.style.display='none';this.nextElementSibling.style.display='block';" /><svg viewBox="0 0 96 96" xmlns="http://www.w3.org/2000/svg" style="display:none;width:100%;height:100%;">
      <rect width="96" height="96" rx="18" fill="#1e3a8a"/>
      <ellipse cx="48" cy="88" rx="34" ry="24" fill="#2563eb"/>
      <rect x="40" y="56" width="16" height="14" rx="4" fill="#c6865c"/>
      <circle cx="48" cy="40" r="20" fill="#c6865c"/>
      <path d="M27 38 Q28 16 48 16 Q68 16 69 38 Q62 28 48 28 Q34 28 27 38 Z" fill="#18181b"/>
      <circle cx="39" cy="40" r="2.8" fill="#0f172a"/>
      <circle cx="57" cy="40" r="2.8" fill="#0f172a"/>
      <path d="M41 50 Q48 55 55 50" stroke="#5c2b29" stroke-width="2.6" stroke-linecap="round" fill="none"/>
      <path d="M36 66 L48 76 L60 66" fill="none" stroke="#f59e0b" stroke-width="3.5" stroke-linecap="round"/>
    </svg>`;
  }

  let bg = override?.bg ?? '#1e3a8a';
  let shirt = override?.shirt ?? '#2563eb';
  let skin = override?.skin ?? '#c6865c';
  let hair = override?.hair ?? '#18181b';
  let extra = '';
  let hairBack = '';

  if (key.includes('priya')) {
    bg = override?.bg ?? '#881337';
    shirt = override?.shirt ?? '#be123c';
    skin = override?.skin ?? '#d19468';
    hairBack = '<ellipse cx="48" cy="44" rx="23" ry="26" fill="#1a1414"/>';
    extra =
      '<circle cx="38" cy="40" r="7" fill="none" stroke="#0f172a" stroke-width="2.5"/><circle cx="58" cy="40" r="7" fill="none" stroke="#0f172a" stroke-width="2.5"/><line x1="45" y1="40" x2="51" y2="40" stroke="#0f172a" stroke-width="2.5"/>';
  } else if (key.includes('karthik')) {
    bg = override?.bg ?? '#115e59';
    shirt = override?.shirt ?? '#0f766e';
    skin = override?.skin ?? '#b97850';
    extra = '<path d="M26 30 Q48 10 70 30 L74 33 L22 33 Z" fill="#f59e0b"/>';
  } else if (key.includes('sam')) {
    bg = override?.bg ?? '#4c1d95';
    shirt = override?.shirt ?? '#6d28d9';
    skin = override?.skin ?? '#d49b72';
    extra =
      '<path d="M24 41 Q24 14 48 14 Q72 14 72 41" fill="none" stroke="#22d3ee" stroke-width="5"/><rect x="19" y="34" width="9" height="16" rx="4" fill="#0f172a" stroke="#22d3ee" stroke-width="2"/><rect x="68" y="34" width="9" height="16" rx="4" fill="#0f172a" stroke="#22d3ee" stroke-width="2"/>';
  } else if (key.includes('divya')) {
    bg = override?.bg ?? '#065f46';
    shirt = override?.shirt ?? '#10b981';
    skin = override?.skin ?? '#d69c72';
    hairBack = '<ellipse cx="48" cy="46" rx="24" ry="26" fill="#181214"/>';
    extra = '<circle cx="65" cy="24" r="5" fill="#fbbf24"/><circle cx="30" cy="46" r="2.2" fill="#fbbf24"/><circle cx="66" cy="46" r="2.2" fill="#fbbf24"/>';
  } else if (key.includes('imran')) {
    bg = override?.bg ?? '#1e3a5f';
    shirt = override?.shirt ?? '#0284c7';
    skin = override?.skin ?? '#c18258';
    extra =
      '<path d="M32 45 Q34 61 48 61 Q62 61 64 45 Q59 54 48 54 Q37 54 32 45 Z" fill="#1f1916" opacity="0.72"/><path d="M42 66 L48 75 L54 66" fill="none" stroke="#bae6fd" stroke-width="2.5"/>';
  } else if (key.includes('meena')) {
    bg = override?.bg ?? '#7c2d12';
    shirt = override?.shirt ?? '#ea580c';
    skin = override?.skin ?? '#c98a5f';
    hairBack = '<circle cx="48" cy="18" r="10" fill="#1a1414"/><ellipse cx="48" cy="42" rx="22" ry="22" fill="#1a1414"/>';
    extra =
      '<circle cx="48" cy="31" r="2.2" fill="#fbbf24"/><rect x="31" y="34" width="14" height="11" rx="4" fill="none" stroke="#1e293b" stroke-width="2"/><rect x="51" y="34" width="14" height="11" rx="4" fill="none" stroke="#1e293b" stroke-width="2"/><line x1="45" y1="39" x2="51" y2="39" stroke="#1e293b" stroke-width="2"/>';
  } else if (key.includes('vignesh')) {
    bg = override?.bg ?? '#312e81';
    shirt = override?.shirt ?? '#4f46e5';
    skin = override?.skin ?? '#b5744a';
    extra =
      '<rect x="31" y="34" width="14" height="11" rx="3" fill="none" stroke="#e2e8f0" stroke-width="2.2"/><rect x="51" y="34" width="14" height="11" rx="3" fill="none" stroke="#e2e8f0" stroke-width="2.2"/><line x1="45" y1="39" x2="51" y2="39" stroke="#e2e8f0" stroke-width="2.2"/>';
  } else if (key.includes('aisha')) {
    bg = override?.bg ?? '#701a75';
    shirt = override?.shirt ?? '#c026d3';
    skin = override?.skin ?? '#d8a079';
    hairBack = '<path d="M20 90 Q18 16 48 14 Q78 16 76 90 Z" fill="#a21caf"/><path d="M26 42 Q26 18 48 18 Q70 18 70 42 Q70 64 48 64 Q26 64 26 42 Z" fill="#d8a079"/>';
    extra = '<path d="M25 36 Q48 19 71 36" fill="none" stroke="#f5d0fe" stroke-width="2.5"/>';
  } else if (key.includes('ravi')) {
    bg = override?.bg ?? '#365314';
    shirt = override?.shirt ?? '#65a30d';
    skin = override?.skin ?? '#b27047';
    hairBack = '<circle cx="33" cy="24" r="9" fill="#1b1512"/><circle cx="48" cy="19" r="10" fill="#1b1512"/><circle cx="63" cy="24" r="9" fill="#1b1512"/>';
    extra = '<path d="M27 29 Q48 22 69 29" fill="none" stroke="#facc15" stroke-width="4" stroke-linecap="round"/>';
  } else if (key.includes('nisha')) {
    bg = override?.bg ?? '#164e63';
    shirt = override?.shirt ?? '#0891b2';
    skin = override?.skin ?? '#d5996e';
    hairBack = '<path d="M24 38 Q24 14 48 14 Q72 14 72 38 L70 58 Q60 54 48 54 Q36 54 26 58 Z" fill="#1c1917"/>';
    extra = '<circle cx="28" cy="46" r="3" fill="#22d3ee"/><circle cx="68" cy="46" r="3" fill="#22d3ee"/>';
  } else if (key.includes('judge') || key.includes('verma') || key.includes('strict') || key.includes('technical') || key.includes('business')) {
    bg = override?.bg ?? '#1e293b';
    shirt = override?.shirt ?? '#0f172a';
    hair = override?.hair ?? '#64748b';
    skin = override?.skin ?? '#b87f5a';
    extra =
      '<circle cx="39" cy="40" r="6.5" fill="none" stroke="#cbd5e1" stroke-width="2"/><circle cx="57" cy="40" r="6.5" fill="none" stroke="#cbd5e1" stroke-width="2"/><path d="M46 66 L50 66 L48 84 Z" fill="#b91c1c"/>';
  } else if (key.includes('raju')) {
    bg = override?.bg ?? '#78350f';
    shirt = override?.shirt ?? '#b45309';
    skin = override?.skin ?? '#b0744d';
    extra = '<path d="M39 50 Q48 46 57 50" stroke="#1c1917" stroke-width="3.5" fill="none"/>';
  } else if (key.includes('staff') || key.includes('organi') || key.includes('desk') || key.includes('host') || key.includes('emcee')) {
    bg = override?.bg ?? '#334155';
    shirt = override?.shirt ?? '#0ea5e9';
    skin = override?.skin ?? '#c6865c';
    extra = '<path d="M36 62 L48 76 L60 62" fill="none" stroke="#f59e0b" stroke-width="3"/><rect x="44" y="74" width="8" height="10" rx="1.5" fill="#f8fafc"/>';
  } else if (key.includes('system') || key.includes('kernel') || key.includes('bus') || key.includes('auto')) {
    return `<svg viewBox="0 0 96 96" xmlns="http://www.w3.org/2000/svg">
      <rect width="96" height="96" rx="18" fill="#041522"/>
      <rect x="12" y="12" width="72" height="72" rx="14" fill="none" stroke="#00e5ff" stroke-width="3"/>
      <path d="M30 36 L44 48 L30 60" stroke="#00e5ff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
      <line x1="48" y1="60" x2="66" y2="60" stroke="#34d399" stroke-width="5" stroke-linecap="round"/>
    </svg>`;
  }

  return `<svg viewBox="0 0 96 96" xmlns="http://www.w3.org/2000/svg">
    <rect width="96" height="96" rx="18" fill="${bg}"/>
    <ellipse cx="48" cy="88" rx="34" ry="24" fill="${shirt}"/>
    <rect x="40" y="56" width="16" height="14" rx="4" fill="${skin}"/>
    ${hairBack}
    <circle cx="48" cy="40" r="20" fill="${skin}"/>
    ${key.includes('aisha') ? '' : `<path d="M27 38 Q28 16 48 16 Q68 16 69 38 Q62 28 48 28 Q34 28 27 38 Z" fill="${hair}"/>`}
    <circle cx="39" cy="40" r="2.8" fill="#0f172a"/>
    <circle cx="57" cy="40" r="2.8" fill="#0f172a"/>
    <path d="M41 50 Q48 55 55 50" stroke="#5c2b29" stroke-width="2.6" stroke-linecap="round" fill="none"/>
    ${extra}
  </svg>`;
}
