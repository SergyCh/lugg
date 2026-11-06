<?php
// Поля, которые отдаёт активность «Информация о сотруднике» на портале заказчика (скопировано из BP-005).
return array (
  'USER_ACTIVE' => 
  array (
    'Name' => 'Активен',
    'Type' => 'bool',
  ),
  'USER_EMAIL' => 
  array (
    'Name' => 'E-mail',
    'Type' => 'string',
  ),
  'USER_WORK_PHONE' => 
  array (
    'Name' => 'Рабочий телефон',
    'Type' => 'string',
  ),
  'USER_PERSONAL_MOBILE' => 
  array (
    'Name' => 'Мобильный телефон',
    'Type' => 'string',
  ),
  'USER_UF_PHONE_INNER' => 
  array (
    'Name' => 'Внутренний телефон',
    'Type' => 'string',
  ),
  'USER_LOGIN' => 
  array (
    'Name' => ' Логин',
    'Type' => 'string',
  ),
  'USER_NAME' => 
  array (
    'Name' => 'Имя',
    'Type' => 'string',
  ),
  'USER_LAST_NAME' => 
  array (
    'Name' => 'Фамилия',
    'Type' => 'string',
  ),
  'USER_SECOND_NAME' => 
  array (
    'Name' => 'Отчество',
    'Type' => 'string',
  ),
  'USER_WORK_POSITION' => 
  array (
    'Name' => 'Должность',
    'Type' => 'string',
  ),
  'USER_PERSONAL_BIRTHDAY' => 
  array (
    'Name' => 'Дата рождения',
    'Type' => 'date',
  ),
  'USER_PERSONAL_WWW' => 
  array (
    'Name' => 'Сайт',
    'Type' => 'string',
  ),
  'USER_PERSONAL_CITY' => 
  array (
    'Name' => 'Город',
    'Type' => 'string',
  ),
  'USER_UF_DEPARTMENT' => 
  array (
    'Name' => 'Список ID подразделений сотрудника (устарело)',
    'Type' => 'int',
    'Multiple' => '1',
  ),
  'USER_UF_SKYPE' => 
  array (
    'Name' => 'Skype',
    'Type' => 'string',
  ),
  'USER_UF_TWITTER' => 
  array (
    'Name' => 'Twitter',
    'Type' => 'string',
  ),
  'USER_UF_FACEBOOK' => 
  array (
    'Name' => 'Facebook',
    'Type' => 'string',
  ),
  'USER_UF_LINKEDIN' => 
  array (
    'Name' => 'LinkedIn',
    'Type' => 'string',
  ),
  'USER_UF_XING' => 
  array (
    'Name' => 'Xing',
    'Type' => 'string',
  ),
  'USER_UF_WEB_SITES' => 
  array (
    'Name' => 'Другие сайты',
    'Type' => 'string',
  ),
  'IS_ABSENT' => 
  array (
    'Name' => 'Отсутствует (по графику отсутствий)',
    'Type' => 'bool',
  ),
  'TIMEMAN_STATUS' => 
  array (
    'Name' => 'Статус рабочего дня',
    'Type' => 'select',
    'Options' => 
    array (
      'EXPIRED' => 'Не закрыт',
      'OPENED' => 'Работает',
      'PAUSED' => 'Перерыв',
      'CLOSED' => 'Завершён',
    ),
  ),
  'UF_USR_1680495170582' => 
  array (
    'Name' => 'Рост*',
    'Type' => 'select',
    'Multiple' => '0',
    'Options' => 
    array (
      'daaae6a541168c267ed81f498bc62a07' => 'Размер одежды',
      'ecda57b2e740b607cab29b7f91f514d7' => 'Размер рук',
      'e5d49d9b1281217a5d2d746099c58dcd' => 'Размер головы',
      'dc82d1172215c4d5fb1753c9cbbc3f9d' => 'Размер обуви',
    ),
    'Settings' => 
    array (
      'ENUM' => 
      array (
        0 => 
        array (
          'ID' => '59',
          'USER_FIELD_ID' => '431',
          'VALUE' => 'Размер одежды',
          'DEF' => 'N',
          'SORT' => '0',
          'XML_ID' => 'daaae6a541168c267ed81f498bc62a07',
        ),
        1 => 
        array (
          'ID' => '60',
          'USER_FIELD_ID' => '431',
          'VALUE' => 'Размер рук',
          'DEF' => 'N',
          'SORT' => '100',
          'XML_ID' => 'ecda57b2e740b607cab29b7f91f514d7',
        ),
        2 => 
        array (
          'ID' => '61',
          'USER_FIELD_ID' => '431',
          'VALUE' => 'Размер головы',
          'DEF' => 'N',
          'SORT' => '200',
          'XML_ID' => 'e5d49d9b1281217a5d2d746099c58dcd',
        ),
        3 => 
        array (
          'ID' => '62',
          'USER_FIELD_ID' => '431',
          'VALUE' => 'Размер обуви',
          'DEF' => 'N',
          'SORT' => '300',
          'XML_ID' => 'dc82d1172215c4d5fb1753c9cbbc3f9d',
        ),
      ),
    ),
  ),
  'UF_USR_1680495326994' => 
  array (
    'Name' => 'Размер одежды*',
    'Type' => 'string',
    'Multiple' => '0',
  ),
  'UF_USR_1680495388381' => 
  array (
    'Name' => 'Рост*',
    'Type' => 'string',
    'Multiple' => '0',
  ),
  'UF_USR_1680495404624' => 
  array (
    'Name' => 'Размер рук*',
    'Type' => 'string',
    'Multiple' => '0',
  ),
  'UF_USR_1680495483390' => 
  array (
    'Name' => 'Размер головы*',
    'Type' => 'string',
    'Multiple' => '0',
  ),
  'UF_USR_1680673017997' => 
  array (
    'Name' => 'Рост*',
    'Type' => 'string',
    'Multiple' => '0',
  ),
  'UF_USR_1680678734033' => 
  array (
    'Name' => 'Рост',
    'Type' => 'string',
    'Multiple' => '0',
  ),
  'UF_USR_1680678764857' => 
  array (
    'Name' => 'Размер одежды',
    'Type' => 'string',
    'Multiple' => '0',
  ),
  'UF_USR_1680678822962' => 
  array (
    'Name' => 'Размер руки',
    'Type' => 'string',
    'Multiple' => '0',
  ),
  'UF_USR_1680678849513' => 
  array (
    'Name' => 'Размер головы',
    'Type' => 'string',
    'Multiple' => '0',
  ),
  'UF_USR_1680678885267' => 
  array (
    'Name' => 'Размер ноги',
    'Type' => 'string',
    'Multiple' => '0',
  ),
  'UF_USR_1724297619012' => 
  array (
    'Name' => 'Компания',
    'Type' => 'string',
    'Multiple' => '0',
  ),
  'UF_USR_1724297645283' => 
  array (
    'Name' => 'Компания',
    'Type' => 'string',
    'Multiple' => '0',
  ),
  'UF_USR_1724297671915' => 
  array (
    'Name' => 'Компания',
    'Type' => 'string',
    'Multiple' => '0',
  ),
  'UF_USR_1724297692157' => 
  array (
    'Name' => 'Компания',
    'Type' => 'string',
    'Multiple' => '0',
  ),
  'UF_USR_1739854491025' => 
  array (
    'Name' => 'Группа допуска по ЭБ',
    'Type' => 'select',
    'Multiple' => '0',
    'Options' => 
    array (
      'c9a93a5ecbcdacb282d1bf59629db291' => 'I',
      '38558dbb5befddc00c7510c0e7d1c2dc' => 'II',
      'e3917d3b8da4c4e1873c9ae467ec01f1' => 'III',
      'ed51abb22a2453e141f82b50afb8d9a6' => 'IV',
      'c936520e4cadaefbdf565ed5a0701295' => 'V',
    ),
    'Settings' => 
    array (
      'ENUM' => 
      array (
        0 => 
        array (
          'ID' => '104',
          'USER_FIELD_ID' => '902',
          'VALUE' => 'I',
          'DEF' => 'N',
          'SORT' => '0',
          'XML_ID' => 'c9a93a5ecbcdacb282d1bf59629db291',
        ),
        1 => 
        array (
          'ID' => '100',
          'USER_FIELD_ID' => '902',
          'VALUE' => 'II',
          'DEF' => 'N',
          'SORT' => '100',
          'XML_ID' => '38558dbb5befddc00c7510c0e7d1c2dc',
        ),
        2 => 
        array (
          'ID' => '101',
          'USER_FIELD_ID' => '902',
          'VALUE' => 'III',
          'DEF' => 'N',
          'SORT' => '200',
          'XML_ID' => 'e3917d3b8da4c4e1873c9ae467ec01f1',
        ),
        3 => 
        array (
          'ID' => '102',
          'USER_FIELD_ID' => '902',
          'VALUE' => 'IV',
          'DEF' => 'N',
          'SORT' => '300',
          'XML_ID' => 'ed51abb22a2453e141f82b50afb8d9a6',
        ),
        4 => 
        array (
          'ID' => '103',
          'USER_FIELD_ID' => '902',
          'VALUE' => 'V',
          'DEF' => 'N',
          'SORT' => '400',
          'XML_ID' => 'c936520e4cadaefbdf565ed5a0701295',
        ),
      ),
    ),
  ),
  'UF_USR_1739935462531' => 
  array (
    'Name' => 'Дата следующего экзамена по ЭБ:',
    'Type' => 'date',
    'Multiple' => '0',
  ),
  'UF_DEPARTMENT' => 
  array (
    'Name' => 'Список ID подразделений сотрудника (устарело)',
    'Type' => 'int',
    'Multiple' => '1',
  ),
  'UF_DEPARTMENT_PRINTABLE' => 
  array (
    'Name' => 'Список названий подразделений сотрудника (устарело)',
    'Type' => 'string',
    'Multiple' => '1',
  ),
  'UF_HEAD' => 
  array (
    'Name' => 'Руководитель',
    'Type' => 'user',
    'Multiple' => '1',
  ),
  'HR_NODE_IDS' => 
  array (
    'Name' => 'Список ID подразделений сотрудника',
    'Type' => 'int',
    'Multiple' => '1',
  ),
  'HR_NODE' => 
  array (
    'Name' => 'Список подразделений сотрудника',
    'Type' => 'user',
    'Multiple' => '1',
  ),
);
