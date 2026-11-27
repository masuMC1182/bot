CLASS Pay v1.0 テスト専用
1. GASの既存コードをバックアップし、CLASS_Pay_Code.gsで置換。
2. GASでHTMLファイル Shop を追加し、Shop.htmlの内容を貼る。
3. 保存し既存ウェブアプリの新バージョンをデプロイ。
4. LINE個人トークでショップと送信し、URLを開く。
5. 模擬注文、模擬支払い、CLASS Pay残高、CLASS Pay履歴を確認。管理者は CLASS Pay集計。
既存Stripeテストコードは残す。新規残高はAI未接続。実決済・PayPay API未実装。GASのLINE署名検証未対応のため本番禁止。通知失敗時は残高を確認。
