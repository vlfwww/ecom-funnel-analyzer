import fs from "fs";

const path = "_docx_work/extract/note-now/word/document.xml";
let xml = fs.readFileSync(path, "utf8");
const labels = [
  ". Адрес и пароль",
  ". Роль",
  ". Ошибка",
  ". Проверка пароля",
  ". Токен",
  ". Маршрут",
  ". Список",
  ". Карточка",
  ". Цена",
  ". Состав",
  ". Количество",
  ". Вход",
  ". Проверка",
  ". Транзакция",
  ". Отбор",
  ". Статус",
  ". Доступ",
  ". Поля",
  ". Сохранение",
  ". Сводка",
  ". Порог",
  ". События",
  ". Курсор",
  ". Скорость",
  ". Страница",
  ". Точки",
  ". Снимок",
  ". Агрегаты",
  ". Запасной режим",
  ". Каталог",
  ". Перечень",
  ". История",
  ". Покупатель",
  ". Поиск",
  ". Назначение",
  ". Регистрация",
  ". Пароль",
  ". Тема",
  ". Кабинет",
];
let n = 0;
for (const label of labels) {
  const from = `>${label}<`;
  const to = `>${label.slice(2)}<`;
  const parts = xml.split(from);
  n += parts.length - 1;
  xml = parts.join(to);
}
fs.writeFileSync(path, xml);
console.log("labels", n);
