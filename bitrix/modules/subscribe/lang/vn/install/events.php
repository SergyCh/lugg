<?
$MESS["SUBSCRIBE_CONFIRM_DESC"] = "#ID# - ID theo dõi bản tin
#EMAIL# - Email theo dõi bản tin
#CONFIRM_CODE# - Mã xác nhận
#SUBSCR_SECTION# - phần với trang chỉnh sửa theo dõi bản tin (Xác định trong thiết lập)
#USER_NAME# - Tên người đăng ký nhận tin (không bắt buộc)
#DATE_SUBSCR# - ngày thêm/thay đổi địa chỉ";
$MESS["SUBSCRIBE_CONFIRM_MESSAGE"] = "Tin nhắn thông tin từ #SITE_NAME#
---------------------------------------

Xin chào,

Bạn nhận được thư này vì một yêu cầu đăng ký đã được thực hiện cho địa chỉ của bạn cho các tin tức từ #SERVER_NAME#.


Dưới đây là thông tin chi tiết về việc đăng ký nhận tin của bạn:

Email đăng ký ............. .#EMAIL#
Ngày thêm / chỉnh sửa email .... #DATE_SUBSCR#

Bạn mã xác nhận: #CONFIRM_CODE#

Hãy nhấp vào liên kết được cung cấp trong thư này để xác nhận đăng ký của bạn.
http://#SERVER_NAME##SUBSCR_SECTION#subscr_edit.php?ID=#ID#&CONFIRM_CODE=#CONFIRM_CODE#

Hoặc vào trang này và nhập mã xác nhận của bạn bằng tay:
http://#SERVER_NAME##SUBSCR_SECTION#subscr_edit.php?ID=#ID#

Bạn sẽ không nhận được bất kỳ tin nhắn cho đến khi bạn gửi cho chúng tôi xác nhận của bạn.

---------------------------------------------------------------------
Xin vui lòng lưu tin nhắn này vì nó chứa thông tin cho phép truy cập.
Sử dụng mã xác nhận, bạn có thể thay đổi các thông số đăng ký hoặc hủy đăng ký.

Chỉnh sửa các thông số:
http://#SERVER_NAME##SUBSCR_SECTION#subscr_edit.php?ID=#ID#&CONFIRM_CODE=#CONFIRM_CODE#

Hủy đăng ký:
http://#SERVER_NAME##SUBSCR_SECTION#subscr_edit.php?ID=#ID#&CONFIRM_CODE=#CONFIRM_CODE#&action=unsubscribe
-------------------------------------------------- -------------------

Đây là một thông báo tự động tạo ra.";
$MESS["SUBSCRIBE_CONFIRM_NAME"] = "Xác nhận của đăng ký bản tin";
$MESS["SUBSCRIBE_CONFIRM_SUBJECT"] = "#SITE_NAME#: Xác nhận đăng ký bản tin";
?>