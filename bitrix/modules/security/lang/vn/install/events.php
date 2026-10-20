<?
$MESS["VIRUS_DETECTED_DESC"] = "#EMAIL# -Địa chỉ email của người quản trị trang (từ các thiết lập mô-đun Kernel)";
$MESS["VIRUS_DETECTED_MESSAGE"] = "Tin nhắn thông tin từ #SITE_NAME#

------------------------------------------

Bạn nhận được tin nhắn này là kết quả của việc phát hiện mã nguy hiểm tiềm tàng của hệ thống bảo vệ chủ động của #SERVER_NAME#.

1.  Có khả năng mã nguy hiểm đã được cắt từ html.
2.  Kiểm tra nhật ký sự kiện và đảm bảo rằng mã thực sự có hại, và không chỉ đơn giản là một bộ đếm hoặc khung làm việc.
	(đường dẫn: http://#SERVER_NAME#/bitrix/admin/event_log.php?lang=en&set_filter=Y&find_type=audit_type_id&find_audit_type[]=SECURITY_VIRUS )
3.  Nếu mã không có hại, thêm nó vào danh sách 'các ngoại lệ' trên trang thiết lập chống virus. 
	(đường dẫn: http://#SERVER_NAME#/bitrix/admin/security_antivirus.php?lang=en&tabControl_active_tab=exceptions )
4.  Nếu mã là một virus, thì hãy hoàn thành các bước sau:

	a) Thay đổi mật khẩu đăng nhập cho các quản trị viên và người dùng có trách nhiệm khác đối với trang.
	b)Thay đổi mật khẩu đăng nhập cho ssh và ftp. 
	c) Kiểm tra và loại bỏ virus từ máy tính của quản trị viên có thể truy cập trang thông qua ssh hoặc ftp. 
	d) Tắt lưu mật khẩu trong chương trình cung cấp quyền truy cập vào trang thông qua ssh hoặc ftp. 
	e) Xóa các mã độc hại từ các tập tin bị lây nhiễm. Ví dụ, cài đặt lại các tập tin bị lây nhiễm bằng cách sử dụng sao lưu gần đây nhất.  

---------------------------------------------------------------------
Tin nhắn này đã được tự động tạo ra.";
$MESS["VIRUS_DETECTED_NAME"] = "Virus được phát hiện";
$MESS["VIRUS_DETECTED_SUBJECT"] = "#SITE_NAME#: Virus được phát hiện";
?>