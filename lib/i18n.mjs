/**
 * UI strings, locale detection and small localized formatters.
 */

export const SUPPORTED_LANGUAGES = ['ru', 'en', 'es'];

export const messages = {
  ru: {
    meta: {
      languageName: 'Русский',
    },
    setup: {
      panelTitle: 'Настройка поиска',
      suffixLabel: 'Окончание',
      suffixPlaceholder: 'например SONATA',
      suffixHint: 'A-Z, a-z, 0-9, «-» и «_»',
      versionLabel: 'Версия',
      formatLabel: 'Формат',
      formatUq: 'UQ (non-bounceable)',
      formatEq: 'EQ (bounceable)',
      caseLabel: 'Регистр',
      caseOn: 'точное совпадение',
      caseOff: 'без учёта регистра',
      deviceLabel: 'Вычисления',
      deviceCpu: 'CPU',
      deviceGpu: 'GPU',
      deviceGpuUnavailable: 'GPU недоступен',
      threadsLabel: 'Потоки CPU',
      threadsValue: '{value} / {max}',
      startButton: 'Начать поиск',
      infoTitle: 'Цель',
      targetLabel: 'Адрес будет заканчиваться на',
      searchSpaceLabel: 'Пространство поиска',
      searchSpaceValue: '64^{n} = {value}',
      searchSpaceValueCI: '64^{n}/2^{letters} = {value}',
      estimateLabel: 'Ожидаемое время',
      infoCpu: 'CPU-режим: {threads} потоков',
      infoGpu: 'GPU-режим: {name}',
      languageLabel: 'Язык',
      footerSelect: '↑↓ выбор',
      footerChange: '←→ изменить',
      footerStart: 'Enter начать',
      footerQuit: 'Esc выход',
      stopped: 'Поиск остановлен.',
      errorEmpty: 'Введите окончание адреса.',
      errorTooLong: 'Окончание слишком длинное (максимум 48 символов).',
      errorInvalid: 'Допустимы только A-Z, a-z, 0-9, «-» и «_».',
      errorGpuTooLong: 'GPU-режим поддерживает окончание до 47 символов.',
    },
    search: {
      title: 'Идёт поиск',
      titleWithSuffix: 'Идёт поиск «{suffix}»',
      targetLabel: 'Цель',
      versionLabel: 'Версия',
      deviceLabel: 'Устройство',
      formatLabel: 'Формат',
      threadsLabel: 'Потоки',
      attempts: 'Проверено',
      speed: 'Скорость',
      eta: 'Ожидаемое',
      elapsed: 'Время',
      gpuTemp: 'Температура GPU',
      cooling: 'остывает',
      duty: 'нагрузка {value}%',
      hashStream: 'поток хешей',
      stopHint: 'S — остановить',
      quitHint: 'Q — выйти',
      cpuMode: 'CPU',
      gpuMode: 'GPU',
    },
    result: {
      title: 'Кошелёк найден',
      chosenLabel: 'Основной адрес',
      otherLabel: 'Другой формат',
      otherNote: 'Это тот же кошелёк в другом формате; окончание может отличаться.',
      suffixLabel: 'Окончание',
      deviceLabel: 'Устройство',
      checkedLabel: 'Проверено',
      timeLabel: 'Время поиска',
      fileSaved: 'Файл: {file}',
      fileError: 'Не удалось сохранить файл: {error}',
      keyTitle: 'TON Private Key',
      keyHidden: 'Приватный ключ скрыт',
      keyHint: 'K — показать/скрыть',
      copyAddress: 'C — копировать адрес',
      copyKey: 'P — копировать ключ',
      newSearch: 'N — новый поиск',
      quit: 'Q — выход',
      copied: 'Скопировано в буфер обмена',
      copyFailed: 'Не удалось скопировать',
      verificationFailed: 'Проверка найденного адреса не прошла.',
      importNote: 'MyTonWallet: Import from Secret Words → TON Private Key в первое поле.',
      warning: 'Никому не показывайте приватный ключ.',
    },
    common: {
      perSecond: '/с',
      warmingUp: 'прогрев…',
      none: '—',
      tooSmall: 'Терминал слишком узкий. Увеличьте окно минимум до 72 колонок.',
      units: { second: 'с', minute: 'мин', hour: 'ч', day: 'д' },
    },
    errors: {
      generic: 'Ошибка: {message}',
      gpuUnavailable: 'GPU-режим недоступен: не найден GPU-генератор.',
      gpuStart: 'Не удалось запустить GPU-генератор: {message}',
      workerFailed: 'Ошибка CPU-воркера: {message}',
      startFailed: 'Не удалось начать поиск: {message}',
      gpuExited: 'GPU-генератор завершился без результата.',
      unknown: 'Неизвестная ошибка.',
    },
    help: {
      usage: 'Использование: node tui.mjs [--lang auto|ru|en|es] [--help] [--version]',
      description: 'Локальный терминальный поиск TON-кошельков V5R1, V4R2, V3R2 и V3R1 с красивым окончанием.',
      langOption: 'Язык интерфейса: auto определяет локаль системы (Windows, Linux, macOS).',
      helpOption: 'Показать эту справку.',
      versionOption: 'Показать версию.',
      languages: 'Поддерживаемые языки: ru, en, es. Для остальных используется английский.',
      tty: 'TUI требует интерактивный терминал. Запустите инструмент из окна терминала.',
      cli: 'Консольный режим только для W5: node w5vanity.mjs --suffix <символы> --threads <N>.',
      unknownOption: 'Неизвестный параметр: {option}',
      invalidLanguage: 'Неподдерживаемый язык: {lang}. Доступны: ru, en, es.',
      missingValue: 'Для параметра {option} нужно значение.',
    },
  },
  en: {
    meta: {
      languageName: 'English',
    },
    setup: {
      panelTitle: 'Search setup',
      suffixLabel: 'Suffix',
      suffixPlaceholder: 'e.g. SONATA',
      suffixHint: 'A-Z, a-z, 0-9, "-" and "_"',
      versionLabel: 'Version',
      formatLabel: 'Format',
      formatUq: 'UQ (non-bounceable)',
      formatEq: 'EQ (bounceable)',
      caseLabel: 'Case',
      caseOn: 'exact match',
      caseOff: 'ignore case',
      deviceLabel: 'Compute',
      deviceCpu: 'CPU',
      deviceGpu: 'GPU',
      deviceGpuUnavailable: 'GPU unavailable',
      threadsLabel: 'CPU threads',
      threadsValue: '{value} / {max}',
      startButton: 'Start search',
      infoTitle: 'Target',
      targetLabel: 'Address will end with',
      searchSpaceLabel: 'Search space',
      searchSpaceValue: '64^{n} = {value}',
      searchSpaceValueCI: '64^{n}/2^{letters} = {value}',
      estimateLabel: 'Estimated time',
      infoCpu: 'CPU mode: {threads} threads',
      infoGpu: 'GPU mode: {name}',
      languageLabel: 'Language',
      footerSelect: '↑↓ select',
      footerChange: '←→ change',
      footerStart: 'Enter start',
      footerQuit: 'Esc quit',
      stopped: 'Search stopped.',
      errorEmpty: 'Enter an address suffix first.',
      errorTooLong: 'The suffix is too long (maximum 48 characters).',
      errorInvalid: 'Use only A-Z, a-z, 0-9, "-" and "_".',
      errorGpuTooLong: 'GPU mode supports suffixes up to 47 characters.',
    },
    search: {
      title: 'Searching',
      titleWithSuffix: 'Searching "{suffix}"',
      targetLabel: 'Target',
      versionLabel: 'Version',
      deviceLabel: 'Device',
      formatLabel: 'Format',
      threadsLabel: 'Threads',
      attempts: 'Checked',
      speed: 'Speed',
      eta: 'Expected',
      elapsed: 'Elapsed',
      gpuTemp: 'GPU temperature',
      cooling: 'cooling',
      duty: 'load {value}%',
      hashStream: 'hash stream',
      stopHint: 'S — stop',
      quitHint: 'Q — quit',
      cpuMode: 'CPU',
      gpuMode: 'GPU',
    },
    result: {
      title: 'Wallet found',
      chosenLabel: 'Primary address',
      otherLabel: 'Other format',
      otherNote: 'The same wallet in the other format; the suffix may differ.',
      suffixLabel: 'Suffix',
      deviceLabel: 'Device',
      checkedLabel: 'Checked',
      timeLabel: 'Search time',
      fileSaved: 'File: {file}',
      fileError: 'Could not save the key file: {error}',
      keyTitle: 'TON Private Key',
      keyHidden: 'Private key hidden',
      keyHint: 'K — show/hide',
      copyAddress: 'C — copy address',
      copyKey: 'P — copy key',
      newSearch: 'N — new search',
      quit: 'Q — quit',
      copied: 'Copied to clipboard',
      copyFailed: 'Copy failed',
      verificationFailed: 'Verification of the found address failed.',
      importNote: 'MyTonWallet: Import from Secret Words → paste TON Private Key into the first word field.',
      warning: 'Never share your private key.',
    },
    common: {
      perSecond: '/s',
      warmingUp: 'warming up…',
      none: '—',
      tooSmall: 'Terminal is too narrow. Widen it to at least 72 columns.',
      units: { second: 's', minute: 'min', hour: 'h', day: 'd' },
    },
    errors: {
      generic: 'Error: {message}',
      gpuUnavailable: 'GPU mode is unavailable: GPU generator was not found.',
      gpuStart: 'Could not start the GPU generator: {message}',
      workerFailed: 'CPU worker error: {message}',
      startFailed: 'Could not start the search: {message}',
      gpuExited: 'GPU generator exited without a result.',
      unknown: 'Unknown error.',
    },
    help: {
      usage: 'Usage: node tui.mjs [--lang auto|ru|en|es] [--help] [--version]',
      description: 'Local terminal vanity search for TON wallets V5R1, V4R2, V3R2 and V3R1.',
      langOption: 'UI language: auto detects the system locale (Windows, Linux, macOS).',
      helpOption: 'Show this help.',
      versionOption: 'Show version.',
      languages: 'Supported languages: ru, en, es. Other locales fall back to English.',
      tty: 'The TUI needs an interactive terminal. Run it from a terminal window.',
      cli: 'Console mode for W5 only: node w5vanity.mjs --suffix <chars> --threads <N>.',
      unknownOption: 'Unknown option: {option}',
      invalidLanguage: 'Unsupported language: {lang}. Available: ru, en, es.',
      missingValue: 'Option {option} needs a value.',
    },
  },
  es: {
    meta: {
      languageName: 'Español',
    },
    setup: {
      panelTitle: 'Configurar búsqueda',
      suffixLabel: 'Sufijo',
      suffixPlaceholder: 'p. ej. SONATA',
      suffixHint: 'A-Z, a-z, 0-9, "-" y "_"',
      versionLabel: 'Versión',
      formatLabel: 'Formato',
      formatUq: 'UQ (non-bounceable)',
      formatEq: 'EQ (bounceable)',
      caseLabel: 'Mayúsculas',
      caseOn: 'coincidencia exacta',
      caseOff: 'ignorar mayúsculas',
      deviceLabel: 'Cómputo',
      deviceCpu: 'CPU',
      deviceGpu: 'GPU',
      deviceGpuUnavailable: 'GPU no disponible',
      threadsLabel: 'Hilos CPU',
      threadsValue: '{value} / {max}',
      startButton: 'Iniciar búsqueda',
      infoTitle: 'Objetivo',
      targetLabel: 'La dirección terminará en',
      searchSpaceLabel: 'Espacio de búsqueda',
      searchSpaceValue: '64^{n} = {value}',
      searchSpaceValueCI: '64^{n}/2^{letters} = {value}',
      estimateLabel: 'Tiempo estimado',
      infoCpu: 'Modo CPU: {threads} hilos',
      infoGpu: 'Modo GPU: {name}',
      languageLabel: 'Idioma',
      footerSelect: '↑↓ elegir',
      footerChange: '←→ cambiar',
      footerStart: 'Enter iniciar',
      footerQuit: 'Esc salir',
      stopped: 'Búsqueda detenida.',
      errorEmpty: 'Introduce primero un sufijo de dirección.',
      errorTooLong: 'El sufijo es demasiado largo (máximo 48 caracteres).',
      errorInvalid: 'Usa solo A-Z, a-z, 0-9, "-" y "_".',
      errorGpuTooLong: 'El modo GPU admite sufijos de hasta 47 caracteres.',
    },
    search: {
      title: 'Buscando',
      titleWithSuffix: 'Buscando "{suffix}"',
      targetLabel: 'Objetivo',
      versionLabel: 'Versión',
      deviceLabel: 'Dispositivo',
      formatLabel: 'Formato',
      threadsLabel: 'Hilos',
      attempts: 'Comprobados',
      speed: 'Velocidad',
      eta: 'Esperado',
      elapsed: 'Tiempo',
      gpuTemp: 'Temperatura GPU',
      cooling: 'enfriando',
      duty: 'carga {value}%',
      hashStream: 'flujo de hashes',
      stopHint: 'S — detener',
      quitHint: 'Q — salir',
      cpuMode: 'CPU',
      gpuMode: 'GPU',
    },
    result: {
      title: 'Cartera encontrada',
      chosenLabel: 'Dirección principal',
      otherLabel: 'Otro formato',
      otherNote: 'La misma cartera en el otro formato; el sufijo puede variar.',
      suffixLabel: 'Sufijo',
      deviceLabel: 'Dispositivo',
      checkedLabel: 'Comprobados',
      timeLabel: 'Tiempo de búsqueda',
      fileSaved: 'Archivo: {file}',
      fileError: 'No se pudo guardar el archivo de clave: {error}',
      keyTitle: 'TON Private Key',
      keyHidden: 'Clave privada oculta',
      keyHint: 'K — mostrar/ocultar',
      copyAddress: 'C — copiar dirección',
      copyKey: 'P — copiar clave',
      newSearch: 'N — nueva búsqueda',
      quit: 'Q — salir',
      copied: 'Copiado al portapapeles',
      copyFailed: 'No se pudo copiar',
      verificationFailed: 'La verificación de la dirección encontrada falló.',
      importNote: 'MyTonWallet: Import from Secret Words → pega TON Private Key en el primer campo.',
      warning: 'Nunca compartas tu clave privada.',
    },
    common: {
      perSecond: '/s',
      warmingUp: 'calentando…',
      none: '—',
      tooSmall: 'La terminal es demasiado estrecha. Amplíala a al menos 72 columnas.',
      units: { second: 's', minute: 'min', hour: 'h', day: 'd' },
    },
    errors: {
      generic: 'Error: {message}',
      gpuUnavailable: 'El modo GPU no está disponible: no se encontró el generador GPU.',
      gpuStart: 'No se pudo iniciar el generador GPU: {message}',
      workerFailed: 'Error del worker de CPU: {message}',
      startFailed: 'No se pudo iniciar la búsqueda: {message}',
      gpuExited: 'El generador GPU terminó sin resultado.',
      unknown: 'Error desconocido.',
    },
    help: {
      usage: 'Uso: node tui.mjs [--lang auto|ru|en|es] [--help] [--version]',
      description: 'Búsqueda local en terminal de carteras vanidad TON V5R1, V4R2, V3R2 y V3R1.',
      langOption: 'Idioma de la interfaz: auto detecta la configuración regional (Windows, Linux, macOS).',
      helpOption: 'Mostrar esta ayuda.',
      versionOption: 'Mostrar la versión.',
      languages: 'Idiomas disponibles: ru, en, es. Para otros idiomas se usa inglés.',
      tty: 'La TUI necesita una terminal interactiva. Ejecútala desde una ventana de terminal.',
      cli: 'Modo de consola solo para W5: node w5vanity.mjs --suffix <chars> --threads <N>.',
      unknownOption: 'Opción desconocida: {option}',
      invalidLanguage: 'Idioma no compatible: {lang}. Disponibles: ru, en, es.',
      missingValue: 'La opción {option} necesita un valor.',
    },
  },
};

export function normalizeLanguage(value) {
  if (!value) return '';
  return String(value).trim().toLowerCase().split(/[._-]/)[0];
}

export function resolveLanguage(input) {
  const normalized = normalizeLanguage(input);
  return SUPPORTED_LANGUAGES.includes(normalized) ? normalized : null;
}

export function detectLanguage({
  platform = process.platform,
  env = process.env,
  intlLocale = Intl.DateTimeFormat().resolvedOptions().locale,
} = {}) {
  const sources = platform === 'win32'
    ? [intlLocale, env.LC_ALL, env.LC_MESSAGES, env.LANGUAGE, env.LANG]
    : [env.LC_ALL, env.LC_MESSAGES, env.LANGUAGE, env.LANG, intlLocale];
  for (const source of sources) {
    const language = resolveLanguage(source);
    if (language) return language;
  }
  return 'en';
}

export function getStrings(language) {
  return messages[language] ?? messages.en;
}

const localeTags = { ru: 'ru-RU', en: 'en-US', es: 'es-ES' };
const formatters = new Map();

function formatterFor(language) {
  if (!formatters.has(language)) {
    formatters.set(language, new Intl.NumberFormat(localeTags[language] ?? 'en-US'));
  }
  return formatters.get(language);
}

export function formatNumber(value, language) {
  const formatter = formatterFor(language);
  try {
    return formatter.format(typeof value === 'bigint' ? value : Number(value));
  } catch {
    return String(value);
  }
}

export function formatBigNumber(value, language) {
  const n = typeof value === 'bigint' ? value : BigInt(value);
  if (n < 1_000_000_000_000_000_000n) return formatNumber(n, language);
  const text = Number(n).toExponential(2).replace('.', language === 'en' ? '.' : ',');
  return `≈ ${text}`;
}

export function formatDuration(seconds, language, strings) {
  const u = strings.common.units;
  if (!Number.isFinite(seconds) || seconds < 0) return strings.common.none;
  if (seconds < 1) return `<1 ${u.second}`;
  if (seconds < 60) return `${Math.round(seconds)} ${u.second}`;
  if (seconds < 3600) {
    const m = Math.floor(seconds / 60);
    const s = Math.round(seconds % 60);
    return s ? `${m} ${u.minute} ${s} ${u.second}` : `${m} ${u.minute}`;
  }
  if (seconds < 86400) {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    return m ? `${h} ${u.hour} ${m} ${u.minute}` : `${h} ${u.hour}`;
  }
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  return h ? `${d} ${u.day} ${h} ${u.hour}` : `${d} ${u.day}`;
}

export function formatElapsed(seconds, language, strings) {
  const u = strings.common.units;
  if (!Number.isFinite(seconds) || seconds < 0) return strings.common.none;
  if (seconds < 10) return `${seconds.toFixed(1)} ${u.second}`;
  if (seconds < 60) return `${Math.round(seconds)} ${u.second}`;
  return formatDuration(seconds, language, strings);
}

export function interpolate(template, values = {}) {
  return String(template).replace(/\{(\w+)\}/g, (match, key) => (
    Object.hasOwn(values, key) ? String(values[key]) : match
  ));
}
