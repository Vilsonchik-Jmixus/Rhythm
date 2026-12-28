# Сборка и проверки

## Windows

Понадобятся PowerShell 7, JDK 17 и [Android SDK](https://developer.android.com/studio) с платформой Android 35, Build Tools 35.0.x и platform-tools. Стандартные переменные окружения — `JAVA_HOME` и `ANDROID_HOME`. Используй путь к исходникам без кириллицы для совместимости с `aapt`.

```powershell
git clone https://github.com/Vilsonchik-Jmixus/Rhythm.git
Set-Location Rhythm
./build.ps1
```

Скрипт собирает ресурсы и Java-код, запускает D8, выравнивает архив, подписывает и проверяет его. Готовый файл находится в `build/Ritm.apk`. Сгенерированный тестовый сертификат в `build/debug.p12` подходит для разработки. Он общедоступного типа и не годится для публикации. Сборка с собственной подписью не установится поверх официальной версии. Тестируй отдельно в эмуляторе, чтобы сохранить дневник.

При необходимости передай пути через `-AndroidSdk` и `-JavaHome`. Старый вариант с распакованными инструментами в `.tools` также поддерживается. Скрипт не скачивает JDK и SDK.

Для релиза владелец проекта использует существующий закрытый ключ и `-Release -KeyStore <path> -KeyAlias <alias>`. Пароль берётся из переменной процесса `RHYTHM_STORE_PASSWORD` или из файла Windows DPAPI, созданного тем же пользователем через `ConvertFrom-SecureString` и переданного в `-PasswordFile`. Храни все материалы подписи вне Git. При замене ключа Android отклонит обновление.

## Проверки без сети

Сценариям логики нужен Node.js 20 или новее. Тестам Java нужен JDK.

```powershell
node tests/logic.cjs
New-Item -ItemType Directory -Force build/tests | Out-Null
javac -encoding UTF-8 -d build/tests NoticeTime.java NoticeTimeTest.java Vault.java VaultTest.java
java -cp build/tests fit.ritm.daily.NoticeTimeTest
java -cp build/tests fit.ritm.daily.VaultTest
```

Сценарии интерфейса используют [Playwright](https://playwright.dev/docs/intro) и Chromium. При первой установке инструментов нужен интернет.

```powershell
npm install --no-save --package-lock=false playwright
npx playwright install chromium
node tests/run.cjs
```

Можно указать установленный Chrome в `CHROME_BIN` и путь до пакета Playwright или Playwright Core в `PW_CORE`. Снимки попадают в `build/screens` или каталог `QA_DIR`. При отдельном запуске `node test.cjs` переменная `ONLY` ограничивает набор сценариев, например `first-day,meals,upgrade`.

В браузерном тесте открывается тот же локальный адрес, что в Android. Загружаются ресурсы из `assets`, запросы наружу считаются ошибкой. Вместо Android, Duolingo, распознавания и моделей используются управляемые подстановки. Тест не проверяет наличие ключей и доступность внешних сервисов.

## Контроль перед публикацией

1. Сверить версию в `AndroidManifest.xml`, профиле и описании выпуска. Увеличить `versionCode`.
2. Выполнить локальные тесты и повторить сборку из чистого дерева. Не добавлять в Git сертификаты с закрытым ключом, локальные данные, файлы окружения и произвольные снимки пользовательского экрана.
3. Проверить чистую установку с блокировкой экрана и обновление с предыдущего официального APK на изолированном тестовом устройстве. После обновления сверить старый профиль, сон, еду и заметки. Отдельно проверить перезапуск, системное разрешение уведомлений, тихие часы и возврат из урока. Установить [виджет Android](https://developer.android.com/develop/ui/views/appwidgets), проверить все четыре перехода, [ярлыки](https://developer.android.com/develop/ui/views/launch/shortcuts/managing-shortcuts), незавершённую заметку и возврат из [недавних приложений](https://developer.android.com/reference/android/content/Intent#FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY).
4. Создать GitHub Release из проверенной ревизии. Загрузить APK с точным именем `Ritm.apk`. Встроенный клиент загружает файл размером до 20 000 000 байт.
5. Снова скачать опубликованный файл, сравнить SHA-256 и запустить `apksigner verify --verbose --print-certs`. Подпись сертификата выпусков 2.3 и 3.0 должна иметь один и тот же SHA-256.

## Карта проекта

| Файлы | Задачи |
| --- | --- |
| `Main.java`, `LocalAssets.java` | Android, локальный интерфейс WebView, защищённое хранилище, системные диалоги |
| `ReefWidget.java`, `res/layout/reef_home.xml`, `assets/home.js` | Виджет и быстрые действия после входа |
| `Connections.java`, `Voice.java`, `ReefSpeech.java` | Привязка ключа к сервису, диктовка и воспроизведение выбранного ответа |
| `NoticeTime.java`, `ReminderDelivery.java`, `Watch.java` | Расписание по местному времени, Health Connect |
| `Updater.java`, `Vault.java` | Доставка обновлений, перенос зашифрованных копий |
| `assets/index.html`, `assets/boot.js` | Порядок загрузки, миграция данных и запуск |
| `assets/rhythm.js`, `assets/rhythm.css` | Навигация, визуальная система и реакции Рифа |
| `assets/tour.js`, `assets/availability.js`, `assets/busy-time.js`, `assets/workweek.js`, `assets/planner.js`, `assets/plan-chat.js` | Экскурсия, знакомство, свободные окна и план |
| `assets/reminder-text.js`, `assets/reminder-tools.js`, `assets/nudge.js`, `assets/note-alerts.js` | Распознавание времени, повторы по дням недели и обработка уведомлений |
| `assets/study.js`, `assets/study-log.js`, `assets/code-practice.js`, `assets/projects.js`, `assets/lesson-chat.js`, `assets/goal-archive.js` | Учёба, шаги по проектам и архив целей |
| `assets/transfer.js`, `assets/pause.js`, `assets/support-chat.js` | Восстановление профиля и поддержка при тяге |
| `assets/daybook.js`, `assets/insights.js`, `assets/week-review.js`, `assets/evening.js` | Трекеры, заметки и недельный обзор |
| `assets/kitchen.js`, `assets/pantry.js`, `assets/combined-shop.js`, `assets/servings.js`, `assets/food-labels.js`, `assets/revise-menu.js`, `assets/meals.css` | Порции и состав блюд, меню и стоимость покупок |
| `assets/session-days.js` | Смена дат, черновики при переходах и открытие уведомлений |
| `assets/chat.js`, `assets/reef-chat.js`, `assets/local-coach.js`, `assets/reading.js`, `assets/connections.js` | Локальные команды, предпросмотр записей, модели |
