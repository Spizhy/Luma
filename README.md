![Luma — музыкальный плеер и капсула на фоне ASCII-волны](docs/luma.jpg)

# Luma

Следите за работой ИИ и управляйте музыкой прямо с рабочего стола Windows.

**[Скачать для Windows 10/11 x64](https://github.com/Spizhy/Luma/releases/latest/download/Luma-Setup-1.4.4.exe)** · [Все версии](https://github.com/Spizhy/Luma/releases) · [Сообщить об ошибке](https://github.com/Spizhy/Luma/issues)

## Первые шаги

1. Запустите `Luma-Setup-1.4.4.exe`, выберите папку и нажмите «Установить Luma».
2. Выберите Codex, Claude Code или Antigravity. Для Claude Code и Antigravity перезапустите помощника после подключения.
3. Выберите монитор и положение капсулы в настройках или меню в трее. Нажмите на капсулу, чтобы открыть подробности.

Установщик без цифровой подписи. Windows может показать предупреждение. SHA-256 опубликован на странице релиза.

## Что умеет Luma

- Показывает текущий шаг и уведомляет о завершении работы.
- Для Codex отображает три недавние сессии, последний ответ и остаток лимитов за пять часов и неделю, если они есть в журнале.
- Управляет музыкой через Windows. Обложка, пауза, переключение и перемотка зависят от поддержки команд плеером.
- Поддерживает шесть положений капсулы, раскрытие по наведению, звук и автозапуск.

## Локальные данные

Luma читает журналы Codex из `~/.codex/sessions`. Для Claude Code и Antigravity при подключении добавляет локальные обработчики событий в `~/.claude/settings.json` или `~/.gemini/config/hooks.json`. Набор событий зависит от помощника. Перед удалением Luma переключитесь на Codex, чтобы отключить обработчики. Во время демонстрации экрана учитывайте, что в раскрытой панели могут быть видны команды и ответы.

## Сборка Luma

На Windows x64 с Node.js 22, npm, PowerShell и .NET Framework 4.8 выполните из корня проекта в PowerShell

```powershell
npm ci
npm test
$env:ISLAND_OUT = Join-Path $PWD 'release\Luma'
node universal/build.cjs
npx electron-builder --projectDir artifacts/universal --win dir --x64
.\universal\installer\build.ps1 -Source "$env:ISLAND_OUT\win-unpacked" -Out "$env:ISLAND_OUT\Setup"
```

Универсальная версия собирается через `universal/build.cjs`. Скрипт объединяет базовое приложение Electron и React с приветствием, выбором помощника и обработчиками. Исходники отдельного установщика WPF находятся в `universal/installer`.
