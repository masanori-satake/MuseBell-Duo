# MuseBell-Duo

[![version](https://img.shields.io/badge/version-1.3.9-blue)](projects/app/manifest.json)
[![License](https://img.shields.io/badge/license-MIT-green)](LICENSE)
[![Privacy: 100% Local](https://img.shields.io/badge/Privacy-100%25%20Local-brightgreen)](#privacy)

<p align="center">
  <strong>Language / 言語:</strong> <a href="#english">English</a> | <a href="#japanese">日本語</a>
</p>

ストア掲載文の正本: [Chrome](store-listing/chrome.md) / [Edge](store-listing/edge.md)

---

<a id="english"></a>

## English

A call bell for your Muse. MuseBell-Duo watches your Muse (muse.ai) window and rings — with a sound or message notification — when it is your turn: when an approval or input prompt appears, when a long wait finally ends, or when a post lands in another chat. It never approves anything for you; it just makes sure you notice.

<a id="overview"></a>

## Overview

Muse sometimes takes a long time to finish a task. While it works, you have to keep one eye on its window: an approval card may be waiting (and can time out), a long wait may have ended, or a post may have landed in another chat — signaled only by a small blue dot, easy to miss until you look. MuseBell-Duo turns those moments into a bell you can hear and a notification you can click, so you can look away and come back exactly when you are needed, even while you concentrate on other work.

The Muse app usually runs as an installed PWA window, which has no browser toolbar — so this extension has no popup. Its only visible surface is a small floating button on the Muse page itself, opening the settings panel. Watching and notifying happen invisibly in the background.

<a id="features"></a>

## Features

- **Approval / input alerts** — when a dialog that needs your decision (approval, confirmation, a code entry) appears, you are called immediately. If it is still unanswered after a few minutes, the bell rings again (configurable), so one missed ring while away does not leave Muse waiting — and it never rings again once you have answered.
- **Completion alerts with a threshold** — short replies do not ring. Only when Muse has been busy longer than your threshold (for example 3 minutes) and the post lands are you called.
- **Background chat alerts** — when a post lands in another chat, you are called even while you are looking at the main chat or another view such as the Feed.
- **Standing guard, visibly** — once a busy period passes your threshold, the dot on the bell button blinks amber: a completion ring is now promised, so you can leave the screen and still be called when it finishes.
- **A different ring for each moment** — approval rings the melody as written; a question card (pick an option) plays it slower and ends on a rising tail, so you can tell "just tap" from "needs thought" without looking; completion is short; background-chat activity is one soft note. Anything ambiguous rings as approval, never quieter by accident. A question card rings only when it newly appears; cards already in the stream, and answered ones, stay quiet.
- **Sound or message notifications** — choose either or both. Clicking a notification focuses the Muse window and tab that called you.
- **Enter guard (optional)** — for IME users, whose Enter both confirms a conversion and sends: make Ctrl+Enter, Alt+Enter, or Meta+Enter (Cmd/Win) the send key, so it can match your other apps, and plain Enter just inserts a newline. No more accidental sends.
- **Seasonal costumes and melodies** — on seasonal days the bell button dresses up (a Santa hat at Christmas, a pumpkin face at Halloween) and the ring becomes a short seasonal melody. The set follows your UI language: the Japanese calendar (New Year kagami-mochi, cherry blossom, Tanabata, moon viewing…) or Western events (Valentine's Day, Easter…). On Valentine's Day a small heart floats up when the bell rings. Pick any season in the settings to try it anytime — no waiting for the day, no changing your clock.
- **100% local, zero tracking** — the extension only observes the Muse page in your own browser. Nothing is collected or sent anywhere.

<a id="settings"></a>

## Settings

Open the floating bell button at the bottom-right of the Muse page. The settings are as follows:

| Setting                   | What it does                                                                                                                                                                                                                                      |
| :------------------------ | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Events                    | Which moments ring: approval/input, the end of a long wait, posts in other chats                                                                                                                                                                  |
| Threshold                 | How long Muse must be busy before a completion rings, in minutes (1–120)                                                                                                                                                                          |
| Delivery                  | Sound only, message (OS notification) only, or both                                                                                                                                                                                               |
| Rings                     | How many times the sound rings: once, twice or 3 times (the notification is sent once; repeats stop as soon as you are back)                                                                                                                      |
| Volume                    | Ring volume (0–100); 100 is the original loudness                                                                                                                                                                                                 |
| Ring louder while away    | While the tab is hidden or the window is inactive, the ring is a little louder (capped) so the call carries. Whisper mode takes precedence                                                                                                        |
| Re-ring if unanswered     | If an approval prompt is still waiting after 3, 5 or 10 minutes (or off), ring again, up to the chosen number of re-rings. Answering cancels it at once                                                                                           |
| Send key                  | Enter (default), Ctrl+Enter, Alt+Enter, or Meta+Enter (Cmd/Win). With a combo chosen, plain Enter inserts a newline (for IME users)                                                                                                               |
| Call bell display         | Follow the seasons, or pick a season to dress the button and ring its melody anytime                                                                                                                                                              |
| Whisper mode              | A switch quiets the ring anytime (handy for a nap or a meeting); two named schedules — Bedtime and Focus, each with its own weekdays — can also turn it on and off for you. While on, the ring is softer and the edge of the screen glows instead |
| Notification category tag | Off by default. When on, a category string that does not depend on the display language is appended to the end of the notification body (see below)                                                                                               |

A test button lets you hear and see a sample notification.

#### Notification category tag

With the "Notification category tag" setting on, every OS notification carries a reserved category string at the very end of its body, after a single space: for example, `An approval or confirmation prompt is showing. [musebell:approval]`. The string is the same whatever the display language or wording, so a tool of your own that watches OS notifications (for example, one that posts to a chat service when Muse needs you) can tell the kinds apart reliably. The extension itself still sends nothing anywhere; what your tool does with the tag is up to you.

| Kind                       | Reserved string                                           | Meaning                                  |
| :------------------------- | :-------------------------------------------------------- | :--------------------------------------- |
| Approval / input needed    | `[musebell:approval]`                                     | An approval or input prompt appeared     |
| Question                   | `[musebell:question]`                                     | A question card is waiting for an option |
| Long wait finished         | `[musebell:completion]`                                   | A reply past the threshold completed     |
| Background chat activity   | `[musebell:sidechat]`                                     | A post arrived in another chat           |
| Test notification          | `[musebell:test]`                                         | The settings panel's test button         |
| Re-ring (still unanswered) | `[musebell:approval:again]` / `[musebell:question:again]` | The same prompt is still waiting         |

If new kinds are ever added, they will follow the same shape.

<a id="installation"></a>

## Installation

Install it from your browser's store:

- [Chrome Web Store](https://chromewebstore.google.com/detail/dnlkphfhchcddfnhhdcjbdhfmlabhogf)
- [Microsoft Edge Add-ons](https://microsoftedge.microsoft.com/addons/detail/abncmnfgllppjkobnjigedhpjjcogejc)

To try the development version instead:

1. Download or clone this repository and unzip if needed.
2. Open `chrome://extensions/` and turn on Developer mode.
3. Choose "Load unpacked" and select the `projects/app` folder (the folder containing `manifest.json`).
4. Open muse.ai (or its installed PWA window) and look for the bell button at the bottom-right.

<a id="privacy"></a>

## Privacy

MuseBell-Duo runs entirely in your browser. It reads only the visible state of the Muse page (dialogs, busy indicators, unread badges) to decide when to ring. It stores only your settings, in local extension storage. It has no server, no analytics, and no external requests.

<a id="development"></a>

## Development

- `npm test` — syntax-checks the extension scripts and verifies version consistency.
- `npm run build` — builds the release ZIP under `releases/`.
- `npm run update-version -- <X.Y.Z>` — bumps the version everywhere it appears.

Detection of Muse page states is heuristic (dialog roles, busy indicators, unread badges), so a Muse UI change can shift it. Reports with a screenshot of the missed moment are welcome.

<a id="license"></a>

## License

MIT. See [LICENSE](LICENSE).

<a id="japanese"></a>

## 日本語 (Japanese)

Muse のための呼び鈴です。MuseBell-Duo は、あなたの Muse（muse.ai）のウィンドウを見張り、あなたの番になった時に、音やメッセージで呼びます。承認や入力の表示が出た時、長い待機が終わった時、別のチャットに投稿が届いた時です。承認を代わりに押すことはしません。「気づける」ようにするだけです。

<a id="ja-overview"></a>

### 概要

Muse は作業に長い時間がかかる時があります。その間、あなたは Muse のウィンドウから目が離せません。承認カードが待っているかもしれず（しかもタイムアウトします）、長い応答が終わっているかもしれず、別のチャットに投稿が届いていても、青い点だけでは見に行くまで気づけません。MuseBell-Duo はそれらの瞬間を「聞こえる呼び鈴」と「クリックできる通知」に変えます。目を離して、別の作業に集中していても、必要になった瞬間にだけ戻ってこられます。

Muse アプリは通常、インストール型の PWA ウィンドウとして動きます。ツールバーが無いため、この拡張にポップアップはありません。見えるのは Muse のページ右下に浮かぶ小さな呼び鈴ボタンと、そこから開く設定パネルだけです。見張りと通知は裏で動きます。

<a id="ja-features"></a>

### 特長

- **承認・入力のアラート** — 判断が必要なダイアログ（承認、確認、コード入力など）が出たら、その場で呼びます。数分たっても未承認のままなら、もう一度鳴らします（設定可能）。離席中に聞き逃しても Muse を待たせ続けません。承認した後に鳴ることはありません。
- **閾値つきの完了アラート** — 短い応答では鳴りません。処理中があなたの閾値（例：3分）以上続いてから、応答が出た時だけ呼びます。
- **見張り中が目に見える** — 処理中のまま閾値を超えたら、呼び鈴ボタンのドットが黄色くゆっくり点滅します。終わったら知らせる約束ができた合図なので、画面を離れて待てます。
- **別のチャットのアラート** — 他のチャットに投稿が届けば、見ているのがメインチャットでも、フィードなど別の画面でも呼びます。
- **瞬間ごとに鳴り分け** — 承認はメロディそのまま、質問カード（選択肢への回答）は少しゆっくりで、最後が上がる問いかけ調になります。画面を見なくても「押すだけか、考える必要があるか」が分かります。完了は短く、別のチャットの動きは控えめな一音です。判定に迷うものは承認の音になります。質問カードは新しく現れたときだけ鳴り、すでに表示されているものや回答済みのものでは鳴りません。
- **音やメッセージの通知** — どちらか、または両方を選べます。通知をクリックすると、呼んだ Muse のウィンドウとタブにフォーカスします。
- **Enterガード（任意）** — 日本語入力では漢字の確定も送信も Enter なので、誤って送信することがよくあります。送信キーを Ctrl+Enter、Alt+Enter、Meta+Enter（⌘/Win）のいずれかに変えると、他のアプリと揃えられます。Enter は改行だけになります。
- **季節の衣装替えとメロディ** — 季節の行事の日には呼び鈴ボタンが衣装替えし（クリスマスはサンタ帽、ハロウィンはかぼちゃの顔）、呼び鈴の音が短い季節のメロディになります。季節のセットは表示言語によって変わります（日本語は正月の鏡餅、桜、七夕、お月見など。英語はバレンタイン、イースターなど）。バレンタインには、鳴った時に小さなハートが浮かびます。設定の「呼び鈴の表示」で、いつでも好きな季節を試せます。その日を待つ必要も、時計を変える必要もありません。
- **100% ローカル、トラッキングなし** — 拡張はあなたのブラウザ内の Muse ページだけを観察します。何も収集せず、どこにも送信しません。

<a id="ja-settings"></a>

### 設定

Muse のページ右下の呼び鈴ボタンから開きます。設定は次のとおりです。

| 設定                 | 内容                                                                                                                                                                                          |
| :------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 通知イベント         | どの瞬間に鳴らすか（承認・入力／長い待機の完了／別のチャットへの投稿）                                                                                                                        |
| 閾値                 | 完了を鳴らすまでの処理中の長さ（分、1〜120）                                                                                                                                                  |
| 通知方法             | 音のみ／メッセージのみ／両方                                                                                                                                                                  |
| 鳴動回数             | 音を鳴らす回数（1回／2回／3回）。メッセージは1回だけ。気づいて戻ってきたら繰り返しは止まります                                                                                                |
| 呼び鈴の音量         | 呼び鈴の音量（0〜100）。100が従来の大きさです                                                                                                                                                 |
| 離席中は音量を上げる | タブが見えていない、またはウィンドウが非アクティブのとき、呼び鈴を少し大きく鳴らします（上限あり）。ウィスパーモード中はそちらが優先されます                                                  |
| 未承認時の再鳴動     | 承認待ちが3分／5分／10分続いたら（またはオフ）、選んだ回数までもう一度鳴らします。承認すればその時点で取り消されます                                                                          |
| 送信キー             | Enter（通常）／Ctrl+Enter／Alt+Enter／Meta+Enter（⌘/Win）。組み合わせを選ぶと Enter は改行になります（日本語入力向け）                                                                        |
| 呼び鈴の表示         | 季節のおまかせ（自動）、または季節を選んでいつでも衣装とメロディを試せます                                                                                                                    |
| ウィスパーモード     | スイッチひとつでいつでも音を抑えられます（昼寝や会議に）。「おやすみ」「集中」の2つの時間帯（曜日指定つき）で自動の ON/OFF もできます。有効な間は音が抑えめになり、代わりに画面の縁が光ります |
| 通知カテゴリ付与     | 既定はOFF。ONにすると、表示言語に依らないカテゴリ文字列を通知本文の末尾に付けます（下記）                                                                                                     |

テストボタンで、音と通知の見本を確認できます。

#### 通知カテゴリ付与

「通知カテゴリ付与」をONにすると、OS通知の本文の末尾に、半角スペースを1つ置いて予約文字列が付きます。例えば `承認や確認が必要になっています。 [musebell:approval]` の形です。この文字列は表示言語や文言に依らず同じなので、OS通知を見張る自作ツール（例えば、Muse が入力を待っているときにチャットサービスへ投稿するもの）で、通知の種類を確実に見分けられます。拡張自体はどこにも送信しません。文字列を受けて何をするかは、利用者側の自由です。

| 種類                   | 予約文字列                                                | 意味                                   |
| :--------------------- | :-------------------------------------------------------- | :------------------------------------- |
| 承認・入力が必要       | `[musebell:approval]`                                     | 承認や入力の表示が出た                 |
| 質問                   | `[musebell:question]`                                     | 質問カードが選択肢への回答を待っている |
| 長い待機の完了         | `[musebell:completion]`                                   | 閾値以上の待機が終わった               |
| 別のチャットの動き     | `[musebell:sidechat]`                                     | 別のチャットに投稿が届いた             |
| テスト通知             | `[musebell:test]`                                         | 設定パネルのテストボタン               |
| 再鳴動（未回答のまま） | `[musebell:approval:again]` / `[musebell:question:again]` | 同じ表示がまだ待っている               |

将来種類が増える場合も、同じ形で追加します。

<a id="ja-installation"></a>

### インストール

お使いのブラウザのストアからインストールできます。

- [Chrome ウェブストア](https://chromewebstore.google.com/detail/dnlkphfhchcddfnhhdcjbdhfmlabhogf)
- [Microsoft Edge アドオン](https://microsoftedge.microsoft.com/addons/detail/abncmnfgllppjkobnjigedhpjjcogejc)

開発版を試す場合は、次の手順です。

1. このリポジトリをダウンロード（またはクローン）し、必要なら展開します。
2. `chrome://extensions/` を開き、デベロッパーモードを ON にします。
3. 「パッケージ化されていない拡張機能を読み込む」で、`projects/app` フォルダ（`manifest.json` があるフォルダ）を選びます。
4. muse.ai（またはインストール済み PWA ウィンドウ）を開くと、右下に呼び鈴ボタンが出ます。

<a id="ja-privacy"></a>

### プライバシー

MuseBell-Duo はブラウザ内だけで動きます。読むのは Muse ページの見える状態（ダイアログ、処理中表示、未読バッジ）だけで、鳴らすかどうかを判断するためです。保存するのは設定だけで、拡張のローカルストレージに置きます。サーバーも、解析も、外部リクエストもありません。

<a id="ja-development"></a>

### 開発

- `npm test` — 拡張スクリプトの構文チェックと、バージョン整合性の検証。
- `npm run build` — `releases/` にリリース ZIP を作ります。
- `npm run update-version -- <X.Y.Z>` — バージョン表記を一括更新します。

Muse ページの状態検知はヒューリスティック（ダイアログの役割、処理中表示、未読バッジ）なので、Muse の UI 変更でずれることがあります。気づけなかった瞬間のスクリーンショット付きの報告を歓迎します。

<a id="ja-license"></a>

### ライセンス

MIT。[LICENSE](LICENSE) を参照してください。
