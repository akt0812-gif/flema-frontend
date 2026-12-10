# MIRRA(ミラ)

**まだ知らない、自分に似合う服。**

買う前に、自分が着た雰囲気を確認できる服のフリマアプリです。
古着をネットで買うときの「着たらどう見えるか分からない」「サイズが合うか分からない」という不安を、AI で小さくします。

- アプリ: https://flema-frontend.vercel.app
- フロントエンド(このリポジトリ): React + TypeScript
- バックエンド: https://github.com/akt0812-gif/flema-backend (Go)

![トップページ](docs/screenshots/top.png)

## できること

### 買う前に確かめる(このアプリの中心)
- **AI 試着**: 服を、モデルや自分の写真に着せた画像を作ります。一緒に着る服を2着まで選んで、コーデ(最大3着)でも試せます。試着した組み合わせは、そのままカートに入れられます
- **AI スタイリスト**: 「大学に着ていくきれいめな服」のような希望と予算を伝えると、販売中の服から AI が全身のコーデを2つ組みます。そのまま試着・カートへ進めます
- **サイズの目安**: 写真とサイズ表記から、AI が実寸(着丈・身幅・ウエストなど)の目安を出します(1つの服につき1回だけ作って保存)
- **自分に合うか**: 身長・いつものサイズ・いつもの着方から、「小さめ・ちょうど・大きめ」を AI が判定します。マイページに設定しておくと、毎回入力しなくてすみます
- **コーデ提案**: 販売中の服から、その服に合う組み合わせを AI が提案します

### 探す
- **分類ごとの棚**: トップページは、トップス・アウター・ワンピース・パンツ・スカートの棚。5つの大分類・26の小分類・15色・サイズ・値段・メンズ/レディースで絞り込めます
- **キーワード検索**: 「黒いトップス」のように色や分類の言葉が入っていると、色・分類で絞り込みます。見つからないときは、同じ言葉で AI に聞けます
- **AI に聞く**: 「デートに着ていける、きれいめの服」のような文章(声でも入力可)で探せます。トップの例を押すだけでも聞けます
- **写真で探す**: 手持ちの服の写真から、「似た服」や「合う服」を探します

### 売る
- **AI の下書き**: 写真を選ぶと、商品名・説明・分類・色・ブランド・売れそうな値段の幅を AI が下書きします
- **まとめて出品**: 写真を何枚も選んで、一度に下書き・出品できます
- **AI の出品チェック**: 不適切な写真・説明や偽物の疑いを AI が確かめます。迷うものは「確認待ち」にして、管理者が公開・却下を決めます(通報も管理者ページへ)
- 商品の状態(6段階)、編集・取り下げ・削除

### やりとり・取引
- いいね、質問のメッセージ、値下げのお願い(AI が文面の下書きを手伝う)
- カートからまとめて購入 → 発送 → 受け取り → お互いに評価
- お知らせ(売れた・値下げされた・お願いが届いた など)は、WebSocket でリアルタイムに届きます
- マイページ(プロフィール・サイズの設定・出品/購入/いいね/やりとり)、出品者のページ(評価・自己紹介)

## 画面

| AI 試着 | コーデで試着して、そのままカートへ |
|---|---|
| ![AI 試着](docs/screenshots/tryon.png) | ![コーデの試着](docs/screenshots/outfit.png) |

| AI スタイリスト(ほしい服と予算を伝える) | AI が組んだ全身のコーデ(そのまま試着へ) |
|---|---|
| ![AI スタイリストの入力](docs/screenshots/stylist_form.png) | ![AI スタイリストの提案](docs/screenshots/stylist.png) |

| サイズの目安と、自分に合うかの判定 | マイページ(プロフィールとサイズの設定) |
|---|---|
| ![サイズ](docs/screenshots/size.png) | ![マイページ](docs/screenshots/mypage.png) |
## 技術

| | |
|---|---|
| フロントエンド | React 19 / TypeScript / Vite / React Router |
| 認証 | Firebase Authentication(メールとパスワード) |
| 画像の保存 | Firebase Storage(本人のフォルダにだけ書ける・画像のみ・5MB 未満) |
| バックエンド | Go(Cloud Run)/ MySQL(Cloud SQL) |
| AI | Vertex AI の Gemini(試着の画像生成・文章と画像の読み取り) |
| デプロイ | Vercel(main に push すると自動で公開) |
| テスト・CI | Vitest / ESLint / GitHub Actions(push のたびに lint・テスト・ビルド) |

```mermaid
flowchart LR
  B[ブラウザ<br>React] -- ログイン --> FA[Firebase<br>Authentication]
  B -- 写真 --> FS[Firebase<br>Storage]
  B -- "API(ID トークン付き)" --> G[Go<br>Cloud Run]
  B <-- WebSocket<br>お知らせ・メッセージ --> G
  G --> DB[(MySQL<br>Cloud SQL)]
  G -- サービスアカウント --> AI[Vertex AI<br>Gemini]
```

## ファイルの構成

```
src/
  main.tsx, App.tsx      入口・画面の切りかえ(ルーティング)・ヘッダー
  pages/                 画面ごとのファイル(一覧・詳細・出品・まとめて出品・カート・マイページ・管理者 など)
  auth.tsx, cart.tsx,    アプリ全体で使う状態(ログイン・カート・いいね・リアルタイム)を Context で配る
  likes.tsx, realtime.tsx
  *Section.tsx           商品詳細の中の部品(サイズ・メッセージ・値下げ・コーデ・取引・通報)
  TryOnModal.tsx         AI 試着のポップアップ
  StylistModal.tsx       AI スタイリスト(予算と希望から全身のコーデを組む)
  AiAsk.tsx              トップの「AI で探す」の例
  SearchBar.tsx, AiSearch.tsx, PhotoSearch*.tsx   検索(キーワード・AI・写真)
  catalog.ts             分類・色・性別・商品の状態の一覧(Go の catalog.go と同じ中身)
  measures.ts, MeasureList.tsx   実寸の表示(テストあり)
  images.ts              アップロード前に写真を JPEG・1600px に縮める(位置情報などの EXIF も消える)
  api.ts                 Go を呼ぶ共通の関数(ID トークンを付ける)
  types.ts               API の型
public/models/           AI 試着で使う架空のモデルの写真
```

## ローカルで動かす

```bash
npm install
# .env.local を作って、下の変数を書く(GitHub には上げない)
npm run dev   # http://localhost:5173
```

`.env.local` に入れる値(Firebase のコンソールの「ウェブアプリ」の設定):

```
VITE_API_URL=http://localhost:8080
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=...
VITE_FIREBASE_PROJECT_ID=...
VITE_FIREBASE_STORAGE_BUCKET=...
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...
```

バックエンドの動かし方は [flema-backend](https://github.com/akt0812-gif/flema-backend) の README にあります。

```bash
npm run lint    # 書き方のチェック
npm test        # テスト
npm run build   # 型チェックとビルド
```

## 工夫したところ

- **AI は「決める」のではなく「助ける」**: サイズや似合うかは「目安」として言い切らない言い方にし、最後は自分で決められるようにしました。出品の下書きも、サイズと状態は自分で選ぶ形です
- **写真の扱い**: 自分の写真での試着は、同意のうえで使い、試着の画像は保存しません。アップロード前に写真を縮めて、位置情報も消します
- **迷わない画面**: 押してほしいボタン(購入・出品)は黒、AI の機能は藍色、赤は SOLD・いいね・お知らせだけ、とそろえています