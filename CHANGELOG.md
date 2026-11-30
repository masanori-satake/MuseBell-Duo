# Changelog

All notable changes to MuseBell-Duo are documented here.
このプロジェクトの notable な変更はここに記録します。

## [0.1.0] - 2026-11-30

### English

- First working version: watches the Muse page (muse.ai, including the installed PWA window) and rings a sound and/or an OS notification.
- Detects approval/input dialogs, completion of a reply whose busy time exceeds the configured threshold, and new unread activity in the chat list (background chats).
- Floating bell button with the settings panel (events, threshold, delivery) — the only visible surface, because the PWA window has no toolbar for a popup.
- Clicking an OS notification focuses the Muse window/tab that called.
- 100% local: no tracking, no external requests; settings live in local extension storage.
- English/Japanese UI and extension metadata (Chrome i18n locales; the panel and notifications follow the browser language).
- The Duo badge dot is stateful: a hollow white ring while idle, filled coral and slowly pulsing while an approval/input dialog waits for you — a permanently lit dot would cry wolf. The toolbar icon swaps between the ring and filled variants per tab.
- Pre-release security pass recorded in docs/design.md: minimal permissions (storage + notifications, muse.ai only), the notification channel validates its sender and caps message text, and the panel renders everything with textContent inside a closed shadow root.

### 日本語

- 初版。Muse のページ（muse.ai、インストール型 PWA ウィンドウを含む）を見張り、音と／または OS 通知で呼ぶ。
- 承認・入力ダイアログ、設定した閾値を超えて処理が続いた応答の完了、チャット一覧の新しい未読（別のチャットの結果）を検知する。
- フローティングのベルボタンと設定パネル（イベント、閾値、届け方）が唯一の見える部分。PWA ウィンドウにはポップアップ用のツールバーが無いため。
- OS 通知をクリックすると、呼んだ Muse のウィンドウ／タブにフォーカスする。
- 100% ローカル。トラッキングも外部リクエストもなく、設定は拡張のローカルストレージにだけ置く。
- UI と拡張メタデータの日英対応（Chrome i18n ロケール。パネルと通知はブラウザの言語に従う）。
- Duo バッジの丸は状態を持つ。通常時は白枠だけの輪、承認・入力待ちの間だけコーラルで塗ってゆっくり点滅する（常時点灯はオオカミ少年になるため）。ツールバーのアイコンもタブ単位で輪／塗りを差し替える。
- リリース前セキュリティ点検を docs/design.md に記録（権限は最小限、通知経路は送信元検証と文字列の上限チェック、パネルは closed な Shadow DOM 内で textContent 描画のみ）。
