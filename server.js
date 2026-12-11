const express = require('express');
const app = express();
const http = require('http').createServer(app);
const io = require('socket.io')(http);
const path = require('path');

app.use(express.static(path.join(__dirname, 'public')));

const rooms = {};

const data = {
    professions: ["хирург", "терапевт", "медсестра", "стоматолог", "ветеринар", "психолог", "учитель", "инженер", "сантехник", "строитель", "электрик", "механик", "программист", "агроном", "фермер", "повар", "биолог", "химик", "физик", "военный", "полицейский", "пожарный", "пилот", "водитель", "юрист", "бухгалтер", "блогер", "журналист", "актёр", "музыкант", "художник", "священник", "спортсмен", "бармен", "студент"],
    health: ["полностью здоров", "астма", "аллергия на пыль", "сахарный диабет", "близорукость", "гипертония", "бессонница", "мигрени", "лишний вес", "анемия", "беременность", "храп"],
    hobbies: ["садоводство", "рыбалка", "охота", "вязание", "кулинария", "шахматы", "гитара", "пение", "танцы", "йога", "бег", "рисование", "фотография", "чтение", "ремонт техники", "астрономия"],
    facts: ["знает азбуку Морзе", "был чемпионом по шахматам", "отлично готовит", "умеет принимать роды", "служил в армии", "знает 5 языков", "выжил в авиакатастрофе", "проходил курсы первой помощи", "раньше сидел в тюрьме", "всегда говорит правду", "не умеет плавать", "умеет стрелять"],
    phobias: ["клаустрофобия (боязнь замкнутого пространства)", "акрофобия (боязнь высоты)", "арахнофобия (боязнь пауков)", "никтофобия (боязнь темноты)", "гемофобия (боязнь крови)", "социофобия", "пирофобия (боязнь огня)", "офидиофобия (боязнь змей)", "фобий нет"],
    items: ["аптечка", "ящик консервов", "мешок картошки", "семена овощей", "набор инструментов", "топор", "охотничье ружьё", "рыболовные снасти", "палатка", "спальный мешок", "гитара", "фонарик", "противогаз", "ящик воды", "ноутбук"],
    catastrophes: [
        { name: "Летальный вирус", desc: "Вирус стремительно охватывает континенты, число смертей перевалило за миллионы. Системы здравоохранения на грани коллапса.", time: "3-14 лет" },
        { name: "Ядерная война", desc: "Мир застыл на грани катастрофы: ядерная угроза стала реальной. Военные системы приведены в высшую степень боевой готовности.", time: "15-49 лет" },
        { name: "Зомби-вирус", desc: "Неизвестный вирус превращает людей в бездушных хищников. Города погружаются в хаос.", time: "3-14 лет" },
        { name: "Цунами", desc: "Серия подводных землетрясений вызовет волны высотой до 50 метров. Все прибрежные города будут уничтожены.", time: "15-49 лет" },
        { name: "Ядерная зима", desc: "Полномасштабная ядерная война. Атмосфера наполнена радиоактивной пылью. На поверхности вечная мерзлота.", time: "15-49 лет" }
    ]
};

const rnd = arr => arr[Math.floor(Math.random() * arr.length)];
const rndInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

function genCode() {
    return Math.floor(1000 + Math.random() * 9000).toString();
}

function generateCard(usedProfessions) {
    const gender = Math.random() < 0.5 ? "Мужской" : "Женский";
    const age = rndInt(18, 90);
    
    let profession;
    const available = data.professions.filter(p => !usedProfessions.includes(p));
    if (available.length === 0) profession = rnd(data.professions);
    else profession = rnd(available);
    
    const profExp = rndInt(0, Math.max(0, age - 18));
    const hobby = rnd(data.hobbies);
    const hobbyExp = rndInt(0, Math.min(80, Math.max(0, age - 7)));
    
    return {
        gender,
        age,
        profession,
        profExp,
        health: rnd(data.health),
        hobby,
        hobbyExp,
        fact: rnd(data.facts),
        phobia: rnd(data.phobias),
        item: rnd(data.items)
    };
}

io.on('connection', (socket) => {
    console.log('✅ Подключился:', socket.id);

    socket.on('create-room', (name, cb) => {
        const code = genCode();
        const target = rndInt(3, 5);
        rooms[code] = {
            code,
            hostId: socket.id,
            players: { [socket.id]: { id: socket.id, name, isHost: true, card: null } },
            phase: 'lobby',
            catastrophe: null,
            target
        };
        socket.join(code);
        socket.data.roomCode = code;
        console.log('✅ Комната создана:', code);
        cb({ code });
        io.to(code).emit('players-update', getPlayerList(rooms[code]));
    });

    socket.on('join-room', ({ code, name }, cb) => {
        const room = rooms[code];
        if (!room) return cb({ error: 'Комната не найдена' });
        if (room.phase !== 'lobby') return cb({ error: 'Игра уже началась' });
        room.players[socket.id] = { id: socket.id, name, isHost: false, card: null };
        socket.join(code);
        socket.data.roomCode = code;
        cb({ ok: true });
        io.to(code).emit('players-update', getPlayerList(room));
    });

    socket.on('start-game', () => {
        const code = socket.data.roomCode;
        const room = rooms[code];
        if (!room || room.hostId !== socket.id) return;
        
        const players = Object.values(room.players);
        if (players.length < 3) {
            io.to(socket.id).emit('error', 'Нужно минимум 3 игрока');
            return;
        }
        
        console.log('🎮 Старт игры! Игроков:', players.length);
        
        room.catastrophe = rnd(data.catastrophes);
        room.phase = 'cards';
        
        const usedProfessions = [];
        players.forEach(p => {
            p.card = generateCard(usedProfessions);
            usedProfessions.push(p.card.profession);
            console.log('🎴 Карта для', p.name, ':', p.card.profession);
        });
        
        // Отправляем каждому его карту
        players.forEach(p => {
            io.to(p.id).emit('your-card', p.card);
        });
        
        // Отправляем всем условия
        io.to(code).emit('game-started', {
            catastrophe: room.catastrophe,
            target: room.target
        });
    });

    socket.on('disconnect', () => {
        const code = socket.data.roomCode;
        if (code && rooms[code]) {
            delete rooms[code].players[socket.id];
            if (Object.keys(rooms[code].players).length === 0) {
                delete rooms[code];
            } else {
                io.to(code).emit('players-update', getPlayerList(rooms[code]));
                if (rooms[code].hostId === socket.id) {
                    const newHost = Object.values(rooms[code].players)[0];
                    if (newHost) {
                        rooms[code].hostId = newHost.id;
                        newHost.isHost = true;
                    }
                }
            }
        }
    });
});

function getPlayerList(room) {
    return Object.values(room.players).map(p => ({
        id: p.id,
        name: p.name,
        isHost: p.isHost
    }));
}

const PORT = process.env.PORT || 3000;
http.listen(PORT, '0.0.0.0', () => {
    console.log(`✅✅✅ Сервер запущен на порте ${PORT} ✅✅✅`);
});
