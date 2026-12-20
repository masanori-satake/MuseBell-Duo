# Changelog

All notable changes to MuseBell-Duo are documented here.
このプロジェクトの notable な変更はここに記録します。

## [1.3.10] - 2026-12-20

### English

- Added a standalone privacy policy page (`projects/web/privacy.html`, English and Japanese, last updated 2026-12-20) in the series-standard form, with a minimal landing page (`projects/web/index.html`) linking to it, and pointed the README privacy badge at the published URL. The policy states the actual behaviour verified against the code: it reads only the visible state of the muse.ai page (dialogs/cards, busy indicators, unread badge) in memory, records no chat, approval, or notification history, stores only settings in `chrome.storage.local`, and makes no external requests (100% Local). No behaviour change, and no store submission for this version; registering the privacy policy URL in the stores is a separate step.

### 日本語

- シリーズ標準の型で、独立したプライバシーポリシーページ（`projects/web/privacy.html`、日英併記、最終更新日2026-12-20）を新設し、そこへリンクする最小のランディングページ（`projects/web/index.html`）も置きました。READMEのプライバシーバッヂは公開URLへ向けています。内容は実コードで裏を取った実態どおりで、読むのは muse.ai ページの見える状態（ダイアログ／カード、処理中表示、未読バッジ）をメモリ上でのみ、チャット・承認・通知の履歴は記録せず、保存するのは `chrome.storage.local` の設定だけで、外部通信はありません（100% Local）。動作の変更はなく、この版はストアへ提出しません。ストア側へのプライバシーポリシーURL登録は別途行います。

## [1.3.9] - 2026-12-13

### English

- New setting "Notification category tag" (off by default). When on, a reserved category string that does not depend on the display language or wording — `[musebell:approval]`, `[musebell:question]`, `[musebell:completion]`, `[musebell:sidechat]`, `[musebell:test]`, with `:again` appended for a re-ring — is added to the end of the notification body. A tool of your own that watches OS notifications can use it to tell the kinds apart and act on them (for example, posting to a chat service); the extension itself still sends nothing anywhere. The format and the reserved strings are documented in the README, and any future kinds will follow the same shape.

### 日本語

- 設定「通知カテゴリ付与」を追加しました（既定OFF）。ONにすると、表示言語や文言に依らない予約文字列（`[musebell:approval]`、`[musebell:question]`、`[musebell:completion]`、`[musebell:sidechat]`、`[musebell:test]`。再鳴動では末尾に `:again`）が通知本文の末尾に付きます。OS通知を見張る自作ツールで種類を見分けて処理を分けるためのもので（例えばチャットサービスへの投稿）、拡張自体はどこにも送信しません。フォーマットと予約文字列の一覧は README に表形式で記載し、将来種類が増える場合も同じ形で追加します。

## [1.3.8] - 2026-12-12

### English

- Hardening from an audit of the 1.3.x changes, with no new features. A question card left unanswered now re-rings as a question (same sound shape and wording) instead of as an approval; questions are re-ring targets just like approvals. Turning approval alerts off no longer lights the attention dot, while a card on screen still keeps its own badge increase from ringing as another chat. One unexpected page shape can no longer kill the watcher silently, and a sound failure no longer swallows the toast. Stored settings are normalised more strictly (event flags must be real booleans, whisper times must be real clock times, the wait threshold is whole minutes from 1 to 120), and the re-ring allowance is no longer refilled by a settings change or an identical second card. A question card whose long shared preamble made it share an approval card's identity now also re-rings as a question, following the kind that rang last. Moving to another chat no longer rings for the leftover unanswered cards in its history: the same settle window used after load (six seconds, stretching a little while cards keep appearing, capped at twenty) is re-armed on in-page navigation, so cards already there are recorded silently while genuinely new cards after the window ring as before (a genuine prompt arriving inside the window is absorbed — the accepted trade-off).

### 日本語

- 1.3系の変更に対する監査を受けた堅牢化で、新機能はありません。未回答のままの質問カードの再鳴動が、承認としてではなく質問として（同じ鳴り方・同じ文言で）鳴るようになりました。質問も承認と同じく再鳴動の対象です。承認の通知をOFFにしても注意表示は付かず、画面に出ているカード自身が増やした未読が別チャットとして鳴ることもありません。想定外の画面形状が1つあっても監視が無言で止まることはなくなり、音の失敗でトーストが消えることもなくなりました。保存された設定の検証を厳しくし（イベントのON/OFFは真偽値のみ、ウィスパーの時刻は実在する時刻のみ、待機の閾値は1〜120の整数分）、再鳴動の回数が設定変更や同一文面の2枚目のカードで満タンに戻らなくなりました。長い共通の説明文のために承認カードと同じものとして数えられていた質問カードも、最後に鳴った種類に追随して質問として再鳴動します。別のチャットへ移動したとき、その履歴に残っていた未回答カードでは鳴らなくなりました。読み込み直後に使っている静穏期間（6秒。カードが増え続けている間は少しずつ延び、上限20秒）を、画面内の移動でも同じ長さで再び効かせる形で、もともとあったカードは静かに記録し、期間後の本当の新しいカードは従来通り鳴ります（期間内に来た本当のカードは基準に吸収されます。受け入れたトレードオフです）。

## [1.3.7] - 2026-12-12

### English

- Store listing text updated so the new features are visible: the detailed description now leads with what's new in 1.3.6 (a different ring for each moment, question-card detection, volume slider, away boost) and a short recent-updates list, in both Japanese and English, for Chrome and Edge.
- Re-rings no longer stack toasts. Each re-ring raised a fresh notification, and approval toasts stay until dismissed, so close buttons piled up on screen. A tab now keeps one toast per kind: the new toast replaces the previous one, leaving only the latest.

### 日本語

- ストア掲載文を更新し、追加機能が分かるようにしました。詳細説明の冒頭に 1.3.6 の新着（音の鳴り分け、質問カードの検知、音量スライダー、離席増幅）と最近の更新の要点を置き、日本語・英語、Chrome・Edge の両方に反映しています。
- 再鳴動でトーストが積み重ならなくなりました。再鳴動のたびに新しい通知が出て、承認用トーストは閉じるまで残るため、「閉じる」付きのトーストが画面にたまっていました。タブごとに種類別のトーストを1つだけ保ち、新しいトーストが前のものを置き換えるようにしたため、残るのは常に最新の1つだけです。

## [1.3.6] - 2026-12-12

### English

- Restarting Muse with several unanswered question cards left in the history no longer toasts "Muse has a question" once per leftover card. The history renders in stages, so cards that were already there appeared sweep by sweep after load and each late batch counted as brand-new prompts. Approval and question cards now settle for a few seconds after load, like the unread baseline already did: cards appearing in that window are recorded silently, with no ring and no attention dot, and the window stretches a little while the card count keeps growing (capped, so real prompts are not postponed for long). A genuine prompt arriving inside the window is absorbed into the baseline — that is the accepted trade-off. Prompts after the window ring as before.

### 日本語

- 未回答の質問カードが複数残った状態で Muse を立ち上げ直しても、「Museが質問しています」のトーストが残っていたカードの数だけ立て続けに出なくなりました。履歴は段階的に描画されるため、もともとあったカードが読み込み後に少しずつ現れ、そのたびに新しい質問として数えられていました。承認カードと質問カードも、未読の基準値と同じように読み込み直後の数秒間は静かに記録するようにし、その間に現れたカードでは鳴らさず注意表示も付けません。カードの数が増え続けている間はその期間を少しだけ延ばします（上限付きで、本当のカードを長く待たせません）。その期間内に本当に来たカードも基準に吸収される点は、受け入れたトレードオフです。期間後のカードは従来通り鳴ります。

## [1.3.5] - 2026-12-12

### English

- Reloading a page with an unanswered question card left in the stream no longer lights the call bell's attention dot or toasts as activity in another chat. The dot now follows only cards that newly arrive (and ring) after load, clearing when they are answered; a leftover card holds neither the dot nor a ring. The unread baseline also settles for a few seconds after load while the chat list finishes rendering, so unread that was already there before the reload is not mistaken for a fresh increase. A genuine new unread after that window rings as before.
- Approving an approval card no longer toasts "Muse has a question" when an unanswered question card is left in the history. The stream re-renders around the approval, the leftover question can drop out of detection and come back, and the returning card counted as a new question. A question that disappears without being answered is now remembered for a while, so the same card coming back stays quiet; an answered card clears that memory, so asking the identical question again still rings.

### 日本語

- 未回答の質問カードが残ったページを再読み込みしても、呼び鈴の注意表示（右肩の点滅）が付かず、「別のチャット」トーストも出なくなりました。注意表示は、読み込み後に新しく現れて鳴ったカードだけに付き、回答されると消えます。残っていたカードは点滅も鳴動も持ちません。あわせて、読み込み直後はチャット一覧の描画が落ち着くまで数秒間、未読の基準値を追随させるようにしたため、再読み込み前からあった未読を新しい増加と誤認しません。その後の本当の未読の増加は従来通り鳴ります。
- 履歴に未回答の質問カードが残っている状態で承認カードを承認したとき、「質問があります」のトーストが出なくなりました。承認の前後で履歴が再描画され、残っていた質問が検知から一度外れて戻ると、新しい質問として数えられていました。回答されずに消えた質問はしばらく覚えておき、同じカードが戻ってきても鳴らしません。回答済みカードが残っている場合はその覚えを消すため、同じ質問がもう一度来れば従来通り鳴ります。

## [1.3.4] - 2026-12-12

### English

- A second question card with exactly the same wording and options as an unanswered first one now rings again. Cards were tracked by wording alone, so the repeat looked like the same card and stayed silent. Identical cards are now counted: a new card beyond the count already seen rings, while a re-render of the same card does not. The same fix covers identical approval cards arriving in a row.

### 日本語

- 文面と選択肢がまったく同じ質問カードが、未回答の前のカードが残った状態でもう一度出たとき、鳴るようになりました。カードを文面だけで見分けていたため、繰り返しが同じカードと判定されて無音になっていました。同一文面のカードを数えるようにし、既に見た数を超えて新しいカードが増えたときだけ鳴らします。再描画で同じカードが作り直されても二重には鳴りません。同一文面の承認カードが続く場合も同じ修正で鳴ります。

## [1.3.3] - 2026-12-12

### English

- Fixed background-chat unread not ringing while the chat list is visible. In that view the only unread signal is the blue dot on the chat-list row itself: the sidebar nav label stays plain, its badge is absent, and no switcher dots render, so the count read zero. Row dots are now counted too, taking the max across the row, switcher, and sidebar signals so the same unread is never counted twice and moving between the list and Feed views does not false-ring. The attention-plus-grace guard against the open chat's own approval card toasting as another chat is unchanged.

### 日本語

- チャット一覧が見えている画面で、別チャットの未読が鳴らなかった問題を直しました。その画面では未読の信号は一覧の行に付く青い点だけで、サイドバーの表示は素のまま、バッジも切り替え用ドットも出ないため、未読数が0と読まれていました。一覧行の点も数えるようにし、一覧・切り替え・サイドバーの各信号の最大値を取ることで、同じ未読を二重に数えず、一覧表示とフィード表示を行き来しても誤って鳴りません。開いているチャット自身の承認カードを別のチャットと誤認しないための、注意状態と猶予の仕組みは従来通りです。

## [1.3.2] - 2026-12-12

### English

- The background-chat toast could still appear for the open chat's own approval card when the sidebar badge grew a beat before the card was detected. A background-chat ring now waits a few seconds before sounding: if an approval or question card appears on this page meanwhile, the pending ring is cancelled and only the baseline moves. Further unread increases during the wait fold into one ring, and unread that is read during the wait does not ring. A real background chat still rings, a few seconds later.

### 日本語

- 開いているチャット自身の承認カードでも、サイドバーのバッジがカードの検知より少し先に増えると「別のチャットに動きがあります」のトーストが出ることがありました。別のチャットの通知は数秒待ってから鳴らすようにし、その間にこのページに承認カード／質問カードが現れたら、保留中の通知を取り消して未読の基準値だけを更新します。待っている間の未読の増加は1回の通知にまとめ、待っている間に既読になった分は鳴らしません。本当の別チャットの動きは、数秒遅れて従来通り鳴ります。

## [1.3.1] - 2026-12-12

### English

- Fixed the open chat's own approval or question card also toasting as "Activity in a background chat": while a card on this page needs attention, a sidebar badge increase only updates the unread baseline and does not ring as another chat. The approval/question ring itself is unchanged, and a later increase after the card is gone rings as before.
- The whisper-mode window checkboxes (Bedtime / Focus) and their labels no longer grey out while unchecked, which read as "cannot be selected"; only the times and weekdays under them dim.
- Fixed question cards not ringing at all. The real card keeps its question mark in the message bubble above the option row, and an option label that merely starts with an approval word (for example 「承認の音でした」) was rejected as an approval action; detection now follows the real structure and only labels that are themselves an approve/deny action disqualify a row. Question cards already in the stream when the page loads, and answered cards that stay visible, do not ring; only a newly appearing question does, once.

### 日本語

- 開いているチャット自身の承認カード／質問カードが「別のチャットに動きがあります」とも通知されていた問題を直しました。このページに注意が必要なカードがある間、サイドバーのバッジ増加は未読の基準値を更新するだけで、別のチャットとしては鳴らしません。承認・質問そのものの鳴動は従来通りで、カードが無くなった後の増加は従来通り鳴ります。
- ウィスパーモードの「おやすみ」「集中」のチェックボックスとラベルが、未チェック時にグレー表示にならないようにしました（選択できないように見えるため）。グレーになるのは配下の時刻と曜日だけです。
- 質問カードで音が鳴らなかった問題を直しました。実際のカードでは疑問符は選択肢の行ではなく、その上のメッセージバブル本文にあり、また「承認の音でした」のように承認の語で始まるだけの選択肢ラベルが承認操作と誤判定されて弾かれていました。検知を実際の構造に合わせ、ラベル自体が承認・拒否の操作である場合だけを除外します。ページ読み込み時にすでに表示されている質問カードや、回答済みで残っているカードでは鳴らさず、新しく現れた質問でだけ一度鳴ります。

## [1.3.0] - 2026-12-12

### English

- The bell now rings differently for each moment, keeping the seasonal melody's timbre: approval plays the melody as written, a question card (pick an option) plays it slower and ends on a rising tail so you can tell "just tap" from "needs thought" without looking, completion is short, and background-chat activity is one soft note. Question cards are recognised only with confidence (option buttons sharing a row, a question mark in the card, no text field); anything ambiguous rings as approval, and re-rings keep the approval sound.
- Added a volume slider (0–100, default 100 = the original loudness) and "Ring louder while away" (on by default): while the tab is hidden or the window is inactive the ring is a little louder, capped, so the call carries to wherever you went. Whisper mode takes precedence over the away boost.

### 日本語

- 瞬間ごとに呼び鈴の鳴り方を変えました。季節メロディの音色は保ちつつ、承認はメロディそのまま、質問カード（選択肢への回答）は少しゆっくりで最後が上がる問いかけ調、完了は短く、別のチャットの動きは控えめな一音です。画面を見なくても「押すだけか、考える必要があるか」が分かります。質問カードは確信が持てる場合だけ（選択肢ボタンが並び、カード内に疑問符があり、入力欄がない）質問として扱い、判定に迷うものは承認の音になります。再鳴動は承認の音のままです。
- 音量スライダー（0〜100、既定100＝従来の大きさ）と「離席中は音量を上げる」（既定オン）を追加しました。タブが見えていない、またはウィンドウが非アクティブのとき、呼び鈴を少し大きく鳴らします（上限あり）。ウィスパーモード中はそちらが優先されます。

## [1.2.6] - 2026-12-09

### English

- Fixed background-chat alerts not ringing on non-chat views such as the Feed. The chat list (and its unread dots) is not rendered there, so the bell now also reads the sidebar chat item's notification badge and count, and takes the larger of the two signals. Moving between views does not ring for the same unread twice.

### 日本語

- フィードなどチャット以外の画面で、別のチャットのアラートが鳴らなかった問題を直しました。その画面ではチャット一覧（と未読ドット）が描かれていないため、サイドバーのチャット項目の通知バッジと件数も読み取り、2つの信号の大きい方を未読数とします。画面を行き来しても、同じ未読で二重に鳴ることはありません。

## [1.2.5] - 2026-12-09

### English

- The Enter guard's send key now also offers Meta+Enter (Cmd/Win), alongside Enter (default), Ctrl+Enter, and Alt+Enter, so the combination can match other apps or avoid a combo another app already uses. Choosing Ctrl still accepts Meta as before; choosing Meta narrows the send key to Meta alone. With a combination chosen, plain Enter inserts a newline in the composer.

### 日本語

- Enterガードの送信キーに Meta+Enter（⌘/Win）を追加しました。Enter（通常）／Ctrl+Enter／Alt+Enter と合わせて、他のアプリと組み合わせを揃えたり、他のアプリで使っている組み合わせを避けたりできます。Ctrl を選んだ場合は従来どおり Meta でも送信でき、Meta を選ぶと Meta のみに絞られます。組み合わせを選ぶと、入力欄の Enter は改行になります。

## [1.2.4] - 2026-12-09

### English

- Reconciled the canonical store listing text under `store-listing/` against the live store text (2026-12-09) and recorded the result in both files: the new listing text is not yet reflected in the published Chrome text (judged to be under review), the "keeps no history of your approvals" line is already in the published text (the previous note saying otherwise was wrong), and the Enter guard and seasonal costume/melody descriptions differ between the canonical text and the published text, with which one is correct still undecided, so the body text was left unchanged. No functional change, and no store submission for this version.

### 日本語

- ストア掲載文の正本（`store-listing/`）をストア側の現行文と照合し（2026-12-09）、結果を両ファイルに記録しました。新しい掲載文は Chrome 側の公開文にまだ反映されておらず（審査中と判断）、「承認の履歴は残しません」の一文は既に公開文に入っていました（「まだ入っていない」という旧注記は誤りでした）。Enterガードと季節の衣装・メロディーの仕様記述は正本と公開文で食い違っており、どちらが正かは未確定のため本文は書き換えていません。機能の変更はなく、この版はストアへ提出しません。

## [1.2.3] - 2026-12-08

### English

- Added the canonical store listing text under `store-listing/` (`chrome.md` and `edge.md`), based on the 2026-11-30 ASO draft, the README, and `_locales`: name and short description matching `_locales`, detailed descriptions in Japanese and English, category, and privacy-declaration notes. The detailed descriptions now include the "keeps no history of your approvals" line decided on 2026-12-08; the live store text does not have it yet and will be reconciled at the next submission. The root allowlist now permits `store-listing/`, and the README links to both files. No functional change, and no store submission for this version.

### 日本語

- ストア掲載文の正本を `store-listing/`（`chrome.md` と `edge.md`）に置いた。2026-11-30 の ASO 初稿、README、`_locales` が元で、名前と短い説明（`_locales` と一致）、日英の詳細説明、カテゴリ、プライバシー関連の申告メモを含む。詳細説明には 2026-12-08 に追加を決めた「承認の履歴は残しません」の一文を入れた。ストア側の現行文にはまだ無く、次回提出時に照合して反映する。ルート許可リストに `store-listing/` を追加し、README から両ファイルへリンクした。機能の変更はなく、この版はストアへ提出しない。

## [1.2.2] - 2026-12-08

### English

- README badges and the short description now follow the series standard: badges are Version / License / Privacy: 100% Local (the extra Manifest V3 badge was removed; there is no store badge yet, so none was added), and the description ends with "Fully local." in English and 「完全ローカル。」 in Japanese. No functional change.

### 日本語

- READMEのバッヂと短い説明をシリーズ標準の型に揃えました。バッヂは Version / License / Privacy: 100% Local とし、余分な Manifest V3 バッヂを削除しました（ストアバッヂはまだ無いため追加していません）。短い説明の末尾は英語が "Fully local."、日本語が「完全ローカル。」になりました。機能の変更はありません。

## [1.2.1] - 2026-12-08

### English

- README only: the installation section now leads with the Chrome Web Store and Microsoft Edge Add-ons links instead of saying the extension is not published yet. No functional change.

### 日本語

- READMEのみの変更です。インストールの節で「ストア未公開」としていた表記を直し、Chrome ウェブストアと Microsoft Edge アドオンへのリンクを先に置きました。機能の変更はありません。

## [1.2.0] - 2026-12-08

### English

- Whisper mode now has two named schedules, Bedtime and Focus, each with its own checkbox, times, and weekdays. Use only one if that is all you need; the other stays off and dimmed. Bedtime inherits the previous single schedule (every day), Focus starts off with weekdays 09:00–17:00 pre-filled, so checking its box is enough. A window that crosses midnight belongs to the day it starts. The manual switch is now labelled "Now"; flipping it by hand still wins for the rest of the window (except across a page reload: the first look after loading turns it back on if a window is active).

### 日本語

- ウィスパーモードの時間指定を「おやすみ」と「集中」の2枠にし、それぞれにチェックボックス、時刻、曜日を持たせた。片方だけ使う人はそちらにチェックを入れるだけで、もう片方はオフのまま薄く表示される。「おやすみ」は従来の時間指定をそのまま引き継ぎ（毎日）、「集中」は最初オフで平日9:00–17:00が入っているので、チェックを入れるだけで使える。日を跨ぐ時間帯は開始した曜日のものとして扱う。手動スイッチには「今すぐ」のラベルを付けた。手で切り替えれば、その時間帯の残りは利用者の意思が優先される点は従来通り（ただしページを再読み込みすると、時間帯の中では初回判定でオンに戻る）。

## [1.1.1] - 2026-12-08

### English

- Store-submission wiring only: the Chrome Web Store item ID and Edge product ID are now filled in for the automated store-release workflow. No user-facing change from 1.1.0.

### 日本語

- ストア提出の配線のみ。自動提出ワークフローに Chrome Web Store のアイテム ID と Edge の製品 ID を記入した。1.1.0 からの利用者向けの変更はない。

## [1.1.0] - 2026-12-08

### English

- Re-ring if unanswered: when an approval/input prompt is still waiting after 3, 5 or 10 minutes (default 5, or off), the bell rings again, up to 1–3 re-rings (default 1), with the same delivery and whisper behaviour as the first ring. The schedule belongs to the specific prompt: answering it (or a new prompt replacing it, which rings on its own) cancels the pending re-rings, and at fire time the prompt is re-detected so it never rings after approval.
- The settings panel now caps its height at the viewport and scrolls internally (with the scrollbar space reserved, so the layout never shifts or grows a horizontal scrollbar) instead of clipping its top on short screens such as a Chromebook. The panel is a little wider so both languages fit.
- Season choices now follow the UI language: Japanese offers every season (English-locale ones keep their （英語） suffix), English offers only Western events and the shared anytime set. A season picked under the other language stays selected and working.
- The "Season preview" setting is renamed "Call bell display" （呼び鈴の表示）.

### 日本語

- 未承認時の再鳴動を追加した。承認・入力のプロンプトが3分／5分／10分（既定5分、オフも可）未承認のままなら、1〜3回（既定1回）まで、最初の鳴動と同じ通知方法・ウィスパーの振る舞いで、もう一度鳴らす。予定はそのプロンプト自体に紐づく。承認すれば（または新しいプロンプトに置き換われば。新しい方はそれ自体で鳴る）待機中の再鳴動は取り消され、発火時にも再検知するので、承認後に鳴ることはない。
- 設定パネルは画面高で頭打ちにして内部スクロールするようにした（スクロールバーの場所は常時確保するので、レイアウトがずれたり横スクロールが出たりしない）。Chromebook のような低い画面でも上端が切れない。両言語が収まるよう幅も少し広げた。
- 季節の選択肢を表示言語に合わせた。日本語表示では全ての季節（英語圏向けは「（英語）」付き）、英語表示では欧米の行事といつでも使える共通の組だけ。もう一方の言語で選んだ季節は、選択されたまま有効に残る。
- 設定項目「季節プレビュー」を「呼び鈴の表示」に改名した。

## [1.0.1] - 2026-12-02

### English

- Fixed background-chat detection: the chat list's unread dot is now an aria-hidden span with a data-testid and no label, so the label-based count read 0 forever and the bell never rang for other chats. The watcher now counts the dots themselves (labelled badges remain as a fallback). Found by a real-machine check.

### 日本語

- 別チャットの検知を修正した。チャット一覧の未読ドットは aria-hidden な span（data-testid 付き、ラベルなし）になっており、ラベル頼みの数え方では永遠に0で、別チャットでは鳴らなくなっていた。ドット自体を数える方式に変えた（ラベル付きバッジは予備として残す）。実機確認で発見。

## [1.0.0] - 2026-12-01

### English

- First store release, and its first feature expansion: seasonal costumes and melodies. On calendar days the floating button dresses up and the ring becomes a short melody — a Santa hat and jingle bells at Christmas, a pumpkin face at Halloween, a kagami-mochi at New Year, a carp streamer on Children's Day, rabbit ears for moon viewing, and more. A second pass filled the remaining gaps in both calendars: Setsubun, White Day, the rainy season, Obon, Shichi-Go-San and a deep temple-bell toll on New Year's Eve in Japanese; St. Patrick's Day, Independence Day and Thanksgiving in English. The set follows the UI language (Japanese calendar / Western events). On Valentine's Day a small heart floats up when the bell rings.
- The settings panel now closes when you click anywhere outside it (or press Escape).
- The wait threshold is capped at 120 minutes (and labelled with its range), so a stray extra digit cannot silently disable completion alerts.
- Ring count: the sound can ring once, twice or 3 times, each repeat starting after the previous ring has faded, so a single missed ring is not the end of it. The notification is sent once, and the repeats stop as soon as you are back.
- Whisper mode: a switch quiets the ring anytime, and a schedule can turn it on and off automatically (turning it off by hand wins for the rest of the window). While on, the ring is softer (its bright partials stay, so it is still noticeable) and the edge of the screen slowly glows instead; a small moon marks the button.
- A Season preview setting lets you pick any season anytime, to see the costume and hear the melody without waiting for the day or changing your clock. Triggers are the calendar and the bell's own ringing only — never the content of conversations.
- Five anytime costumes (Birthday, Cat, Crown, Snow, Rainbow) are never picked by the calendar — they exist to be chosen and kept, so the catalogue feels rich in both languages.
- Sounds stay WebAudio-synthesised note sequences; there are no audio files (the package grew by only about 4 KB).

### 日本語

- ストア初公開と、最初の機能拡張。季節の衣装替えとメロディを追加した。カレンダーの日にはフローティングボタンが衣装替えし、呼び鈴の音が短いメロディになる（クリスマスはサンタ帽とジングルベル、ハロウィンはかぼちゃの顔、正月は鏡餅、こどもの日は鯉のぼり、お月見はうさぎ耳など）。暦の穴も埋めた（節分、ホワイトデー、梅雨、お盆、七五三、除夜の鐘。英語はセントパトリックスデー、独立記念日、感謝祭）。季節の組は表示言語で切り替わる（日本の暦／欧米の行事）。バレンタインには、鳴った時に小さなハートが浮かぶ。
- 設定パネルは、外側をクリックした時（または Esc キー）にも閉じるようにした。
- 待機の閾値に上限120分を設け、範囲をラベルに明記した。桁間違いで完了通知が黙って無効化されないようにするため。
- 鳴動回数を追加した。音は前の音が終わってから最大3回まで鳴らせて、1回の聞き逃しで終わらない。メッセージは1回だけで、気づいて戻ってきたら繰り返しは止まる。
- ウィスパーモードを追加した。スイッチでいつでも音を抑えられ、時間帯で自動の ON/OFF もできる（途中で手動で切れば、その時間帯は本人の意思が優先）。有効な間は音が抑えめになり（気づける倍音は残る）、代わりに画面の縁がゆっくり光り、ボタンには小さな月が出る。
- 設定に季節プレビューを追加した。どの季節でもいつでも選んで、見た目と音を試せる。その日を待つ必要も、時計を変える必要もない。きっかけはカレンダーと呼び鈴自身のイベントだけで、会話の中身には連動しない。
- 「いつでも」の衣装を5つ追加した（誕生日、ねこ、王冠、雪、虹）。カレンダーでは自動で選ばれず、選んで使い続けるためのもの。どちらの言語でも選択肢の豊かさがそろうようにした。
- 音は WebAudio 合成のまま（音声ファイルなし）。パッケージの増加は約 4KB にとどまる。

## [0.3.6] - 2026-11-30

### English

- Japanese wording unified: the bell is now always 「呼び鈴」 in user-facing Japanese text (README and store copy). 「ベル」 and a bare 「鈴」 no longer appear. English text is unchanged.

### 日本語

- 日本語の文言を統一した。利用者が読む日本語では、ベルの呼び方を「呼び鈴」にそろえた（README とストア掲載文）。「ベル」「鈴」の単独使用は無くなった。英語の文面は変更なし。

## [0.3.5] - 2026-11-30

### English

- Detection quality pass, with the watcher's first automated tests (a dependency-free behavioural suite over a minimal DOM stub). Fixed three false-positive / double-ring paths found by re-audit: Latin button words now match on word boundaries, so "no" no longer claims "Notifications"; an inline container holding a text field is an edit form, not a prompt, and no longer rings; and a prompt found both as a dialog and as its own button row now rings once, not twice.

### 日本語

- 検知の品質向上。監視スクリプトに初めて自動テストを入れた（依存なし、最小の DOM スタブ上での振る舞いテスト）。再監査で見つけた誤検知・二重通知の経路を3点修正した。英字のボタンの語は単語境界で照合し、「no」が「Notifications」を否定と誤読しないようにした。入力欄を含むインライン要素はプロンプトではなく編集フォームとして扱い、鳴らさないようにした。ダイアログとそのボタン行の両方として見つかったプロンプトは、1回だけ鳴るようにした。

## [0.3.4] - 2026-11-30

### English

- Approval detection fixed, from a real-machine finding: Muse's approval prompt is an inline card in the chat stream, not a modal, and its buttons are "許可する" / "許可しない" — the deny label starts with the approve word, so it was never recognised. Inline prompt cards are now detected (an approve/deny button pair in a small container), and deny labels are classified before approve labels.

### 日本語

- 承認検知を修正（実機の知見から）。Muse の承認はモーダルではなくチャットの流れの中のインラインカードで、ボタンは「許可する」「許可しない」。否定側が肯定の語で始まるため対として認識できていなかった。インラインカードも検知対象に加え、否定を肯定より先に判定するよう改めた。

## [0.3.3] - 2026-11-30

### English

- Pre-release full audit (details in docs/design.md). Fixed: orphaned content scripts after an extension reload/update could throw mid-sweep and stall detection — runtime messages now go through a guarded sender, and the panel's save is protected the same way. The Enter guard no longer applies inside dialogs. Unread counting no longer double-counts nested labels. Notification creation failures are now handled.

### 日本語

- リリース前総点検（詳細は docs/design.md）。修正: 拡張の再読み込み／更新後に残る旧スクリプトが監視の途中で例外を投げて検知が止まる経路を塞いだ（送信をガード経由に統一、パネルの保存も同様）。Enterガードはダイアログ内では効かないようにした。未読数の二重数えを解消。通知作成の失敗時処理を追加。

## [0.3.2] - 2026-11-30

### English

- Removed the 0.2.x settings migration for the send key. Before a public release there is exactly one user, so backward compatibility only adds complexity; the stored value is simply read in the current format.

### 日本語

- 送信キーの 0.2.x 設定移行を削除した。一般リリース前は利用者が本人しかいないため、後方互換は複雑さを増やすだけになる。保存値は現行の形式でそのまま読む。

## [0.3.1] - 2026-11-30

### English

- ASO from the start: the store title is now locale-specific ("MuseBell-Duo: Call Bell for Muse" in English, 「MuseBell-Duo — Museのための呼び鈴」 in Japanese), and the English summary was rewritten within the store's 132-character limit. Category: Productivity.

### 日本語

- 最初から ASO: ストアのタイトルをロケール別にした（日本語は「MuseBell-Duo — Museのための呼び鈴」、英語は "MuseBell-Duo: Call Bell for Muse"）。英語の概要はストアの132字上限に収まる文に書き直した。カテゴリは Productivity。

## [0.3.0] - 2026-11-30

### English

- The Enter guard's send key is now selectable: Enter (default), Ctrl+Enter, or Alt+Enter. With a combination chosen, plain Enter inserts a newline in the composer.

### 日本語

- Enterガードの送信キーを選択式にした。Enter（通常）／Ctrl+Enter／Alt+Enter から選べる。組み合わせを選ぶと、入力欄の Enter は改行になる。

## [0.2.2] - 2026-11-30

### English

- Wording: the Japanese README now says "a dialog that needs your decision" with the fuller phrasing (判断が必要なダイアログ). Japanese text only.

### 日本語

- 文言の修正。README の「判断が要るダイアログ」を「判断が必要なダイアログ」に改めた。

## [0.2.1] - 2026-11-30

### English

- Wording: the description now reaches you "with a sound or a message" instead of "a sound and/or an OS notification", matching the delivery wording used in the settings panel. Applied to the extension description and the README, in both languages.

### 日本語

- 文言の修正。説明文の「音と／またはOS通知」を「音またはメッセージ」に改め、設定パネルの「通知方法」の言い回しに揃えた。拡張の説明文と README に、日英とも同様の修正。

## [0.2.0] - 2026-11-30

### English

- The bell now shows when it is standing guard: once a busy period passes the threshold, the dot on the floating button blinks amber — a completion ring is promised, so you can leave the screen and still be called when it finishes.
- New optional Enter guard (off by default): for IME users, Enter inserts a newline instead of sending, and Ctrl+Enter sends. IME composition is never intercepted, so conversion works exactly as before.

### 日本語

- 「見張り中」が目に見えるようになった。処理中が閾値を超えると、フローティングボタンのドットが黄色くゆっくり点滅する。終わったら知らせる約束ができた合図で、画面を離れて待てる。
- 任意の Enterガードを追加（既定はオフ）。日本語入力向けに、Enter は改行、送信は Ctrl+Enter になる。IME の変換中には一切触らないため、確定操作は従来どおり。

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
