<?
$MESS["INTR_MAIL_AJAX_ERROR"] = "Lỗi thực thi truy vấn";
$MESS["INTR_MAIL_CHECK_JUST_NOW"] = "giây trước";
$MESS["INTR_MAIL_CHECK_TEXT"] = "Kiểm tra lần cuối vào #DATE#";
$MESS["INTR_MAIL_CHECK_TEXT_NA"] = "Không có dữ liệu cho trạng thái tên miền";
$MESS["INTR_MAIL_CHECK_TEXT_NEXT"] = "Lần kiểm tra thư tiếp theo trong #DATE#";
$MESS["INTR_MAIL_DOMAINREMOVE_CONFIRM"] = "Bạn có chắc bạn muốn bỏ liên kết tên miền?";
$MESS["INTR_MAIL_DOMAINREMOVE_CONFIRM_TEXT"] = "Bạn có muốn bỏ liên kết với tên miền?<br>Tất cả các hộp thư được liên kết với cổng thông tin cũng sẽ bị bỏ liên kết!";
$MESS["INTR_MAIL_DOMAIN_BAD_NAME"] = "tên không hợp lệ";
$MESS["INTR_MAIL_DOMAIN_BAD_NAME_HINT"] = "Tên miền có thể bao gồm các ký tự Latinh, chữ số và dấu gạch ngang; không thể bắt đầu hoặc kết thúc bằng dấu gạch ngang, hoặc lặp lại dấu gạch ngang ở các vị trí 3 và 4. Kết thúc tên với <b>.ru</b>.";
$MESS["INTR_MAIL_DOMAIN_CHECK"] = "Xác minh";
$MESS["INTR_MAIL_DOMAIN_CHOOSE_HINT"] = "Chọn tên trong tên miền .ru";
$MESS["INTR_MAIL_DOMAIN_CHOOSE_TITLE"] = "Chọn Tên miền";
$MESS["INTR_MAIL_DOMAIN_EMPTY_NAME"] = "nhập tên";
$MESS["INTR_MAIL_DOMAIN_EULA_CONFIRM"] = "Tôi chấp nhận các điều khoản của <a href=\"http://www.bitrix24.ru/about/domain.php\" target=\"_blank\">Thỏa thuận Giấy phép</a>";
$MESS["INTR_MAIL_DOMAIN_HELP"] = "Nếu bạn chưa cấu hình tên miền của mình để sử dụng với Yandex Hosted E-Mail, hãy làm điều đó ngay.
<br/><br/>
- <a href=\"https://passport.yandex.com/registration/\" target=\"_blank\">Tạo một tài khoản Yandex Hosted E-Mail</a> hoặc sử dụng một hộp thư sẵn có nếu phù hợp.
- <a href=\"https://pdd.yandex.ru/domains_add/\" target=\"_blank\">Liên kết tên miền của bạn</a> với Yandex Hosted E-Mail<sup> (<a href=\"http://help.yandex.ru/pdd/add-domain/add-exist.xml\" target=\"_blank\" title=\"Làm thế nào?\">?</a>)</sup><br/>
- Xác minh quyền sở hữu tên miền của bạn <sup>(<a href=\"http://help.yandex.ru/pdd/confirm-domain.xml\" target=\"_blank\" title=\"Làm thế nào?\">?</a>)</sup><br/>
- Cấu hình bản ghi MX <sup>(<a href=\"http://help.yandex.ru/pdd/records.xml#mx\" target=\"_blank\" title=\"Làm thế nào?\">?</a>)</sup> hoặc ủy quyền tên miền của bạn cho Yandex <sup>(<a href=\"http://help.yandex.ru/pdd/hosting.xml#delegate\" target=\"_blank\" title=\"Làm thế nào?\">?</a>)</sup>
<br/><br/>
Sau khi bạn đã cấu hình tài khoản Yandex Hosted E-Mail của mình, liên kết tên miền của bạn với Bitrix24:
<br/><br/>
- <a href=\"https://pddimp.yandex.ru/api2/admin/get_token\" target=\"_blank\" onclick=\"window.open(this.href, '_blank', 'height=480,width=720,top='+parseInt(screen.height/2-240)+',left='+parseInt(screen.width/2-360)); return false; \">Nhận token</a> (điền vào các trường trong biểu mẫu và nhấn \"Nhận token&quot;. Sau khi token xuất hiện, sao chép nó vào Bảng nháp)<br/>
- Thêm tên miền và token vào tham số.";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1"] = "Bước&nbsp;1.&nbsp;&nbsp;Xác nhận quyền sở hữu tên miền";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_A"] = "Tải một tập tin tên là <b>#SECRET_N#.html</b> lên thư mục root của website của bạn. Tập tin này phải chứa nội dung: <b>#SECRET_C#</b>";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_B"] = "Để cấu hình bản ghi CNAME, bạn cần có quyền ghi vào bản ghi DNS của tên miền tại một dịch vụ đăng ký hoặc lưu trữ web mà bạn đã đăng ký tên miền của mình. Bạn sẽ tìm thấy các cài đặt này trong tài khoản hoặc bảng điều khiển của mình.";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_B_NAME"] = "Tên bản ghi: ";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_B_NAMEV"] = "<b>yamail-#SECRET_N#</b> (hoặc <b>yamail-#SECRET_N#.#DOMAIN#.</b> tùy thuộc vào giao diện. Chú ý dấu chấm ở cuối.)";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_B_PROMPT"] = "Quy định các giá trị này:";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_B_TYPE"] = "Loại bản ghi: ";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_B_VALUE"] = "Giá trị: ";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_B_VALUEV"] = "<b>mail.yandex.ru.</b> (một lần nữa, chú ý dấu chấm)";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_C"] = "Thiết lập địa chỉ e-mail liên hệ trong thông tin đăng ký tên miền là <b>#SECRET_N#@yandex.ru</b>. Dùng bảng điều khiển của đơn vị đăng ký tên miền để thiết lập địa chỉ e-mail.";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_C_HINT"] = "Thay đổi địa chỉ này sang e-mail thật của bạn ngay khi tên miền đã được xác nhận.";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_OR"] = "hoặc";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_PROMPT"] = "Bạn cần xác nhận rằng bạn sở hữu tên miền cụ thể bằng một trong các cách sau:";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP2"] = "Bước&nbsp;2.&nbsp;&nbsp;Cấu hình bản ghi MX";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP2_HINT"] = "Xóa tất cả các bản ghi MX và TXT khác không liên quan đến Yandex. Các thay đổi đến bản ghi MX có thể cần một vài giờ đến ba ngày để được cập nhật trên toàn Internet.";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP2_MXPROMPT"] = "Tạo một bản ghi MX mới với các tham số sau:";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP2_NAME"] = "Tên bản ghi:";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP2_NAMEV"] = "<b>@</b> (hoặc <b>#DOMAIN#.</b> - nếu cần thiết. Chú ý dấu chấm ở cuối)";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP2_PRIORITY"] = "Ưu tiên: ";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP2_PROMPT"] = "Sau khi bạn đã xác nhận quyền sở hữu tên miền của mình, bạn sẽ phải thay đổi bản ghi MX tương ứng trên máy chủ lưu trữ web của mình.";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP2_TITLE"] = "Cấu hình bản ghi MX";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP2_TYPE"] = "Loại bản ghi:";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP2_VALUE"] = "Giá trị:";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP2_VALUEV"] = "<b>mx.yandex.net.</b>";
$MESS["INTR_MAIL_DOMAIN_INSTR_TITLE"] = "Chỉ cần một vài bước để kết nối tên miền của bạn đến Bitrix24.";
$MESS["INTR_MAIL_DOMAIN_LONG_NAME"] = "tối đa 63 ký tự trước .ru";
$MESS["INTR_MAIL_DOMAIN_NAME_FREE"] = "tên này có sẵn";
$MESS["INTR_MAIL_DOMAIN_NAME_OCCUPIED"] = "tên này không có sẵn";
$MESS["INTR_MAIL_DOMAIN_NOCONFIRM"] = "Tên miền chưa được xác nhận";
$MESS["INTR_MAIL_DOMAIN_NOMX"] = "Bản ghi MX không được cấu hình";
$MESS["INTR_MAIL_DOMAIN_REG_CONFIRM_TEXT"] = "Sau khi kết nối, bạn sẽ không thể thay đổi tên miền<br>hoặc nhận một tên miền khác bởi bạn chỉ có thể đăng ký<br>một tên miền duy nhất cho Bitrix24 của mình.<br><br>Nếu <b>#DOMAIN#</b> là tên miền đúng, hãy xác nhận tên miền mới của bạn.";
$MESS["INTR_MAIL_DOMAIN_REG_CONFIRM_TITLE"] = "Vui lòng kiểm tra là bạn đã nhập đúng tên miền.";
$MESS["INTR_MAIL_DOMAIN_REMOVE"] = "Bỏ liên kết";
$MESS["INTR_MAIL_DOMAIN_SAVE"] = "Lưu";
$MESS["INTR_MAIL_DOMAIN_SAVE2"] = "Đính kèm";
$MESS["INTR_MAIL_DOMAIN_SETUP_HINT"] = "Tên miền này có thể cần từ 1 giờ đến một vài ngày để xác nhận.";
$MESS["INTR_MAIL_DOMAIN_SHORT_NAME"] = "ít nhất hai ký tự trước .ru";
$MESS["INTR_MAIL_DOMAIN_STATUS_CONFIRM"] = "Đã xác nhận";
$MESS["INTR_MAIL_DOMAIN_STATUS_NOCONFIRM"] = "Chưa xác nhận";
$MESS["INTR_MAIL_DOMAIN_STATUS_NOMX"] = "Bản ghi MX không được cấu hình";
$MESS["INTR_MAIL_DOMAIN_STATUS_TITLE"] = "Trạng thái liên kết tên miền";
$MESS["INTR_MAIL_DOMAIN_STATUS_TITLE2"] = "Tên miền được xác nhận";
$MESS["INTR_MAIL_DOMAIN_SUGGEST_MORE"] = "Hiển thị các tùy chọn khác";
$MESS["INTR_MAIL_DOMAIN_SUGGEST_TITLE"] = "Vui lòng đặt hoặc chọn một tên khác";
$MESS["INTR_MAIL_DOMAIN_SUGGEST_WAIT"] = "Tìm các tên khả dĩ...";
$MESS["INTR_MAIL_DOMAIN_TITLE"] = "Nếu tên miền của bạn được cấu hình để làm việc với Yandex.Mail cho tên miền, chỉ cần nhập tên miền và token trong biểu mẫu dưới đây";
$MESS["INTR_MAIL_DOMAIN_TITLE2"] = "Tên miền đã được liên kết đến cổng thông tin của bạn";
$MESS["INTR_MAIL_DOMAIN_TITLE3"] = "Tên miền cho email của bạn";
$MESS["INTR_MAIL_DOMAIN_WAITCONFIRM"] = "Đang chờ xác nhận";
$MESS["INTR_MAIL_DOMAIN_WAITMX"] = "Bản ghi MX không được cấu hình";
$MESS["INTR_MAIL_DOMAIN_WHOIS"] = "Kiểm tra";
$MESS["INTR_MAIL_GET_TOKEN"] = "nhận";
$MESS["INTR_MAIL_INP_CANCEL"] = "Hủy bỏ";
$MESS["INTR_MAIL_INP_DOMAIN"] = "Tên miền";
$MESS["INTR_MAIL_INP_PUBLIC_DOMAIN"] = "Các nhân viên có thể đăng ký hộp thư trong tên miền này";
$MESS["INTR_MAIL_INP_TOKEN"] = "Token";
$MESS["INTR_MAIL_MANAGE"] = "Cấu hình hộp thư nhân viên";
?>