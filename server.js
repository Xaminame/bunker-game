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
        item: rnd(data.items),
        revealed: {
            gender_age: false,
            profession: false,
            health: false,
            hobby: false,
            fact: false,
            phobia: false,
            item: false
        }
    };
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
        id: p.id,
        name: p.name,
        isHost: p.isHost,
        isAlive: p.card !== null,
        publicCard: p.card ? getPublicCard(p.card) : null
    }));
    io.to(room.code).emit('players-state', players);
}

function getAlivePlayers(room) {
    return Object.values(room.players).filter(p => p.card !== null);
}

function startRevealPhase(room) {
    room.phase = 'reveal';
    room.currentPlayerTurn = 0;
    const alive = getAlivePlayers(room);
    
    broadcastPlayersState(room);
    
    io.to(room.code).emit('phase-change', {
        phase: 'reveal',
        round: room.round,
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
        phase: 'vote',
        round: room.round,
        players: alive.map(p => ({ id: p.id, name: p.name }))
    });
}

function resolveVotes(room) {
    const alive = getAlivePlayers(room);
    const votes = {};
    
    alive.forEach(p => {
        if (p.votedFor) {
            votes[p.votedFor] = (votes[p.votedFor] || 0) + 1;
        }
    });
    
    let maxVotes = 0, kickedId = null;
    for (const [id, count] of Object.entries(votes)) {
        if (count > maxVotes) {
            maxVotes = count;
            kickedId = id;
        }
    }
    
    if (kickedId) {
        const kickedPlayer = room.players[kickedId];
        const kickedName = kickedPlayer.name;
        
        // Карта НЕ открывается — просто обнуляем
        kickedPlayer.card = null;
        
        io.to(room.code).emit('player-kicked', {
            name: kickedName,
            remaining: getAlivePlayers(room).length
        });
        
        broadcastPlayersState(room);
        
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

io.on('connection', (socket) => {
    console.log('✅ Подключился:', socket.id);

    socket.on('create-room', (name, cb) => {
        const code = genCode();
        const target = rndInt(3, 5);
        rooms[code] = {
            code,
            hostId: socket.id,
            players: { [socket.id]: { id: socket.id, name, isHost: true, card: null, votedFor: null } },
            phase: 'lobby',
            catastrophe: null,
            target,
            round: 0,
            currentPlayerTurn: 0,
            usedProfessions: []
        };
        socket.join(code);
        socket.data.roomCode = code;
        console.log('✅ Комната создана:', code);
        cb({ code });
        broadcastPlayersState(rooms[code]);
    });

    socket.on('join-room', ({ code, name }, cb) => {
        const room = rooms[code];
        if (!room) return cb({ error: 'Комната не найдена' });
        if (room.phase !== 'lobby') return cb({ error: 'Игра уже началась' });
        room.players[socket.id] = { id: socket.id, name, isHost: false, card: null, votedFor: null };
        socket.join(code);
        socket.data.roomCode = code;
        cb({ ok: true });
        broadcastPlayersState(room);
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
        room.round = 1;
        room.usedProfessions = [];
        
        players.forEach(p => {
            p.card = generateCard(room.usedProfessions);
            room.usedProfessions.push(p.card.profession);
            p.votedFor = null;
        });
        
        players.forEach(p => {
            io.to(p.id).emit('your-card', p.card);
        });
        
        io.to(code).emit('game-started', {
            catastrophe: room.catastrophe,
            target: room.target
        });
        
        // Через 15 секунд автоматически начинаем фазу раскрытия
        setTimeout(() => {
            if (room.phase === 'cards') {
                startRevealPhase(room);
            }
        }, 15000);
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
        } else {
            return;
        }
        
        console.log(`🎭 ${currentPlayer.name} раскрыл: ${charKey}`);
        
        broadcastPlayersState(room);
        
        // Переход к следующему игроку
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
        
        io.to(code).emit('vote-update', {
            votedCount,
            total: alive.length
        });
        
        if (votedCount === alive.length) {
            resolveVotes(room);
        }
    });

    socket.on('disconnect', () => {
        console.log('❌ Отключился:', socket.id);
        const code = socket.data.roomCode;
        if (code && rooms[code]) {
            delete rooms[code].players[socket.id];
            if (Object.keys(rooms[code].players).length === 0) {
                delete rooms[code];
            } else {
                broadcastPlayersState(rooms[code]);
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

const PORT = process.env.PORT || 3000;
http.listen(PORT, '0.0.0.0', () => {
    console.log(`✅✅✅ Сервер запущен на порте ${PORT} ✅✅✅`);
});
