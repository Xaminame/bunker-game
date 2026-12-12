const express = require('express');
const app = express();
const http = require('http').createServer(app);
const io = require('socket.io')(http, {
    pingTimeout: 60000,
    pingInterval: 25000
});
const path = require('path');

app.use(express.static(path.join(__dirname, 'public')));

const rooms = {};
const disconnectedPlayers = {};

const data = {
    professions: ["хирург", "терапевт", "медсестра", "стоматолог", "ветеринар", "фармацевт", "психолог", "учитель начальных классов", "инженер-электрик", "сантехник", "строитель", "сварщик", "электрик", "механик", "программист", "системный администратор", "агроном", "фермер", "повар", "пекарь", "биолог", "химик", "физик", "геолог", "метеоролог", "военный", "полицейский", "пожарный", "спасатель МЧС", "охотник", "рыбак", "лесник", "пилот", "водитель-дальнобойщик", "радиотехник", "архитектор", "юрист", "бухгалтер", "экономист", "менеджер по продажам", "маркетолог", "блогер", "журналист", "фотограф", "актёр", "музыкант", "художник", "писатель", "священник", "политик", "спортсмен", "тренер по фитнесу", "парикмахер", "визажист", "швея", "плотник", "библиотекарь", "археолог", "астроном", "дипломат", "бармен", "курьер", "студент", "пенсионер"],
    health: ["полностью здоров", "отличное здоровье, марафонец", "астма", "аллергия на пыль", "аллергия на орехи", "сахарный диабет", "близорукость, очки разбились", "гипертония", "бессонница", "хроническая усталость", "сломана рука", "больная спина", "плоскостопие", "мигрени", "слабый иммунитет, часто простужается", "глухота на одно ухо", "дальтонизм", "лишний вес", "анемия", "больное сердце", "варикоз", "гастрит", "лунатизм", "клаустрофобия в лёгкой форме", "повреждённое колено", "шум в ушах", "аллергия на кошек", "непереносимость лактозы", "плохая свёртываемость крови", "идеальное зрение", "беременность, третий месяц", "выздоравливает после гриппа", "сильный храп", "плохо переносит холод", "тремор рук", "отличная выносливость", "проблемы с памятью", "частые панические атаки", "растяжение лодыжки", "спортивная форма"],
    remissionDiseases: ["астма", "сахарный диабет", "гипертония", "бессонница", "мигрени", "гастрит", "больное сердце", "варикоз", "частые панические атаки"],
    hobbies: ["садоводство", "рыбалка", "охота", "вязание", "шитьё", "кулинария", "выпечка хлеба", "шахматы", "покер", "гитара", "пение", "танцы", "йога", "бег", "бокс", "скалолазание", "туризм с палатками", "рисование", "фотография", "чтение фантастики", "компьютерные игры", "настольные игры", "радиолюбительство", "ремонт техники", "столярное дело", "пчеловодство", "астрономия", "изучение языков", "стендап", "фокусы", "оригами", "выживание в дикой природе", "пешие походы", "стрельба из лука", "разведение кур", "сбор грибов", "медитация", "пирожки по бабушкиному рецепту", "моделирование", "коллекционирование монет", "ведение дневника", "кроссворды", "паркур", "дайвинг", "вышивка", "резьба по дереву", "игра на баяне", "гадание на картах", "прыжки с парашютом", "кулинарный блог"],
    facts: ["знает азбуку Морзе", "был чемпионом страны по шахматам", "отлично готовит из ничего", "умеет принимать роды", "служил в армии", "знает 5 языков", "выжил в авиакатастрофе", "проходил курсы первой помощи", "умеет чинить генераторы", "раньше сидел в тюрьме", "очень громко храпит", "всегда говорит правду", "отличный рассказчик", "не умеет плавать", "лунатик", "умеет шить одежду", "знает съедобные растения", "бывший депутат", "вегетарианец", "гипнотизёр-любитель", "жил год в тайге", "победитель телевизионной викторины", "умеет стрелять", "умеет водить грузовик", "бывший повар в армии", "обожает командовать", "не может жить без кофе", "плохо ладит с детьми", "отлично ладит с животными", "панически боится ответственности", "был на полярной станции", "знает, где ещё один бункер", "есть карта всех убежищ региона", "умеет варить мыло", "бывший вожатый", "пишет стихи", "помнит все анекдоты", "знаком с президентом", "имеет права пилота", "умеет делать сыр", "занимался альпинизмом", "очень брезгливый", "бывший сапёр", "умеет разводить огонь без спичек", "может не спать двое суток", "спасал людей на пожаре", "клептоман", "знает тайный код от двери бункера", "всю жизнь мечтал о бункере", "хорошо поёт колыбельные", "скрывает, что умеет управлять вертолётом", "имеет тайный запас золота", "был в секте свидетелей апокалипсиса", "в детстве упал в колодец и выжил", "имеет имплант с секретными данными", "был телохранителем политика", "умеет варить самогон из чего угодно", "обладает фотографической памятью", "был капитаном круизного лайнера", "знает все тайные ходы в городе", "имеет чёрную метку от мафии", "скрывает, что на самом деле не умеет читать", "выжил после укуса ядовитой змеи", "имеет вторую семью в другом городе", "был дегустатором ядов", "скрывает, что украл деньги из кассы", "имеет коллекцию редких семян", "умеет читать по губам", "скрывает, что боится собственного отражения", "имеет имплант для прослушки", "был смотрителем маяка", "умеет оказывать первую помощь животным", "скрывает, что является шпионом", "имеет татуировку с картой тайника", "был донором крови более 50 раз", "умеет взламывать сейфы", "имеет аллергию на собственную жену/мужа", "был каскадёром", "скрывает, что его смертельная болезнь — это просто разыгранная шутка", "верит в теорию плоской Земли"],
    phobias: ["агорафобия (боязнь открытого пространства)", "айлурофобия (боязнь кошек)", "акрофобия (боязнь высоты)", "арахнофобия (боязнь пауков)", "астенофобия (боязнь собственной слабости)", "аутофобия (боязнь одиночества)", "батофобия (боязнь глубины)", "бронтофобия (боязнь грома и молний)", "гемофобия (боязнь вида крови)", "геронтофобия (боязнь старости)", "гидрофобия (боязнь воды)", "глоссофобия (боязнь публичных выступлений)", "демодефобия (боязнь толпы)", "каинофобия (боязнь всего нового)", "кинофобия (боязнь собак)", "клаустрофобия (боязнь замкнутого пространства)", "коулрофобия (боязнь клоунов)", "ксенофобия (боязнь незнакомцев)", "мелофобия (боязнь музыки)", "мизофобия (боязнь микробов и грязи)", "мусофобия (боязнь мышей)", "некрофобия (боязнь мертвецов)", "никтофобия (боязнь темноты)", "номофобия (боязнь остаться без телефона)", "офидиофобия (боязнь змей)", "орнитофобия (боязнь птиц)", "педиофобия (боязнь кукол)", "пневматофобия (боязнь сквозняков)", "пирофобия (боязнь огня)", "рипофобия (боязнь грязи)", "седатофобия (боязнь тишины)", "социофобия (боязнь общества)", "талассофобия (боязнь моря)", "трипанофобия (боязнь уколов)", "трискаидекафобия (боязнь числа 13)", "фасмофобия (боязнь привидений)", "фобофобия (боязнь страха)", "фобий нет", "хронофобия (боязнь времени)", "цибофобия (боязнь испортить еду)", "эйсоптрофобия (боязнь зеркал)", "энтомофобия (боязнь насекомых)", "ятрофобия (боязнь врачей)"],
    items: ["аптечка первой помощи", "ящик консервов", "мешок картошки", "семена овощей", "ящик семян пшеницы", "набор инструментов", "топор", "бензопила", "охотничье ружьё с 10 патронами", "охотничий нож", "рыболовные снасти", "палатка на 2 человек", "спальный мешок", "гитара", "ноутбук с фильмами", "игровая приставка", "солнечная батарея", "рация", "фонарик с запасом батареек", "противогаз", "ящик чистой воды (10л)", "кофемашина", "кошка в переноске", "собака", "улей с пчёлами", "настольная игра", "колода карт", "книга рецептов", "энциклопедия выживания", "учебник медицины", "швейный набор", "набор для вышивания", "тёплая одежда", "термос с чаем", "сладости на месяц", "мыло и шампунь", "зубные щётки на всех", "фотоальбом семьи", "пачка книг", "велосипед", "пачка антибиотиков", "запас инсулина (на 1 месяц)", "карта местности", "компас", "бинокль", "мангал", "рулон скотча", "чемодан денег", "золотые украшения", "пустой рюкзак", "гантели", "моток прочной верёвки (50м)", "складной нож-мультитул", "фляга с чистым спиртом", "пачка соли и сахара", "спички в водонепроницаемом чехле", "котелок для кипячения воды", "бронежилет (б/у)", "мешок с сухарями", "лопата", "верёвочная лестница", "маскировочный костюм", "набор для выживания в лесу", "кусок мыла и мочалка", "зеркальце для подачи сигналов", "набор рыболовных сетей", "портативный фильтр для воды", "канистра с бензином (5л)", "старый смартфон с оффлайн-картами", "свиток с заклинаниями (шуточный)"],
    bunkerFeatures: ["Оружейный склад", "Герметичный изолятор", "Медицинский склад", "Образовательный комплекс", "Мастерская с инструментами", "Бар", "Кинотеатр", "Прачечная", "Склад электроники", "Спортивный зал", "Гидропонная ферма", "Химическая лаборатория", "Гараж с 4 мотоциклами и запасом топлива", "Комната с шахтёрским оборудованием", "Роботизированный хирургический кабинет", "Массажная", "Комната для медитации", "Секс-комната для множества фетишей", "Комната видеонаблюдения", "Бассейн с искусственным солнцем", "Библиотека аниме", "Компьютерный клуб", "Архив всего интернета начиная с 2015 года", "Проход в секретные тоннели под городом", "3D-фабрика для печати чего угодно", "ИИ-серверная с ограниченным доступом", "Склад дронов-разведчиков", "Подземная церковь", "VR-симулятор на 4 человека", "Роботизированная кухня", "Столярная мастерская", "Кузнечная мастерская", "Автономная пивоварня", "Авто-синтезатор лекарств от всех болезней", "Купол искусственного звёздного неба", "Зал для боевых искусств", "Музыкальная студия", "Мини-ферма насекомых для еды", "Радиостанция", "Центр управления турелями над бункером", "Камера криоконсервации людей", "Универсальная ремонтная станция", "Склад спасательного оборудования", "Гараж с вездеходом-амфибией", "Роботизированная стоматология", "Пост переливания крови"],
    catastrophes: [
        { name: "Летальный вирус", desc: "Летальный вирус стремительно охватывает континенты, число смертей перевалило за миллионы. Системы здравоохранения на грани коллапса.", time: "3-14 лет", special: ["Картотека секретных военных архивных документов", "Тюрьма", "Зал совещаний с картой подземных тоннелей"] },
        { name: "За день до ядерной войны", desc: "Мир застыл на грани катастрофы: ядерная угроза стала реальной. Военные системы приведены в высшую степень боевой готовности.", time: "15-49 лет", special: [] },
        { name: "Заражение мирового океана", desc: "Утечка экспериментальных вирусов угрожает всей экосистеме планеты.", time: "3-14 лет", special: ["Скважина к подземным водам", "Биолаборатория"] },
        { name: "Зомби-вирус", desc: "Неизвестный вирус превращает людей в бездушных хищников.", time: "3-14 лет", special: ["Биолаборатория"] },
        { name: "Климатическая катастрофа", desc: "Глобальное изменение климата разрушает мир.", time: "15-49 лет", special: ["Система терраформирования", "Скважина к подземным водам"] },
        { name: "Гражданская война", desc: "Общество раскололось, массовые беспорядки охватили страну.", time: "60 дней - 1 год", special: ["Комната наблюдения за поверхностью", "Скважина к подземным водам"] },
        { name: "Террористическая атака", desc: "Серия террористических атак превращает город в зону боевых действий.", time: "60 дней - 1 год", special: ["Комната наблюдения за поверхностью", "Комната с бронежилетами", "Безопасный замаскированный запасной выход"] },
        { name: "Атака инопланетного корабля", desc: "Массовая истерия после публикации засекреченных записей.", time: "60 дней - 1 год", special: ["Мед-комплекс с препаратами от радиации"] },
        { name: "Корпорация контролирует сознание", desc: "Глобальная корпорация разработала технологию массового контроля сознания.", time: "60 дней - 1 год", special: ["Комната с запасом шапок из фольги", "Система защиты от внешних сигналов"] },
        { name: "Инопланетный геноцид", desc: "Инопланетные захватчики уничтожили большую часть населения.", time: "15-49 лет", special: ["Комната с генетическими образцами", "Комната для передачи сигналов в космос"] },
        { name: "Потеря атмосферы", desc: "Часть атмосферы утрачена после серии геомагнитных бурь.", time: "50-199 лет", special: ["Дополнительный зал терраформирования", "Хранилище семян", "Станция мониторинга космических угроз", "Комната со скафандрами"] },
        { name: "Пробуждение вулканов", desc: "Десятки крупных вулканов пробудились, выбрасывая тонны пепла.", time: "15-49 лет", special: ["Геотермальная станция", "Лаборатория с сейсмографом"] },
        { name: "Цунами", desc: "Серия подводных землетрясений вызовет волны высотой до 50 метров.", time: "15-49 лет", special: ["Лаборатория с сейсмографом", "Станция очистки солёной воды"] },
        { name: "Глобальное потепление", desc: "Средняя температура достигает 40°C.", time: "15-49 лет", special: ["Комната с испарителем для добычи воды"] },
        { name: "Ядерная зима", desc: "Полномасштабная ядерная война. На поверхности вечная мерзлота ниже -50°C.", time: "15-49 лет", special: ["Склад костюмов радиозащиты"] },
        { name: "Зачистка планеты от людей", desc: "ИИ пришёл к выводу, что люди — главная угроза.", time: "15-49 лет", special: ["Пульт дистанционного управления дронами", "Склад аналоговой техники"] },
        { name: "Нападение призраков", desc: "Из гробниц высвободились души, полные ненависти.", time: "1-3 года", special: ["Архив древних рукописей", "Рунический алтарь"] },
        { name: "Нападение разумных обезьян", desc: "Генетически модифицированные обезьяны сбежали из лабораторий.", time: "1-3 года", special: ["Склад нелетальных транквилизаторов"] },
        { name: "Взлом военных систем", desc: "Хакеры получили доступ к межконтинентальным ракетам.", time: "3-14 лет", special: ["Центр аналоговой связи"] },
        { name: "Корпоративная война", desc: "Технологии стали оружием. Спутники падают с орбиты.", time: "3-14 лет", special: ["Центр аналоговой связи", "Серверная"] },
        { name: "Неконтролируемые нанороботы", desc: "Рой нанороботов вышел из-под контроля.", time: "50-199 лет", special: ["Лаборатория с криокамерой", "Зона с магнитными ловушками", "Склад наноботов", "Архив чертежей", "Комната с электромагнитом", "Тайник с кислотными гранатами"] },
        { name: "Разлом пространства-времени", desc: "Эксперимент провалился, создав зоны хаоса.", time: "50-199 лет", special: ["Лаборатория квантовой стабилизации", "Музей аномальных объектов", "Кабинет для анализа двойников", "Камера для изоляции двойников", "Комната с картой тихих зон"] },
        { name: "Сверхэволюция экосистемы", desc: "Генно-модифицированные растения мутировали в хищные организмы.", time: "15-49 лет", special: ["Лаборатория с антидотом", "Склад огнемётов", "Теплица с гибридными растениями", "Хранилище гербицидов"] },
        { name: "Цифровой захват разума", desc: "Мозговой имплант эволюционировал в вирус.", time: "3-14 лет", special: ["Серверная с антивирусом", "Комната с фольгированными стенами", "Склад ретро-гаджетов", "Лаборатория мозговых волн", "Тайник с гранатами", "Архив аналоговых книг"] },
        { name: "Разрушение Луны", desc: "Часть Луны разрушена, метеоритные дожди стали обычным явлением.", time: "3-14 лет", special: ["Обсерватория с телескопом", "Склад противорадиационной брони", "Карта зон риска", "Лаборатория анализа обломков"] },
        { name: "Солнечный супер-шторм", desc: "Мощнейшая солнечная вспышка вывела из строя 90% электроники.", time: "3-14 лет", special: ["Столярная мастерская", "Склад механических часов", "Ручной генератор", "Комната с костюмами защиты", "Цистерна с керосином", "Гончарная мастерская"] },
        { name: "Загадочные миражи", desc: "По планете возникают шрамы — миражи с пугающим видом.", time: "3-14 лет", special: ["Архив зарисованных миражей", "Комната с зеркалами", "Дневник пропавших", "Коллекция артефактов"] },
        { name: "Великий нефтяной кризис", desc: "Мировые запасы нефти исчерпаны на 90%.", time: "1-3 года", special: ["Склад аварийных генераторов", "Карта альтернативных источников", "Мастерская по переоборудованию", "Био-генератор", "Геотермальная электростанция"] },
        { name: "Колодец в преисподнюю", desc: "Бурение сверхглубокой скважины завершилось катастрофой.", time: "3-14 лет", special: ["Акустическая лаборатория", "Сейсмический датчик", "Клетка с существом", "Лифт, ведущий под землю"] },
        { name: "Нулевая полярность", desc: "Планета перестала генерировать электромагнитное поле.", time: "15-49 лет", special: [] }
    ],
    actionCards: [
        { id: "regen_health", name: "🔄 Новое здоровье", type: "self", target: "health" },
        { id: "regen_catastrophe", name: "🌍 Новая катастрофа", type: "global", target: "catastrophe" },
        { id: "steal_health", name: "💉 Украсть здоровье", type: "other", target: "health" },
        { id: "reveal_any", name: "👁️ Раскрыть характеристику", type: "other", target: "reveal" },
        { id: "regen_bunker", name: "🏚️ Перегенерировать бункер", type: "global", target: "bunker" },
        { id: "steal_hobby", name: "🎨 Украсть хобби", type: "other", target: "hobby" },
        { id: "regen_my_hobby", name: "🔄 Новое хобби", type: "self", target: "hobby" },
        { id: "regen_all_hobby", name: "🔄 Всем новые хобби", type: "global", target: "all_hobby" },
        { id: "regen_all_prof", name: "🔄 Всем новые профессии", type: "global", target: "all_prof" },
        { id: "swap_items", name: "🎒 Обменяться багажом", type: "other", target: "swap_items" },
        { id: "regen_my_health", name: "🔄 Новое здоровье", type: "self", target: "health" },
        { id: "add_slot", name: "➕ +1 слот в бункере", type: "global", target: "add_slot" },
        { id: "remove_slot", name: "➖ -1 слот в бункере", type: "global", target: "remove_slot" },
        { id: "regen_my_prof", name: "🔄 Новая профессия", type: "self", target: "profession" },
        { id: "shield", name: "🛡️ Защита от выбывания", type: "self", target: "shield" },
        { id: "add_item", name: "🎒 +1 предмет", type: "self", target: "add_item" },
        { id: "cancel_all_votes", name: "❌ Аннулировать все голоса", type: "self", target: "cancel_votes_all" },
        { id: "change_my_prof", name: "🔄 Сменить профессию", type: "self", target: "profession" },
        { id: "change_my_item", name: "🔄 Новый багаж", type: "self", target: "item" },
        { id: "cancel_one_vote", name: "❌ Аннулировать 1 голос", type: "self", target: "cancel_vote_one" },
        { id: "heal_other", name: "💊 Вылечить игрока", type: "other", target: "heal" },
        { id: "change_all_health", name: "🔄 Всем новое здоровье", type: "global", target: "all_health" },
        { id: "heal_self", name: "💊 Вылечить себя", type: "self", target: "heal_self" },
        { id: "cure_phobia", name: "😌 Вылечить фобию", type: "self", target: "cure_phobia" },
        { id: "swap_phobia", name: "😱 Обменяться фобией", type: "other", target: "swap_phobia" },
        { id: "swap_fact", name: "🤫 Новая карта факта", type: "self", target: "fact" },
        { id: "rotate_prof", name: "🔄 Профессии по кругу", type: "global", target: "rotate_prof" },
        { id: "swap_childfree", name: "👶 Обменяться чайлдфри", type: "other", target: "swap_childfree" },
        { id: "change_childfree", name: "👶 Сменить чайлдфри", type: "other", target: "change_childfree" },
        { id: "annul_prof", name: "❌ Аннулировать все профессии", type: "global", target: "annul_prof" },
        { id: "bunker_lake", name: "🏞️ Бункер у озера", type: "global", target: "add_feature", value: "Пресное озеро рядом" },
        { id: "bunker_forest", name: "🌲 Бункер в лесу", type: "global", target: "add_feature", value: "Лес вокруг бункера" },
        { id: "weapon_warehouse", name: "🔫 Склад оружия рядом", type: "global", target: "add_feature", value: "Склад с оружием рядом" },
        { id: "bunker_wine", name: "🍷 Погреб с вином", type: "global", target: "add_feature", value: "Погреб с вином в 20 метрах" },
        { id: "regen_any_my", name: "🔄 Перегенерировать любую", type: "self", target: "any" },
        { id: "regen_all_childfree", name: "👶 Всем новое чайлдфри", type: "global", target: "all_childfree" },
        { id: "enemy_before", name: "⚔️ Враг (до вас)", type: "self", target: "enemy_before" },
        { id: "enemy_after", name: "⚔️ Враг (после вас)", type: "self", target: "enemy_after" },
        { id: "friend_before", name: "🤝 Друг (до вас)", type: "self", target: "friend_before" },
        { id: "friend_after", name: "🤝 Друг (после вас)", type: "self", target: "friend_after" }
    ]
};

const rnd = arr => arr[Math.floor(Math.random() * arr.length)];
const rndInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
const genCode = () => Math.floor(1000 + Math.random() * 9000).toString();
const genPlayerId = () => Math.random().toString(36).substring(2, 10) + Date.now().toString(36);

function generateHealth() {
    const disease = rnd(data.health);
    const severity = rnd([10, 30, 50, 70, 100]);
    const canRemission = data.remissionDiseases.includes(disease);
    const inRemission = canRemission && Math.random() < 0.3;
    const childfree = Math.random() < 0.5 ? "чайлдфри" : "не чайлдфри";
    const healthyOnes = ["полностью здоров", "отличное здоровье, марафонец", "идеальное зрение", "отличная выносливость", "спортивная форма", "выздоравливает после гриппа"];
    let healthText = disease;
    if (!healthyOnes.includes(disease)) {
        healthText = inRemission ? `${disease} в ремиссии (${severity}%)` : `${disease} (${severity}%)`;
    }
    return `${healthText}, ${childfree}`;
}

function generateGender() {
    const r = Math.random();
    if (r < 0.03) return "Андроид 🤖";
    if (r < 0.515) return "Мужской";
    return "Женский";
}

function generateCard(usedProfessions) {
    const gender = generateGender();
    const age = rndInt(18, 90);
    let profession;
    const available = data.professions.filter(p => !usedProfessions.includes(p));
    if (available.length === 0) profession = rnd(data.professions);
    else profession = rnd(available);
    const profExp = rndInt(0, Math.max(0, age - 18));
    const hobby = rnd(data.hobbies);
    const hobbyExp = rndInt(0, Math.min(80, Math.max(0, age - 7)));
    return {
        gender, age, profession, profExp,
        health: generateHealth(),
        hobby, hobbyExp,
        fact: rnd(data.facts),
        phobia: rnd(data.phobias),
        item: rnd(data.items),
        revealed: { gender_age: false, profession: false, health: false, hobby: false, fact: false, phobia: false, item: false }
    };
}

function generateActionCards() {
    const cards = [];
    const available = [...data.actionCards];
    for (let i = 0; i < 2 && available.length > 0; i++) {
        const idx = Math.floor(Math.random() * available.length);
        cards.push(available.splice(idx, 1)[0]);
    }
    return cards;
}

function generateBunker(catastrophe) {
    const count = rndInt(2, 7);
    const features = [];
    const pool = [...data.bunkerFeatures];
    for (let i = 0; i < count && pool.length > 0; i++) {
        const idx = Math.floor(Math.random() * pool.length);
        features.push(pool.splice(idx, 1)[0]);
    }
    if (catastrophe.special && catastrophe.special.length > 0) {
        features.push(...catastrophe.special);
    }
    return features;
}

function getPublicCard(card) {
    if (!card) return null;
    return {
        gender: card.revealed.gender_age ? card.gender : null,
        age: card.revealed.gender_age ? card.age : null,
        profExp: card.revealed.gender_age ? card.profExp : null,
        hobbyExp: card.revealed.gender_age ? card.hobbyExp : null,
        profession: card.revealed.profession ? card.profession : null,
        health: card.revealed.health ? card.health : null,
        hobby: card.revealed.hobby ? card.hobby : null,
        fact: card.revealed.fact ? card.fact : null,
        phobia: card.revealed.phobia ? card.phobia : null,
        item: card.revealed.item ? card.item : null
    };
}

function broadcastPlayersState(room) {
    const players = Object.values(room.players).map(p => ({
        id: p.id, name: p.name, isHost: p.isHost,
        isAlive: p.card !== null,
        publicCard: p.card ? getPublicCard(p.card) : null
    }));
    io.to(room.code).emit('players-state', players);
}

function getAlivePlayers(room) {
    return Object.values(room.players).filter(p => p.card !== null);
}

function findPlayerByPlayerId(room, playerId) {
    return Object.values(room.players).find(p => p.playerId === playerId);
}

function startRevealPhase(room) {
    room.phase = 'reveal';
    room.currentPlayerTurn = 0;
    const alive = getAlivePlayers(room);
    if (alive.length === 0) return;
    broadcastPlayersState(room);
    io.to(room.code).emit('phase-change', {
        phase: 'reveal', round: room.round,
        currentPlayerId: alive[0].id,
        currentPlayerName: alive[0].name
    });
}

function startVotePhase(room) {
    room.phase = 'vote';
    const alive = getAlivePlayers(room);
    alive.forEach(p => p.votedFor = null);
    broadcastPlayersState(room);
    io.to(room.code).emit('phase-change', {
        phase: 'vote', round: room.round,
        players: alive.map(p => ({ id: p.id, name: p.name }))
    });
}

function resolveVotes(room) {
    const alive = getAlivePlayers(room);
    const votes = {};
    alive.forEach(p => {
        if (p.votedFor) {
            const target = room.players[p.votedFor];
            if (target && !target.shield) {
                votes[p.votedFor] = (votes[p.votedFor] || 0) + 1;
            }
        }
    });
    let maxVotes = 0, kickedId = null;
    for (const [id, count] of Object.entries(votes)) {
        if (count > maxVotes) { maxVotes = count; kickedId = id; }
    }
    if (kickedId) {
        const kickedPlayer = room.players[kickedId];
        kickedPlayer.card = null;
        io.to(room.code).emit('player-kicked', {
            name: kickedPlayer.name,
            remaining: getAlivePlayers(room).length
        });
        broadcastPlayersState(room);
        alive.forEach(p => p.shield = false);
        const stillAlive = getAlivePlayers(room);
        if (stillAlive.length <= room.target) {
            setTimeout(() => endGame(room, stillAlive), 3000);
        } else {
            room.round++;
            setTimeout(() => startRevealPhase(room), 4000);
        }
    }
}

function endGame(room, winners) {
    room.phase = 'end';
    io.to(room.code).emit('game-end', {
        winners: winners.map(p => ({ id: p.id, name: p.name }))
    });
}

function executeActionCard(room, player, card, targetId, extra) {
    const target = targetId ? room.players[targetId] : null;
    switch (card.target) {
        case 'health':
            player.card.health = generateHealth();
            break;
        case 'catastrophe':
            room.catastrophe = rnd(data.catastrophes);
            room.bunker = generateBunker(room.catastrophe);
            io.to(room.code).emit('catastrophe-changed', {
                catastrophe: { name: room.catastrophe.name, desc: room.catastrophe.desc },
                time: room.catastrophe.time,
                bunker: room.bunker
            });
            break;
        case 'hobby':
            if (target) {
                target.card.hobby = player.card.hobby;
                target.card.hobbyExp = player.card.hobbyExp;
                player.card.hobby = rnd(data.hobbies);
                player.card.hobbyExp = rndInt(0, Math.min(80, Math.max(0, player.card.age - 7)));
            }
            break;
        case 'profession':
            const usedProf = Object.values(room.players).filter(p => p.card && p.id !== player.id).map(p => p.card.profession);
            const available = data.professions.filter(p => !usedProf.includes(p));
            player.card.profession = available.length > 0 ? rnd(available) : rnd(data.professions);
            player.card.profExp = rndInt(0, Math.max(0, player.card.age - 18));
            break;
        case 'item':
            player.card.item = rnd(data.items);
            break;
        case 'fact':
            player.card.fact = rnd(data.facts);
            break;
        case 'shield':
            player.shield = true;
            break;
        case 'add_item':
            player.card.item = player.card.item + " + " + rnd(data.items);
            break;
        case 'heal_self':
            const cf1 = player.card.health.includes('чайлдфри') ? 'чайлдфри' : 'не чайлдфри';
            player.card.health = `полностью здоров, ${cf1}`;
            break;
        case 'heal':
            if (target) {
                const cf2 = target.card.health.includes('чайлдфри') ? 'чайлдфри' : 'не чайлдфри';
                target.card.health = `полностью здоров, ${cf2}`;
            }
            break;
        case 'cure_phobia':
            player.card.phobia = "фобий нет";
            break;
        case 'reveal':
            if (target && extra && target.card.revealed[extra] !== undefined) {
                target.card.revealed[extra] = true;
                broadcastPlayersState(room);
            }
            break;
        case 'add_slot':
            room.target++;
            io.to(room.code).emit('target-changed', room.target);
            break;
        case 'remove_slot':
            if (room.target > 1) { room.target--; io.to(room.code).emit('target-changed', room.target); }
            break;
        case 'add_feature':
            room.extraFeatures = room.extraFeatures || [];
            room.extraFeatures.push(card.value);
            io.to(room.code).emit('feature-added', card.value);
            break;
        case 'all_hobby':
            Object.values(room.players).forEach(p => {
                if (p.card) {
                    p.card.hobby = rnd(data.hobbies);
                    p.card.hobbyExp = rndInt(0, Math.min(80, Math.max(0, p.card.age - 7)));
                }
            });
            break;
        case 'all_prof':
            const allUsed = [];
            Object.values(room.players).forEach(p => {
                if (p.card) {
                    const avail = data.professions.filter(pr => !allUsed.includes(pr));
                    p.card.profession = avail.length > 0 ? rnd(avail) : rnd(data.professions);
                    allUsed.push(p.card.profession);
                    p.card.profExp = rndInt(0, Math.max(0, p.card.age - 18));
                }
            });
            break;
        case 'all_health':
            Object.values(room.players).forEach(p => { if (p.card) p.card.health = generateHealth(); });
            break;
        case 'all_childfree':
            Object.values(room.players).forEach(p => {
                if (p.card) {
                    const parts = p.card.health.split(', ');
                    parts[1] = Math.random() < 0.5 ? "чайлдфри" : "не чайлдфри";
                    p.card.health = parts.join(', ');
                }
            });
            break;
        case 'rotate_prof':
            const aliveP = Object.values(room.players).filter(p => p.card !== null);
            if (aliveP.length > 1) {
                const firstProf = aliveP[0].card.profession;
                const firstExp = aliveP[0].card.profExp;
                for (let i = 0; i < aliveP.length - 1; i++) {
                    aliveP[i].card.profession = aliveP[i + 1].card.profession;
                    aliveP[i].card.profExp = aliveP[i + 1].card.profExp;
                }
                aliveP[aliveP.length - 1].card.profession = firstProf;
                aliveP[aliveP.length - 1].card.profExp = firstExp;
            }
            break;
        case 'swap_items':
            if (target) {
                const temp = player.card.item;
                player.card.item = target.card.item;
                target.card.item = temp;
            }
            break;
        case 'swap_phobia':
            if (target) {
                const temp = player.card.phobia;
                player.card.phobia = target.card.phobia;
                target.card.phobia = temp;
            }
            break;
        case 'swap_childfree':
            if (target) {
                const p1 = player.card.health.split(', ');
                const p2 = target.card.health.split(', ');
                const temp = p1[1];
                p1[1] = p2[1];
                p2[1] = temp;
                player.card.health = p1.join(', ');
                target.card.health = p2.join(', ');
            }
            break;
        case 'change_childfree':
            if (target) {
                const parts = target.card.health.split(', ');
                parts[1] = parts[1] === "чайлдфри" ? "не чайлдфри" : "чайлдфри";
                target.card.health = parts.join(', ');
            }
            break;
        case 'cancel_votes_all':
            Object.values(room.players).forEach(p => { if (p.votedFor === player.id) p.votedFor = null; });
            break;
        case 'cancel_vote_one':
            for (const p of Object.values(room.players)) {
                if (p.votedFor === player.id) { p.votedFor = null; break; }
            }
            break;
        case 'annul_prof':
            Object.values(room.players).forEach(p => { if (p.card) { p.card.profession = "без профессии"; p.card.profExp = 0; } });
            break;
        case 'enemy_before':
        case 'enemy_after':
        case 'friend_before':
        case 'friend_after':
            const others = getAlivePlayers(room).filter(p => p.id !== player.id);
            if (others.length > 0) {
                const chosen = rnd(others);
                const type = card.target.includes('before') ? 'before' : 'after';
                if (card.target.startsWith('enemy')) {
                    player.enemy = { id: chosen.id, name: chosen.name, type };
                } else {
                    player.friend = { id: chosen.id, name: chosen.name, type };
                }
                io.to(player.id).emit('enemy-friend-update', { enemy: player.enemy, friend: player.friend });
            }
            break;
    }
}

io.on('connection', (socket) => {
    console.log('✅ Подключился:', socket.id);

    socket.on('create-room', (name, cb) => {
        const code = genCode();
        const target = rndInt(3, 5);
        const playerId = genPlayerId();
        rooms[code] = {
            code, hostId: socket.id,
            players: { [socket.id]: { id: socket.id, name, isHost: true, card: null, votedFor: null, actionCards: [], shield: false, enemy: null, friend: null, playerId } },
            phase: 'lobby', catastrophe: null, bunker: [], target,
            round: 0, currentPlayerTurn: 0, usedProfessions: [], extraFeatures: []
        };
        socket.join(code);
        socket.data.roomCode = code;
        socket.data.playerId = playerId;
        cb({ code, playerId });
        broadcastPlayersState(rooms[code]);
    });

    socket.on('join-room', ({ code, name, playerId }, cb) => {
        const room = rooms[code];
        if (!room) return cb({ error: 'Комната не найдена' });
        
        const existingPlayer = findPlayerByPlayerId(room, playerId);
        
        if (existingPlayer && existingPlayer.disconnected) {
            delete room.players[existingPlayer.id];
            existingPlayer.id = socket.id;
            existingPlayer.disconnected = false;
            room.players[socket.id] = existingPlayer;
            socket.join(code);
            socket.data.roomCode = code;
            socket.data.playerId = playerId;
            
            io.to(socket.id).emit('session-restored', {
                card: existingPlayer.card,
                actionCards: existingPlayer.actionCards,
                enemy: existingPlayer.enemy,
                friend: existingPlayer.friend
            });
            
            broadcastPlayersState(room);
            cb({ ok: true, restored: true });
            console.log(`🔄 Сессия восстановлена для ${name}`);
            return;
        }
        
        if (room.phase !== 'lobby') return cb({ error: 'Игра уже началась' });
        
        const newPlayerId = playerId || genPlayerId();
        room.players[socket.id] = {
            id: socket.id, name, isHost: false, card: null, votedFor: null,
            actionCards: [], shield: false, enemy: null, friend: null, playerId: newPlayerId
        };
        socket.join(code);
        socket.data.roomCode = code;
        socket.data.playerId = newPlayerId;
        cb({ ok: true, playerId: newPlayerId, restored: false });
        broadcastPlayersState(room);
    });

    socket.on('start-game', () => {
        const code = socket.data.roomCode;
        const room = rooms[code];
        if (!room || room.hostId !== socket.id) return;
        const players = Object.values(room.players);
        if (players.length < 3) { io.to(socket.id).emit('error', 'Нужно минимум 3 игрока'); return; }
        
        room.catastrophe = rnd(data.catastrophes);
        room.bunker = generateBunker(room.catastrophe);
        room.phase = 'cards';
        room.round = 1;
        room.usedProfessions = [];
        room.extraFeatures = [];
        
        players.forEach(p => {
            p.card = generateCard(room.usedProfessions);
            room.usedProfessions.push(p.card.profession);
            p.votedFor = null;
            p.actionCards = generateActionCards();
            p.shield = false;
            p.enemy = null;
            p.friend = null;
            p.disconnected = false;
        });
        
        players.forEach(p => {
            io.to(p.id).emit('your-card', {
                card: p.card, actionCards: p.actionCards,
                enemy: p.enemy, friend: p.friend
            });
        });
        
        io.to(code).emit('game-started', {
            catastrophe: { name: room.catastrophe.name, desc: room.catastrophe.desc },
            time: room.catastrophe.time,
            bunker: room.bunker,
            target: room.target
        });
        
        setTimeout(() => { if (room.phase === 'cards') startRevealPhase(room); }, 15000);
    });

    socket.on('reveal-characteristic', (charKey) => {
        const code = socket.data.roomCode;
        const room = rooms[code];
        if (!room || room.phase !== 'reveal') return;
        const alive = getAlivePlayers(room);
        const currentPlayer = alive[room.currentPlayerTurn];
        if (!currentPlayer || currentPlayer.id !== socket.id) return;
        if (charKey === 'gender_age') {
            currentPlayer.card.revealed.gender_age = true;
        } else if (currentPlayer.card.revealed[charKey] !== undefined) {
            currentPlayer.card.revealed[charKey] = true;
        } else return;
        broadcastPlayersState(room);
        room.currentPlayerTurn++;
        if (room.currentPlayerTurn >= alive.length) {
            startVotePhase(room);
        } else {
            io.to(room.code).emit('next-turn', {
                currentPlayerId: alive[room.currentPlayerTurn].id,
                currentPlayerName: alive[room.currentPlayerTurn].name
            });
        }
    });

    socket.on('skip-turn', () => {
        const code = socket.data.roomCode;
        const room = rooms[code];
        if (!room || room.phase !== 'reveal') return;
        const alive = getAlivePlayers(room);
        const currentPlayer = alive[room.currentPlayerTurn];
        if (!currentPlayer || currentPlayer.id !== socket.id) return;
        room.currentPlayerTurn++;
        if (room.currentPlayerTurn >= alive.length) {
            startVotePhase(room);
        } else {
            io.to(room.code).emit('next-turn', {
                currentPlayerId: alive[room.currentPlayerTurn].id,
                currentPlayerName: alive[room.currentPlayerTurn].name
            });
        }
    });

    socket.on('vote', (targetId) => {
        const code = socket.data.roomCode;
        const room = rooms[code];
        if (!room || room.phase !== 'vote') return;
        const player = room.players[socket.id];
        if (!player || !player.card) return;
        player.votedFor = targetId;
        const alive = getAlivePlayers(room);
        const votedCount = alive.filter(p => p.votedFor).length;
        io.to(code).emit('vote-update', { votedCount, total: alive.length });
        if (votedCount === alive.length) resolveVotes(room);
    });

    socket.on('use-action-card', ({ cardId, targetId, extra }, cb) => {
        const code = socket.data.roomCode;
        const room = rooms[code];
        if (!room) return cb && cb({ error: 'Комната не найдена' });
        const player = room.players[socket.id];
        if (!player) return cb && cb({ error: 'Игрок не найден' });
        const cardIndex = player.actionCards.findIndex(c => c.id === cardId);
        if (cardIndex === -1) return cb && cb({ error: 'Карта не найдена' });
        const card = player.actionCards[cardIndex];
        executeActionCard(room, player, card, targetId, extra);
        player.actionCards.splice(cardIndex, 1);
        io.to(room.code).emit('action-used', { playerName: player.name, cardName: card.name });
        io.to(socket.id).emit('update-action-cards', player.actionCards);
        cb && cb({ ok: true });
    });

    socket.on('request-my-card', () => {
        const code = socket.data.roomCode;
        const room = rooms[code];
        if (!room) return;
        const player = room.players[socket.id];
        if (player && player.card) {
            io.to(socket.id).emit('my-card-updated', player.card);
        }
    });

    socket.on('get-alive-players', (cb) => {
        const code = socket.data.roomCode;
        const room = rooms[code];
        if (!room) return cb([]);
        cb(getAlivePlayers(room).map(p => ({ id: p.id, name: p.name })));
    });

    socket.on('disconnect', () => {
        console.log('❌ Отключился:', socket.id);
        const code = socket.data.roomCode;
        const playerId = socket.data.playerId;
        
        if (code && rooms[code]) {
            const player = rooms[code].players[socket.id];
            if (player) {
                player.disconnected = true;
                
                const timeout = setTimeout(() => {
                    if (rooms[code] && rooms[code].players[player.id] && rooms[code].players[player.id].disconnected) {
                        console.log(`⏰ Игрок ${player.name} не переподключился, удаляем`);
                        delete rooms[code].players[player.id];
                        
                        if (Object.keys(rooms[code].players).length === 0) {
                            delete rooms[code];
                        } else {
                            broadcastPlayersState(rooms[code]);
                            if (rooms[code].hostId === player.id) {
                                const newHost = Object.values(rooms[code].players)[0];
                                if (newHost) {
                                    rooms[code].hostId = newHost.id;
                                    newHost.isHost = true;
                                }
                            }
                        }
                    }
                }, 60000);
                
                disconnectedPlayers[playerId] = { roomCode: code, timeout };
                io.to(code).emit('player-disconnected', { name: player.name });
            }
        }
    });
});

const PORT = process.env.PORT || 3000;
http.listen(PORT, '0.0.0.0', () => {
    console.log(`✅ Сервер запущен на порте ${PORT}`);
});
