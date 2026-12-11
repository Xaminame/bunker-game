const express = require('express');
const app = express();
const http = require('http').createServer(app);
const io = require('socket.io')(http);

app.use(express.static('public'));

// Хранилище комнат
const rooms = {};

// Базы данных (можешь расширять!)
const data = {
    apocalypses: [
        "Нашествие гигантских муравьев, которые едят бетон.",
        "Ядерная война, поверхность выжжена.",
        "Зомби-вирус, зараженные бегают очень быстро.",
        "Падение астероида, солнца не видно 5 лет.",
        "ИИ захватил все машины и охотится на людей.",
        "Остановка вращения Земли, цунами смыло материки."
    ],
    bunkers: [
        "Заброшенная угольная шахта. Тесно и пыльно.",
        "Элитный бункер под Альпами. Сломан генератор.",
        "Подводная лодка 'Тайфун'. Давление давит на психику.",
        "Бункер в горах. Есть оружие, но нет аптечек.",
        "Станция метро. Выход заблокирован завалом."
    ],
    professions: ["Врач-хирург", "Тиктокер", "Инженер-сантехник", "Психолог", "Бывший военный", "Повар", "Биолог", "Священник", "Айтишник", "Строитель"],
    health: ["Здоров", "Астма", "Слепота на один глаз", "Беременность (3 триместр)", "Аллергия на пыль", "Нужен инсулин", "Хромота"],
    hobbies: ["Садоводство", "Стрельба из лука", "Вязание", "Шахматы", "Выживание в лесу", "Коллекционирование ножей", "Пение", "Гитара"],
    facts: ["Был в секте", "Знает 5 языков", "PhD по физике", "Судим за мошенничество", "Выигрывал в лотерею", "Скрытый миллионер"],
    phobias: ["Клаустрофобия", "Акрофобия", "Арахнофобия", "Боязнь темноты", "Социофобия", "Мизофобия"],
    items: ["Ружьё (10 патронов)", "Аптечка", "Мешок семян", "Гитара", "Набор инструментов", "Виски", "Кот", "Том 'Война и мир'"]
};

const rnd = arr => arr[Math.floor(Math.random() * arr.length)];

function generateCard() {
    return {
        profession: rnd(data.professions),
        health: rnd(data.health),
        hobby: rnd(data.hobbies),
        fact: rnd(data.facts),
        phobia: rnd(data.phobias),
        item: rnd(data.items)
    };
}

function genCode() {
    return Math.floor(1000 + Math.random() * 9000).toString();
}

io.on('connection', (socket) => {
    console.log('Подключился:', socket.id);

    // Создание комнаты
    socket.on('create-room', (name, cb) => {
        const code = genCode();
        rooms[code] = {
            code,
            hostId: socket.id,
            players: {},
            apocalypse: rnd(data.apocalypses),
            bunker: rnd(data.bunkers),
            phase: 'lobby'
        };
        rooms[code].players[socket.id] = { id: socket.id, name, isHost: true };
        socket.join(code);
        cb({ code });
        io.to(code).emit('players-update', Object.values(rooms[code].players));
    });

    // Вход в комнату
    socket.on('join-room', ({ code, name }, cb) => {
        const room = rooms[code];
        if (!room) return cb({ error: 'Комната не найдена' });
        if (room.phase !== 'lobby') return cb({ error: 'Игра уже началась' });
        room.players[socket.id] = { id: socket.id, name, isHost: false };
        socket.join(code);
        socket.data.roomCode = code;
        cb({ ok: true });
        io.to(code).emit('players-update', Object.values(room.players));
    });

    // Хост стартует игру
    socket.on('start-game', () => {
        const code = socket.data.roomCode;
        const room = rooms[code];
        if (!room || room.hostId !== socket.id) return;
        
        // Генерируем карты всем
        Object.values(room.players).forEach(p => {
            p.card = generateCard();
            p.ready = false;
            p.votedFor = null;
        });
        room.phase = 'cards';
        
        // Отправляем каждому его карту приватно
        Object.values(room.players).forEach(p => {
            io.to(p.id).emit('your-card', p.card);
        });
        io.to(code).emit('game-started', {
            apocalypse: room.apocalypse,
            bunker: room.bunker
        });
    });

    // Игрок готов
    socket.on('player-ready', () => {
        const code = socket.data.roomCode;
        const room = rooms[code];
        if (!room) return;
        room.players[socket.id].ready = true;
        
        // Проверяем, все ли готовы
        const allReady = Object.values(room.players).every(p => p.ready);
        if (allReady) {
            room.phase = 'discussion';
            io.to(code).emit('phase-change', 'discussion');
        }
    });
    // Запрос списка для голосования
socket.on('get-players-for-vote', () => {
    const code = socket.data.roomCode;
    const room = rooms[code];
    if (!room) return;
    const players = Object.values(room.players).map(p => ({ id: p.id, name: p.name }));
    io.to(code).emit('vote-list', players);
});

    // Голосование
    socket.on('vote', (targetId) => {
        const code = socket.data.roomCode;
        const room = rooms[code];
        if (!room || room.phase !== 'discussion') return;
        room.players[socket.id].votedFor = targetId;
        
        // Проверяем, все ли проголосовали
        const allVoted = Object.values(room.players).every(p => p.votedFor);
        if (allVoted) {
            // Считаем голоса
            const votes = {};
            Object.values(room.players).forEach(p => {
                votes[p.votedFor] = (votes[p.votedFor] || 0) + 1;
            });
            // Находим кого выкинули (максимум голосов)
            let maxVotes = 0, kickedId = null;
            for (const [id, count] of Object.entries(votes)) {
                if (count > maxVotes) { maxVotes = count; kickedId = id; }
            }
            const kickedPlayer = room.players[kickedId];
            delete room.players[kickedId];
            io.to(code).emit('player-kicked', {
                name: kickedPlayer.name,
                card: kickedPlayer.card,
                remaining: Object.values(room.players).length
            });
            room.phase = 'lobby'; // Возврат в лобби для следующей игры
        }
    });

    // Отключение
    socket.on('disconnect', () => {
        const code = socket.data.roomCode;
        if (code && rooms[code]) {
            delete rooms[code].players[socket.id];
            if (Object.keys(rooms[code].players).length === 0) {
                delete rooms[code];
            } else {
                io.to(code).emit('players-update', Object.values(rooms[code].players));
                // Если хост ушёл — передаём хоста
                if (rooms[code] && rooms[code].hostId === socket.id) {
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

const PORT = process.env.PORT || 3000;
http.listen(PORT, () => console.log('Сервер запущен на порте', PORT));
