# countdown-widget（カウントダウンウィジェット）

Obsidian のノートに書いた期限の日まで、あと何日かを iPhone のホーム画面に表示するウィジェットです。
期限までの残りを毎日目に入れて、今日の行動につなげることが目的です。

## 1. 目的
- 自分で決めた期限までの残り日数を、毎日ホーム画面で確認する。
- 期限と表示名は Obsidian のノートで管理し、スクリプトは書き換えない。

## 2. しくみ
```
Obsidian（ノートのフロントマター）
  → iCloud Drive（Vault）
  → Scriptable（File Bookmarks から読む）
  → iPhone のウィジェット
```
- ノートのフロントマターから `label`（表示名）と `deadline`（期限の日）を読みます。
- 残りの日数は「期限の日 − 今日」で計算します。
- 期限の日になったら（残りが0日以下になったら）、「期限を迎えました」と表示します。
- 日付が変わった直後（0時1分）に更新するよう、iPhone に頼みます。

## 3. セットアップ
1. **Scriptable** をiPhoneに入れる。
2. **File Bookmarks** に、ノートがある Vault を登録する（名前は既定で「Obsidian」）。
3. 期限を書いたノートを用意する（形式は下記）。
4. `countdown-widget.js` を Scriptable に入れる（ファイル名は `目標の日まで.js` など）。
5. Scriptable のフォルダに設定ファイル `countdown-config.json` を置く（下記）。
6. ホーム画面に Scriptable のウィジェット（小サイズ）を追加し、設定で、入れたスクリプトを選ぶ。

### ノートの書き方
フロントマターに `label` と `deadline` を入れます。本文は空でかまいません。

```markdown
---
label: "目標の日まで"
deadline: 2030-01-01
---
```

| 項目 | 意味 |
|---|---|
| `label` | ウィジェットのいちばん上に出す名前。空なら「期限まで」と表示します |
| `deadline` | 期限の日。`YYYY-MM-DD` の形で書きます |

### 設定ファイル（countdown-config.json）
個人の環境に合わせる値は、スクリプトではなく設定ファイルに書きます。
Scriptable のフォルダ（`iCloud Drive/Scriptable/`）に `countdown-config.json` を置くと、初期値の上に値を上書きします。
見本は `countdown-config.example.json` です。

```json
{
  "BOOKMARK": "Obsidian",
  "NOTE_PATH": "目標の日まで.md"
}
```

| 項目 | 意味 |
|---|---|
| `BOOKMARK` | File Bookmarks に登録した Vault の名前 |
| `NOTE_PATH` | Vault 内のノート（Markdown）のパス |

- 設定ファイルがなければ、初期値で動きます。
- JSONの書式が壊れていると、ウィジェットに原因がわかるエラーが表示されます。

## 4. 表示
- **小サイズ**：上から「label」「あと」「残りの日数」「日」の順に、中央寄せで並べます。日数だけを大きく太字にします。
- **中サイズ**：1行目に label、2行目に「あと　日数　日」を横に並べます。
- **うまく読めないとき**：原因がわかる文を赤字で表示します。
  - Vault が File Bookmarks に未登録
  - ノートが見つからない
  - フロントマターがない
  - `deadline` が空、または日付として読めない（例：`2030/01/01`、`2030-02-30`）

## 5. 工夫した点
- **設定とコードを分ける**：個人の環境に依存する値（ノートの場所）は、リポジトリに含めず、Scriptable のフォルダの設定ファイルに書く。期限そのものは Vault のノートに書く。
- **日付だけで計算する**：今日と期限の日を、どちらも端末の時刻帯の0時にそろえてから差を取ります。夜に見ても朝に見ても、同じ日なら同じ数字になります。
- **日付が変わったら更新する**：`refreshAfterDate` を翌日の0時1分にします。実際の更新の時刻は iOS が決めるため、数分ずれることがあります。
- **存在しない日付を見逃さない**：`2030-02-30` のような日付は、エラーとして知らせます。
- **未ダウンロードのiCloudファイルへの対応**：読む前に `downloadFileFromiCloud` を実行し、そのあと存在を確認します。
- **ライト／ダークモードの両対応**：色は `Color.dynamic` で切り替えます。

## 6. 作成について
Claude Code と協働して作成しました。

## 7. 注意
- このリポジトリには、個人の期限や設定は含みません（README の値は見本です）。
- Scriptable の動作は、実機のiPhoneで確認してください。

## 8. スクリーンショット

<table>
  <tr>
    <td align="center"><img src="docs/images/widget-light.png" alt="ライトモードのカウントダウンウィジェット" width="180"><br>ライトモード</td>
    <td align="center"><img src="docs/images/widget-dark.png" alt="ダークモードのカウントダウンウィジェット" width="180"><br>ダークモード</td>
  </tr>
</table>
