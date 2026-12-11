const express = require('express');
const app = express();
const http = require('http').createServer(app);
const io = require('socket.io')(http);
const path = require('path');

app.use(express.static(path.join(__dirname, 'public')));

const rooms = {};

const data = {
    professions: ["хирург", "терапевт", "медсестра", "стоматолог", "ветеринар", "фармацевт", "психолог", "учитель", "инженер", "сантехник", "строитель", "сварщик", "электрик", "механик", "программист", "агроном", "фермер", "повар", "пекарь", "биолог", "химик", "физик", "военный", "полицейский", "пожарный", "пилот", "водитель", "юрист", "бухгалтер", "блогер", "журналист", "фотограф", "актёр", "музыкант", "художник", "писатель", "священник", "спортсмен", "бармен", "студент"],
    health: ["полностью здоров", "астма", "аллергия на пыль", "сахарный диабет", "близорукость", "гипертония", "бессонница", "мигрени", "лишний вес", "анемия", "беременность", "храп", "тремор рук"],
    hobbies: ["садоводство", "рыбалка", "охота", "вязание", "кулинария", "шахматы", "гитара", "пение", "танцы", "йога", "бег", "рисование", "фотография", "чтение", "ремонт техники", "астрономия", "выживание в лесу", "медитация"],
    facts: ["знает азбуку Морзе", "был чемпионом по шахматам", "отлично готовит", "умеет принимать роды", "служил в армии", "знает 5 языков", "выжил в авиакатастрофе", "проходил курсы первой помощи", "умеет чинить генераторы", "раньше сидел в тюрьме", "всегда говорит правду", "не умеет плавать", "умеет стрелять", "умеет водить грузовик"],
    phobias: ["клаустрофобия (боязнь замкнутого пространства)", "акрофобия (боязнь высоты)", "арахнофобия (боязнь пауков)", "никтофобия (боязнь темноты)", "гемофобия (боязнь крови)", "социофобия (боязнь общества)", "пирофобия (боязнь огня)", "офидиофобия (боязнь змей)", "фобий нет"],
    items: ["аптечка", "ящик консервов", "мешок картошки", "семена овощей", "набор инструментов", "топор", "охотничье ружьё", "рыболовные снасти", "палатка", "спальный мешок", "гитара", "фонарик", "противогаз", "ящик воды", "ноутбук", "солнечная батарея", "рация"],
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

io.on('connection', (socket) => {
    console.log('Подключился:', socket.id);

    socket.on('create-room', (name, cb) => {
        const code = genCode();
        const target = rndInt(3, 5);
        rooms[code] = {
            code,
            hostId: socket.id,
            players: {},
            phase: 'lobby',
            catastrophe: null,
            target,
            round: 0,
            currentPlayerTurn: 0,
            usedProfessions: []
        };
        rooms[code].players[socket.id] = {
            id: socket.id,
            name,
            isHost: true,
            card: null,
            votedFor: null
        };
        socket.join(code);
        socket.data.roomCode = code;
        cb({ code });
        io.to(code).emit('players-update', getPlayerList(rooms[code]));
    });

    socket.on('join-room', ({ code, name }, cb) => {
        const room = rooms[code];
        if (!room) return cb({ error: 'Комната не найдена' });
        if (room.phase !== 'lobby') return cb({ error: 'Игра уже началась' });
        room.players[socket.id] = {
            id: socket.id,
            name,
            isHost: false,
            card: null,
            votedFor: null
        };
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
        
        startRevealPhase(room);
    });

    socket.on('reveal-characteristic', (charKey) => {
        const code = socket.data.roomCode;
        const room = rooms[code];
        if (!room || room.phase !== 'reveal') return;
        
        const players = Object.values(room.players).filter(p => p.card !== null);
        const currentPlayer = players[room.currentPlayerTurn];
        if (!currentPlayer || currentPlayer.id !== socket.id) return;
        
        if (charKey === 'gender_age') {
            currentPlayer.card.revealed.gender_age = true;
            currentPlayer.card.revealed.profession = true;
        } else {
            currentPlayer.card.revealed[charKey] = true;
        }
        
        io.to(code).emit('characteristic-revealed', {
            playerId: socket.id,
            charKey,
            card: currentPlayer.card
        });
        
        room.currentPlayerTurn++;
        if (room.currentPlayerTurn >= players.length) {
            startVotePhase(room);
        } else {
            io.to(code).emit('next-turn', {
                currentPlayerId: players[room.currentPlayerTurn].id,
                currentPlayerName: players[room.currentPlayerTurn].name
            });
        }
    });

    socket.on('skip-turn', () => {
        const code = socket.data.roomCode;
        const room = rooms[code];
        if (!room || room.phase !== 'reveal') return;
        
        const players = Object.values(room.players).filter(p => p.card !== null);
        room.currentPlayerTurn++;
        if (room.currentPlayerTurn >= players.length) {
            startVotePhase(room);
        } else {
            io.to(code).emit('next-turn', {
                currentPlayerId: players[room.currentPlayerTurn].id,
                currentPlayerName: players[room.currentPlayerTurn].name
            });
        }
    });

    socket.on('vote', (targetId) => {
        const code = socket.data.roomCode;
        const room = rooms[code];
        if (!room || room.phase !== 'vote') return;
        
        room.players[socket.id].votedFor = targetId;
        
        const players = Object.values(room.players).filter(p => p.card !== null);
        const allVoted = players.every(p => p.votedFor);
        
        if (allVoted) {
            resolveVotes(room);
        } else {
            io.to(code).emit('vote-update', {
                votedCount: players.filter(p => p.votedFor).length,
                total: players.length
            });
        }
    });

    socket.on('disconnect', () => {
        const code = socket.data.roomCode;
        if (code && rooms[code]) {
            delete rooms[code].players[socket.id];
            if (Object.keys(rooms[code].players).length === 0) {
                delete rooms[code];
            } else {
                io.to(code).emit('players-update', getPlayerList(rooms[code]));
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

function getPlayerList(room) {
    return Object.values(room.players).map(p => ({
        id: p.id,
        name: p.name,
        isHost: p.isHost,
        isAlive: room.phase === 'lobby' || p.card !== null
    }));
}

function startRevealPhase(room) {
    room.phase = 'reveal';
    room.currentPlayerTurn = 0;
    const players = Object.values(room.players).filter(p => p.card !== null);
    io.to(room.code).emit('phase-change', {
        phase: 'reveal',
        round: room.round,
        currentPlayerId: players[0].id,
        currentPlayerName: players[0].name
    });
}

function startVotePhase(room) {
    room.phase = 'vote';
    const players = Object.values(room.players).filter(p => p.card !== null);
    players.forEach(p => p.votedFor = null);
    
    io.to(room.code).emit('phase-change', {
        phase: 'vote',
        round: room.round,
        players: players.map(p => ({ id: p.id, name: p.name }))
    });
}

function resolveVotes(room) {
    const players = Object.values(room.players).filter(p => p.card !== null);
    const votes = {};
    
    players.forEach(p => {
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
        kickedPlayer.card = null;
        
        io.to(room.code).emit('player-kicked', {
            name: kickedPlayer.name,
            remaining: Object.values(room.players).filter(p => p.card !== null).length
        });
        
        const alivePlayers = Object.values(room.players).filter(p => p.card !== null);
        if (alivePlayers.length <= room.target) {
            endGame(room, alivePlayers);
        } else {
            room.round++;
            setTimeout(() => startRevealPhase(room), 3000);
        }
    }
}

function endGame(room, winners) {
    room.phase = 'end';
    io.to(room.code).emit('game-end', {
        winners: winners.map(p => ({ id: p.id, name: p.name }))
    });
}

const PORT = process.env.PORT || 3000;
http.listen(PORT, '0.0.0.0', () => {
    console.log(`✅ Сервер запущен на порте ${PORT}`);
});
