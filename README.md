<p align="center">
  <img src="assets/banner.png" alt="WALLET SEARCH" width="100%">
</p>

<p align="center">
  <b>TON wallet vanity address generator</b><br>
  V5R1 (W5), V4R2, V3R2, V3R1. Terminal TUI, CPU and NVIDIA GPU search, UQ and EQ addresses, RU, EN and ES interface.
</p>

<p align="center">
  <a href="https://nodejs.org/"><img alt="Node.js 20+" src="https://img.shields.io/badge/Node.js-20%2B-3C873A?style=for-the-badge&amp;logo=node.js&amp;logoColor=white"></a>
  <img alt="Windows, Linux, macOS" src="https://img.shields.io/badge/platform-Windows%20%2F%20Linux%20%2F%20macOS-0098EA?style=for-the-badge">
  <img alt="NVIDIA CUDA" src="https://img.shields.io/badge/GPU-NVIDIA%20CUDA-76B900?style=for-the-badge&amp;logo=nvidia&amp;logoColor=white">
  <img alt="RU, EN, ES" src="https://img.shields.io/badge/languages-RU%20%2F%20EN%20%2F%20ES-38BDF8?style=for-the-badge">
</p>

<p align="center">
  <a href="#русский"><b>Русский</b></a> | <a href="#english"><b>English</b></a>
</p>

<p align="center">
  <a href="#запуск">Запуск</a> | <a href="#управление">Управление</a> | <a href="#импорт-кошелька">Импорт кошелька</a> | <a href="#gpu-и-платформы">GPU</a><br>
  <a href="#quick-start">Quick start</a> | <a href="#controls">Controls</a> | <a href="#wallet-import">Wallet import</a> | <a href="#gpu-and-platforms">GPU</a>
</p>

## Русский

### Запуск

Нужен [Node.js 20 или новее](https://nodejs.org/).

| Система | Что сделать |
|---|---|
| Windows | Запустить `w5vanity.cmd` двойным кликом или из терминала |
| Linux и macOS | В папке проекта выполнить `sh w5vanity.sh` |

Первый запуск сам установит зависимости. Если это не сработало, выполните `npm install` и `npm start` вручную.

Запускайте в обычном окне терминала. Интерфейсу нужен интерактивный TTY.

Язык интерфейса выбирается автоматически: русский, английский или испанский.

### Управление

По умолчанию выбраны UQ, точный регистр и GPU при наличии. Если GPU нет, используется CPU.

Версия выбирается в поле «Версия»: V5R1 (W5), V4R2, V3R2 или V3R1.

Допустимые символы окончания: A-Z, a-z, 0-9, дефис и подчёркивание.

| Клавиши | Действие |
|---|---|
| Ввод текста | Задать окончание адреса |
| <kbd>↑</kbd> <kbd>↓</kbd> или <kbd>Tab</kbd> | Перемещаться между полями |
| <kbd>←</kbd> <kbd>→</kbd> | Изменить значение |
| <kbd>Пробел</kbd> | Переключить версию, формат, регистр или CPU и GPU |
| <kbd>Enter</kbd> | Начать поиск |
| <kbd>Esc</kbd> | Выйти |

Во время поиска:

| Клавиши | Действие |
|---|---|
| <kbd>S</kbd> или <kbd>Esc</kbd> | Остановить поиск |
| <kbd>Q</kbd> | Выйти |

На экране результата:

| Клавиши | Действие |
|---|---|
| <kbd>C</kbd> | Скопировать адрес |
| <kbd>P</kbd> | Скопировать приватный ключ |
| <kbd>N</kbd> или <kbd>Esc</kbd> | Новый поиск |
| <kbd>Q</kbd> | Выйти |

Приватный ключ показывается на экране результата сразу. <kbd>Ctrl+C</kbd> завершает работу с любого экрана.

Ожидаемое время появляется при вводе окончания и обновляется по ходу поиска. Это средняя оценка по текущей скорости, а не таймер.

### Импорт кошелька

Ключ показывается на экране результата и сохраняется в файл `ton-wallet-<version>-<timestamp>.txt` в папке проекта.

1. Откройте MyTonWallet.
2. Выберите **Import from Secret Words** (для существующего кошелька: иконка кошелька → **Add Wallet**).
3. Вставьте 64-символьный **TON Private Key** в поле первого слова и нажмите **Continue**.

W5 используется по умолчанию. Если нужна версия V4R2, V3R2 или V3R1, переключите её в **Settings → Wallet Versions**.

Это seed Ed25519 из 32 байт, а не мнемоника из 24 слов. Кошельки, которым нужна мнемоника, например Tonkeeper, этот формат напрямую не примут.

Подробнее: [How to recover your crypto wallet using TON Private Key](https://help.mywallet.io/intro/security-and-access-recovery/how-to-recover-your-crypto-wallet-using-ton-private-key).

**Никому не показывайте приватный ключ.**

### GPU и платформы

GPU-режим работает на Windows x64 с NVIDIA и поддерживает все версии: V5R1, V4R2, V3R2, V3R1. В репозитории уже лежат `gpu/vanity.exe` и `gpu/tbl16.bin`. CUDA Toolkit не нужен, нужен драйвер NVIDIA.

На Windows без NVIDIA, Linux и macOS доступен CPU-режим с теми же версиями.

Исходник и лицензия GPU-ядра: [gpu/NOTICE.md](gpu/NOTICE.md), [gpu/LICENSE](gpu/LICENSE).

## English

### Quick start

[Node.js 20 or newer](https://nodejs.org/) is required.

| System | What to do |
|---|---|
| Windows | Double-click `w5vanity.cmd` or run it from a terminal |
| Linux and macOS | Run `sh w5vanity.sh` in the project folder |

The first launch installs dependencies automatically. If that fails, run `npm install` and `npm start` manually.

Run it in a normal terminal window. The interface needs an interactive TTY.

The interface language is detected automatically: Russian, English, or Spanish.

### Controls

Defaults: UQ, exact case matching, and GPU when available. CPU is used otherwise.

Choose the wallet version in the **Version** field: V5R1 (W5), V4R2, V3R2, or V3R1.

Allowed suffix characters: A-Z, a-z, 0-9, hyphen, underscore.

| Keys | Action |
|---|---|
| Text input | Set the address suffix |
| <kbd>↑</kbd> <kbd>↓</kbd> or <kbd>Tab</kbd> | Move between fields |
| <kbd>←</kbd> <kbd>→</kbd> | Change the value |
| <kbd>Space</kbd> | Toggle version, format, case, or CPU and GPU |
| <kbd>Enter</kbd> | Start the search |
| <kbd>Esc</kbd> | Quit |

During search:

| Keys | Action |
|---|---|
| <kbd>S</kbd> or <kbd>Esc</kbd> | Stop the search |
| <kbd>Q</kbd> | Quit |

On the result screen:

| Keys | Action |
|---|---|
| <kbd>C</kbd> | Copy the address |
| <kbd>P</kbd> | Copy the private key |
| <kbd>N</kbd> or <kbd>Esc</kbd> | New search |
| <kbd>Q</kbd> | Quit |

The private key is shown immediately on the result screen. <kbd>Ctrl+C</kbd> quits from any screen.

The estimated time appears as you type the suffix and updates during the search. It is an average estimate based on the current speed, not a countdown.

### Wallet import

The key is shown on the result screen and saved to `ton-wallet-<version>-<timestamp>.txt` in the project folder.

1. Open MyTonWallet.
2. Choose **Import from Secret Words** (for an existing wallet: wallet icon → **Add Wallet**).
3. Paste the 64-character **TON Private Key** into the first word field and press **Continue**.

W5 is used by default. For V4R2, V3R2, or V3R1, switch to that version in **Settings → Wallet Versions**.

This is a 32-byte Ed25519 seed, not a 24-word mnemonic. Wallets that require a mnemonic, such as Tonkeeper, will not accept it directly.

More details: [How to recover your crypto wallet using TON Private Key](https://help.mywallet.io/intro/security-and-access-recovery/how-to-recover-your-crypto-wallet-using-ton-private-key).

**Never share the private key.**

### GPU and platforms

GPU mode works on Windows x64 with NVIDIA and supports all versions: V5R1, V4R2, V3R2, V3R1. The repository already includes `gpu/vanity.exe` and `gpu/tbl16.bin`. No CUDA Toolkit is required, only the NVIDIA driver.

CPU mode is available on Windows without NVIDIA, Linux, and macOS with the same versions.

GPU core source and license: [gpu/NOTICE.md](gpu/NOTICE.md), [gpu/LICENSE](gpu/LICENSE).
