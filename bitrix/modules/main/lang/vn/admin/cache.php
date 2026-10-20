<?
$MESS["MAIN_OPTION_CACHE_BUTTON_OFF"] = "Vô hiệu hóa bộ nhớ cache";
$MESS["MAIN_OPTION_CACHE_BUTTON_ON"] = "Kích hoạt bộ nhớ cache";
$MESS["MAIN_OPTION_CACHE_ERROR"] = "Loại thành phần bộ nhớ cache đã được thiết lập giá trị này";
$MESS["MAIN_OPTION_CACHE_OFF"] = "Thành phần cache bị vô hiệu hóa theo mặc định";
$MESS["MAIN_OPTION_CACHE_OK"] = "Các tập tin cache được dọn dẹp";
$MESS["MAIN_OPTION_CACHE_ON"] = "Thành phần cache được kích hoạt theo mặc định";
$MESS["MAIN_OPTION_CACHE_SUCCESS"] = "Loại thành phần bộ nhớ cache đã chuyển thành công";
$MESS["MAIN_OPTION_CLEAR_CACHE"] = "Xóa các tập tin cache";
$MESS["MAIN_OPTION_CLEAR_CACHE_ALL"] = "Tất cả";
$MESS["MAIN_OPTION_CLEAR_CACHE_CLEAR"] = "Dọn dẹp";
$MESS["MAIN_OPTION_CLEAR_CACHE_MANAGED"] = "Tất cả bộ nhớ cache được quản lý";
$MESS["MAIN_OPTION_CLEAR_CACHE_MENU"] = "Menu";
$MESS["MAIN_OPTION_CLEAR_CACHE_OLD"] = "Đã lỗi thời";
$MESS["MAIN_OPTION_CLEAR_CACHE_STATIC"] = "Tất cả các trang trong bộ nhớ cache HTML";
$MESS["MAIN_OPTION_PUBL"] = "Thiết lập thành phần cache ";
$MESS["MAIN_TAB_3"] = "Xóa các tập tin cache";
$MESS["MAIN_TAB_4"] = "Bộ nhớ đệm thành phần";
$MESS["MCACHE_TITLE"] = "Thiết lập bộ nhớ cache";
$MESS["cache_admin_note1"] = "<p>Sử dụng chế độ Autocache tăng tốc độ tải lên site của bạn đáng ngạc nhiên! </p>
<p>Trong chế độ Autocache, thông tin được đưa ra bởi thành phần được làm mới theo các thiết lập của các thành phần đó. </p>
<p>Để làm mới các đối tượng được lưu trữ trên trang web, bạn có thể: </p>
<p>1. Mở trang cần thiết và làm mới đối tượng của nó bằng cách nhấp vào nút cập nhật dữ liệu đặc biệt trên thanh công cụ chính. </P>
<img src=\"/bitrix/images/main/page_cache_en.png\" vspace=\"5\" />
<p>2. Trong trang web chế độ chỉnh sửa, bạn có thể nhấp vào nút dọn dẹp bộ nhớ cache của một thành phần nhất định. </p>
<img src=\"/bitrix/images/main/comp_cache_en.png\" vspace=\"5\" />
<p>3. Đi đến các thiết lập thành phần và chuyển đổi các thành phần cần thiết ở chế độ không lưu cache.</p>
<img src=\"/bitrix/images/main/spisok_en.png\" vspace=\"5\" />
<p>Sau khi kích hoạt chế độ bộ nhớ cache, mặc định tất cả các thành phần với các thiết lập tự động lưu cache <i>\"Tự động\"</i> sẽ được chuyển sang làm việc với bộ nhớ cache.</p>
<p>Thành phần với các thiết lập bộ nhớ cache <i>\"Cache\"</i> và với thời gian bộ nhớ cache lớn hơn 0 (zero), luôn luôn làm việc ở chế độ bộ nhớ đệm. </p>
<p>Thành phần với các thiết lập bộ nhớ cache <i>\"Không lưu cache\"</i> hoặc với thời gian bộ nhớ cache bằng 0 (zero), luôn luôn làm việc mà không có bộ nhớ đệm.</p>";
$MESS["cache_admin_note2"] = "Sau khi xóa các tập tin lưu cache tất cả các nội dung hiển thị sẽ được cập nhật theo dữ liệu mới.
Các tập tin lưu cache mới sẽ được tạo ra dần dần trên các trang yêu cầu với các khu vực lưu trữ cache.";
$MESS["cache_admin_note4"] = "<p>Bộ nhớ cache HTML được khuyến khích cho mục site thay đổi ít và chủ yếu được truy cập bởi người dùng ẩn danh. Các quy trình sau đây xảy ra khi bộ nhớ cache HTML được kích hoạt: </p>
<ul style=\"font-size:100%\">
<li> quá trình lưu trữ cache HTML chỉ trang được liệt kê trong mặt nạ bao gồm và không được liệt kê trong mặt nạ loại trừ; </li>
<li> Đối với khách viếng thăm không được ủy quyền, kiểm tra hệ thống cho các bản sao trang được lưu trữ trong bộ nhớ cache HTML. Nếu trang web được tìm thấy trong bộ nhớ cache, nó được hiển thị mà không có hệ thống bao gồm các mô-đun. Thống kê sẽ không theo dõi khách viếng thăm. Quảng cáo, Kernel và các mô-đun khác sẽ không được bao gồm như là tốt; </li>
<li> Các trang sẽ được gửi nén nếu mô-đun nén được cài đặt tại thời điểm thế hệ bộ nhớ cache; </li>
<li> Nếu không có bộ nhớ cache tìm thấy cho trang, nó được xử lý theo cách thông thường. Sau khi hoàn thành tải trang, một bản sao của trang web sẽ được lưu trong bộ nhớ cache HTML; </li>
</ul>
<p>dọn dẹp cache : </p>
<ul style=\"font-size:100%\">
<li> Nếu lưu lại dữ liệu gây ra vượt quá hạn ngạch đĩa, bộ nhớ cache hoàn toàn bị đổ; </li>
<li> Hoàn thành bỏ bộ nhớ cache cũng được thực hiện nếu có dữ liệu được thay đổi thông qua Bảng điều khiển; </li>
<li> Nếu dữ liệu được đăng tải từ các trang công cộng của trang web (ví dụ như thêm ý kiến ​​hoặc bỏ phiếu), các bộ phận sau đó chỉ liên quan đến bộ nhớ cache được phá bỏ; </li>
</ul>
<p>Xin lưu ý rằng khi người sử dụng không được ủy quyền truy cập vào trang không lưu trữ cache, một phiên sẽ được bắt đầu và bộ nhớ cache HTML sẽ không còn hoạt động. </p>
<p>Lưu ý quan trọng: </p>
<ul style=\"font-size:100%\">
<li> Thống kê không được theo dõi; </li>
<li> Các mô-đun quảng cáo sẽ chỉ làm việc tại thời điểm của việc tạo ra bộ nhớ cache HTML. Lưu ý rằng nó không ảnh hưởng đến các mô-đun quản cáo bên ngoài (Google Ad Sense,...); </li>
<li> Các kết quả của các mục so sánh sẽ không được lưu lại cho người sử dụng không được ủy quyền (một phiên nên được bắt đầu); </li>
<li> Các hạn ngạch đĩa nên được chỉ định để tránh các cuộc tấn công DOS trên không gian đĩa; </li>
<li> Tất cả chức năng trên mục site cần được kiểm tra sau khi kích hoạt bộ nhớ cache HTML (ví dụ như blog ý kiến ​​sẽ không làm việc với blog biểu mẫu cũ,...); </li>
</ul>";
$MESS["cache_admin_note5"] = "Bộ nhớ cache HTML luôn được kích hoạt trong phiên bản này.";
$MESS["main_cache_files_continue"] = "Tiếp tục";
$MESS["main_cache_files_delete_errors"] = "Lỗi xóa: #value#";
$MESS["main_cache_files_deleted_count"] = "Xóa: #value#";
$MESS["main_cache_files_deleted_size"] = "Kích thước của các file đã xóa: #value#";
$MESS["main_cache_files_last_path"] = "Thư mục hiện tại: #value#";
$MESS["main_cache_files_scanned_count"] = "Xử lý: #value#";
$MESS["main_cache_files_scanned_size"] = "Kích thước của các tập tin xử lý: #value#";
$MESS["main_cache_files_start"] = "Bắt đầu";
$MESS["main_cache_files_stop"] = "Dừng";
$MESS["main_cache_finished"] = "Các tập tin bộ nhớ cache đã bị xóa.";
$MESS["main_cache_in_progress"] = "Xóa các tập tin bộ nhớ cache.";
$MESS["main_cache_managed"] = "Bộ nhớ cache được quản lý";
$MESS["main_cache_managed_const"] = "Hằng số BX_COMP_MANAGED_CACHE được xác định. Các bộ nhớ cache quản lý luôn được kích hoạt.";
$MESS["main_cache_managed_note"] = "<b>Các phụ thuộc cache</b> công nghệ cập nhật bộ nhớ cache mỗi lần thay đổi dữ liệu thời gian xảy ra. Nếu tính năng này được mở, bạn sẽ không cần phải cập nhật bộ nhớ cache thủ công khi cập nhật tin tức hoặc sản phẩm: truy cập trang web sẽ luôn luôn nhìn thấy cập nhật thông tin. 
<br><br>Nhận thêm thông tin về các công nghệ phụ thuộc Cache trang web Bitrix. 
<br><br><span style=\"color:grey\">Lưu ý: không phải tất cả thành phần có thể hỗ trợ tính năng này</span>
";
$MESS["main_cache_managed_off"] = "Các bộ nhớ cache quản lý bị vô hiệu hóa (không khuyến khích).";
$MESS["main_cache_managed_on"] = "Các bộ nhớ cache quản lý được kích hoạt.";
$MESS["main_cache_managed_saved"] = "Các thiết lập quản lý bộ nhớ cache đã được lưu.";
$MESS["main_cache_managed_sett"] = "Tham số bộ nhớ cache được quản lý";
$MESS["main_cache_managed_turn_off"] = "Vô hiệu hóa bộ nhớ cache được quản lý (không khuyến khích)";
$MESS["main_cache_managed_turn_on"] = "Kích hoạt bộ nhớ cache quản lý";
$MESS["main_cache_wrong_cache_path"] = "Đường dẫn tập tin bộ nhớ cache không hợp lệ.";
$MESS["main_cache_wrong_cache_type"] = "Loại bộ nhớ cache không hợp lệ.";
?>