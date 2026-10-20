<?php
$MESS["SEC_SESSION_ADMIN_DB_BUTTON_OFF"] = "Không lưu trữ Dữ liệu Phiên làm việc trong Cơ sở dữ liệu Mô-đun Bảo mật";
$MESS["SEC_SESSION_ADMIN_DB_BUTTON_ON"] = "Lưu trữ dữ liệu Phiên làm việc trong Cơ sở dữ liệu Mô-đun Bảo mật";
$MESS["SEC_SESSION_ADMIN_DB_NOTE"] = "<p>Hầu hết các cuộc tấn công web đánh cắp dữ liệu phiên người dùng được ủy quyền. Kích hoạt <b>bảo vệ phiên</b> làm cho việc cướp quyền trở nên vô nghĩa.</p>
<p>Ngoài các tùy chọn bảo vệ phiên tiêu chuẩn mà bạn có thể thiết lập trong nhóm người dùng ưu tiên, <b>bảo vệ phiên chủ động</b>:
<ul style='font-size:100%'>
<li>thay đổi ID phiên định kỳ, và các tần số có thể được thiết lập;;</li>
<li>lưu trữ các dữ liệu về phiên trong bảng tính năng.</li>
</ul>
<p>Lưu trữ dữ liệu phiên trong cơ sở dữ liệu tính năng ngăn chặn dữ liệu bị đánh cắp bằng cách chạy script trên máy chủ ảo khác, loại bỏ các lỗi cấu hình máy chủ ảo, cho phép thiết lập thư mục tạm tệ và các vấn đề khác liên quan đến hệ điều hành. Nó cũng làm giảm áp lực hệ thống tập tin bằng cách giảm tải hoạt động cho các máy chủ cơ sở dữ liệu.</p>
<p><i>Đề nghị cho mức cao.</i></p>";
$MESS["SEC_SESSION_ADMIN_DB_OFF"] = "Dữ liệu phiên làm việc không được lưu trữ trong cơ sở dữ liệu mô-đun Bảo mật.";
$MESS["SEC_SESSION_ADMIN_DB_ON"] = "Dữ liệu phiên làm việc được lưu trữ trong cơ sở dữ liệu mô-đun Bảo mật.";
$MESS["SEC_SESSION_ADMIN_DB_WARNING"] = "Chú ý! Chuyển đổi qua lại chế độ phiên làm việc bật hoặc tắt sẽ khiến người dùng hiện tại được ủy quyền thành mất quyền (dữ liệu phiên làm việc sẽ bị phá hủy).";
$MESS["SEC_SESSION_ADMIN_SAVEDB_TAB"] = "Các phiên làm việc trong cơ sở dữ liệu";
$MESS["SEC_SESSION_ADMIN_SESSID_BUTTON_OFF"] = "Vô hiệu hóa Thay đổi ID";
$MESS["SEC_SESSION_ADMIN_SESSID_BUTTON_ON"] = "Kích hoạt Thay đổi ID";
$MESS["SEC_SESSION_ADMIN_SESSID_NOTE"] = "<p>Nếu tính năng này được kích hoạt, các ID phiên sẽ thay đổi sau khi thời gian nhất định. Điều này làm tăng thêm tải máy chủ, nhưng rõ ràng là làm cho ID bị tấn công mà không cần sử dụng ngay lập tức hoàn toàn vô nghĩa.</p>
<p><i>Đề nghị cho mức cao.</i></p>";
$MESS["SEC_SESSION_ADMIN_SESSID_OFF"] = "Thay đổi ID Phên làm việc bị vô hiệu hóa.";
$MESS["SEC_SESSION_ADMIN_SESSID_ON"] = "Thay đổi ID Phên làm việc được kích hoạt.";
$MESS["SEC_SESSION_ADMIN_SESSID_TAB"] = "ID Thay đổi";
$MESS["SEC_SESSION_ADMIN_SESSID_TAB_TITLE"] = "Cấu hình thay đổi định kỳ  ID phiên làm việc";
$MESS["SEC_SESSION_ADMIN_SESSID_TTL"] = "Tuổi thọ ID Phên làm việc, giây.";
$MESS["SEC_SESSION_ADMIN_SESSID_WARNING"] = "ID Phên làm việc không tương thích với mô-đun Bảo vệ Chủ động. Định danh trở lại với hàm session_id () phải không có nhiều hơn 32 ký tự và chỉ nên dùng các chữ cái Latin hoặc số.";
$MESS["SEC_SESSION_ADMIN_TITLE"] = "Bảo vệ Phiên làm việc";
