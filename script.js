class WeightTracker {
    constructor() {
        this.currentUser = 1;
        this.data = null;
        this.init();
    }

    async loadData() {
        const saved = await api.getAllData();
        if (saved) {
            return saved;
        }
        return {
            user1: {
                target: null,
                records: []
            },
            user2: {
                target: null,
                records: []
            }
        };
    }

    async saveData() {
        await api.saveData(this.data);
    }

    async init() {
        this.data = await this.loadData();
        this.bindEvents();
        this.updateUI();
        this.updateMotivation();
    }

    bindEvents() {
        document.querySelectorAll('.user-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                this.switchUser(parseInt(e.target.dataset.user));
            });
        });

        document.getElementById('recordBtn').addEventListener('click', () => {
            this.recordWeight();
        });

        document.getElementById('setTargetBtn').addEventListener('click', () => {
            this.setTarget();
        });

        document.getElementById('weightInput').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.recordWeight();
            }
        });

        document.getElementById('targetInput').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.setTarget();
            }
        });

        window.addEventListener('resize', () => {
            const userData = this.getCurrentUserData();
            this.drawChart(userData);
        });
    }

    switchUser(userId) {
        this.currentUser = userId;
        document.querySelectorAll('.user-btn').forEach(btn => {
            btn.classList.toggle('active', parseInt(btn.dataset.user) === userId);
        });
        this.updateUI();
    }

    getCurrentUserData() {
        return this.data[`user${this.currentUser}`];
    }

    async recordWeight() {
        const weightInput = document.getElementById('weightInput');
        const weight = parseFloat(weightInput.value);

        if (isNaN(weight) || weight < 20 || weight > 300) {
            alert('请输入有效的体重值（20-300kg）');
            return;
        }

        const userData = this.getCurrentUserData();
        const today = new Date().toISOString().split('T')[0];

        const existingRecord = userData.records.find(r => r.date === today);
        if (existingRecord) {
            existingRecord.weight = weight;
        } else {
            userData.records.push({
                date: today,
                weight: weight
            });
        }

        userData.records.sort((a, b) => new Date(a.date) - new Date(b.date));

        await this.saveData();
        this.updateUI();
        weightInput.value = '';

        this.showMotivationToast();
    }

    async setTarget() {
        const targetInput = document.getElementById('targetInput');
        const target = parseFloat(targetInput.value);

        if (isNaN(target) || target < 20 || target > 300) {
            alert('请输入有效的目标体重（20-300kg）');
            return;
        }

        const userData = this.getCurrentUserData();
        userData.target = target;

        await this.saveData();
        this.updateUI();
        targetInput.value = '';
    }

    updateUI() {
        const userData = this.getCurrentUserData();

        this.updateStats(userData);
        this.updateProgress(userData);
        this.updateHistory(userData);
        this.drawChart(userData);
    }

    updateStats(userData) {
        const currentWeightEl = document.getElementById('currentWeight');
        const targetWeightEl = document.getElementById('targetWeight');
        const weightChangeEl = document.getElementById('weightChange');
        const streakDaysEl = document.getElementById('streakDays');

        if (userData.records.length > 0) {
            const latestRecord = userData.records[userData.records.length - 1];
            currentWeightEl.textContent = latestRecord.weight.toFixed(1);
        } else {
            currentWeightEl.textContent = '--';
        }

        targetWeightEl.textContent = userData.target ? userData.target.toFixed(1) : '--';

        if (userData.records.length > 0 && userData.target) {
            const latestRecord = userData.records[userData.records.length - 1];
            const diff = latestRecord.weight - userData.target;
            weightChangeEl.textContent = (diff > 0 ? '+' : '') + diff.toFixed(1) + ' kg';
            weightChangeEl.style.color = diff > 0 ? '#f5576c' : '#28a745';
        } else {
            weightChangeEl.textContent = '--';
        }

        streakDaysEl.textContent = this.calculateStreak(userData.records);
    }

    calculateStreak(records) {
        if (records.length === 0) return 0;

        let streak = 0;
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        for (let i = records.length - 1; i >= 0; i--) {
            const recordDate = new Date(records[i].date);
            recordDate.setHours(0, 0, 0, 0);

            const expectedDate = new Date(today);
            expectedDate.setDate(today.getDate() - streak);

            if (recordDate.getTime() === expectedDate.getTime()) {
                streak++;
            } else {
                break;
            }
        }

        return streak;
    }

    updateProgress(userData) {
        const progressCircle = document.getElementById('progressCircle');
        const progressPercent = document.getElementById('progressPercent');

        if (userData.records.length > 0 && userData.target) {
            const latestRecord = userData.records[userData.records.length - 1];
            const firstRecord = userData.records[0];

            const totalChange = firstRecord.weight - userData.target;
            const currentChange = firstRecord.weight - latestRecord.weight;

            let progress = 0;
            if (totalChange !== 0) {
                progress = Math.min(100, Math.max(0, (currentChange / totalChange) * 100));
            }

            progressCircle.setAttribute('stroke-dasharray', `${progress}, 100`);
            progressPercent.textContent = `${Math.round(progress)}%`;
        } else {
            progressCircle.setAttribute('stroke-dasharray', '0, 100');
            progressPercent.textContent = '0%';
        }
    }

    updateHistory(userData) {
        const historyList = document.getElementById('historyList');
        const recordCount = document.getElementById('recordCount');

        recordCount.textContent = `(${userData.records.length}条)`;

        if (userData.records.length === 0) {
            historyList.innerHTML = '<p class="empty-message">暂无记录，开始记录你的体重吧！</p>';
            return;
        }

        const sortedRecords = [...userData.records].sort((a, b) => new Date(b.date) - new Date(a.date));

        historyList.innerHTML = sortedRecords.map((record, index) => {
            const date = new Date(record.date);
            const formattedDate = `${date.getMonth() + 1}月${date.getDate()}日`;

            let changeHtml = '';
            if (index < sortedRecords.length - 1) {
                const nextRecord = sortedRecords[index + 1];
                const change = record.weight - nextRecord.weight;
                const changeClass = change < 0 ? 'positive' : 'negative';
                const changeText = change < 0 ? `↓ ${Math.abs(change).toFixed(1)}` : `↑ ${change.toFixed(1)}`;
                changeHtml = `<span class="history-change ${changeClass}">${changeText}</span>`;
            }

            return `
                <div class="history-item">
                    <span class="history-date">${formattedDate}</span>
                    <span class="history-weight">${record.weight.toFixed(1)} kg</span>
                    ${changeHtml}
                </div>
            `;
        }).join('');
    }

    drawChart(userData) {
        const canvas = document.getElementById('weightChart');
        const ctx = canvas.getContext('2d');

        const dpr = window.devicePixelRatio || 1;
        const rect = canvas.getBoundingClientRect();

        canvas.width = rect.width * dpr;
        canvas.height = rect.height * dpr;

        ctx.scale(dpr, dpr);
        canvas.style.width = rect.width + 'px';
        canvas.style.height = rect.height + 'px';

        ctx.clearRect(0, 0, rect.width, rect.height);

        if (userData.records.length < 2) {
            ctx.fillStyle = '#999';
            ctx.font = '16px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('记录更多数据以显示趋势图', rect.width / 2, rect.height / 2);
            return;
        }

        const padding = 50;
        const chartWidth = rect.width - padding * 2;
        const chartHeight = rect.height - padding * 2;

        const weights = userData.records.map(r => r.weight);
        const minWeight = Math.min(...weights) - 1;
        const maxWeight = Math.max(...weights) + 1;
        const weightRange = maxWeight - minWeight;

        const targetLineY = userData.target ?
            padding + chartHeight - ((userData.target - minWeight) / weightRange) * chartHeight : null;

        ctx.beginPath();
        ctx.strokeStyle = '#e0e0e0';
        ctx.lineWidth = 1;

        for (let i = 0; i <= 5; i++) {
            const y = padding + (chartHeight / 5) * i;
            ctx.moveTo(padding, y);
            ctx.lineTo(canvas.width - padding, y);

            const weightValue = maxWeight - (weightRange / 5) * i;
            ctx.fillStyle = '#999';
            ctx.font = '12px sans-serif';
            ctx.textAlign = 'right';
            ctx.fillText(weightValue.toFixed(1), padding - 10, y + 4);
        }
        ctx.stroke();

        if (targetLineY) {
            ctx.beginPath();
            ctx.strokeStyle = '#f5576c';
            ctx.lineWidth = 2;
            ctx.setLineDash([5, 5]);
            ctx.moveTo(padding, targetLineY);
            ctx.lineTo(canvas.width - padding, targetLineY);
            ctx.stroke();
            ctx.setLineDash([]);

            ctx.fillStyle = '#f5576c';
            ctx.font = '12px sans-serif';
            ctx.textAlign = 'left';
            ctx.fillText('目标', rect.width - padding + 5, targetLineY + 4);
        }

        ctx.beginPath();
        ctx.strokeStyle = '#667eea';
        ctx.lineWidth = 3;

        userData.records.forEach((record, index) => {
            const x = padding + (index / (userData.records.length - 1)) * chartWidth;
            const y = padding + chartHeight - ((record.weight - minWeight) / weightRange) * chartHeight;

            if (index === 0) {
                ctx.moveTo(x, y);
            } else {
                ctx.lineTo(x, y);
            }
        });
        ctx.stroke();

        userData.records.forEach((record, index) => {
            const x = padding + (index / (userData.records.length - 1)) * chartWidth;
            const y = padding + chartHeight - ((record.weight - minWeight) / weightRange) * chartHeight;

            ctx.beginPath();
            ctx.fillStyle = '#667eea';
            ctx.arc(x, y, 5, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#333';
            ctx.font = '10px sans-serif';
            ctx.textAlign = 'center';
            const date = new Date(record.date);
            const dateText = `${date.getMonth() + 1}/${date.getDate()}`;
            ctx.fillText(dateText, x, rect.height - padding + 20);
        });
    }

    updateMotivation() {
        const motivations = [
            '每一小步都是向目标迈进的一大步！',
            '坚持就是胜利，你一定能做到的！',
            '今天的努力，明天的收获！',
            '相信自己，你比想象中更强大！',
            '每一次记录都是对自己的承诺！',
            '健康的生活方式从现在开始！',
            '不要放弃，成功就在眼前！',
            '你的身体会感谢你的坚持！',
            '每一天都是新的开始！',
            '保持积极，保持健康！'
        ];

        const randomIndex = Math.floor(Math.random() * motivations.length);
        document.getElementById('motivationText').textContent = motivations[randomIndex];
    }

    showMotivationToast() {
        const toast = document.createElement('div');
        toast.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
            padding: 15px 25px;
            border-radius: 10px;
            box-shadow: 0 5px 15px rgba(0, 0, 0, 0.3);
            z-index: 1000;
            animation: slideIn 0.3s ease;
        `;
        toast.textContent = '🎉 太棒了！记录成功！';
        document.body.appendChild(toast);

        setTimeout(() => {
            toast.style.animation = 'slideOut 0.3s ease';
            setTimeout(() => toast.remove(), 300);
        }, 2000);
    }
}

const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn {
        from {
            transform: translateX(400px);
            opacity: 0;
        }
        to {
            transform: translateX(0);
            opacity: 1;
        }
    }

    @keyframes slideOut {
        from {
            transform: translateX(0);
            opacity: 1;
        }
        to {
            transform: translateX(400px);
            opacity: 0;
        }
    }
`;
document.head.appendChild(style);

document.addEventListener('DOMContentLoaded', () => {
    new WeightTracker();
});