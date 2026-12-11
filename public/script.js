const socket = io();
let myId = null;
let isHost = false;
let roomCode = null;
let myCard = null;
let myActionCards = [];
let myEnemy = null;
let myFriend = null;
let currentPhase = null;

socket.on('connect', () => { myId = socket.id; });

function showScreen(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.getElementById(id).classList.add('active');
}

function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.style.borderLeftColor = type === 'danger' ? '#f44336' : type === 'success' ? '#4caf50' : '#ff9800';
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => toast.remove(), 4000);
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

socket.on('players-update', (players) => {
    const list = document.getElementById('players-list');
    list.innerHTML = '';
    players.forEach(p => {
        const li = document.createElement('li');
        if (p.isHost) li.classList.add('host');
        if (!p.isAlive) li.classList.add('dead');
        li.innerHTML = `<span>${p.name}${p.id === myId ? ' (ты)' : ''}</span>`;
        list.appendChild(li);
    });
    document.getElementById('player-count').textContent = players.filter(p => p.isAlive).length;
    
    const startBtn = document.getElementById('start-btn');
    const waitingText = document.getElementById('waiting-text');
    if (isHost) {
        startBtn.style.display = 'block';
        waitingText.style.display = 'none';
    } else {
        startBtn.style.display = 'none';
        waitingText.style.display = 'block';
    }
});

function startGame() {
    socket.emit('start-game');
}

socket.on('error', (msg) => alert(msg));

socket.on('your-card', ({ card, actionCards, enemy, friend }) => {
    myCard = card;
    myActionCards = actionCards;
    myEnemy = enemy;
    myFriend = friend;
});

socket.on('game-started', ({ catastrophe, time, bunker, extraFeatures, target }) => {
    document.getElementById('catastrophe-name').textContent = catastrophe.name;
    document.getElementById('catastrophe-desc').textContent = catastrophe.desc;
    document.getElementById('time-text').textContent = time;
    document.getElementById('target-count').textContent = target;
    
    const bunkerList = document.getElementById('bunker-list');
    bunkerList.innerHTML = '';
    bunker.forEach(f => {
        const li = document.createElement('li');
        li.textContent = f;
        bunkerList.appendChild(li);
    });
    
    const extraList = document.getElementById('extra-features-list');
    extraList.innerHTML = '';
    extraFeatures.forEach(f => {
        const li = document.createElement('li');
        li.textContent = '🆕 ' + f;
        extraList.appendChild(li);
    });
    
    showScreen('screen-conditions');
});

function showMyCard() {
    const content = document.getElementById('my-card-content');
    content.innerHTML = `
        <div class="trait">
            <span class="trait-label">👤 Пол</span>
            <span class="trait-value">${myCard.gender}</span>
        </div>
        <div class="trait">
            <span class="trait-label">🎂 Возраст</span>
            <span class="trait-value">${myCard.age} лет</span>
        </div>
        <div class="trait">
            <span class="trait-label">👷 Профессия</span>
            <span class="trait-value">${myCard.profession} (${myCard.profExp} лет стажа)</span>
        </div>
        <div class="trait">
            <span class="trait-label">🩺 Здоровье</span>
            <span class="trait-value">${myCard.health}</span>
        </div>
        <div class="trait">
            <span class="trait-label">🎨 Хобби</span>
            <span class="trait-value">${myCard.hobby} (${myCard.hobbyExp} лет)</span>
        </div>
        <div class="trait">
            <span class="trait-label">🤫 Факт</span>
            <span class="trait-value">${myCard.fact}</span>
        </div>
        <div class="trait">
            <span class="trait-label">😱 Фобия</span>
            <span class="trait-value">${myCard.phobia}</span>
        </div>
        <div class="trait">
            <span class="trait-label">🎒 Багаж</span>
            <span class="trait-value">${myCard.item}</span>
        </div>
    `;
    
    if (myEnemy) {
        const enemyDiv = document.createElement('div');
        enemyDiv.className = 'enemy-friend-info enemy';
        enemyDiv.innerHTML = `⚔️ <strong>Враг:</strong> ${myEnemy.name} (${myEnemy.type === 'before' ? 'до вас' : 'после вас'})`;
        content.appendChild(enemyDiv);
    }
    
    if (myFriend) {
        const friendDiv = document.createElement('div');
        friendDiv.className = 'enemy-friend-info friend';
        friendDiv.innerHTML = `🤝 <strong>Друг:</strong> ${myFriend.name} (${myFriend.type === 'before' ? 'до вас' : 'после вас'})`;
        content.appendChild(friendDiv);
    }
    
    renderActionCards();
    showScreen('screen-my-card');
}

function renderActionCards() {
    const list = document.getElementById('action-cards-list');
    list.innerHTML = '';
    if (myActionCards.length === 0) {
        list.innerHTML = '<p class="hint">Карт действий нет</p>';
        return;
    }
    myActionCards.forEach(card => {
        const div = document.createElement('div');
        div.className = 'action-card';
        div.innerHTML = `<div class="action-card-name">🎴 ${card.name}</div>`;
        div.onclick = () => useActionCard(card);
        list.appendChild(div);
    });
}

function useActionCard(card) {
    if (card.type === 'self') {
        if (confirm(`Использовать карту "${card.name}"?`)) {
            socket.emit('use-action-card', { cardId: card.id }, (res) => {
                if (res && res.ok) showToast(`Карта "${card.name}" использована!`, 'success');
            });
        }
    } else if (card.type === 'other') {
        openTargetModal(card);
    } else if (card.type === 'global') {
        if (confirm(`Использовать карту "${card.name}" на всех?`)) {
            socket.emit('use-action-card', { cardId: card.id }, (res) => {
                if (res && res.ok) showToast(`Карта "${card.name}" использована!`, 'success');
            });
        }
    }
}

function openTargetModal(card) {
    const modal = document.getElementById('modal');
    const title = document.getElementById('modal-title');
    const list = document.getElementById('modal-list');
    
    title.textContent = card.name;
    list.innerHTML = '';
    
    // Получаем список игроков (кроме себя)
    socket.emit('get-alive-players', (players) => {
        players.filter(p => p.id !== myId).forEach(p => {
            const li = document.createElement('li');
            li.innerHTML = `<span>${p.name}</span>`;
            li.onclick = () => {
                closeModal();
                let extra = null;
                if (card.target === 'reveal') {
                    extra = prompt('Какую характеристику раскрыть? (gender_age, profession, health, hobby, fact, phobia, item)');
                }
                socket.emit('use-action-card', { cardId: card.id, targetId: p.id, extra }, (res) => {
                    if (res && res.ok) showToast(`Карта использована на ${p.name}!`, 'success');
                });
            };
            list.appendChild(li);
        });
    });
    
    modal.style.display = 'flex';
}

function closeModal() {
    document.getElementById('modal').style.display = 'none';
}

socket.on('update-action-cards', (cards) => {
    myActionCards = cards;
    renderActionCards();
});

function backToConditions() {
    showScreen('screen-conditions');
}

socket.on('phase-change', ({ phase, round, currentPlayerId, currentPlayerName, players }) => {
    currentPhase = phase;
    
    if (phase === 'reveal') {
        document.getElementById('round-number').textContent = round;
        document.getElementById('current-player-name').textContent = currentPlayerName;
        
        const isMyTurn = currentPlayerId === myId;
        document.getElementById('my-reveal-controls').style.display = isMyTurn ? 'block' : 'none';
        document.getElementById('waiting-reveal').style.display = isMyTurn ? 'none' : 'block';
        
        if (isMyTurn) {
            renderRevealButtons();
        }
        
        showScreen('screen-reveal');
    } else if (phase === 'vote') {
        document.getElementById('vote-list').innerHTML = '';
        players.forEach(p => {
            if (p.id === myId) return;
            const li = document.createElement('li');
            li.innerHTML = `
                <span>${p.name}</span>
                <button class="vote-btn" onclick="vote('${p.id}')">Исключить</button>
            `;
            document.getElementById('vote-list').appendChild(li);
        });
        document.getElementById('vote-progress').innerHTML = '<p class="hint">Голосование началось...</p>';
        showScreen('screen-vote');
    }
});

function renderRevealButtons() {
    const container = document.getElementById('reveal-buttons');
    container.innerHTML = '';
    
    const chars = [
        { key: 'gender_age', label: '👤 Пол + Возраст (+ стажи)' },
        { key: 'health', label: '🩺 Здоровье' },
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

socket.on('characteristic-revealed', ({ playerId, charKey, card }) => {
    showToast(`Характеристика раскрыта!`, 'success');
    // Обновляем myCard если это мы
    if (playerId === myId) {
        myCard = card;
    }
});

socket.on('next-turn', ({ currentPlayerId, currentPlayerName }) => {
    document.getElementById('current-player-name').textContent = currentPlayerName;
    const isMyTurn = currentPlayerId === myId;
    document.getElementById('my-reveal-controls').style.display = isMyTurn ? 'block' : 'none';
    document.getElementById('waiting-reveal').style.display = isMyTurn ? 'none' : 'block';
    if (isMyTurn) renderRevealButtons();
});

function vote(targetId) {
    if (confirm('Ты уверен? Этот человек останется за дверью бункера.')) {
        socket.emit('vote', targetId);
    }
}

socket.on('vote-update', ({ votedCount, total }) => {
    const percent = Math.round((votedCount / total) * 100);
    document.getElementById('vote-progress').innerHTML = `
        <div class="progress-bar">
            <div class="progress-fill" style="width:${percent}%">${votedCount}/${total}</div>
        </div>
    `;
});

socket.on('player-kicked', ({ name, remaining }) => {
    document.getElementById('kicked-name').textContent = name;
    document.getElementById('remaining-count').textContent = `Осталось в бункере: ${remaining}`;
    showScreen('screen-result');
});

socket.on('game-end', ({ winners }) => {
    const list = document.getElementById('winners-list');
    list.innerHTML = '';
    winners.forEach(w => {
        const li = document.createElement('li');
        li.innerHTML = `<span>${w.name}${w.id === myId ? ' (ты)' : ''}</span>`;
        list.appendChild(li);
    });
    showScreen('screen-end');
});

socket.on('action-used', ({ playerName, cardName }) => {
    showToast(`🎴 ${playerName}: ${cardName}`);
});

socket.on('catastrophe-changed', ({ catastrophe, time, bunker, extraFeatures }) => {
    document.getElementById('catastrophe-name').textContent = catastrophe.name;
    document.getElementById('catastrophe-desc').textContent = catastrophe.desc;
    document.getElementById('time-text').textContent = time;
    
    const bunkerList = document.getElementById('bunker-list');
    bunkerList.innerHTML = '';
    bunker.forEach(f => {
        const li = document.createElement('li');
        li.textContent = f;
        bunkerList.appendChild(li);
    });
    
    const extraList = document.getElementById('extra-features-list');
    extraList.innerHTML = '';
    extraFeatures.forEach(f => {
        const li = document.createElement('li');
        li.textContent = '🆕 ' + f;
        extraList.appendChild(li);
    });
    
    showToast('🌍 Катастрофа изменилась!', 'danger');
});

socket.on('target-changed', (target) => {
    document.getElementById('target-count').textContent = target;
    showToast(`🎯 Цель изменена: ${target} человек`, 'info');
});

socket.on('feature-added', (feature) => {
    const extraList = document.getElementById('extra-features-list');
    const li = document.createElement('li');
    li.textContent = '🆕 ' + feature;
    extraList.appendChild(li);
    showToast(`🏚️ Новая особенность: ${feature}`, 'info');
});

socket.on('get-alive-players', (cb) => {
    // Получаем список через players-update
    socket.once('players-update', (players) => {
        cb(players.filter(p => p.isAlive));
    });
});
