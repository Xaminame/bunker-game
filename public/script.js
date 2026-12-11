const socket = io();
let myId = null;
let isHost = false;
let roomCode = null;
let myCard = null;
let allPlayers = []; // публичные карточки всех игроков
let currentPhase = null;
let isMyTurn = false;

socket.on('connect', () => {
    myId = socket.id;
    console.log('✅ Подключился, ID:', myId);
});

function showScreen(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.getElementById(id).classList.add('active');
}

function createRoom() {
    const name = document.getElementById('name-input').value.trim();
    if (!name) return alert('Введи имя!');
    socket.emit('create-room', name, (res) => {
        roomCode = res.code;
        isHost = true;
        enterLobby();
    });
}

function joinRoom() {
    const name = document.getElementById('name-input').value.trim();
    const code = document.getElementById('code-input').value.trim();
    if (!name || !code) return alert('Введи имя и код!');
    socket.emit('join-room', { code, name }, (res) => {
        if (res.error) return alert(res.error);
        roomCode = code;
        enterLobby();
    });
}

function enterLobby() {
    document.getElementById('room-code').textContent = roomCode;
    showScreen('screen-lobby');
}

// Обновление списка игроков (для лобби и других экранов)
socket.on('players-state', (players) => {
    allPlayers = players;
    
    // Обновляем список в лобби
    const list = document.getElementById('players-list');
    if (list) {
        list.innerHTML = '';
        players.forEach(p => {
            const li = document.createElement('li');
            if (p.isHost) li.classList.add('host');
            if (!p.isAlive) li.classList.add('dead');
            li.textContent = p.name + (p.id === myId ? ' (ты)' : '');
            list.appendChild(li);
        });
        document.getElementById('player-count').textContent = players.filter(p => p.isAlive).length;
        
        const startBtn = document.getElementById('start-btn');
        const waitingText = document.getElementById('waiting-text');
        if (startBtn && waitingText) {
            if (isHost) {
                startBtn.style.display = 'block';
                waitingText.style.display = 'none';
            } else {
                startBtn.style.display = 'none';
                waitingText.style.display = 'block';
            }
        }
    }
    
    // Если мы на экране раскрытия — перерисовываем
    if (currentPhase === 'reveal') {
        renderAllPlayersReveal();
    }
});

function startGame() {
    socket.emit('start-game');
}

socket.on('error', (msg) => alert(msg));

socket.on('your-card', (card) => {
    console.log('🎴 Получил карту');
    myCard = card;
});

socket.on('game-started', ({ catastrophe, target }) => {
    document.getElementById('catastrophe-name').textContent = catastrophe.name;
    document.getElementById('catastrophe-desc').textContent = catastrophe.desc;
    document.getElementById('time-text').textContent = catastrophe.time;
    document.getElementById('target-count').textContent = target;
    showScreen('screen-conditions');
});

function showMyCard() {
    if (!myCard) return alert('Карта ещё не получена!');
    const content = document.getElementById('my-card-content');
    content.innerHTML = `
        <div class="trait"><span class="trait-label">👤 Пол</span><span>${myCard.gender}</span></div>
        <div class="trait"><span class="trait-label">🎂 Возраст</span><span>${myCard.age} лет</span></div>
        <div class="trait"><span class="trait-label">👷 Профессия</span><span>${myCard.profession} (${myCard.profExp} лет стажа)</span></div>
        <div class="trait"><span class="trait-label">🩺 Здоровье</span><span>${myCard.health}</span></div>
        <div class="trait"><span class="trait-label">🎨 Хобби</span><span>${myCard.hobby} (${myCard.hobbyExp} лет)</span></div>
        <div class="trait"><span class="trait-label">🤫 Факт</span><span>${myCard.fact}</span></div>
        <div class="trait"><span class="trait-label">😱 Фобия</span><span>${myCard.phobia}</span></div>
        <div class="trait"><span class="trait-label">🎒 Багаж</span><span>${myCard.item}</span></div>
    `;
    showScreen('screen-my-card');
}

function backToConditions() {
    showScreen('screen-conditions');
}

// Смена фазы игры
socket.on('phase-change', ({ phase, round, currentPlayerId, currentPlayerName, players }) => {
    currentPhase = phase;
    
    if (phase === 'reveal') {
        document.getElementById('round-number').textContent = round;
        document.getElementById('current-player-name').textContent = currentPlayerName;
        isMyTurn = (currentPlayerId === myId);
        
        document.getElementById('my-reveal-controls').style.display = isMyTurn ? 'block' : 'none';
        document.getElementById('waiting-reveal').style.display = isMyTurn ? 'none' : 'block';
        
        if (isMyTurn) renderRevealButtons();
        renderAllPlayersReveal();
        
        showScreen('screen-reveal');
    } else if (phase === 'vote') {
        renderVoteList(players);
        document.getElementById('vote-progress').innerHTML = '<p class="hint">Голосование началось...</p>';
        showScreen('screen-vote');
    }
});

// Рендер всех игроков на экране раскрытия
function renderAllPlayersReveal() {
    const container = document.getElementById('all-players-reveal');
    container.innerHTML = '';
    
    allPlayers.filter(p => p.isAlive).forEach(p => {
        const card = document.createElement('div');
        card.className = 'player-card';
        
        const currentPlayerId = document.getElementById('current-player-name').textContent;
        if (p.name === currentPlayerId) card.classList.add('my-turn');
        if (p.id === myId) card.classList.add('my-turn');
        
        const pc = p.publicCard;
        card.innerHTML = `
            <div class="player-card-name">${p.name}${p.id === myId ? ' (ты)' : ''}</div>
            <div class="trait ${pc.gender ? 'revealed' : 'hidden'}">
                <span class="trait-label">👤 Пол</span>
                <span>${pc.gender || '???'}</span>
            </div>
            <div class="trait ${pc.age ? 'revealed' : 'hidden'}">
                <span class="trait-label">🎂 Возраст</span>
                <span>${pc.age ? pc.age + ' лет' : '???'}</span>
            </div>
            <div class="trait ${pc.profExp !== null ? 'revealed' : 'hidden'}">
                <span class="trait-label">👷 Стаж профессии</span>
                <span>${pc.profExp !== null ? pc.profExp + ' лет' : '???'}</span>
            </div>
            <div class="trait ${pc.hobbyExp !== null ? 'revealed' : 'hidden'}">
                <span class="trait-label">🎨 Стаж хобби</span>
                <span>${pc.hobbyExp !== null ? pc.hobbyExp + ' лет' : '???'}</span>
            </div>
            <div class="trait ${pc.profession ? 'revealed' : 'hidden'}">
                <span class="trait-label">👷 Профессия</span>
                <span>${pc.profession || '???'}</span>
            </div>
            <div class="trait ${pc.health ? 'revealed' : 'hidden'}">
                <span class="trait-label">🩺 Здоровье</span>
                <span>${pc.health || '???'}</span>
            </div>
            <div class="trait ${pc.hobby ? 'revealed' : 'hidden'}">
                <span class="trait-label">🎨 Хобби</span>
                <span>${pc.hobby || '???'}</span>
            </div>
            <div class="trait ${pc.fact ? 'revealed' : 'hidden'}">
                <span class="trait-label">🤫 Факт</span>
                <span>${pc.fact || '???'}</span>
            </div>
            <div class="trait ${pc.phobia ? 'revealed' : 'hidden'}">
                <span class="trait-label">😱 Фобия</span>
                <span>${pc.phobia || '???'}</span>
            </div>
            <div class="trait ${pc.item ? 'revealed' : 'hidden'}">
                <span class="trait-label">🎒 Багаж</span>
                <span>${pc.item || '???'}</span>
            </div>
        `;
        container.appendChild(card);
    });
}

function renderRevealButtons() {
    const container = document.getElementById('reveal-buttons');
    container.innerHTML = '';
    
    const chars = [
        { key: 'gender_age', label: '👤 Пол + Возраст (+ стажи)' },
        { key: 'profession', label: '👷 Профессия' },
        { key: 'health', label: '🩺 Здоровье' },
        { key: 'hobby', label: '🎨 Хобби' },
        { key: 'fact', label: '🤫 Факт' },
        { key: 'phobia', label: '😱 Фобия' },
        { key: 'item', label: '🎒 Багаж' }
    ];
    
    chars.forEach(c => {
        const btn = document.createElement('button');
        btn.className = 'reveal-btn';
        btn.textContent = c.label;
        btn.disabled = myCard.revealed[c.key];
        if (myCard.revealed[c.key]) btn.textContent += ' ✓';
        btn.onclick = () => socket.emit('reveal-characteristic', c.key);
        container.appendChild(btn);
    });
}

function skipTurn() {
    socket.emit('skip-turn');
}

socket.on('next-turn', ({ currentPlayerId, currentPlayerName }) => {
    document.getElementById('current-player-name').textContent = currentPlayerName;
    isMyTurn = (currentPlayerId === myId);
    document.getElementById('my-reveal-controls').style.display = isMyTurn ? 'block' : 'none';
    document.getElementById('waiting-reveal').style.display = isMyTurn ? 'none' : 'block';
    if (isMyTurn) renderRevealButtons();
    renderAllPlayersReveal();
});

// Голосование
function renderVoteList(players) {
    const list = document.getElementById('vote-list');
    list.innerHTML = '';
    players.forEach(p => {
        if (p.id === myId) return;
        const li = document.createElement('li');
        li.innerHTML = `
            <span>${p.name}</span>
            <button class="vote-btn" onclick="vote('${p.id}')">Исключить</button>
        `;
        list.appendChild(li);
    });
}

function vote(targetId) {
    if (confirm('Ты уверен? Этот человек останется за дверью бункера.')) {
        socket.emit('vote', targetId);
    }
}

socket.on('vote-update', ({ votedCount, total }) => {
    const percent = Math.round((votedCount / total) * 100);
    document.getElementById('vote-progress').innerHTML = `
        <div class="progress-bar">
            <div class="progress-fill" style="width:${percent}%">Проголосовало: ${votedCount}/${total}</div>
        </div>
    `;
});

socket.on('player-kicked', ({ name, remaining }) => {
    document.getElementById('kicked-name').textContent = name;
    document.getElementById('remaining-count').textContent = `Осталось в бункере: ${remaining} человек`;
    showScreen('screen-result');
});

socket.on('game-end', ({ winners }) => {
    const list = document.getElementById('winners-list');
    list.innerHTML = '';
    winners.forEach(w => {
        const li = document.createElement('li');
        li.textContent = w.name + (w.id === myId ? ' (ты)' : '');
        list.appendChild(li);
    });
    showScreen('screen-end');
});
