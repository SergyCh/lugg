<?
$MESS["SEC_OTP_CONNECTED"] = "接続済み";
$MESS["SEC_OTP_CONNECT_DEVICE"] = "ドングルを接続";
$MESS["SEC_OTP_CONNECT_DEVICE_TITLE"] = "ドングルを接続";
$MESS["SEC_OTP_CONNECT_DONE"] = "準備完了";
$MESS["SEC_OTP_CONNECT_MOBILE"] = "モバイルデバイスを接続する";
$MESS["SEC_OTP_CONNECT_MOBILE_ENTER_CODE"] = "コードを入力する";
$MESS["SEC_OTP_CONNECT_MOBILE_ENTER_NEXT_CODE"] = "次のコードを入力";
$MESS["SEC_OTP_CONNECT_MOBILE_INPUT_DESCRIPTION"] = "コードのスキャンまたは手動入力が完了すると、携帯電話にコードが表示されますので以下に入力してください。";
$MESS["SEC_OTP_CONNECT_MOBILE_INPUT_NEXT_DESCRIPTION"] = "OTPアルゴリズムでは、認証に2つのコードが必要です  次のコードを生成して下に入力してください";
$MESS["SEC_OTP_CONNECT_MOBILE_MANUAL_INPUT"] = "手動でデータを入力するには、Webサイトのアドレス、電子メールまたはログイン、画像上の暗証番号を指定し、キータイプを選択します";
$MESS["SEC_OTP_CONNECT_MOBILE_MANUAL_INPUT_HOTP"] = "カウンターベース";
$MESS["SEC_OTP_CONNECT_MOBILE_MANUAL_INPUT_TOTP"] = "時間ベース";
$MESS["SEC_OTP_CONNECT_MOBILE_SCAN_QR"] = "モバイルデバイスをモニターに持ち込み、アプリケーションがコードをスキャンしている間待ってください";
$MESS["SEC_OTP_CONNECT_MOBILE_STEP_1"] = "<a href=\"https://itunes.apple.com/ja/app/bitrix24-otp/id929604673?l=en\" target=\"_new\">AppStore</a>で携帯端末のBitrix OTPモバイルアプリをダウンロードしてください <a href=\"https://play.google.com/store/apps/details?id=com.bitrixsoft.otp\" target=\"_new\">GooglePlay</a>";
$MESS["SEC_OTP_CONNECT_MOBILE_STEP_2"] = "アプリケーションを実行し、[<b>設定</b>]をクリックします";
$MESS["SEC_OTP_CONNECT_MOBILE_STEP_3"] = "データの入力方法を選択する:QRコードまたは手動で";
$MESS["SEC_OTP_CONNECT_MOBILE_TITLE"] = "モバイルデバイスを接続する";
$MESS["SEC_OTP_CONNECT_NEW_DEVICE"] = "新しいドングルを接続";
$MESS["SEC_OTP_CONNECT_NEW_MOBILE"] = "新しいモバイルデバイスを接続する";
$MESS["SEC_OTP_DEACTIVATE_UNTIL"] = "Disabled until#DATE#";
$MESS["SEC_OTP_DESCRIPTION_ABOUT"] = "ワンタイムパスワード(OTP)は、OATHイニシアチブの一環として開発されました。<br>
OTPはHMACとSHA-1/SHA-256/SHA-512に基づいています。現在、2つのアルゴリズムはコードを生成するためにサポートされています:
<a href=\"https://tools.ietf.org/html/rfc4226\" target=\"_blank\">RFC4226</a></li>で説明されているように、<ul> <li>カウンタベース(HMACベースのワンタイムパスワード、HOTP)</li>
<li> <a href=\"https://tools.ietf.org/html/rfc6238\" target=\"_blank\">RFC6238</a>で説明されている時間ベースのワンタイムパスワード(TOTP)/li> </ul>
OTP値を計算するには、秘密鍵(初期値)と現在のカウンタ値(生成に必要なサイクル数またはアルゴリズムに応じた現在の時間)の2つの入力パラメータが必要です。初期値は、デバイスが初期化されると、デバイスとWebサイトに保存されます。 HOTPを使用する場合は、OTP生成ごとにデバイスカウンタが増分され、OTP認証が成功するたびにサーバカウンタが変更されます。 TOTPを使用している場合、デバイスにカウンタは保存されず、サーバはOTP認証が成功するたびにデバイスの可能な時間の変化を追跡します。<br>
バッチ内の各OTPデバイスには、バッチ内の各デバイスの初期値(秘密キー)を含む暗号化されたファイルが含まれています。このファイルは、デバイス上にあるデバイスシリアル番号にバインドされています。<br>
デバイスとサーバのカウンタが同期しなくなった場合、サーバの値をデバイスのカウンタに合わせることで簡単に同期を取り戻すことができます。これを行うには、管理者(または適切な権限を持つユーザ)が連続した2つのOTPを生成し、Webサイトに入力する必要があります。<br>
モバイルアプリはAppStoreとGooglePlayで見つけることができます。";
$MESS["SEC_OTP_DESCRIPTION_ABOUT_TITLE"] = "説明";
$MESS["SEC_OTP_DESCRIPTION_ACTIVATION"] = "特別なデバイス(ドングル)、またはモバイルデバイスにインストールする必要がある無料のモバイルアプリケーション(Bitrix OTP)を使用すると、2段階認証用のワンタイムコードを取得できます。<br>
ドングルを有効にするには、管理者はユーザーのプロフィールを開き、パスワードで生成された2つのパスワードを入力する必要があります。<br>
モバイルデバイスでワンタイムコードを取得するには、ユーザーがアプリをダウンロードして実行し、ユーザープロフィールの設定ページでQRコードをスキャンするか、アカウントデータを手動で入力します。";
$MESS["SEC_OTP_DESCRIPTION_ACTIVATION_TITLE"] = "アクティベーション";
$MESS["SEC_OTP_DESCRIPTION_INTRO_INTRANET"] = "今日、ユーザーはBitrix24で認証するためにログインとパスワードのペアを使用しています。 しかし、悪意のある人物
ユーザーがパスワードを保存した場合など、コンピュータに侵入してこれらのデータを盗み出すことができます。<br>
Bitrix24をハッカーソフトウェアから保護するには、<b>2ステップ認証</b>をお勧めします。 ユーザーがシステムにログインするたびに、2つのレベルの検証に合格する必要があります。 まず、ログインとパスワードを入力します。 次に、モバイルデバイスに送信されたワンタイムセキュリティコードを入力します。 一番下の行は、攻撃者がセキュリティコードを知らないために盗まれたデータを利用できないことです。";
$MESS["SEC_OTP_DESCRIPTION_INTRO_SITE"] = "今日、ユーザーはログインとパスワードのペアを使用してサイトの認証を行っています。 しかし、悪意のある人物
ユーザーがパスワードを保存した場合など、コンピュータに侵入してこれらのデータを盗み出すことができます。<br>
ハッカーソフトウェアから保護するには、<b>2段階認証</b>をおすすめします。 ユーザーがシステムにログインするたびに、2つのレベルの検証に合格する必要があります。 まず、ログインとパスワードを入力します。 次に、モバイルデバイスに送信されたワンタイムセキュリティコードを入力します。 一番下の行は、攻撃者がセキュリティコードを知らないために盗まれたデータを利用できないことです。";
$MESS["SEC_OTP_DESCRIPTION_INTRO_TITLE"] = "ワンタイムパスワード";
$MESS["SEC_OTP_DESCRIPTION_USING"] = "2段階認証が有効な場合、ユーザーはログオン時に2つのレベルの確認を渡す必要があります。 <br>
まず、通常どおりに電子メールとパスワードを入力します。 <br>
次に、モバイルデバイスに送信されたワンタイムセキュリティコードを入力するか、専用ドングルを使用して取得します。";
$MESS["SEC_OTP_DESCRIPTION_USING_STEP_0"] = "ステップ1";
$MESS["SEC_OTP_DESCRIPTION_USING_STEP_1"] = "ステップ2";
$MESS["SEC_OTP_DESCRIPTION_USING_TITLE"] = "ワンタイムパスワードの使用";
$MESS["SEC_OTP_DISABLE"] = "無効にする";
$MESS["SEC_OTP_ENABLE"] = "有効化";
$MESS["SEC_OTP_ERROR_TITLE"] = "エラーが発生したため保存できません";
$MESS["SEC_OTP_INIT"] = "初期化";
$MESS["SEC_OTP_MANDATORY_ALMOST_EXPIRED"] = "ユーザーが2ステップ認証を設定する必要がある時間は、#DATE#に期限が切れます。";
$MESS["SEC_OTP_MANDATORY_DEFFER"] = "延長する";
$MESS["SEC_OTP_MANDATORY_DISABLED"] = "必須の2段階認証が無効になっています";
$MESS["SEC_OTP_MANDATORY_ENABLE"] = "2ステップ認証を有効にする必要があります";
$MESS["SEC_OTP_MANDATORY_ENABLE_DEFAULT"] = "二段階認証の有効化が必要";
$MESS["SEC_OTP_MANDATORY_EXPIRED"] = "ユーザーが2段階認証を設定する必要があった時間が終了しました";
$MESS["SEC_OTP_MOBILE_INPUT_METHODS_SEPARATOR"] = "または";
$MESS["SEC_OTP_MOBILE_MANUAL_INPUT"] = "コードを手動で入力する";
$MESS["SEC_OTP_MOBILE_SCAN_QR"] = "スキャンQRコード";
$MESS["SEC_OTP_NEW_ACCESS_DENIED"] = "2段階の認証制御へのアクセスが拒否されました";
$MESS["SEC_OTP_NEW_SWITCH_ON"] = "2段階認証を有効にする";
$MESS["SEC_OTP_NO_DAYS"] = "永遠に";
$MESS["SEC_OTP_PASS1"] = "最初のデバイスパスワード(クリックして書き留めます)";
$MESS["SEC_OTP_PASS2"] = "2番目のデバイスのパスワード(もう一度クリックして書き留めます)";
$MESS["SEC_OTP_RECOVERY_CODES_BUTTON"] = "リカバリコード";
$MESS["SEC_OTP_RECOVERY_CODES_DESCRIPTION"] = "モバイルデバイスを紛失した場合やその他の理由でアプリからコードを取得できない場合は、必要なリカバリコードをコピーしてください。";
$MESS["SEC_OTP_RECOVERY_CODES_NOTE"] = "コードは一度しか使用できません  ヒント:リストからコードを削除してください";
$MESS["SEC_OTP_RECOVERY_CODES_PRINT"] = "印刷する";
$MESS["SEC_OTP_RECOVERY_CODES_REGENERATE"] = "新しいコードを生成する";
$MESS["SEC_OTP_RECOVERY_CODES_REGENERATE_DESCRIPTION"] = "リカバリコードは<br/>
新しいものをいくつか作成します。 <br/> <br/>
新しいリカバリコードを作成すると、以前に生成されたコードが無効になります。";
$MESS["SEC_OTP_RECOVERY_CODES_SAVE_FILE"] = "テキストファイルに保存";
$MESS["SEC_OTP_RECOVERY_CODES_TITLE"] = "リカバリコード";
$MESS["SEC_OTP_RECOVERY_CODES_WARNING"] = "財布や財布に入れておくと便利です  各コードは一度しか使用できません";
$MESS["SEC_OTP_SECRET_KEY"] = "秘密鍵(デバイスに付属)";
$MESS["SEC_OTP_STATUS"] = "現在のステータス";
$MESS["SEC_OTP_STATUS_ON"] = "有効";
$MESS["SEC_OTP_SYNC_NOW"] = "同期する";
$MESS["SEC_OTP_TYPE"] = "パスワード生成アルゴリズム";
$MESS["SEC_OTP_UNKNOWN_ERROR"] = "予期しないエラー  後でもう一度お試しください";
$MESS["SEC_OTP_WARNING_RECOVERY_CODES"] = "2段階認証が有効になっていますが、リカバリコードを作成していません。モバイルデバイスを紛失した場合や、その他の理由でアプリからコードを取得できない場合は、必要になる場合があります。";
$MESS["security_TAB"] = "ワンタイムパスワード";
$MESS["security_TAB_TITLE"] = "ワンタイムパスワード認証の設定";
?>