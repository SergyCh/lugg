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
	$columns->varchar('GEOHASH_KEY', 64)->notNull();
	$columns->int('USER_ID')->notNull();
	$columns->datetime('DATE_CREATE')->notNull();
	$table->addPrimaryKeys(['CHECK_IN_ID', 'VIEWER_ID']);
	$table->addIndex('ix_st_addr_queue_geohash_key', ['GEOHASH_KEY']);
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
});

$migration->table('b_stafftrack_check_in_daily_stats')->create(function (\Bitrix\Main\UpdateSystem\Migration\CreateTableBuilder $table) {
	$table->addId();
	$columns = $table->addColumn();
	$columns->int('USER_ID')->notNull();
	$columns->date('LOCAL_DATE')->notNull();
	$columns->int('CNT')->notNull()->default('0');
	$columns->tinyInt('HAS_OPEN_ENTER')->notNull()->default('0');
	$columns->bigInt('LAST_CHECK_IN_ID')->notNull()->default('0');
	$table->addUniqueIndex('ux_st_check_in_daily_stats_user_date', ['USER_ID', 'LOCAL_DATE']);
});

