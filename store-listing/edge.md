# MuseBell-Duo — Microsoft Edge アドオン掲載文（正本）

> **2026-12-12 に 1.3.6 を両ストアへ提出しました。**
> このファイルは、2026-11-30 の ASO 初稿（タイトル・概要の決定を含む）と README、
> `projects/app/_locales/` を元に 2026-12-08 に起こした正本です。
> 2026-12-12 に、1.3.0〜1.3.6 の追加機能（音の鳴り分け、質問カードの検知、
> 音量スライダー、離席増幅）が分かるよう詳細説明を更新しました。
> 掲載文は、審査中に編集すると審査が振り出しに戻ることがあるため、
> 1.3.6 の公開後にストア側へ反映する予定です。反映したらこの注記を更新してください。
> 「記録しない」原則の一文（詳細説明内の「承認の履歴は残しません」）は、既に公開文に
> 入っています。
> 名前と短い説明は `_locales` の値と一致させます（変更する場合は `_locales` とこのファイルを同時に直します）。

- ストア: Microsoft Edge アドオン
- 製品 ID（Partner Center）: `d5abcb34-994c-4a26-8749-d5700805cd8f`
- 公開ページの ID: `abncmnfgllppjkobnjigedhpjjcogejc`
- カテゴリ: Productivity（仕事効率化）
- 対応言語: 日本語 / English

## 日本語

### 名前（`_locales/ja` の `appName`）

MuseBell-Duo — Museのための呼び鈴

### 短い説明（`_locales/ja` の `appDesc`、73字）

Museのための呼び鈴。承認が必要になった時、長い待機が終わった時、別のチャットに投稿が届いた時に、音またはメッセージで知らせます。完全ローカル。

### 詳細説明

Museのための呼び鈴です。Muse（muse.ai）のウィンドウを見張り、あなたの番になった瞬間に、音またはメッセージで呼びます。

- 音の鳴り分け: 承認、質問、長い待機の完了、別のチャットの投稿で、季節の音色はそのままに鳴り方の形が変わります。画面を見なくても「押すだけか、考える必要があるか」が分かります。
- 質問カードの検知: 選択肢で聞かれたときも呼びます。新しく現れた質問でだけ鳴り、すでに表示されているものや回答済みのものでは鳴りません。
- 音量スライダーと離席増幅: 音量を調整でき、タブを離れている間は少し大きく鳴ります。ウィスパーモード中は静かさを優先します。

- 承認・質問・入力が必要になった時: 承認や確認、選択肢の質問、コード入力の表示が出たら、その場で知らせます。数分たっても未回答のままなら、もう一度鳴らします（設定可能）。回答した後に鳴ることはありません。
- 長い待機が終わった時: 短い応答では鳴りません。処理中があなたの閾値（例：3分）以上続いてから投稿が届いた時だけ呼びます。
- 別のチャットに投稿が届いた時: 見ているのがメインチャットでも、別のチャットの結果を聞き逃しません。

待っている間は、呼び鈴ボタンのドットが黄色くゆっくり点滅して「終わったら知らせる約束」が目に見えます。だから画面を離れて、別の作業に集中していても大丈夫です。通知をクリックすれば、呼んだ Muse のウィンドウとタブに戻れます。

Enterガード（任意）: 日本語入力では漢字の確定も送信も Enter なので、誤って送信することがよくあります。送信キーを Ctrl+Enter か Alt+Enter に変えると、Enter は改行だけになり、誤送信がなくなります。

ウィスパーモード: 会議や昼寝の間は鳴らさず、画面の縁の光でそっと知らせます。「おやすみ」「集中」の2つの時間帯を曜日付きで設定できます。

季節の衣装とメロディー: 季節の日には呼び鈴ボタンが着替えて（クリスマスのサンタ帽、ハロウィンのかぼちゃ等）、鳴る音も短い季節のメロディーになります。設定で好きな季節を選んで、いつでも試せます。

最近の更新:

- 1.3.6（2026-12-12）: 音の鳴り分け、質問カードの検知、音量スライダー、離席増幅を追加。再読み込みや立ち上げ直しで残っていたカードが鳴らないよう、検知の誤認も細かく直しました。
- 1.2.6（2026-12-09）: フィードなどチャット以外の画面でも、別のチャットの未読を検知できるようにしました。
- 1.1.0（2026-12-08）: 未承認のまま時間がたったときの再鳴動を追加しました。

承認を代わりに押すことは、決してしません。気づけるようにするだけです。

承認の履歴は残しません。あなたの設定と、いま画面にある情報だけで動く呼び鈴です。

完全ローカル、トラッキングなし。読むのは Muse ページの見える状態（ダイアログ、処理中表示、未読バッジ）だけで、保存するのは設定だけです。サーバーも、解析も、外部リクエストもありません。権限は最小限（`storage` と `notifications`、対象サイトは muse.ai のみ）です。

## English

### Name (`appName` in `_locales/en`)

MuseBell-Duo: Call Bell for Muse

### Short description (`appDesc` in `_locales/en`, 126 characters)

Call bell for your Muse: sound or notification alerts for approvals, long waits ending, and posts in other chats. Fully local.

### Detailed description

A call bell for your Muse. MuseBell-Duo watches your Muse (muse.ai) window and rings — with a sound or a message notification — at the moments it becomes your turn:

What's new (1.3.6):

- A different ring for each moment: approval, a question, a long wait ending, and a post in another chat each ring with a different shape, keeping the seasonal melody's timbre. You can tell "just tap" from "needs thought" without looking at the screen.
- Question-card detection: when Muse asks you to pick an option, you are called too. Only a newly appearing question rings; cards already on screen, and answered ones, stay quiet.
- Volume slider and away boost: adjust the ring volume, and while the tab is hidden or the window inactive the ring is a little louder. Whisper mode keeps its quiet first.

- When approval, a question, or input is needed: the moment an approval, confirmation, option question, or code-entry prompt appears, you are called. If it is still unanswered after a few minutes, the bell rings again (configurable) — and never again once you have answered.
- When a long wait ends: short replies do not ring. Only when Muse has been busy longer than your threshold (for example 3 minutes) and the post lands are you called.
- When a post lands in another chat: even while you watch the main chat, results elsewhere are not missed.

While you wait, the dot on the bell button blinks amber, so the promise "you will be called when it finishes" is visible. Look away, concentrate on other work, and click the notification to return to the Muse window and tab that called you.

Enter guard (optional): for IME users, whose Enter both confirms a conversion and sends, accidental sends are a daily hazard. Make Ctrl+Enter or Alt+Enter the send key, and plain Enter just inserts a newline.

Whisper mode: during meetings or a nap, the bell stays quiet and the edge of the screen glows instead. Two named schedules — Bedtime and Focus — each carry their own weekdays.

Seasonal costumes and melodies: on seasonal days the bell button dresses up (a Santa hat at Christmas, a pumpkin face at Halloween) and the ring becomes a short seasonal melody. Pick any season in the settings to try it anytime.

Recent updates:

- 1.3.6 (2026-12-12): a different ring for each moment, question-card detection, a volume slider, and away boost. Detection was also refined so leftover cards no longer ring on reload or restart.
- 1.2.6 (2026-12-09): unread activity in other chats is now detected from the Feed and other non-chat views too.
- 1.1.0 (2026-12-08): re-ringing when an approval stays unanswered.

It never approves anything for you. It just makes sure you notice.

It keeps no history of your approvals. A call bell that runs on your settings and what is on screen right now.

Fully local, no tracking. It reads only the visible state of the Muse page (dialogs, busy indicators, unread badges) and stores only your settings. No server, no analytics, no external requests. Permissions are minimal (`storage` and `notifications`, with muse.ai as the only site).

## プライバシー関連の申告メモ

提出時に現行の申告フォームで再確認すること。実態と異なる申告はしない。

- 単一目的: Muse ページの状態（承認・入力の表示、長い処理の完了、別チャットの未読）を検知し、音または通知で知らせること。
- 権限の理由:
  - `storage`: 設定（対象イベント、閾値、鳴らし方、ウィスパー時間帯等）を端末内に保存するため。
  - `notifications`: OS 通知を表示するため。通知クリックで該当タブへ戻る。
  - host permission / content script（`https://muse.ai/*` のみ）: Muse ページの見える状態を読み、呼び鈴ボタンと設定パネルを表示するため。
- データ収集: 開発者による収集・送信はなし。承認の履歴や宛先の記録も保持しない。保存するのは設定のみで、`chrome.storage.local` 内に限る。
- リモートコード: 使用しない（すべてのコードはパッケージ内）。
- トラッキング / 解析: なし。外部リクエストなし。
- プライバシーポリシー: 公開URL `https://masanori-satake.github.io/MuseBell-Duo/privacy.html`（原稿はリポジトリ内 `projects/web/privacy.html`）。ストア側へのURL登録は未実施で、提出時に登録すること。
- Edge 固有: 認証担当者向けメモが必要な場合は、単一目的と権限の理由（上記）をそのまま転記する。掲載文は Chrome 版と同一内容を正とし、片方だけ直さない。
