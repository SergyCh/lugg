<?php

$migration = \Bitrix\Main\UpdateSystem\Migration::getInstance();

$migration->table('b_stafftrack_shift')->create(function (\Bitrix\Main\UpdateSystem\Migration\CreateTableBuilder $table) {
	$table->addId();
	$columns = $table->addColumn();
	$columns->int('USER_ID')->notNull();
	$columns->date('SHIFT_DATE')->notNull();
	$columns->datetime('DATE_CREATE')->notNull()->defaultCurrentTimestamp();
	$columns->tinyInt('STATUS')->notNull();
	$columns->text('LOCATION');
	$table->addIndex('ix_st_shift_user_id', ['USER_ID']);
	$table->addIndex('ix_st_shift_date', ['SHIFT_DATE']);
	$table->addIndex('ix_st_shift_status', ['STATUS']);
});

$migration->table('b_stafftrack_shift_geo')->create(function (\Bitrix\Main\UpdateSystem\Migration\CreateTableBuilder $table) {
	$table->addId();
	$columns = $table->addColumn();
	$columns->int('SHIFT_ID')->notNull();
	$columns->text('IMAGE_URL')->notNull();
	$columns->text('ADDRESS')->notNull();
	$table->addUniqueIndex('ux_st_shift_geo_shift_id', ['SHIFT_ID']);
});

$migration->table('b_stafftrack_shift_cancellation')->create(function (\Bitrix\Main\UpdateSystem\Migration\CreateTableBuilder $table) {
	$table->addId();
	$columns = $table->addColumn();
	$columns->int('SHIFT_ID')->notNull();
	$columns->text('REASON')->notNull();
	$columns->datetime('DATE_CANCEL')->notNull()->defaultCurrentTimestamp();
	$table->addUniqueIndex('ux_st_shift_cancellation_shift_id', ['SHIFT_ID']);
});

$migration->table('b_stafftrack_option')->create(function (\Bitrix\Main\UpdateSystem\Migration\CreateTableBuilder $table) {
	$table->addId();
	$columns = $table->addColumn();
	$columns->int('USER_ID')->notNull();
	$columns->varchar('NAME', 255)->notNull();
	$columns->varchar('VALUE', 255)->notNull();
	$table->addUniqueIndex('ux_st_option_user_id_name', ['USER_ID', 'NAME']);
});

$migration->table('b_stafftrack_counter')->create(function (\Bitrix\Main\UpdateSystem\Migration\CreateTableBuilder $table) {
	$table->addId();
	$columns = $table->addColumn();
	$columns->int('USER_ID')->notNull();
	$columns->tinyInt('MUTE_STATUS')->notNull()->default('0');
	$columns->datetime('MUTE_UNTIL')->notNull()->defaultCurrentTimestamp();
	$table->addUniqueIndex('ux_st_counter_user_id', ['USER_ID']);
});

$migration->table('b_stafftrack_handled_chat')->create(function (\Bitrix\Main\UpdateSystem\Migration\CreateTableBuilder $table) {
	$table->addId();
	$columns = $table->addColumn();
	$columns->int('CHAT_ID')->notNull();
	$table->addIndex('ix_st_handled_chat_chat', ['CHAT_ID']);
});

$migration->table('b_stafftrack_user_statistics_hash')->create(function (\Bitrix\Main\UpdateSystem\Migration\CreateTableBuilder $table) {
	$table->addId();
	$columns = $table->addColumn();
	$columns->int('USER_ID')->notNull();
	$columns->varchar('HASH', 64)->notNull();
	$table->addUniqueIndex('ix_st_user_statistics_hash_user_id', ['USER_ID']);
});

$migration->table('b_stafftrack_shift_message')->create(function (\Bitrix\Main\UpdateSystem\Migration\CreateTableBuilder $table) {
	$table->addId();
	$columns = $table->addColumn();
	$columns->int('SHIFT_ID')->notNull();
	$columns->int('MESSAGE_ID')->notNull();
	$table->addIndex('ix_st_shift_message_shift_id', ['SHIFT_ID']);
});

$migration->table('b_stafftrack_check_in')->create(function (\Bitrix\Main\UpdateSystem\Migration\CreateTableBuilder $table) {
	$columns = $table->addColumn();
	$columns->bigInt('ID')->notNull()->autoincrement();
	$columns->int('USER_ID')->notNull();
	$columns->datetime('DATE_CREATE')->notNull()->defaultCurrentTimestamp();
	$columns->int('ENTITY_TYPE')->notNull();
	$columns->text('LATITUDE');
	$columns->text('LONGITUDE');
	$columns->varchar('DESCRIPTION', 255);
	$columns->text('ADDRESS');
	$columns->text('MESSAGE_IDS');
	$columns->int('USER_TIMEZONE');
	$columns->text('FILE_IDS');
	$table->addPrimaryKey('ID');
	$table->addIndex('ix_st_check_in_user_date', ['USER_ID', 'DATE_CREATE']);
	$table->addIndex('ix_st_check_in_date_user', ['DATE_CREATE', 'USER_ID']);
	// ENTITY_TYPE is in neither index above, so a read of one type alone raises every row of the day
	// from the clustered index only to filter it out again. Two readers ask for exactly that: the team
	// map of a head, which draws the manual points of every subordinate (getAllUsersManualCheckInByPeriod,
	// getUserManualCheckInDatesByPeriod) - the heavier of the two, a whole day per person - and the daily
	// quota, which counts the automatic points of a local day.
	$table->addIndex('ix_st_check_in_user_type_date', ['USER_ID', 'ENTITY_TYPE', 'DATE_CREATE']);
});

$migration->table('b_stafftrack_address')->create(function (\Bitrix\Main\UpdateSystem\Migration\CreateTableBuilder $table) {
	$columns = $table->addColumn();
	$columns->varchar('GEOHASH_KEY', 64)->notNull();
	$columns->text('ADDRESS');
	$columns->tinyInt('STATUS')->notNull()->default('0');
	$columns->datetime('DATE_CREATE')->notNull()->defaultCurrentTimestamp();
	$columns->datetime('DATE_RESOLVE');
	$columns->datetime('LAST_USED')->notNull()->defaultCurrentTimestamp();
	$table->addPrimaryKey('GEOHASH_KEY');
	$table->addIndex('ix_st_addr_status', ['STATUS']);
	$table->addIndex('ix_st_addr_last_used', ['LAST_USED']);
});

$migration->table('b_stafftrack_address_queue')->create(function (\Bitrix\Main\UpdateSystem\Migration\CreateTableBuilder $table) {
	$columns = $table->addColumn();
	$columns->bigInt('CHECK_IN_ID')->notNull();
	$columns->int('VIEWER_ID')->notNull()->default('0');
	$columns->int('USER_ID')->notNull();
	// When the point was taken, in server time. A queued point outlives its own raw row - the aggregation
	// folds the day and deletes it - and from that moment the only copy of its coordinates is inside the
	// folded day of its author. This date is what names that day, and it is also what bounds the life of
	// the row: a point older than the lookup window can no longer be answered for by anybody.
	$columns->datetime('POINT_DATE')->notNull()->defaultCurrentTimestamp();
	$table->addPrimaryKeys(['CHECK_IN_ID', 'VIEWER_ID']);
});

$migration->table('b_stafftrack_check_in_by_day')->create(function (\Bitrix\Main\UpdateSystem\Migration\CreateTableBuilder $table) {
	$table->addId();
	$columns = $table->addColumn();
	$columns->int('USER_ID')->notNull();
	$columns->datetime('DATE_CREATE')->notNull()->defaultCurrentTimestamp();
	$columns->datetime('DATE_END')->notNull()->defaultCurrentTimestamp();
	$columns->longText('GEO_DATA');
	$columns->int('CNT')->default('0');
	$table->addIndex('ix_st_check_in_by_day_user_date', ['USER_ID', 'DATE_CREATE', 'DATE_END']);
	// The geo cleanup walks the window by DATE_END and has no owner to lean on.
	$table->addIndex('ix_st_check_in_by_day_date_end', ['DATE_END', 'ID']);
});

$migration->table('b_stafftrack_check_in_daily_stats')->create(function (\Bitrix\Main\UpdateSystem\Migration\CreateTableBuilder $table) {
	$table->addId();
	$columns = $table->addColumn();
	$columns->int('USER_ID')->notNull();
	$columns->date('LOCAL_DATE')->notNull();
	$columns->int('CNT')->notNull()->default('0');
	$columns->tinyInt('HAS_OPEN_ENTER')->notNull()->default('0');
	$columns->bigInt('LAST_CHECK_IN_ID')->notNull()->default('0');
	$columns->int('MANUAL_CNT');
	$table->addUniqueIndex('ux_st_check_in_daily_stats_user_date', ['USER_ID', 'LOCAL_DATE']);
});

$migration->table('b_stafftrack_office')->create(function (\Bitrix\Main\UpdateSystem\Migration\CreateTableBuilder $table) {
	$table->addId();
	$columns = $table->addColumn();
	$columns->varchar('TITLE', 255)->notNull();
	// Plain text on purpose: unlike a check-in point, an office has to be selectable by the frame of a map.
	$columns->double('LATITUDE')->notNull();
	$columns->double('LONGITUDE')->notNull();
	$columns->smallInt('GEO_RADIUS')->notNull();
	$columns->varchar('ADDRESS', 500);
	// Minutes from midnight, both ends optional.
	$columns->smallInt('WORK_TIME_FROM');
	$columns->smallInt('WORK_TIME_TO');
	$columns->int('CREATED_BY')->notNull();
	$columns->int('UPDATED_BY');
	$columns->datetime('DATE_CREATE')->notNull()->defaultCurrentTimestamp();
	$columns->datetime('DATE_UPDATE');
	$columns->int('SNAPSHOT_FILE_ID');
	$table->addIndex('ix_stafftrack_office_coords', ['LATITUDE', 'LONGITUDE']);
});

$migration->table('b_stafftrack_office_photo')->create(function (\Bitrix\Main\UpdateSystem\Migration\CreateTableBuilder $table) {
	$table->addId();
	$columns = $table->addColumn();
	$columns->int('OFFICE_ID')->notNull();
	$columns->int('FILE_ID')->notNull();
	$columns->int('SORT')->notNull();
	$columns->int('CREATED_BY')->notNull();
	$columns->datetime('DATE_CREATE')->notNull()->defaultCurrentTimestamp();
	$table->addIndex('ix_stafftrack_office_photo_office', ['OFFICE_ID']);
});

$migration->table('b_stafftrack_office_employee')->create(function (\Bitrix\Main\UpdateSystem\Migration\CreateTableBuilder $table) {
	$table->addId();
	$columns = $table->addColumn();
	$columns->int('OFFICE_ID')->notNull();
	$columns->int('USER_ID')->notNull();
	$columns->int('CREATED_BY')->notNull();
	$columns->datetime('DATE_CREATE')->notNull()->defaultCurrentTimestamp();
	// The working key: a page of the staff of an office, its count, and no second row per pair.
	$table->addUniqueIndex('ux_stafftrack_office_employee_office_user', ['OFFICE_ID', 'USER_ID']);
	// One office per employee. Dropping this key alone lifts the restriction; nothing else does.
	$table->addUniqueIndex('ux_stafftrack_office_employee_user', ['USER_ID']);
});

$migration->table('b_stafftrack_office_presence')->create(
	function (\Bitrix\Main\UpdateSystem\Migration\CreateTableBuilder $table) {
		$columns = $table->addColumn();
		// The employee is the key of the row. Two requests of the same person overlap, so the uniqueness
		// of "one person - one row" is held here, in the schema: a concurrent insert has to be refused.
		$columns->int('USER_ID')->notNull();
		// The office the confirmation below belongs to. A confirmation earned elsewhere is not counted here.
		// While IN_ZONE_DATE is NULL there is no confirmation yet, and this is merely the office of record.
		$columns->int('OFFICE_ID')->notNull();
		// When the employee was last inside the geo zone of OFFICE_ID; NULL until the first one.
		$columns->datetime('IN_ZONE_DATE');
		// When the employee last made himself heard at all, wherever that was.
		$columns->datetime('LAST_POINT_DATE')->notNull();
		$table->addPrimaryKey('USER_ID');
	}
);

$migration->table('b_stafftrack_office_access_request')->create(
	function (\Bitrix\Main\UpdateSystem\Migration\CreateTableBuilder $table) {
		$table->addId();
		$columns = $table->addColumn();
		$columns->int('OFFICE_ID')->notNull();
		$columns->int('USER_ID')->notNull();
		$columns->varchar('STATUS', 16)->notNull();
		// Grows with every repeated request of the pair, so a notification of an earlier one decides nothing.
		$columns->int('REVISION')->notNull()->default('1');
		// No default: the code writes the time of a request itself, and MySQL before 5.6.5 cannot default
		// a DATETIME to CURRENT_TIMESTAMP.
		$columns->datetime('REQUESTED_AT')->notNull();
		$columns->int('DECIDED_BY');
		$columns->datetime('DECIDED_AT');
		// One request per pair until the decision; also the key of the reads by the viewer.
		$table->addUniqueIndex('ux_stafftrack_office_access_request_user_office', ['USER_ID', 'OFFICE_ID']);
		// The removal of an office and an assignment to it.
		$table->addIndex('ix_stafftrack_office_access_request_office_status', ['OFFICE_ID', 'STATUS']);
	}
);
