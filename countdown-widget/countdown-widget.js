// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: deep-blue; icon-glyph: hourglass-half;
// カウントダウンウィジェット（Scriptable）
// File Bookmarks（既定名: Obsidian）に登録した Vault のノートから、フロントマターの label と deadline を読み、
// 期限の日まであと何日かを表示します。設定は Scriptable のフォルダの countdown-config.json で上書きできます。

// 初期値（汎用）。個人の環境に合わせる値は countdown-config.json に書きます。
const DEFAULTS = {
  BOOKMARK: "Obsidian",
  NOTE_PATH: "countdown.md",
};
const CONFIG_FILE = "countdown-config.json";
const DEFAULT_LABEL = "期限まで";

const fm = FileManager.iCloud();
const CFG = Object.assign({}, DEFAULTS);

// Scriptable フォルダの countdown-config.json があれば、その値で初期値を上書きする
async function loadConfig() {
  const p = fm.joinPath(fm.documentsDirectory(), CONFIG_FILE);
  try {
    await fm.downloadFileFromiCloud(p);
  } catch (e) {
    // すでにダウンロード済みなどの場合は無視する
  }
  if (!fm.fileExists(p)) return;
  let data;
  try {
    data = JSON.parse(fm.readString(p));
  } catch (e) {
    throw new Error(`${CONFIG_FILE} のJSONが壊れています（${e.message}）。カンマや引用符を確認してください。`);
  }
  for (const key of Object.keys(DEFAULTS)) {
    if (data[key] !== undefined) CFG[key] = data[key];
  }
}

function vaultPath(rel) {
  if (!fm.bookmarkExists(CFG.BOOKMARK)) {
    throw new Error(`File Bookmarks「${CFG.BOOKMARK}」が未設定です。Scriptableの設定で、Vault を「${CFG.BOOKMARK}」の名前で登録してください。`);
  }
  return fm.joinPath(fm.bookmarkedPath(CFG.BOOKMARK), rel);
}

// 先にダウンロードを試み、そのあと存在を確認する
async function readNote() {
  const p = vaultPath(CFG.NOTE_PATH);
  try {
    await fm.downloadFileFromiCloud(p);
  } catch (e) {
    // すでにダウンロード済みなどの場合は無視して、存在確認に進む
  }
  if (!fm.fileExists(p)) {
    throw new Error(`ノートが見つかりません: ${CFG.NOTE_PATH}`);
  }
  return fm.readString(p);
}

// フロントマター（先頭の --- で囲んだ部分）から「キー: 値」を読む。
// 値の前後の引用符（" または '）は外す。入れ子や複数行の値は扱わない。
function parseFrontmatter(text) {
  const m = text.replace(/\r\n/g, "\n").match(/^---\n([\s\S]*?)\n---/);
  if (!m) {
    throw new Error(`${CFG.NOTE_PATH} にフロントマター（--- で囲んだ部分）がありません。`);
  }
  const props = {};
  for (const line of m[1].split("\n")) {
    const kv = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (!kv) continue;
    props[kv[1]] = kv[2].trim().replace(/^(["'])(.*)\1$/, "$2").trim();
  }
  return props;
}

// "YYYY-MM-DD" を、端末の時刻帯の、その日の0時として読む。
// 2026-02-30 のような存在しない日付もエラーにする。
function parseDeadline(value) {
  if (value === undefined || value === "") {
    throw new Error(`${CFG.NOTE_PATH} の deadline が空です。フロントマターに「deadline: 2030-01-01」の形で書いてください。`);
  }
  const m = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const d = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
  if (!d || d.getFullYear() !== Number(m[1]) || d.getMonth() !== Number(m[2]) - 1 || d.getDate() !== Number(m[3])) {
    throw new Error(`deadline「${value}」を日付として読めません。YYYY-MM-DD の形（例：2030-01-01）で書いてください。`);
  }
  return d;
}

function startOfToday(now) {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

// 残りの日数 ＝ 期限の日 − 今日。夏時間などで1日が24時間でない日があっても、丸めでずれを吸収する。
function daysLeft(deadline, now) {
  return Math.round((deadline - startOfToday(now)) / (24 * 60 * 60 * 1000));
}

// 次の日付が変わった直後（翌日0時1分）に更新を頼む
function nextRefresh(now) {
  const t = startOfToday(now);
  t.setDate(t.getDate() + 1);
  t.setMinutes(1);
  return t;
}

const COLOR_MAIN = Color.dynamic(new Color("#1c1c1e"), new Color("#f2f2f7"));
const COLOR_SUB = Color.dynamic(new Color("#8e8e93"), new Color("#98989d"));

function baseWidget() {
  const w = new ListWidget();
  w.backgroundColor = Color.dynamic(new Color("#ffffff"), new Color("#1c1c1e"));
  w.setPadding(12, 12, 12, 12);
  return w;
}

// 左右に余白を入れて、行を中央に寄せる
function centeredRow(parent) {
  const row = parent.addStack();
  row.layoutHorizontally();
  row.addSpacer();
  const inner = row.addStack();
  row.addSpacer();
  return inner;
}

function addText(stack, text, font, color) {
  const t = stack.addText(text);
  t.font = font;
  t.textColor = color;
  t.lineLimit = 1;
  t.minimumScaleFactor = 0.5;
  return t;
}

// 小サイズ：上から「label」「あと」「日数」「日」の縦並び
function buildSmall(w, label, days) {
  w.addSpacer();
  addText(centeredRow(w), label, Font.semiboldSystemFont(14), COLOR_SUB);
  w.addSpacer(2);
  addText(centeredRow(w), "あと", Font.systemFont(13), COLOR_SUB);
  addText(centeredRow(w), String(days), Font.boldSystemFont(56), COLOR_MAIN);
  addText(centeredRow(w), "日", Font.systemFont(13), COLOR_SUB);
  w.addSpacer();
}

// 中サイズ：1行目に label、2行目に「あと  日数  日」を横並び
function buildMedium(w, label, days) {
  w.addSpacer();
  addText(centeredRow(w), label, Font.semiboldSystemFont(16), COLOR_SUB);
  w.addSpacer(4);
  const row = centeredRow(w);
  row.bottomAlignContent();
  addText(row, "あと", Font.systemFont(16), COLOR_SUB).minimumScaleFactor = 1;
  row.addSpacer(8);
  addText(row, String(days), Font.boldSystemFont(64), COLOR_MAIN);
  row.addSpacer(8);
  addText(row, "日", Font.systemFont(16), COLOR_SUB).minimumScaleFactor = 1;
  w.addSpacer();
}

// 期限を迎えたとき：label と「期限を迎えました」
function buildReached(w, label, isMedium) {
  w.addSpacer();
  addText(centeredRow(w), label, Font.semiboldSystemFont(isMedium ? 16 : 14), COLOR_SUB);
  w.addSpacer(6);
  addText(centeredRow(w), "期限を迎えました", Font.boldSystemFont(isMedium ? 24 : 18), COLOR_MAIN);
  w.addSpacer();
}

function buildError(message) {
  const w = baseWidget();
  const t = w.addText("カウントダウンを表示できません\n" + message);
  t.font = Font.systemFont(12);
  t.textColor = Color.red();
  t.minimumScaleFactor = 0.6;
  return w;
}

async function run() {
  const now = new Date();
  let w;
  try {
    await loadConfig();
    const props = parseFrontmatter(await readNote());
    const deadline = parseDeadline(props.deadline);
    const label = props.label || DEFAULT_LABEL;
    const days = daysLeft(deadline, now);
    const isMedium = config.widgetFamily === "medium";

    w = baseWidget();
    if (days <= 0) {
      buildReached(w, label, isMedium);
    } else if (isMedium) {
      buildMedium(w, label, days);
    } else {
      buildSmall(w, label, days);
    }
  } catch (e) {
    w = buildError(e.message);
  }
  w.refreshAfterDate = nextRefresh(now);
  return w;
}

const widget = await run();
if (config.runsInWidget) {
  Script.setWidget(widget);
} else {
  await widget.presentSmall();
}
Script.complete();
