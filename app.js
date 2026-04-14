document.addEventListener('DOMContentLoaded', () => {
    // ---------------------------------------------------------
    // 1. Navigation & State
    // ---------------------------------------------------------
    const navItems = document.querySelectorAll('.nav-item');
    const viewContents = document.querySelectorAll('.view-content');
    let currentSelectedTaskForFocus = null;

    navItems.forEach(item => {
        item.addEventListener('click', () => {
            const target = item.getAttribute('data-view');
            if (target) {
                navItems.forEach(i => i.classList.remove('active')); item.classList.add('active');
                viewContents.forEach(v => { v.classList.remove('active'); if (v.id === `${target}View`) v.classList.add('active'); });
            }
        });
    });

    // ---------------------------------------------------------
    // 2. Alarm & Notification Logic (NEW)
    // ---------------------------------------------------------
    // Request Notification Permission
    if ("Notification" in window && Notification.permission !== "granted") {
        Notification.requestPermission();
    }

    const playAlarmSound = () => {
        const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        const oscillator = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();

        oscillator.type = 'sine';
        oscillator.frequency.setValueAtTime(880, audioCtx.currentTime); // A5 note
        oscillator.frequency.exponentialRampToValueAtTime(440, audioCtx.currentTime + 0.5);
        
        gainNode.gain.setValueAtTime(0.5, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.5);

        oscillator.connect(gainNode);
        gainNode.connect(audioCtx.destination);

        oscillator.start();
        oscillator.stop(audioCtx.currentTime + 0.5);
    };

    const triggerAlarm = (message) => {
        playAlarmSound();
        if ("Notification" in window && Notification.permission === "granted") {
            new Notification("ZOSH 알림", { body: message, icon: "/favicon.ico" });
        }
        document.body.style.animation = "alarmFlash 0.5s 3";
        setTimeout(() => document.body.style.animation = "", 2000);
        alert(message);
    };

    // ---------------------------------------------------------
    // 3. Task & Stats Logic
    // ---------------------------------------------------------
    const taskList = document.getElementById('taskList');
    const weeklyProgress = document.getElementById('weeklyProgress');
    const weeklyPercentText = document.getElementById('weeklyPercent');
    const statsModal = document.getElementById('statsModal');

    let tasks = JSON.parse(localStorage.getItem('zosh_tasks_v5')) || [
        { id: 1, type: 'time', name: "전공 서적 정독", weeklyTarget: 900, accumulated: 420 },
        { id: 2, type: 'count', name: "일일 스쿼트 100회", weeklyTarget: 700, accumulated: 300 }
    ];

    const saveTasks = () => localStorage.setItem('zosh_tasks_v5', JSON.stringify(tasks));

    const updateUI = () => {
        taskList.innerHTML = '';
        tasks.forEach(task => {
            const isFocus = currentSelectedTaskForFocus && currentSelectedTaskForFocus.id === task.id;
            const taskEl = document.createElement('div');
            taskEl.className = `task-item ${isFocus ? 'active-focus' : ''}`;
            taskEl.style.cursor = 'pointer';
            
            const progress = Math.round((task.accumulated / task.weeklyTarget) * 100);
            
            taskEl.innerHTML = `
                <div class="task-info">
                    <span style="font-size: 0.7rem; color: ${task.type === 'time' ? 'var(--accent-cyan)' : 'var(--accent-magenta)'}; font-weight: 800;">${task.type.toUpperCase()}</span>
                    <h3 style="font-weight: 700; margin: 2px 0;">${task.name}</h3>
                    <p style="font-size: 0.8rem; color: var(--text-secondary);">${progress}% 달성 (${task.type === 'time' ? Math.floor(task.accumulated/60)+'h '+task.accumulated%60+'m' : task.accumulated+'회'} / ${task.type === 'time' ? Math.floor(task.weeklyTarget/60)+'h' : task.weeklyTarget+'회'})</p>
                </div>
                <div style="margin-left: auto; display: flex; gap: 0.5rem; align-items: center;">
                    ${task.type === 'count' ? '<button class="cnt-btn">+1</button>' : '<button class="focus-btn-mini">'+(isFocus ? '집중 중' : '집중 지정')+'</button>'}
                    <button class="del-btn">×</button>
                </div>
            `;

            taskEl.addEventListener('click', (e) => { 
                if (e.target.tagName !== 'BUTTON') openStats(task); 
            });

            if (task.type === 'count') {
                taskEl.querySelector('.cnt-btn').onclick = (e) => { e.stopPropagation(); task.accumulated++; saveTasks(); updateUI(); };
            } else {
                taskEl.querySelector('.focus-btn-mini').onclick = (e) => { e.stopPropagation(); currentSelectedTaskForFocus = isFocus ? null : task; updateUI(); };
            }
            taskEl.querySelector('.del-btn').onclick = (e) => { e.stopPropagation(); tasks = tasks.filter(t => t.id !== task.id); saveTasks(); updateUI(); };

            taskList.appendChild(taskEl);
        });

        const totalT = tasks.reduce((a, t) => a + (t.type === 'time' ? t.weeklyTarget : t.weeklyTarget * 5), 1);
        const totalA = tasks.reduce((a, t) => a + (t.type === 'time' ? t.accumulated : t.accumulated * 5), 0);
        const pct = Math.min(100, Math.round((totalA / totalT) * 100));
        weeklyProgress.style.strokeDashoffset = 440 - (440 * pct / 100);
        weeklyPercentText.innerText = `${pct}%`;
    };

    function openStats(task) {
        document.getElementById('statsTaskName').innerText = `${task.name} 분석`;
        document.getElementById('statStreak').innerText = task.accumulated > 0 ? "14일째" : "0일";
        document.getElementById('statAvg').innerText = task.type === 'time' ? "1.8h" : "45회";
        document.getElementById('statBest').innerText = task.type === 'time' ? "3.2h" : "120회";
        
        const chart = document.getElementById('statsChart');
        chart.innerHTML = '';
        ['월','화','수','목','금','토','일'].forEach(day => {
            const h = Math.floor(Math.random() * 80) + 10;
            const bar = document.createElement('div');
            bar.className = 'bar';
            bar.style.height = '0%';
            bar.setAttribute('data-label', day);
            bar.innerHTML = `<span class="bar-value">${h}%</span>`;
            chart.appendChild(bar);
            setTimeout(() => bar.style.height = `${h}%`, 100);
        });
        statsModal.style.display = 'flex';
    }

    document.getElementById('closeStatsBtn').onclick = () => statsModal.style.display = 'none';

    // ---------------------------------------------------------
    // 4. Timer Integration with ALARM
    // ---------------------------------------------------------
    const timerDisplay = document.getElementById('timerDisplay');
    const startTimerBtn = document.getElementById('startTimerBtn');
    let timeLeft = 25 * 60; let timerID = null; let secCounter = 0;

    startTimerBtn.addEventListener('click', function() {
        if (timerID) {
            clearInterval(timerID); timerID = null; this.innerText = '집중 시작';
        } else {
            this.innerText = '일시 정지';
            timerID = setInterval(() => {
                timeLeft--; secCounter++;
                timerDisplay.innerText = `${Math.floor(timeLeft/60).toString().padStart(2,'0')}:${(timeLeft%60).toString().padStart(2,'0')}`;
                
                if (secCounter >= 60) {
                    if (currentSelectedTaskForFocus && currentSelectedTaskForFocus.type === 'time') {
                        tasks = tasks.map(t => t.id === currentSelectedTaskForFocus.id ? {...t, accumulated: t.accumulated + 1} : t);
                        saveTasks(); updateUI();
                    }
                    secCounter = 0;
                }

                if (timeLeft <= 0) {
                    clearInterval(timerID); timerID = null;
                    startTimerBtn.innerText = '집중 시작';
                    timeLeft = 25 * 60;
                    triggerAlarm("집중 시간이 종료되었습니다! 조금 쉬어주세요.");
                }
            }, 1000);
        }
    });

    // ---------------------------------------------------------
    // 5. Add Task Modal
    // ---------------------------------------------------------
    const taskModal = document.getElementById('taskModal');
    const typeBtns = document.querySelectorAll('.type-btn');
    let selType = 'time';

    typeBtns.forEach(b => b.onclick = () => {
        selType = b.getAttribute('data-type');
        typeBtns.forEach(x => x.classList.remove('active')); b.classList.add('active');
        document.getElementById('timeInputGroup').style.display = selType === 'time' ? 'flex' : 'none';
        document.getElementById('countInputGroup').style.display = selType === 'count' ? 'block' : 'none';
    });

    document.getElementById('addTaskBtn').onclick = () => taskModal.style.display = 'flex';
    document.getElementById('saveTaskBtn').onclick = () => {
        const name = document.getElementById('modalTaskName').value;
        if (!name) return;
        const target = selType === 'time' 
            ? (parseInt(document.getElementById('targetH').value)||0)*60 + (parseInt(document.getElementById('targetM').value)||0)
            : parseInt(document.getElementById('targetCount').value) || 0;
        
        tasks.push({ id: Date.now(), type: selType, name, weeklyTarget: target, accumulated: 0 });
        saveTasks(); updateUI(); taskModal.style.display = 'none';
    };

    document.getElementById('closeModalBtn').onclick = () => taskModal.style.display = 'none';

    updateUI();
});
